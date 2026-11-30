// src/services/publicBookingApi.js
// Web de reservas del lado del cliente: sin login.
import { publicRequest } from "./apiClient";

const base = (slug) => `/public/booking/${encodeURIComponent(slug)}`;

export function getBookingPage(slug) {
  return publicRequest(base(slug));
}

export function getAvailability(slug, { serviceTypeId, size, from, days }) {
  return publicRequest(`${base(slug)}/availability`, {
    params: { service_type_id: serviceTypeId, size, from, days },
  });
}

export function createReservation(slug, payload) {
  return publicRequest(`${base(slug)}/reservations`, { method: "POST", body: payload });
}

export function getReservation(slug, token) {
  return publicRequest(`${base(slug)}/reservations/${encodeURIComponent(token)}`);
}

export function cancelReservation(slug, token) {
  return publicRequest(`${base(slug)}/reservations/${encodeURIComponent(token)}/cancel`, { method: "POST" });
}

// Tienda online del local: productos publicados del PetShop y datos del local.
export function getTienda(slug) {
  return publicRequest(`/public/tienda/${encodeURIComponent(slug)}`);
}

// Pedido de la tienda: queda guardado en el panel del local.
export function createPedido(slug, payload) {
  return publicRequest(`/public/tienda/${encodeURIComponent(slug)}/pedidos`, { method: "POST", body: payload });
}

// Estado de un pedido para el cliente (al volver de Mercado Pago).
export function getPedidoPublico(slug, token) {
  return publicRequest(`/public/tienda/${encodeURIComponent(slug)}/pedidos/${encodeURIComponent(token)}`);
}

// Volver a intentar el pago con Mercado Pago.
export function pagarPedido(slug, token) {
  return publicRequest(`/public/tienda/${encodeURIComponent(slug)}/pedidos/${encodeURIComponent(token)}/pagar`, { method: "POST" });
}
