import { useState } from "react";
import { Link } from "react-router-dom";
import { mapsLink } from "../../../lib/booking/format";
import { whatsAppLink } from "../../../utils/whatsapp";
import { todayISO } from "../../../utils/dates";
import { NOMBRE_TRAMO, mensajesCliente, recordatorioCliente, estadoTramo, etiquetaPrecio, faltantes, hhmm, movilSugerido, necesitaCobro, plata, siguientePaso, solicitudDesdeViaje, tramosDelDia, viajeTerminado } from "../../../lib/bandimoviles";
import { asignarTramos, avanzarTramo, editarTramo, registrarCobroTraslado, saveTrasladoSolicitud } from "../../../services/trasladosApi";
import CobroForm from "./CobroForm";

const MONTOS = [5000, 8000, 10000, 15000];
const fechaCorta = (iso) => { const [, m, d] = String(iso).slice(0, 10).split("-"); return `${Number(d)}/${Number(m)}`; };

function Selects({ tramo, catalogs, onChofer, onMovil, disabled }) {
  const drivers = catalogs.drivers.filter((d) => d.status === "active" || d.id === tramo.chofer_id);
  const vehicles = catalogs.vehicles.filter((v) => v.activo || v.id === tramo.vehiculo_id);
  return <div className="bh-selects">
    <label><span className="sr-only">Chofer</span><select aria-label={`Chofer para ${NOMBRE_TRAMO[tramo.tipo].toLowerCase()}`} value={tramo.chofer_id || ""} disabled={disabled} onChange={(e) => onChofer(e.target.value || null)} className={tramo.chofer_id ? "" : "is-missing"}>
      <option value="">¿Quién maneja?</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
    <label><span className="sr-only">Móvil</span><select aria-label={`Móvil para ${NOMBRE_TRAMO[tramo.tipo].toLowerCase()}`} value={tramo.vehiculo_id || ""} disabled={disabled} onChange={(e) => onMovil(e.target.value || null)} className={tramo.vehiculo_id ? "" : "is-missing"}>
      <option value="">¿Qué móvil?</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></label>
  </div>;
}

