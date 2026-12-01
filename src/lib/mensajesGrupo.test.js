import assert from "node:assert/strict";
import test from "node:test";
import { etiquetaDiaGrupo, horaGrupo, textoHorariosLibres, textoTrasladosDia, viajesParaGrupo } from "./mensajesGrupo.js";

test("las etiquetas de día marcan hoy y mañana", () => {
  assert.equal(etiquetaDiaGrupo("2026-11-13", "2026-11-13"), "Hoy viernes 13/11");
  assert.equal(etiquetaDiaGrupo("2026-11-14", "2026-11-13"), "Mañana sábado 14/11");
  assert.equal(etiquetaDiaGrupo("2026-12-01", "2026-11-30"), "Mañana martes 1/12");
  assert.equal(etiquetaDiaGrupo("2026-11-18"), "miércoles 18/11");
});

test("las horas salen como las escribe recepción", () => {
  assert.equal(horaGrupo("09:00:00"), "09hs");
  assert.equal(horaGrupo("9:30"), "09:30hs");
  assert.equal(horaGrupo(null), "");
});

test("los traslados van un bloque por mascota, agrupados por chofer y sin cancelados", () => {
  const jorge = { chofer_id: "j", vehiculo_id: "m", chofer_nombre: "Jorge", vehiculo_nombre: "Kangoo" };
  const texto = textoTrasladosDia("2026-11-12", [
    // Coco: buscar y llevar, ya está en el local. El turno es a las 9 y el tramo no tiene hora.
    { ...jorge, solicitud_id: 1, turno_hora: "09:00:00", tipo: "busqueda", estado: "entregado", direccion: "Catamarca 1121", owner_name: "Graciela", owner_phone: "381 555-5095", pet_name: "Coco", precio_total: "7000.00" },
    { ...jorge, solicitud_id: 1, turno_hora: "09:00:00", tipo: "entrega", estado: "pendiente", hora_programada: "13:00:00", direccion: "Catamarca 1121", owner_name: "Graciela", owner_phone: "381 555-5095", pet_name: "Coco", precio_total: "7000.00" },
    // Bambam: solo la devolución, sin dirección ni precio.
    { ...jorge, solicitud_id: 2, tipo: "entrega", estado: "pendiente", hora_programada: "12:30:00", direccion: "", pet_name: "Bambam", notas: "tira mordiscón" },
    { ...jorge, solicitud_id: 3, tipo: "busqueda", estado: "cancelado", pet_name: "Olivia" },
    { solicitud_id: 4, turno_hora: "14:00", tipo: "busqueda", estado: "pendiente", pet_name: "Jazmín", direccion: "Pasaje Pío", bonificado: true, viaje_notas: "caniche, nuevo" },
  ]);
  assert.equal(texto, [
    "*TRASLADOS JUEVES 12/11*",
    "",
    "🚗 *Jorge* · Kangoo",
    "",
    "*Turno: 09hs* · buscar y llevar a casa 13hs · ✅ ya en el local",
    "Dirección: Catamarca 1121 · $7.000",
    "Dueño: Graciela · 381 555-5095",
    "Bandido: COCO",
    "",
    "*Turno: 12:30hs* · devolver a su casa",
    "Dirección: ⚠️ falta cargar · ⚠️ falta precio",
    "Dueño: Sin registrar",
    "Bandido: BAMBAM",
    "Nota: tira mordiscón",
    "",
    "🚗 *Sin chofer asignado*",
    "",
    "*Turno: 14hs* · solo buscar",
    "Dirección: Pasaje Pío · sin cargo",
    "Dueño: Sin registrar",
    "Bandido: JAZMÍN",
    "Nota: caniche, nuevo",
  ].join("\n"));
});

test("sin hora del turno usa la del tramo y avisa si busca uno y lleva otro", () => {
  const texto = textoTrasladosDia("2026-11-12", [
    { solicitud_id: 9, tipo: "busqueda", estado: "pendiente", hora_programada: "10:30", chofer_id: "j", chofer_nombre: "Jorge", direccion: "Salta 790", pet_name: "Rufus", precio_total: 6000, cobro: { monto: 6000, medio: "Efectivo" } },
    { solicitud_id: 9, tipo: "entrega", estado: "pendiente", chofer_id: "c", chofer_nombre: "César", direccion: "Salta 850", pet_name: "Rufus", precio_total: 6000, cobro: { monto: 6000, medio: "Efectivo" } },
  ]);
  assert.match(texto, /\*Turno: 10:30hs\* · buscar y llevar a casa\nDirección: Salta 790 · \$6\.000 \(cobrado efectivo\)\nDevolver en: Salta 850\n/);
  assert.match(texto, /Busca: Jorge · Lleva: César/);
  assert.doesNotMatch(texto, /sin horario/);
});

test("lo que queda deja afuera los viajes terminados", () => {
  const tramos = [
    { solicitud_id: 1, tipo: "busqueda", estado: "entregado", pet_name: "Tina", turno_hora: "11:30" },
    { solicitud_id: 1, tipo: "entrega", estado: "entregado", pet_name: "Tina" },
    { solicitud_id: 2, tipo: "busqueda", estado: "pendiente", pet_name: "Gordo", turno_hora: "13:30" },
  ];
  const queda = textoTrasladosDia("2026-11-16", tramos, { soloPendientes: true });
  assert.match(queda, /^\*TRASLADOS QUE QUEDAN LUNES 16\/11\*/);
  assert.match(queda, /GORDO/);
  assert.doesNotMatch(queda, /TINA/);
  assert.match(textoTrasladosDia("2026-11-16", tramos), /TINA/);
  assert.match(textoTrasladosDia("2026-11-16", tramos.slice(0, 2), { soloPendientes: true }), /Ya se hicieron todos/);
});

test("sin datos del viaje, los tramos de la misma mascota se juntan igual", () => {
  const viajes = viajesParaGrupo([
    { id: 1, tipo: "busqueda", pet_name: "Luna", owner_phone: "381" },
    { id: 2, tipo: "entrega", pet_name: "luna ", owner_phone: "381" },
    { id: 3, tipo: "busqueda", pet_name: "Luna", owner_phone: "999" },
  ]);
  assert.equal(viajes.length, 2);
});

test("un día sin traslados lo dice", () => {
  assert.equal(textoTrasladosDia("2026-11-15", [{ estado: "cancelado" }]), "*TRASLADOS DOMINGO 15/11*\n\nNo hay traslados agendados.");
});

test("los horarios libres listan cada día, distinguen cerrado de completo y suman el link", () => {
  const texto = textoHorariosLibres([
    { date: "2026-11-12", status: "open", slots: ["09:00", "10:00", "12:30", "15:00"] },
    { date: "2026-11-13", status: "full", slots: [] },
    { date: "2026-11-15", status: "closed", slots: [] },
  ], { hoyISO: "2026-11-12", servicio: "Baño y corte", link: "https://bandidos.app/reservar/bandidos" });
  assert.equal(texto, [
    "*Horarios libres* · Baño y corte",
    "",
    "*Hoy jueves 12/11:* 09:00 · 10:00 · 12:30 · 15:00",
    "*Mañana viernes 13/11:* Sin lugar",
    "*Domingo 15/11:* Cerrado",
    "",
    "Reservá acá 👉 https://bandidos.app/reservar/bandidos",
  ].join("\n"));
  assert.match(textoHorariosLibres([]), /No hay días disponibles/);
});
