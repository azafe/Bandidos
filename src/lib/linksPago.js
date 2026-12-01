// Link de pago con Mercado Pago desde un turno: textos y estados.
// El backend lo crea con la cuenta de Mercado Pago del local (la de la tienda).

const plata = (v) => `$${Number(v || 0).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
const primerNombre = (v) => String(v || "").trim().split(/\s+/)[0] || "";

export const ESTADO_LINK = {
  pendiente: { texto: "Esperando el pago", tono: "" },
  aprobado: { texto: "✅ Pagado", tono: "ok" },
  rechazado: { texto: "Pago rechazado", tono: "note" },
  devuelto: { texto: "Pago devuelto", tono: "note" },
  error: { texto: "No se pudo crear", tono: "note" },
};

export const estadoLink = (link) => ESTADO_LINK[link?.pago_estado] || ESTADO_LINK.pendiente;

// Mensaje para el cliente, listo para WhatsApp.
export function mensajeLinkPago({ ownerName, petName, amount, url }) {
  const hola = primerNombre(ownerName) ? `Hola ${primerNombre(ownerName)}!` : "Hola!";
  const mascota = String(petName || "").trim();
  return `${hola} 🐾 Te paso el link para pagar ${mascota ? `el turno de ${mascota}` : "el turno"}: ${plata(amount)}. Podés pagar con tarjeta de crédito, débito o Mercado Pago 👉 ${url}`;
}

// Medio de pago que corresponde a un cobro por link (Mercado Pago o, si no hay, tarjeta).
export function medioDelLink(medios) {
  return (medios || []).find((m) => /mercado\s*pago|^mp$/i.test(m.name))
    || (medios || []).find((m) => /tarjeta|cr[eé]dito/i.test(m.name))
    || null;
}

// Mensaje claro para los errores del backend.
export function errorLinkPago(err) {
  if (err?.code === "MP_NOT_CONFIGURED" || err?.payload?.code === "MP_NOT_CONFIGURED") {
    return "Mercado Pago no está conectado. Un administrador lo conecta en Tienda online › Configuración.";
  }
  if (err?.status === 502) return "Mercado Pago no respondió. Probá de nuevo en un rato.";
  if (err?.status === 403) return "Tu usuario no puede crear links de pago.";
  return err?.message || "No se pudo crear el link. Probá de nuevo.";
}