function EditarTramo({ tramo, catalogs, onCancel, onSave }) {
  const [f, setF] = useState({ hora: hhmm(tramo.hora_programada), direccion: tramo.direccion || "", fecha: String(tramo.fecha_programada).slice(0, 10), chofer: tramo.chofer_id || "", movil: tramo.vehiculo_id || "" });
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));
  function submit(e) {
    e.preventDefault();
    const cambios = {};
    if (f.hora !== hhmm(tramo.hora_programada)) cambios.hora_programada = f.hora || null;
    if (f.direccion.trim() !== (tramo.direccion || "")) cambios.direccion = f.direccion.trim() || null;
    if (f.fecha && f.fecha !== String(tramo.fecha_programada).slice(0, 10)) cambios.fecha_programada = f.fecha;
    if ((f.chofer || null) !== (tramo.chofer_id || null)) cambios.chofer_id = f.chofer || null;
    if ((f.movil || null) !== (tramo.vehiculo_id || null)) cambios.vehiculo_id = f.movil || null;
    if (!Object.keys(cambios).length) return onCancel();
    onSave(cambios);
  }
  return <form className="bh-edit" onSubmit={submit}>
    <label>Hora<input type="time" value={f.hora} onChange={(e) => set({ hora: e.target.value })} /></label>
    <label>Día<input type="date" required value={f.fecha} onChange={(e) => set({ fecha: e.target.value })} /></label>
    <label className="bh-edit__wide">Dirección<input value={f.direccion} onChange={(e) => set({ direccion: e.target.value })} placeholder="Calle y número" autoComplete="street-address" /></label>
    <label>Chofer<select value={f.chofer} onChange={(e) => set({ chofer: e.target.value })}><option value="">Sin asignar</option>{catalogs.drivers.filter((d) => d.status === "active" || d.id === tramo.chofer_id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
    <label>Móvil<select value={f.movil} onChange={(e) => set({ movil: e.target.value })}><option value="">Sin asignar</option>{catalogs.vehicles.filter((v) => v.activo || v.id === tramo.vehiculo_id).map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></label>
    <div className="bh-edit__actions"><button type="submit" className="bh-btn bh-btn--primary">Guardar</button><button type="button" className="bh-btn" onClick={onCancel}>Cancelar</button></div>
  </form>;
}

function TramoRow({ viaje, tramo, fecha, catalogs, viajes, busy, run }) {
  const [editando, setEditando] = useState(false);
  const estado = estadoTramo(tramo);
  const paso = siguientePaso(tramo, viaje.pet_name);
  const falta = faltantes(tramo);
  const terminado = tramo.estado === "entregado";
  const maps = mapsLink(tramo.direccion?.trim());
  const mensaje = mensajesCliente({ ...tramo, owner_name: viaje.owner_name, pet_name: viaje.pet_name })[0];
  const wa = mensaje && whatsAppLink(viaje.owner_phone, mensaje.texto);
  const otroDia = String(tramo.fecha_programada).slice(0, 10) !== fecha;

  function asignarChofer(choferId) {
    // Si el otro tramo del viaje tampoco tiene chofer, se asigna a los dos: es lo habitual.
    const companeros = viaje.tramos.filter((t) => t.id !== tramo.id && !t.chofer_id && t.estado !== "entregado");
    const ids = [tramo.id, ...companeros.map((t) => t.id)];
    const sugerido = movilSugerido(choferId, viajes, catalogs.vehicles);
    const sinMovil = ids.filter((id) => !viaje.tramos.find((t) => t.id === id)?.vehiculo_id);
    const nombre = catalogs.drivers.find((d) => d.id === choferId)?.name || "chofer";
    run(async () => {
      await asignarTramos(ids, { chofer_id: choferId });
      if (choferId && sugerido && sinMovil.length) await asignarTramos(sinMovil, { vehiculo_id: sugerido });
    }, choferId ? `${viaje.pet_name}: ${ids.length > 1 ? "ida y vuelta" : NOMBRE_TRAMO[tramo.tipo].toLowerCase()} con ${nombre}.` : "Chofer quitado.");
  }
  function asignarMovil(vehiculoId) {
    const companeros = viaje.tramos.filter((t) => t.id !== tramo.id && !t.vehiculo_id && t.chofer_id === tramo.chofer_id && t.estado !== "entregado");
    run(() => asignarTramos([tramo.id, ...companeros.map((t) => t.id)], { vehiculo_id: vehiculoId }), "Móvil asignado.");
  }

  return <li className={`bh-tramo bh-tramo--${estado.tono || "base"}`}>
    <div className="bh-tramo__top">
      <span className={`bh-kind bh-kind--${tramo.tipo}`}>{tramo.tipo === "busqueda" ? "🏠→✂️" : "✂️→🏠"} {NOMBRE_TRAMO[tramo.tipo]}</span>
      <button type="button" className="bh-hora" disabled={busy || terminado} onClick={() => setEditando(true)} aria-label={`Cambiar hora de ${NOMBRE_TRAMO[tramo.tipo].toLowerCase()}`}>{hhmm(tramo.hora_programada) || "Sin hora"}{otroDia ? ` · ${fechaCorta(tramo.fecha_programada)}` : ""}</button>
      <span className={`bh-pill bh-pill--${estado.tono || "base"}`}>{estado.texto}</span>
    </div>
    {editando ? <EditarTramo tramo={tramo} catalogs={catalogs} onCancel={() => setEditando(false)} onSave={(cambios) => run(async () => { await editarTramo(tramo.id, cambios); setEditando(false); }, "Cambios guardados.")} />
      : <>
        <p className="bh-dir">{maps ? <a href={maps} target="_blank" rel="noopener noreferrer">{tramo.direccion}</a> : <button type="button" className="bh-link bh-link--warn" disabled={busy} onClick={() => setEditando(true)}>Falta la dirección · cargar</button>}</p>
        {terminado ? <p className="bh-asig">{tramo.chofer_nombre || "Sin chofer"} · {tramo.vehiculo_nombre || "Sin móvil"}</p>
          : <Selects tramo={tramo} catalogs={catalogs} disabled={busy} onChofer={asignarChofer} onMovil={asignarMovil} />}
        {!terminado && <div className="bh-tramo__actions">
          {paso && <button type="button" className="bh-btn bh-btn--primary" disabled={busy || falta.length > 0} title={falta.length ? `Falta ${falta.join(", ")}` : undefined} onClick={() => run(() => avanzarTramo(tramo.id, tramo.estado, paso.estado), `${viaje.pet_name}: ${paso.estado === "entregado" ? "listo" : "a bordo"}.`)}>{paso.label}</button>}
          {wa && <a className="bh-btn" href={wa} target="_blank" rel="noopener noreferrer" title={mensaje.texto}>💬 {mensaje.label}</a>}
          <button type="button" className="bh-btn bh-btn--ghost" disabled={busy} onClick={() => setEditando(true)}>Editar</button>
        </div>}
      </>}
  </li>;
}

export function Precio({ viaje, busy, run }) {
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState(viaje.precio_total == null ? "" : String(Math.round(Number(viaje.precio_total))));
  if (!abierto) return <button type="button" className={`bh-precio${viaje.precio_total == null && !viaje.bonificado ? " is-missing" : ""}`} disabled={busy || !!viaje.cobro} onClick={() => setAbierto(true)} title={viaje.cobro ? "Ya está cobrado" : "Cambiar precio"}>{etiquetaPrecio(viaje)}</button>;
  const guardar = (valor, bonificado = false) => run(async () => {
    await saveTrasladoSolicitud(viaje.id, solicitudDesdeViaje(viaje, { precio: valor, bonificado }));
    setAbierto(false);
  }, bonificado ? "Traslado sin cargo." : "Precio guardado.");
  return <div className="bh-precio-form" role="group" aria-label="Precio del traslado">
    <div className="bh-chips">{MONTOS.map((m) => <button type="button" key={m} className="bh-chip" disabled={busy} onClick={() => guardar(m)}>{plata(m)}</button>)}</div>
    <form onSubmit={(e) => { e.preventDefault(); if (Number(monto) > 0) guardar(Number(monto)); }} className="bh-inline">
      <label><span className="sr-only">Otro precio</span><input inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value.replace(/\D/g, ""))} placeholder="Otro $" /></label>
      <button type="submit" className="bh-btn bh-btn--primary" disabled={busy || !(Number(monto) > 0)}>Guardar</button>
      <button type="button" className="bh-btn" disabled={busy} onClick={() => guardar(0, true)}>Sin cargo</button>
      <button type="button" className="bh-btn bh-btn--ghost" onClick={() => setAbierto(false)}>Cancelar</button>
    </form>
  </div>;
}

