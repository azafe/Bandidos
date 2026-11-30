// src/lib/tienda/carrito.js
// Carrito y pedido de la Tienda Bandidos. Sin React ni fetch, para testearlo
// con node --test. El carrito es una lista [{ id, qty, note }].

export const MAX_QTY = 50;

export const DELIVERY_OPTIONS = [
  { key: "retiro", label: "Retiro en el local", help: "Te avisamos por WhatsApp cuando esté listo." },
  { key: "turno", label: "Lo retiro en mi próximo turno", help: "Te lo damos junto con tu perro." },
  { key: "bandimovil", label: "Con el Bandimóvil", help: "Te lo llevamos en el próximo traslado de tu perro, sin costo." },
  { key: "envio", label: "Envío a domicilio", help: "Te pasamos el costo del envío antes de confirmar." },
];

// "online": solo si el local conectó su cuenta de Mercado Pago (etapa 3).
export const PAYMENT_OPTIONS = [
  { key: "mercadopago", label: "Mercado Pago: pagás ahora", help: "Tarjeta, dinero en cuenta o transferencia, en Mercado Pago.", online: true },
  { key: "transferencia", label: "Transferencia" },
  { key: "efectivo", label: "Efectivo" },
  { key: "tarjeta", label: "Tarjeta (en el local)" },
];

export const paymentOptionsFor = (mpEnabled) => PAYMENT_OPTIONS.filter((o) => !o.online || mpEnabled);

// Las entregas que necesitan dirección.
export const needsAddress = (delivery) => delivery === "bandimovil" || delivery === "envio";

const clampQty = (qty) => Math.max(0, Math.min(MAX_QTY, Math.floor(Number(qty) || 0)));

export function addToCart(cart, id, qty = 1) {
  const found = cart.find((l) => l.id === id);
  if (found) return setQty(cart, id, found.qty + qty);
  const q = clampQty(qty);
  return q > 0 ? [...cart, { id, qty: q }] : cart;
}

// qty 0 saca la línea.
export function setQty(cart, id, qty) {
  const q = clampQty(qty);
  if (q === 0) return cart.filter((l) => l.id !== id);
  return cart.map((l) => (l.id === id ? { ...l, qty: q } : l));
}

export function setNote(cart, id, note) {
  return cart.map((l) => (l.id === id ? { ...l, note: String(note || "").slice(0, 120) } : l));
}

// Descarta líneas de productos que ya no están publicados o se quedaron sin
// stock (carrito guardado de otra visita).
export function sanitizeCart(raw, findProduct) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const l of raw) {
    if (!l || typeof l.id !== "string" || seen.has(l.id) || !findProduct(l.id)) continue;
    const qty = clampQty(l.qty);
    if (qty === 0) continue;
    seen.add(l.id);
    out.push(l.note ? { id: l.id, qty, note: String(l.note).slice(0, 120) } : { id: l.id, qty });
  }
  return out;
}

// { lines: [{ product, qty, note, subtotal }], count, total, quoteCount }
// total suma solo lo que tiene precio; quoteCount cuenta lo que se cotiza.
export function cartSummary(cart, findProduct) {
  const lines = [];
  let count = 0;
  let total = 0;
  let quoteCount = 0;
  for (const l of cart) {
    const product = findProduct(l.id);
    if (!product) continue;
    const subtotal = product.price == null ? null : product.price * l.qty;
    lines.push({ product, qty: l.qty, note: l.note || "", subtotal });
    count += l.qty;
    if (subtotal == null) quoteCount += 1;
    else total += subtotal;
  }
  return { lines, count, total, quoteCount };
}

// Código corto para identificar el pedido en el chat: "BND-7K3F".
export function orderCode(now = Date.now(), rand = Math.random) {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let seed = (Math.floor(now / 1000) ^ Math.floor(rand() * 0xffffff)) >>> 0;
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += alphabet[seed % alphabet.length];
    seed = Math.floor(seed / alphabet.length) + Math.floor(rand() * 997);
  }
  return `BND-${code}`;
}

export function validateCheckout(form) {
  const errors = {};
  if (!String(form.name || "").trim()) errors.name = "¿Cómo te llamás?";
  if (String(form.phone || "").replace(/\D/g, "").length < 10)
    errors.phone = "Escribí tu celular con característica, sin el 15. Ej.: 11 2345 6789.";
  if (!form.delivery) errors.delivery = "Elegí cómo lo querés recibir.";
  if (needsAddress(form.delivery) && !String(form.address || "").trim())
    errors.address = "Necesitamos la dirección para llevártelo.";
  if (form.isPro && !String(form.business || "").trim())
    errors.business = "Contanos el nombre de tu peluquería.";
  return errors;
}

const moneyFormat = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const money = (value) => `$${moneyFormat.format(value)}`;

const labelOf = (options, key) => options.find((o) => o.key === key)?.label || key;

// Texto del pedido que se manda por WhatsApp al local.
export function buildOrderMessage({ code, summary, form, shopName }) {
  const out = [];
  out.push(`¡Hola! Quiero hacer un pedido en la tienda${shopName ? ` de ${shopName}` : ""} 🐾`);
  out.push(`Pedido ${code}`);
  out.push("");
  for (const l of summary.lines) {
    const price = l.subtotal == null ? "a cotizar" : money(l.subtotal);
    out.push(`• ${l.qty} × ${l.product.name} · ${price}`);
    if (l.note) out.push(`   ↳ ${l.note}`);
  }
  out.push("");
  if (summary.total > 0) {
    out.push(`Total: ${money(summary.total)}${summary.quoteCount ? " + lo que hay que cotizar" : ""}`);
  } else {
    out.push("Total: a cotizar");
  }
  out.push("");
  out.push(`Nombre: ${String(form.name).trim()}`);
  if (form.isPro) out.push(`Peluquería: ${String(form.business).trim()}`);
  out.push(`Celular: ${String(form.phone).trim()}`);
  if (String(form.petName || "").trim()) out.push(`Perro: ${String(form.petName).trim()}`);
  out.push(`Entrega: ${labelOf(DELIVERY_OPTIONS, form.delivery)}`);
  if (needsAddress(form.delivery)) out.push(`Dirección: ${String(form.address).trim()}`);
  if (form.payment) out.push(`Pago: ${labelOf(PAYMENT_OPTIONS, form.payment)}`);
  if (String(form.notes || "").trim()) out.push(`Notas: ${String(form.notes).trim()}`);
  return out.join("\n");
}
