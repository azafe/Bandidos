import assert from "node:assert/strict";
import test from "node:test";
import { MODULES, NEW_TENANT_MODULES, isModuleEnabled } from "./modules.js";
import { buildMensajeTurno, buildMensajeCumpleanos } from "../utils/whatsapp.js";

test("isModuleEnabled: sin dato cuenta como prendido", () => {
  assert.equal(isModuleEnabled({ role: "admin" }, "traslados"), true);
  assert.equal(isModuleEnabled({ role: "admin", enabled_modules: {} }, "traslados"), true);
  assert.equal(isModuleEnabled({ role: "admin", enabled_modules: { traslados: false } }, "traslados"), false);
  assert.equal(isModuleEnabled({ role: "super_admin", enabled_modules: { traslados: false } }, "traslados"), true);
});

test("un local nuevo arranca sin Traslados ni Inversores y con el resto prendido", () => {
  assert.equal(NEW_TENANT_MODULES.traslados, false);
  assert.equal(NEW_TENANT_MODULES.inversores, false);
  for (const { id } of MODULES.filter((m) => m.id !== "traslados" && m.id !== "inversores")) {
    assert.equal(NEW_TENANT_MODULES[id], true, id);
  }
});

test("los mensajes de WhatsApp usan el nombre del local", () => {
  const turno = buildMensajeTurno("Ana López", "Coco", 40, "Pelu de Sonia");
  assert.match(turno, /Coco no visita Pelu de Sonia\./);
  assert.doesNotMatch(turno, /Bandidos/);
  const cumple = buildMensajeCumpleanos("Ana", "Coco", 3, "Pelu de Sonia");
  assert.match(cumple, /desde Pelu de Sonia queremos felicitarlos/);
  assert.match(buildMensajeTurno("Ana", "Coco", 40), /no visita la peluquería\./);
});
