// Cierre del día «como lo escribe recepción» en el grupo: cuánto se le da a
// cada peluquera y cuánto le queda pendiente, el efectivo de servicios y del
// petshop, y los traslados de cada chofer. Funciones puras, sin navegador.

const aNumero = (v) => {
  const n = typeof v === "string" ? Number(v.trim().replace(",", ".")) : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const redondo = (v) => Math.round(aNumero(v) * 100) / 100;

export function plataCierre(v) {
  const r = redondo(v);
  const dec = Number.isInteger(r) ? 0 : 2;
  return `${r < 0 ? "-" : ""}$${Math.abs(r).toLocaleString("es-AR", { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
}

// «09:30:00» → «09:30hs», «09:00» → «09hs».
function horaHs(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
  if (!m) return "";
  return `${m[1].padStart(2, "0")}${m[2] === "00" ? "" : `:${m[2]}`}hs`;
}

export const esEfectivo = (nombre) => /efectivo|cash|contado/i.test(String(nombre || ""));

// Totales del sistema del día ([{ concept, payment_method_id, amount }], los
// mismos de Rendición de Caja) → lo cobrado en efectivo por concepto.
export function efectivoDelDia(totales, medios) {
  const efectivos = new Set((medios || []).filter((m) => esEfectivo(m.name)).map((m) => String(m.id)));
  const out = { servicios: 0, petshop: 0, senas: 0, traslados: 0, total: 0 };
  for (const t of totales || []) {
    if (!efectivos.has(String(t.payment_method_id))) continue;
    const monto = aNumero(t.amount);
    if (t.concept === "servicios") out.servicios += monto;
    else if (t.concept === "ventas_petshop") out.petshop += monto;
    else if (t.concept === "señas" || t.concept === "senas") out.senas += monto;
    else if (t.concept === "traslados") out.traslados += monto;
    else continue;
    out.total += monto;
  }
  for (const k of Object.keys(out)) out[k] = redondo(out[k]);
  return out;
}

// Pagos y anticipos registrados en la cuenta de una peluquera en la fecha
// (los anulados no cuentan), separados por medio.
export function entregadoEnFecha(pagos, fecha) {
  const out = { efectivo: 0, transferencia: 0, otro: 0, total: 0 };
  for (const p of pagos || []) {
    if (p.voided_at || String(p.date).slice(0, 10) !== fecha) continue;
    const monto = aNumero(p.amount);
    const medio = p.method === "efectivo" || p.method === "transferencia" ? p.method : "otro";
    out[medio] += monto;
    out.total += monto;
  }
  for (const k of Object.keys(out)) out[k] = redondo(out[k]);
  return out;
}

// Lo que se va a registrar al cerrar: un pago por medio con importe > 0.
export function pagosARegistrar({ fecha, efectivo, transferencia, nota = "" }) {
  return [["efectivo", efectivo], ["transferencia", transferencia]]
    .map(([method, monto]) => [method, redondo(monto)])
    .filter(([, monto]) => monto > 0)
    .map(([method, amount]) => ({ kind: "pago", date: fecha, amount, method, notes: nota || `Cierre del ${fecha}` }));
}

// Traslados del día por chofer, en el orden en que los escribe recepción:
// «09hs Frida $7.000 efectivo + León $6.000 transferencia = $13.000».
// El chofer es el de la búsqueda de ese día o, si no hay, el de la entrega.
export function trasladosPorChofer(viajes, fecha) {
  const delDia = (v) => (v.tramos || []).filter((t) => String(t.fecha_programada).slice(0, 10) === fecha && t.estado !== "cancelado");
  const grupos = new Map();
  for (const v of viajes || []) {
    const tramos = delDia(v);
    if (!tramos.length || v.bonificado) continue;
    const t = tramos.find((x) => x.tipo === "busqueda") || tramos[0];
    const key = t.chofer_id || "-";
    if (!grupos.has(key)) grupos.set(key, { chofer: String(t.chofer_nombre || "").trim() || "sin chofer asignado", sinChofer: !t.chofer_id, items: [], total: 0, sinPrecio: 0 });
    const g = grupos.get(key);
    const precio = v.precio_total == null || v.precio_total === "" ? null : aNumero(v.precio_total);
    const medioCobro = typeof v.cobro?.medio === "string" ? v.cobro.medio : v.cobro?.medio?.name;
    g.items.push({
      hora: (t.tipo === "busqueda" && v.turno_hora) || t.hora_programada || "",
      pet: String(v.pet_name || "").trim() || "Sin nombre",
      monto: precio,
      medio: v.cobro ? String(medioCobro || "cobrado").toLowerCase() : "sin cobrar",
    });
    if (precio == null) g.sinPrecio += 1;
    else g.total += precio;
  }
  return [...grupos.values()]
    .map((g) => ({ ...g, total: redondo(g.total), items: g.items.sort((a, b) => String(a.hora || "99").localeCompare(String(b.hora || "99"))) }))
    .sort((a, b) => a.sinChofer - b.sinChofer || a.chofer.localeCompare(b.chofer));
}

export function lineaTraslados(g) {
  const partes = g.items.map((i) => [horaHs(i.hora), i.pet, i.monto == null ? "sin precio" : plataCierre(i.monto), i.medio].filter(Boolean).join(" "));
  return `Traslados ${g.chofer}: ${partes.join(" + ")} = ${plataCierre(g.total)}${g.sinPrecio ? ` (${g.sinPrecio} sin precio)` : ""}`;
}

// Línea de una peluquera: «Meli: $52.800 · le doy $52.500 en efectivo · le falta $300».
// Sin `entregado` (quien cierra no ve las cuentas) dice solo lo del día.
export function lineaPeluquera({ nombre, corresponde, entregado, saldo }) {
  const partes = [`${nombre}: ${plataCierre(corresponde)}`];
  if (entregado === undefined) return partes[0];
  const dado = [];
  if (entregado?.efectivo > 0) dado.push(`${plataCierre(entregado.efectivo)} en efectivo`);
  if (entregado?.transferencia > 0) dado.push(`${plataCierre(entregado.transferencia)} por transferencia`);
  if (entregado?.otro > 0) dado.push(`${plataCierre(entregado.otro)} por otro medio`);
  if (dado.length) partes.push(`se le dio ${dado.join(" y ")}`);
  if (saldo != null) {
    const s = redondo(saldo);
    partes.push(s > 0 ? `le falta ${plataCierre(s)}` : s < 0 ? `tiene ${plataCierre(-s)} a cuenta` : "al día ✅");
  } else if (!dado.length) {
    partes.push("sin pagar todavía");
  }
  return partes.join(" · ");
}

// Texto completo del cierre para el grupo.
export function textoCierreGrupo({ titulo, peluqueras = [], traslados = [], efectivo = null, entregadoEfectivo = 0, porMedio = [], totalServicios = 0, pendientes = [] }) {
  const lineas = [`*${titulo}*`];
  if (peluqueras.length) lineas.push("", ...peluqueras.map(lineaPeluquera));
  if (traslados.length) lineas.push("", ...traslados.map(lineaTraslados));
  if (efectivo) {
    lineas.push("", `Efectivo de servicios: ${plataCierre(efectivo.servicios + efectivo.senas)}`);
    if (efectivo.petshop) lineas.push(`Efectivo de petshop: ${plataCierre(efectivo.petshop)}`);
    if (efectivo.traslados) lineas.push(`Efectivo de traslados (local): ${plataCierre(efectivo.traslados)}`);
    if (entregadoEfectivo > 0) lineas.push(`Pagado en efectivo a peluqueras: ${plataCierre(entregadoEfectivo)}`);
    lineas.push(`*Queda en efectivo: ${plataCierre(efectivo.total - entregadoEfectivo)}* (antes de retiros)`);
  }
  if (porMedio.length) lineas.push("", ...porMedio.map((m) => `${m.name}: ${plataCierre(m.total)}`), `Total servicios: ${plataCierre(totalServicios)}`);
  if (pendientes.length) lineas.push("", `⚠️ Faltan cerrar: ${pendientes.join(", ")}`);
  return lineas.join("\n");
}
