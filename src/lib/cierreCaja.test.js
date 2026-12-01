import assert from "node:assert/strict";
import test from "node:test";
import { efectivoDelDia, entregadoEnFecha, lineaPeluquera, lineaTraslados, pagosARegistrar, textoCierreGrupo, trasladosPorChofer } from "./cierreCaja.js";

const dia = "2026-12-01";
const medios = [{ id: 1, name: "Efectivo" }, { id: 2, name: "Transferencia" }];

test("el efectivo del día se separa en servicios, petshop, señas y traslados", () => {
  const totales = [
    { concept: "servicios", payment_method_id: 1, amount: "90000.00" },
    { concept: "servicios", payment_method_id: 2, amount: 50000 },
    { concept: "ventas_petshop", payment_method_id: 1, amount: 23000 },
    { concept: "señas", payment_method_id: 1, amount: 5000 },
    { concept: "traslados", payment_method_id: 1, amount: 7000 },
    { concept: "otro", payment_method_id: 1, amount: 999 },
  ];
  assert.deepEqual(efectivoDelDia(totales, medios), { servicios: 90000, petshop: 23000, senas: 5000, traslados: 7000, total: 125000 });
  assert.equal(efectivoDelDia(totales, []).total, 0);
});

test("lo entregado en la fecha suma por medio y no cuenta anulados ni otros días", () => {
  const pagos = [
    { date: dia, amount: "52500", method: "efectivo" },
    { date: `${dia}T00:00:00Z`, amount: 300, method: "transferencia" },
    { date: dia, amount: 1000, method: "efectivo", voided_at: "2026-12-01T20:00:00Z" },
    { date: "2026-11-30", amount: 4000, method: "efectivo" },
  ];
  assert.deepEqual(entregadoEnFecha(pagos, dia), { efectivo: 52500, transferencia: 300, otro: 0, total: 52800 });
});

test("solo se registran los medios con importe", () => {
  assert.deepEqual(pagosARegistrar({ fecha: dia, efectivo: "52500", transferencia: "" }), [
    { kind: "pago", date: dia, amount: 52500, method: "efectivo", notes: `Cierre del ${dia}` },
  ]);
  assert.equal(pagosARegistrar({ fecha: dia, efectivo: 100, transferencia: 300 }).length, 2);
  assert.deepEqual(pagosARegistrar({ fecha: dia, efectivo: 0, transferencia: -5 }), []);
});

test("la línea de cada peluquera dice cuánto se le dio y cuánto le falta", () => {
  assert.equal(lineaPeluquera({ nombre: "Meli", corresponde: 52800, entregado: { efectivo: 52500, transferencia: 0, otro: 0 }, saldo: 300 }),
    "Meli: $52.800 · se le dio $52.500 en efectivo · le falta $300");
  assert.equal(lineaPeluquera({ nombre: "Jime", corresponde: 43000, entregado: { efectivo: 43000, transferencia: 0, otro: 0 }, saldo: 0 }),
    "Jime: $43.000 · se le dio $43.000 en efectivo · al día ✅");
  assert.equal(lineaPeluquera({ nombre: "Mai", corresponde: 50800, entregado: { efectivo: 0, transferencia: 0, otro: 0 }, saldo: 56500 }),
    "Mai: $50.800 · le falta $56.500");
  assert.equal(lineaPeluquera({ nombre: "Cami", corresponde: 40800, entregado: null, saldo: null }), "Cami: $40.800 · sin pagar todavía");
  assert.equal(lineaPeluquera({ nombre: "Cami", corresponde: 100, entregado: { efectivo: 0, transferencia: 200, otro: 0 }, saldo: -100 }),
    "Cami: $100 · se le dio $200 por transferencia · tiene $100 a cuenta");
});

test("los traslados se agrupan por el chofer que busca, con hora, precio y medio", () => {
  const viajes = [
    { pet_name: "León", turno_hora: "10:00:00", precio_total: "6000", cobro: { medio: "Transferencia", monto: 6000 }, tramos: [
      { tipo: "busqueda", fecha_programada: dia, chofer_id: "j", chofer_nombre: "Jorge" },
      { tipo: "entrega", fecha_programada: dia, chofer_id: "c", chofer_nombre: "César" }] },
    { pet_name: "Frida", turno_hora: "09:00", precio_total: 7000, cobro: { medio: { name: "Efectivo" } }, tramos: [{ tipo: "busqueda", fecha_programada: dia, chofer_id: "j", chofer_nombre: "Jorge" }] },
    { pet_name: "Mily", precio_total: null, tramos: [{ tipo: "entrega", fecha_programada: dia, hora_programada: "13:00", chofer_id: "j", chofer_nombre: "Jorge" }] },
    { pet_name: "Gratis", bonificado: true, precio_total: 0, tramos: [{ tipo: "busqueda", fecha_programada: dia, chofer_id: "j" }] },
    { pet_name: "Otro día", precio_total: 5000, tramos: [{ tipo: "busqueda", fecha_programada: "2026-12-02", chofer_id: "j" }] },
    { pet_name: "Cancelado", precio_total: 5000, tramos: [{ tipo: "busqueda", fecha_programada: dia, estado: "cancelado", chofer_id: "j" }] },
    { pet_name: "Kira", precio_total: 9000, tramos: [{ tipo: "busqueda", fecha_programada: dia }] },
  ];
  const grupos = trasladosPorChofer(viajes, dia);
  assert.deepEqual(grupos.map((g) => [g.chofer, g.total, g.sinPrecio]), [["Jorge", 13000, 1], ["sin chofer asignado", 9000, 0]]);
  assert.equal(lineaTraslados(grupos[0]), "Traslados Jorge: 09hs Frida $7.000 efectivo + 10hs León $6.000 transferencia + 13hs Mily sin precio sin cobrar = $13.000 (1 sin precio)");
});

test("el texto del cierre lleva peluqueras, traslados, efectivo y lo que falta cerrar", () => {
  const texto = textoCierreGrupo({
    titulo: "Cierre martes 1/12",
    peluqueras: [{ nombre: "Meli", corresponde: 52800, entregado: { efectivo: 52500, transferencia: 0, otro: 0 }, saldo: 300 }],
    traslados: [{ chofer: "Jorge", items: [{ hora: "09:00", pet: "Frida", monto: 7000, medio: "efectivo" }], total: 7000, sinPrecio: 0 }],
    efectivo: { servicios: 150000, petshop: 10000, senas: 5000, traslados: 0, total: 165000 },
    entregadoEfectivo: 52500,
    porMedio: [{ name: "Efectivo", total: 155000 }],
    totalServicios: 155000,
    pendientes: ["17:00 Kira"],
  });
  assert.equal(texto, [
    "*Cierre martes 1/12*",
    "",
    "Meli: $52.800 · se le dio $52.500 en efectivo · le falta $300",
    "",
    "Traslados Jorge: 09hs Frida $7.000 efectivo = $7.000",
    "",
    "Efectivo de servicios: $155.000",
    "Efectivo de petshop: $10.000",
    "Pagado en efectivo a peluqueras: $52.500",
    "*Queda en efectivo: $112.500* (antes de retiros)",
    "",
    "Efectivo: $155.000",
    "Total servicios: $155.000",
    "",
    "⚠️ Faltan cerrar: 17:00 Kira",
  ].join("\n"));
});
