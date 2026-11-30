// Tests de los pedidos de la tienda en el panel.
//   npm test
import assert from "node:assert/strict";
import test from "node:test";
import { accionesPara, faltantes, medioDePagoSugerido, mensajeCliente, whatsappCliente } from "./pedidos.js";

test("los botones siguen el estado del pedido", () => {
  assert.deepEqual(accionesPara("nuevo"), ["confirmado", "cancelado"]);
  assert.deepEqual(accionesPara("confirmado"), ["listo", "entregado", "cancelado"]);
  assert.deepEqual(accionesPara("listo"), ["entregado", "cancelado"]);
  assert.deepEqual(accionesPara("entregado"), []);
  assert.deepEqual(accionesPara("cancelado"), []);
});

test("sugiere el medio de pago del PetShop por el nombre", () => {
  const medios = [
    { id: "1", name: "Efectivo" },
    { id: "2", name: "Mercado Pago" },
    { id: "3", name: "Tarjeta de débito" },
  ];
  assert.equal(medioDePagoSugerido("efectivo", medios), "1");
  assert.equal(medioDePagoSugerido("transferencia", medios), "2");
  assert.equal(medioDePagoSugerido("tarjeta", medios), "3");
  assert.equal(medioDePagoSugerido("mercadopago", medios), "2");
  assert.equal(medioDePagoSugerido(null, medios), "");
  assert.equal(medioDePagoSugerido("efectivo", []), "");
  // Los medios que trae un local nuevo: Transferencia no se confunde con Mercado Pago.
  const nuevos = ["Efectivo", "Mercado Pago", "Transferencia", "Débito", "Crédito"].map((name, i) => ({ id: String(i), name }));
  assert.equal(medioDePagoSugerido("transferencia", nuevos), "2");
  assert.equal(medioDePagoSugerido("mercadopago", nuevos), "1");
  assert.equal(medioDePagoSugerido("tarjeta", nuevos), "3");
});

test("avisa qué productos no alcanzan para confirmar", () => {
  const pedido = {
    items: [
      { product_id: "a", name: "Shampoo", quantity: 2, stock: 1 },
      { product_id: "b", name: "Perfume", quantity: 1, stock: 5 },
      { product_id: null, name: "Borrado", quantity: 1, stock: null },
    ],
  };
  assert.deepEqual(faltantes(pedido).map((i) => i.name), ["Shampoo"]);
});

test("el mensaje al cliente usa su nombre, el código y cómo lo recibe", () => {
  const p = { code: "BND-ABCD", customer_name: "Ana Gómez", phone: "381 444 5566", delivery: "retiro" };
  assert.match(mensajeCliente(p, "confirmado", "Bandidos"), /^¡Hola Ana! Confirmamos tu pedido BND-ABCD en la tienda de Bandidos/);
  assert.match(mensajeCliente(p, "listo"), /listo para retirar/);
  assert.match(mensajeCliente({ ...p, delivery: "bandimovil" }, "listo"), /te lo llevamos/);
  assert.match(whatsappCliente(p, "confirmado", "Bandidos"), /^https:\/\/wa\.me\/5493814445566\?text=/);
});
