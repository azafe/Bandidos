// src/lib/tienda/pedidos.js
// Pedidos de la tienda online en el panel (etapa 2). Sin React ni fetch, para
// testearlo con node --test.
import { whatsappLink } from "../booking/format.js";

export const ESTADOS = {
  nuevo: { label: "Nuevo", tone: "warn" },
  confirmado: { label: "Confirmado", tone: "info" },
  listo: { label: "Listo", tone: "info" },
  entregado: { label: "Entregado", tone: "ok" },
  cancelado: { label: "Cancelado", tone: "muted" },
};

export const ENTREGAS = {
  retiro: "Retira en la peluquería",
  turno: "Lo retira con su próximo turno",
  bandimovil: "Con el Bandimóvil",
  envio: "Envío a domicilio",
};

export const PAGOS = {
  mercadopago: "Mercado Pago (online)",
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
};

// Estado del pago online (Mercado Pago).
export const PAGO_ESTADOS = {
  aprobado: { label: "Pagado con Mercado Pago", tone: "ok" },
  pendiente: { label: "Pago pendiente", tone: "warn" },
  rechazado: { label: "Pago rechazado", tone: "bad" },
  devuelto: { label: "Pago devuelto", tone: "muted" },
  error: { label: "No se pudo abrir el pago", tone: "bad" },
};

// Pestañas del panel.
export const VISTAS = [
  { id: "nuevos", label: "Nuevos", estados: ["nuevo"] },
  { id: "curso", label: "En curso", estados: ["confirmado", "listo"] },
  { id: "cerrados", label: "Cerrados", estados: ["entregado", "cancelado"] },
];

// Qué botones mostrar según el estado (el backend valida igual).
export function accionesPara(estado) {
  switch (estado) {
    case "nuevo":
      return ["confirmado", "cancelado"];
    case "confirmado":
      return ["listo", "entregado", "cancelado"];
    case "listo":
      return ["entregado", "cancelado"];
    default:
      return [];
  }
}

export const ACCION_LABEL = {
  confirmado: "Confirmar",
  listo: "Marcar listo",
  entregado: "Entregado",
  cancelado: "Cancelar",
};

const sinAcentos = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// El medio de pago del PetShop que corresponde a lo que eligió el cliente,
// por el nombre ("Efectivo", "Transferencia", "Mercado Pago", "Tarjeta"...).
export function medioDePagoSugerido(pago, medios) {
  if (!Array.isArray(medios) || medios.length === 0) return "";
  const claves = {
    mercadopago: ["mercado", "mp"],
    efectivo: ["efectivo"],
    transferencia: ["transfer", "mercado", "mp"],
    tarjeta: ["tarjeta", "debito", "credito", "posnet"],
  }[pago];
  // Las claves van en orden de preferencia: "transfer" gana sobre "mercado".
  for (const c of claves ?? []) {
    const m = medios.find((x) => sinAcentos(x.name).includes(c));
    if (m) return m.id;
  }
  return "";
}

// Total de unidades y productos sin stock suficiente para confirmar.
export function faltantes(pedido) {
  return (pedido.items ?? []).filter(
    (i) => i.product_id && i.stock !== null && i.stock !== undefined && Number(i.stock) < Number(i.quantity)
  );
}

export function mensajeCliente(pedido, estado, negocio = "") {
  const nombre = String(pedido.customer_name ?? "").trim().split(/\s+/)[0];
  const desde = negocio ? ` de ${negocio}` : "";
  switch (estado) {
    case "confirmado":
      return `¡Hola ${nombre}! Confirmamos tu pedido ${pedido.code} en la tienda${desde} 🐾 Te avisamos cuando esté listo.`;
    case "listo":
      return pedido.delivery === "retiro" || pedido.delivery === "turno"
        ? `¡Hola ${nombre}! Tu pedido ${pedido.code} ya está listo para retirar 🐾`
        : `¡Hola ${nombre}! Tu pedido ${pedido.code} ya está listo: te lo llevamos en el próximo viaje 🐾`;
    default:
      return `¡Hola ${nombre}! Te escribimos por tu pedido ${pedido.code}.`;
  }
}

export function whatsappCliente(pedido, estado, negocio) {
  return whatsappLink(pedido.phone, mensajeCliente(pedido, estado, negocio));
}

export function formatFechaHora(iso) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}
