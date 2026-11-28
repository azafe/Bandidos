import { useState } from "react";
import { plata } from "../../../lib/bandimoviles";
import { todayISO } from "../../../utils/dates";

// Cobro en un toque por pregunta: quién recibió la plata y con qué medio.
// Se propone el chofer de la entrega (el que suele cobrar) y Efectivo.
export default function CobroForm({ viaje, drivers, methods, busy, onSubmit, onCancel }) {
  const activos = drivers.filter((d) => d.status === "active");
  const choferViaje = [...viaje.tramos].reverse().find((t) => t.chofer_id && activos.some((d) => d.id === t.chofer_id))?.chofer_id;
  const efectivo = methods.find((m) => /efectivo/i.test(m.name)) || methods[0];
  const [quien, setQuien] = useState(choferViaje || "local");
  const [medio, setMedio] = useState(efectivo?.id || "");
  const [fecha, setFecha] = useState(todayISO());
  const [otraFecha, setOtraFecha] = useState(false);
  function submit(e) {
    e.preventDefault();
    if (!medio) return;
    onSubmit({ fecha, cobrado_por: quien === "local" ? "local" : "chofer", chofer_id: quien === "local" ? null : quien, payment_method_id: medio });
  }
  return <form className="bh-cobro-form" onSubmit={submit} aria-label={`Cobrar el traslado de ${viaje.pet_name}`}>
    <p><strong>Cobrar {plata(viaje.precio_total)}</strong> por todo el traslado de {viaje.pet_name}.</p>
    <fieldset><legend>¿Quién recibió la plata?</legend><div className="bh-chips">
      <button type="button" className="bh-chip" aria-pressed={quien === "local"} onClick={() => setQuien("local")}>El local</button>
      {activos.map((d) => <button type="button" key={d.id} className="bh-chip" aria-pressed={quien === d.id} onClick={() => setQuien(d.id)}>{d.name}</button>)}
    </div><small>{quien === "local" ? "Entra a la caja del local." : "Queda en la rendición de ese chofer, no en la caja."}</small></fieldset>
    <fieldset><legend>¿Cómo pagó?</legend><div className="bh-chips">
      {methods.map((m) => <button type="button" key={m.id} className="bh-chip" aria-pressed={medio === m.id} onClick={() => setMedio(m.id)}>{m.name}</button>)}
    </div>{!methods.length && <small role="alert">No se pudieron cargar los medios de pago.</small>}</fieldset>
    {otraFecha ? <label className="bh-inline">Fecha del cobro<input type="date" required value={fecha} max={todayISO()} onChange={(e) => setFecha(e.target.value)} /></label>
      : <button type="button" className="bh-link" onClick={() => setOtraFecha(true)}>Se cobró otro día</button>}
    <div className="bh-inline"><button type="submit" className="bh-btn bh-btn--primary" disabled={busy || !medio}>{busy ? "Registrando…" : "Registrar cobro"}</button><button type="button" className="bh-btn" onClick={onCancel}>Cancelar</button></div>
  </form>;
}
