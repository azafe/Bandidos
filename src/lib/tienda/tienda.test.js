// Tests de la tienda online (carrito, pedido por WhatsApp, dibujos).
//   npm test
import assert from "node:assert/strict";
import test from "node:test";
import { artePara, colorPara } from "./arte.js";
import {
  addToCart,
  buildOrderMessage,
  cartSummary,
  orderCode,
  sanitizeCart,
  setNote,
  setQty,
  validateCheckout,
  MAX_QTY,
} from "./carrito.js";

// Como los manda GET /public/tienda/:slug.
const PRODUCTS = [
  { id: "perfume", name: "Perfume Bandidos", category: "Baño", price: 8900, disponible: true },
  { id: "bandana", name: "Bandana Bandido", category: "Accesorios", price: 6500, disponible: true },
  { id: "tijera", name: "Tijera Recta 7\"", category: null, price: 85000, disponible: true },
  { id: "agotado", name: "Shampoo Avena", category: "Baño", price: 9900, disponible: false },
];
const byId = new Map(PRODUCTS.map((p) => [p.id, p]));
const findProduct = (id) => byId.get(id) ?? null;
const findDisponible = (id) => (byId.get(id)?.disponible ? byId.get(id) : null);

test("agregar suma cantidades y respeta el máximo", () => {
  let cart = addToCart([], "perfume");
  cart = addToCart(cart, "perfume", 2);
  assert.deepEqual(cart, [{ id: "perfume", qty: 3 }]);
  cart = addToCart(cart, "perfume", 999);
  assert.equal(cart[0].qty, MAX_QTY);
});

test("cantidad 0 saca la línea y la nota se guarda", () => {
  let cart = addToCart(addToCart([], "perfume"), "bandana");
  cart = setNote(cart, "bandana", "Talle M");
  assert.equal(cart[1].note, "Talle M");
  cart = setQty(cart, "perfume", 0);
  assert.deepEqual(cart.map((l) => l.id), ["bandana"]);
});

test("el carrito guardado pierde lo que ya no se publica o se agotó", () => {
  const raw = [{ id: "perfume", qty: 2 }, { id: "no-existe", qty: 1 }, { id: "agotado", qty: 1 }, { id: "perfume", qty: 1 }, null];
  assert.deepEqual(sanitizeCart(raw, findDisponible), [{ id: "perfume", qty: 2 }]);
  assert.deepEqual(sanitizeCart("x", findDisponible), []);
});

test("el resumen suma subtotales y cantidades", () => {
  const s = cartSummary([{ id: "perfume", qty: 2 }, { id: "tijera", qty: 1 }], findProduct);
  assert.equal(s.count, 3);
  assert.equal(s.total, 8900 * 2 + 85000);
  assert.equal(s.quoteCount, 0);
});

test("el código de pedido tiene el formato BND-XXXX", () => {
  for (const r of [0, 0.5, 0.999]) {
    assert.match(orderCode(1_700_000_000_000, () => r), /^BND-[2-9A-Z]{4}$/);
  }
});

test("el checkout pide dirección solo para Bandimóvil y envío", () => {
  const base = { name: "Ana", phone: "11 2345 6789", delivery: "retiro" };
  assert.deepEqual(validateCheckout(base), {});
  assert.ok(validateCheckout({ ...base, delivery: "envio" }).address);
  assert.ok(validateCheckout({ ...base, delivery: "bandimovil" }).address);
  assert.ok(validateCheckout({ ...base, phone: "1234" }).phone);
  assert.ok(validateCheckout({ ...base, isPro: true }).business);
});

test("el mensaje de WhatsApp lista productos, total y datos de entrega", () => {
  const summary = cartSummary([{ id: "perfume", qty: 1 }, { id: "bandana", qty: 2, note: "Talle M" }], findProduct);
  const msg = buildOrderMessage({
    code: "BND-ABCD",
    summary,
    shopName: "Bandidos Peluquería",
    form: { name: " Ana ", phone: "11 2345 6789", petName: "Rocco", delivery: "bandimovil", address: "Av. Siempreviva 742", payment: "efectivo", notes: "" },
  });
  assert.match(msg, /^¡Hola! Quiero hacer un pedido en la tienda de Bandidos Peluquería/);
  assert.match(msg, /Pedido BND-ABCD/);
  assert.match(msg, /• 1 × Perfume Bandidos · \$8\.900/);
  assert.match(msg, /• 2 × Bandana Bandido · \$13\.000\n {3}↳ Talle M/);
  assert.match(msg, /Total: \$21\.900\n/);
  assert.match(msg, /Nombre: Ana\n/);
  assert.match(msg, /Perro: Rocco/);
  assert.match(msg, /Entrega: Con el Bandimóvil\nDirección: Av\. Siempreviva 742/);
  assert.match(msg, /Pago: Efectivo/);
  assert.doesNotMatch(msg, /Notas:/);
});

test("el dibujo sale del nombre y el color es siempre el mismo", () => {
  assert.equal(artePara("Shampoo Pelo Blanco 250 ml"), "bottle");
  assert.equal(artePara("Perfume Bandidos"), "spray");
  assert.equal(artePara("Bandana Bandido"), "bandana");
  assert.equal(artePara("Cepillo Carda"), "brush");
  assert.equal(artePara("Tijera curva"), "scissors");
  assert.equal(artePara("Algo raro"), "box");
  assert.equal(colorPara("Perfume"), colorPara("Perfume"));
  assert.match(colorPara("Perfume"), /^#[0-9a-f]{6}$/);
});
