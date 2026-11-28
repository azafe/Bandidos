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
