import assert from "node:assert/strict";
import test from "node:test";
import { siguientePaso, estadoTramo, resumenTablero, movilSugerido, tramosSinChofer, solicitudDesdeViaje, ordenChofer, etiquetaPrecio, tramosParaGrupo } from "./bandimoviles.js";

const listo = { direccion: "San Martín 100", chofer_id: "jorge", vehiculo_id: "uno" };
const dia = "2026-11-20";

test("cada tramo se completa en dos toques", () => {
  assert.deepEqual(siguientePaso({ tipo: "busqueda", estado: "pendiente" }, "Luna"), { estado: "retirado", label: "Ya tengo a Luna" });
  assert.deepEqual(siguientePaso({ tipo: "busqueda", estado: "en_camino" }, "Luna").estado, "retirado");
  assert.deepEqual(siguientePaso({ tipo: "busqueda", estado: "retirado" }), { estado: "entregado", label: "Llegó al local" });
  assert.deepEqual(siguientePaso({ tipo: "entrega", estado: "pendiente" }, "Toby"), { estado: "retirado", label: "Salí con Toby" });
  assert.equal(siguientePaso({ tipo: "entrega", estado: "retirado" }, "Toby").label, "Entregué a Toby");
  assert.equal(siguientePaso({ tipo: "entrega", estado: "entregado" }), null);
  assert.match(siguientePaso({ tipo: "entrega", estado: "pendiente" }).label, /la mascota/);
});

test("el estado visible avisa lo que falta asignar", () => {
  assert.equal(estadoTramo({ tipo: "busqueda", estado: "pendiente" }).texto, "Sin asignar");
  assert.equal(estadoTramo({ tipo: "busqueda", estado: "pendiente", ...listo }).texto, "Por salir");
  assert.equal(estadoTramo({ tipo: "busqueda", estado: "entregado" }).texto, "En el local");
  assert.equal(estadoTramo({ tipo: "entrega", estado: "entregado" }).texto, "Entregada");
});

test("el resumen cuenta tramos del día, lo sin asignar y lo que falta cobrar", () => {
  const viajes = [
    { tramos: [{ fecha_programada: dia, estado: "entregado", ...listo }, { fecha_programada: dia, estado: "retirado", ...listo }] },
    { tramos: [{ fecha_programada: dia, estado: "pendiente" }, { fecha_programada: "2026-11-21", estado: "pendiente" }] },
  ];
  const porCobrar = [{ precio_total: "8000.00" }, { precio_total: 4500.5 }, { precio_total: null }];
  assert.deepEqual(resumenTablero(viajes, porCobrar, dia), { viajes: 2, tramos: 3, sinAsignar: 1, enCurso: 1, listos: 1, porCobrar: 3, montoPorCobrar: 12500.5, sinPrecio: 1 });
  assert.equal(tramosSinChofer(viajes, dia).length, 1);
});

test("el móvil se sugiere solo cuando no hay dudas", () => {
  const vehiculos = [{ id: "uno", activo: true }, { id: "dos", activo: true }, { id: "viejo", activo: false }];
  const viajes = [{ tramos: [{ chofer_id: "jorge", vehiculo_id: "dos" }, { chofer_id: "cesar", vehiculo_id: "uno" }, { chofer_id: "cesar", vehiculo_id: "dos" }] }];
  assert.equal(movilSugerido("jorge", viajes, vehiculos), "dos");
  assert.equal(movilSugerido("cesar", viajes, vehiculos), null);
  assert.equal(movilSugerido("nuevo", viajes, vehiculos), null);
  assert.equal(movilSugerido("nuevo", viajes, vehiculos.slice(1)), "dos");
  assert.equal(movilSugerido(null, viajes, vehiculos), null);
});

test("cambiar el precio conserva todos los datos de los tramos", () => {
  const viaje = { notas: "Portón verde", tramos: [{ tipo: "busqueda", chofer_id: "j", vehiculo_id: "v", zona_id: "z", direccion: "A", fecha_programada: "2026-11-20T00:00:00.000Z", hora_programada: "09:30:00", estado: "retirado", notas: null }] };
  const body = solicitudDesdeViaje(viaje, { precio: "9000", bonificado: false });
  assert.equal(body.precio_total, 9000);
  assert.deepEqual(body.tramos[0], { tipo: "busqueda", chofer_id: "j", vehiculo_id: "v", zona_id: "z", direccion: "A", fecha_programada: "2026-11-20", hora_programada: "09:30", estado: "retirado", notas: null });
  assert.equal(solicitudDesdeViaje(viaje, { precio: "", bonificado: false }).precio_total, null);
  assert.equal(solicitudDesdeViaje(viaje, { precio: "9000", bonificado: true }).precio_total, 0);
  assert.equal(etiquetaPrecio({ bonificado: true }), "Sin cargo");
  assert.equal(etiquetaPrecio({ precio_total: null }), "Sin precio");
});

