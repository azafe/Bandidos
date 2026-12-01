import assert from "node:assert/strict";
import test from "node:test";
import { errorLinkPago, estadoLink, medioDelLink, mensajeLinkPago } from "./linksPago.js";

test("el mensaje para el cliente lleva nombre, mascota, monto y link", () => {
  assert.equal(
    mensajeLinkPago({ ownerName: "Magui Pérez", petName: "Frida", amount: 34500, url: "https://mp.test/x" }),
    "Hola Magui! 🐾 Te paso el link para pagar el turno de Frida: $34.500. Podés pagar con tarjeta de crédito, débito o Mercado Pago 👉 https://mp.test/x",
  );
  assert.match(mensajeLinkPago({ amount: 100, url: "u" }), /^Hola! 🐾 Te paso el link para pagar el turno: \$100\./);
});

test("estados del link", () => {
  assert.equal(estadoLink({ pago_estado: "aprobado" }).texto, "✅ Pagado");
  assert.equal(estadoLink({ pago_estado: "raro" }).texto, "Esperando el pago");
});

test("el medio del link es Mercado Pago o, si no hay, tarjeta", () => {
  assert.equal(medioDelLink([{ id: 1, name: "Efectivo" }, { id: 2, name: "Tarjeta de crédito" }, { id: 3, name: "Mercado Pago" }]).id, 3);
  assert.equal(medioDelLink([{ id: 1, name: "Efectivo" }, { id: 2, name: "Tarjeta" }]).id, 2);
  assert.equal(medioDelLink([{ id: 1, name: "Efectivo" }]), null);
});

test("los errores del backend se explican", () => {
  assert.match(errorLinkPago({ status: 409, payload: { code: "MP_NOT_CONFIGURED" } }), /no está conectado/);
  assert.match(errorLinkPago({ status: 502 }), /no respondió/);
  assert.match(errorLinkPago({ status: 403 }), /no puede/);
  assert.equal(errorLinkPago({ message: "x" }), "x");
});
