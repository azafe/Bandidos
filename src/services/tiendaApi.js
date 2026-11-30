// Pedidos de la tienda online (backend: src/tiendaPedidos.js).
import { apiRequest } from "./apiClient";

export function getPedidos({ status, petId } = {}) {
  const params = {};
  if (status) params.status = status;
  if (petId) params.pet_id = petId;
  return apiRequest("/v2/tienda/pedidos", { params });
}

export function cambiarEstadoPedido(id, status, paymentMethodId) {
  return apiRequest(`/v2/tienda/pedidos/${id}/estado`, {
    method: "POST",
    body: paymentMethodId ? { status, payment_method_id: paymentMethodId } : { status },
  });
}

// Conexión con Mercado Pago del local (solo admin). El token nunca vuelve.
export function getMercadoPago() {
  return apiRequest("/v2/tienda/mercadopago");
}

export function conectarMercadoPago(accessToken) {
  return apiRequest("/v2/tienda/mercadopago", { method: "PUT", body: { access_token: accessToken } });
}

export function desconectarMercadoPago() {
  return apiRequest("/v2/tienda/mercadopago", { method: "DELETE" });
}