test("el chofer ve primero lo que está en curso", () => {
  const items = [
    { id: "hecho", estado: "entregado", hora_programada: "08:00" },
    { id: "tarde", estado: "pendiente", hora_programada: "15:00" },
    { id: "temprano", estado: "pendiente", hora_programada: "09:00" },
    { id: "bordo", estado: "retirado", hora_programada: "11:00" },
    { id: "ruta", estado: "pendiente", hora_programada: "18:00", orden_ruta: 1 },
  ];
  assert.deepEqual(ordenChofer(items).map((t) => t.id), ["bordo", "ruta", "temprano", "tarde", "hecho"]);
});

test("el texto para el grupo agrupa por chofer con datos de la mascota", () => {
  const viajes = [{ pet_name: "Luna", owner_name: "Ana", tramos: [{ tipo: "entrega", fecha_programada: dia, chofer_nombre: "Jorge", hora_programada: "17:00" }, { tipo: "busqueda", fecha_programada: dia, chofer_nombre: "Jorge", hora_programada: "09:00" }] }];
  const rows = tramosParaGrupo(viajes, dia);
  assert.deepEqual(rows.map((t) => t.tipo), ["busqueda", "entrega"]);
  assert.equal(rows[0].pet_name, "Luna");
});

test("las cuentas se dicen en una frase", async () => {
  const { cuentaEnPalabras } = await import("./bandimoviles.js");
  assert.deepEqual(cuentaEnPalabras({ name: "Jorge", saldo_confirmado_pendiente: 6500, saldo_por_confirmar: 0 }), { total: 6500, texto: "Jorge tiene que entregar $6.500 al local", incompleto: false, sinConfirmar: false });
  assert.equal(cuentaEnPalabras({ name: "César", saldo_confirmado_pendiente: -4000, saldo_por_confirmar: 1000.5 }).texto, "El local le debe $2.999,5 a César");
  assert.equal(cuentaEnPalabras({ name: "César", saldo_confirmado_pendiente: -4000, saldo_por_confirmar: 1000.5 }).sinConfirmar, true);
  assert.equal(cuentaEnPalabras({ name: "Ana", saldo_confirmado_pendiente: 0, saldo_por_confirmar: null }).incompleto, true);
  assert.equal(cuentaEnPalabras({ name: "Ana", saldo_confirmado_pendiente: 0, saldo_por_confirmar: null }).texto, "Faltan datos para saber la cuenta de Ana");
  assert.equal(cuentaEnPalabras({ name: "Ana", saldo_confirmado_pendiente: 0, saldo_por_confirmar: 0 }).texto, "Ana está al día");
});

test("un traslado nuevo de la Planilla sale con tramos, horas y chofer", async () => {
  const { tramosNuevos } = await import("./bandimoviles.js");
  const ambos = tramosNuevos({ direccion: " San Martín 1 ", horaBusqueda: "09:00", choferId: "j", vehiculoId: "v" });
  assert.deepEqual(ambos.map((t) => [t.tipo, t.hora_programada, t.chofer_id, t.vehiculo_id, t.direccion]), [["busqueda", "09:00", "j", "v", "San Martín 1"], ["entrega", "", "j", "v", "San Martín 1"]]);
  const solo = tramosNuevos({ tipo: "entrega", direccion: "X", horaEntrega: "17:00" });
  assert.deepEqual(solo.map((t) => [t.tipo, t.hora_programada, t.chofer_id]), [["entrega", "17:00", null]]);
});

test("mensajes de WhatsApp según el momento del viaje", async () => {
  const { mensajesCliente, recordatorioCliente } = await import("./bandimoviles.js");
  const b = mensajesCliente({ tipo: "busqueda", estado: "pendiente", owner_name: "Ana Pérez", pet_name: "Luna" });
  assert.deepEqual(b.map((m) => m.id), ["camino", "llegue"]);
  assert.equal(b[0].texto, "Hola Ana! 🐾 Soy del Bandimóvil, ya vamos en camino a buscar a Luna. Llegamos en unos 15 minutos.");
  assert.deepEqual(mensajesCliente({ tipo: "entrega", estado: "retirado", pet_name: "Toby" }).map((m) => m.id), ["camino", "llegue"]);
  assert.match(mensajesCliente({ tipo: "entrega", estado: "retirado", pet_name: "Toby" })[0].texto, /^Hola! 🐾 Salimos con Toby/);
  assert.deepEqual(mensajesCliente({ tipo: "entrega", estado: "entregado" }), []);
  const viaje = { owner_name: "Ana Pérez", pet_name: "Luna", tramos: [
    { tipo: "busqueda", fecha_programada: "2026-11-29", hora_programada: "09:30:00", direccion: "San Martín 1450", estado: "pendiente" },
    { tipo: "entrega", fecha_programada: "2026-11-29", hora_programada: "13:00:00", direccion: "San Martín 1450", estado: "pendiente" },
  ] };
  assert.equal(recordatorioCliente(viaje, "2026-11-28"), "Hola Ana! 🐾 Te recordamos que mañana domingo pasamos a buscar a Luna a las 09:30 (San Martín 1450) y te llevamos a Luna de vuelta a las 13:00 (San Martín 1450). ¿Nos confirmás? 🚐");
  assert.match(recordatorioCliente({ ...viaje, tramos: [viaje.tramos[0]] }, "2026-11-25"), /que el domingo 29\/11 pasamos a buscar a Luna a las 09:30/);
});
