import { isValidArPhone, normalizeArPhone } from "../lib/booking/format.js";

export const limpiarTelefono = (tel) => {
  if (!tel) return "";
  const limpio = String(tel).replace(/[\s\-\(\)\+]/g, "");
  return limpio.startsWith("549") ? limpio : `549${limpio}`;
};

// `negocio` es el nombre del local (user.tenant_name): los mensajes los
// mandan locales distintos, cada uno con su nombre.
const nombreNegocio = (negocio) => String(negocio || "").trim() || "la peluquería";

export const buildMensajeTurno = (ownerName, petName, dias, negocio) =>
  `Hola ${ownerName.split(" ")[0]}! 🐾 Hace ${dias} días que ${petName} no visita ${nombreNegocio(negocio)}. ¿Querés reservar un turno? Escribinos y coordinamos! 😊`;

export const buildMensajeCumpleanos = (ownerName, petName, edad, negocio) =>
  `Hola ${ownerName.split(" ")[0]}! 🎂 Hoy ${petName} ${edad ? `cumple ${edad} años` : "está de cumpleaños"} y desde ${nombreNegocio(negocio)} queremos felicitarlos! 🐾 Como regalo de cumpleaños te ofrecemos un descuento especial en su próximo baño. ¡Escribinos para coordinar! 🎉`;

export function buildMensajeBandimovil(ownerName, petName, tipo) {
  const nombre = String(ownerName || "").trim().split(/\s+/)[0];
  const mascota = String(petName || "tu mascota").trim();
  return `Hola${nombre ? ` ${nombre}` : ""}! 🐾 El Bandimóvil está llegando para ${tipo === "busqueda" ? "buscar" : "llevar de vuelta a"} ${mascota}.`;
}

export function bandimovilWhatsAppLink(phone, ownerName, petName, tipo) {
  if (!isValidArPhone(phone)) return null;
  return `https://wa.me/${limpiarTelefono(normalizeArPhone(phone))}?text=${encodeURIComponent(buildMensajeBandimovil(ownerName, petName, tipo))}`;
}

// Enlace de WhatsApp con un texto cualquiera; null si el celular no es válido.
export function whatsAppLink(phone, text) {
  if (!isValidArPhone(phone)) return null;
  return `https://wa.me/${limpiarTelefono(normalizeArPhone(phone))}?text=${encodeURIComponent(text)}`;
}