export function CobroEstado({ viaje, catalogs, busy, run, compacto = false }) {
  const [cobrando, setCobrando] = useState(false);
  if (viaje.cobro) return <p className="bh-cobro bh-cobro--ok">✓ Cobrado {plata(viaje.cobro.monto)} · {viaje.cobro.cobrado_por === "local" ? "el local" : viaje.cobro.chofer_nombre || "chofer"}{viaje.cobro.medio ? ` · ${viaje.cobro.medio}` : ""}</p>;
  if (!necesitaCobro(viaje)) return compacto ? null : <p className="bh-cobro">Sin cargo: no hay nada para cobrar.</p>;
  if (viaje.precio_total == null) return <p className="bh-cobro bh-cobro--warn">Cargá el precio para poder cobrarlo.</p>;
  if (cobrando) return <CobroForm viaje={viaje} drivers={catalogs.drivers} methods={catalogs.methods} busy={busy} onCancel={() => setCobrando(false)}
    onSubmit={(body) => run(async () => { await registrarCobroTraslado(viaje.id, body); setCobrando(false); }, `Cobro de ${viaje.pet_name} registrado.`)} />;
  return <div className="bh-cobro bh-cobro--pending"><span>{viajeTerminado(viaje) ? "Viaje terminado, falta cobrar" : "Falta cobrar"}</span><button type="button" className="bh-btn bh-btn--primary" disabled={busy} onClick={() => setCobrando(true)}>Cobrar {plata(viaje.precio_total)}</button></div>;
}

export default function ViajeCard({ viaje, fecha, catalogs, viajes, busy, run }) {
  const tramos = tramosDelDia(viaje, fecha);
  const otros = viaje.tramos.filter((t) => !tramos.includes(t));
  return <article className={`bh-viaje${viajeTerminado(viaje) ? " is-done" : ""}`} aria-label={`Traslado de ${viaje.pet_name}`}>
    <header className="bh-viaje__head">
      <div>
        <h3>{viaje.pet_name || "Mascota sin nombre"}</h3>
        <p>{viaje.owner_name || "Dueño sin registrar"}{viaje.owner_phone ? <> · <a href={`tel:${viaje.owner_phone}`}>{viaje.owner_phone}</a></> : " · sin teléfono"}</p>
        <p className="bh-muted">Turno {fechaCorta(viaje.turno_fecha)} {hhmm(viaje.turno_hora)} · <Link to={`/agenda?date=${String(viaje.turno_fecha).slice(0, 10)}&turno=${viaje.turno_id}`}>ver turno</Link></p>
      </div>
      <Precio viaje={viaje} busy={busy} run={run} />
    </header>
    {fecha > todayISO() && (() => { const link = whatsAppLink(viaje.owner_phone, recordatorioCliente(viaje, todayISO())); return link && <a className="bh-btn bh-recordar" href={link} target="_blank" rel="noopener noreferrer">💬 Recordar al cliente</a>; })()}
    {viaje.notas && <p className="bh-nota">{viaje.notas}</p>}
    <ul className="bh-tramos">{tramos.map((t) => <TramoRow key={t.id} viaje={viaje} tramo={t} fecha={fecha} catalogs={catalogs} viajes={viajes} busy={busy} run={run} />)}</ul>
    {otros.map((t) => <p key={t.id} className="bh-muted bh-otro">{NOMBRE_TRAMO[t.tipo]} el {fechaCorta(t.fecha_programada)}{t.hora_programada ? ` a las ${hhmm(t.hora_programada)}` : ""} · {estadoTramo(t).texto}</p>)}
    <CobroEstado viaje={viaje} catalogs={catalogs} busy={busy} run={run} />
  </article>;
}
