import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../services/apiClient";
import { asignarTramos, getTablero } from "../../services/trasladosApi";
import { copyToClipboard } from "../../services/bookingApi";
import { addDaysISO, todayISO } from "../../utils/dates";
import { NUEVO_TRASLADO } from "../../lib/bandimovilesInicio";
import { textoTrasladosDia } from "../../lib/mensajesGrupo";
import { hhmm, movilSugerido, plata, resumenTablero, tramosDelDia, tramosParaGrupo, tramosSinChofer } from "../../lib/bandimoviles";
import ViajeCard, { CobroEstado, Precio } from "../../components/traslados/v2/ViajeCard";
import CuentasResumen from "../../components/traslados/v2/CuentasResumen";
import "../../styles/bandimoviles-hoy.css";

const VACIO = { viajes: [], por_cobrar: [], historicos_pendientes: 0 };
const fechaCorta = (iso) => { const [, m, d] = String(iso).slice(0, 10).split("-"); return `${Number(d)}/${Number(m)}`; };

export default function BandimovilesHoyPage() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [fecha, setFecha] = useState(todayISO);
  const [data, setData] = useState(VACIO);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [catalogs, setCatalogs] = useState({ drivers: [], vehicles: [], methods: [], loaded: false, error: "" });
  const generation = useRef(0);
  const toastTimer = useRef(null);

  const avisar = useCallback((msg, tipo = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ msg, tipo });
    toastTimer.current = setTimeout(() => setToast(null), tipo === "error" ? 8000 : 3500);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const load = useCallback(async () => {
    const id = ++generation.current;
    setError("");
    try {
      const result = await getTablero(fecha);
      if (id === generation.current) setData(result);
    } catch (err) {
      if (id === generation.current) { setError(err.message || "No se pudo cargar el día."); setData(VACIO); }
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }, [fecha]);
  useEffect(() => { setLoading(true); load(); }, [load]);

  const loadCatalogs = useCallback(() => {
    Promise.all([apiRequest("/v2/employees"), apiRequest("/v2/vehiculos"), apiRequest("/v2/payment-methods")])
      .then(([employees, vehicles, methods]) => setCatalogs({ drivers: employees.filter((e) => e.is_driver), vehicles, methods, loaded: true, error: "" }))
      .catch(() => setCatalogs((c) => ({ ...c, loaded: true, error: "No se pudieron cargar choferes, móviles o medios de pago." })));
  }, []);
  useEffect(() => { loadCatalogs(); }, [loadCatalogs]);

  const run = useCallback(async (action, okMsg) => {
    setBusy(true);
    try {
      await action();
      avisar(okMsg);
    } catch (err) {
      avisar(err.message || "No se pudo guardar. Probá de nuevo.", "error");
    } finally {
      await load();
      setBusy(false);
    }
  }, [avisar, load]);

  const resumen = resumenTablero(data.viajes, data.por_cobrar, fecha);
  const sinChofer = tramosSinChofer(data.viajes, fecha);
  const choferesActivos = catalogs.drivers.filter((d) => d.status === "active");
  const idsHoy = new Set(data.viajes.map((v) => v.id));
  const cobrarOtrosDias = data.por_cobrar.filter((v) => !idsHoy.has(v.id));
  const hoy = fecha === todayISO();
  const fechaLabel = new Date(`${fecha}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });

  const choferesDelDia = useMemo(() => {
    const map = new Map();
    for (const v of data.viajes) for (const t of tramosDelDia(v, fecha)) if (t.chofer_id) map.set(t.chofer_id, t.chofer_nombre || "Chofer");
    return [...map.entries()];
  }, [data.viajes, fecha]);
  const visibles = data.viajes.filter((v) => {
    const tramos = tramosDelDia(v, fecha);
    if (filtro === "todos") return true;
    if (filtro === "sin") return tramos.some((t) => t.estado !== "entregado" && (!t.chofer_id || !t.vehiculo_id || !t.direccion));
    if (filtro === "cobrar") return !v.cobro && !v.bonificado;
    return tramos.some((t) => t.chofer_id === filtro);
  });
  // Primero lo que falta hacer, al final los viajes terminados.
  const ordenados = [...visibles].sort((a, b) => {
    const hecho = (v) => tramosDelDia(v, fecha).every((t) => t.estado === "entregado");
    const hora = (v) => hhmm(tramosDelDia(v, fecha).map((t) => t.hora_programada).filter(Boolean).sort()[0] || v.turno_hora || "99");
    return hecho(a) - hecho(b) || hora(a).localeCompare(hora(b));
  });

  function asignarTodos(choferId, nombre) {
    const ids = sinChofer.map((t) => t.id);
    const sugerido = movilSugerido(choferId, data.viajes, catalogs.vehicles);
    const sinMovil = sinChofer.filter((t) => !t.vehiculo_id).map((t) => t.id);
    run(async () => {
      await asignarTramos(ids, { chofer_id: choferId });
      if (sugerido && sinMovil.length) await asignarTramos(sinMovil, { vehiculo_id: sugerido });
    }, `${ids.length} ${ids.length === 1 ? "tramo asignado" : "tramos asignados"} a ${nombre}.`);
  }
  async function copiar(soloPendientes = false) {
    const ok = await copyToClipboard(textoTrasladosDia(fecha, tramosParaGrupo(data.viajes, fecha), { soloPendientes }));
    avisar(ok ? "Lista copiada. Pegala en el grupo de WhatsApp." : "No se pudo copiar. Probá de nuevo.", ok ? "ok" : "error");
  }
  const hayHechos = data.viajes.some((v) => { const t = tramosDelDia(v, fecha); return t.length > 0 && t.every((x) => x.estado === "entregado"); });
  const cambiarFecha = (iso) => { if (iso) { setFiltro("todos"); setFecha(iso); } };

  return <div className="bh">
    <section className="bh-card bh-head">
      <div className="bh-head__top">
        <div className="bh-nav">
          <button type="button" className="bh-navbtn" aria-label="Día anterior" onClick={() => cambiarFecha(addDaysISO(fecha, -1))}>‹</button>
          <div className="bh-nav__title"><h1>{hoy ? "Hoy" : "Bandimóviles"}</h1><span>{fechaLabel}</span></div>
          <button type="button" className="bh-navbtn" aria-label="Día siguiente" onClick={() => cambiarFecha(addDaysISO(fecha, 1))}>›</button>
          {!hoy && <button type="button" className="bh-btn" onClick={() => cambiarFecha(todayISO())}>Hoy</button>}
          <label className="bh-btn bh-cal">📅<span className="sr-only">Elegir fecha</span><input type="date" value={fecha} onChange={(e) => cambiarFecha(e.target.value)} /></label>
        </div>
        <div className="bh-head__actions">
          <Link className="bh-btn bh-btn--primary" to={NUEVO_TRASLADO}>+ Agendar traslado</Link>
          {data.viajes.length > 0 && <button type="button" className="bh-btn" onClick={() => copiar()}>📋 Copiar para el grupo</button>}
          {hayHechos && <button type="button" className="bh-btn" onClick={() => copiar(true)}>📋 Copiar lo que queda</button>}
        </div>
      </div>
      {!loading && !error && <div className="bh-stats" aria-label="Resumen del día">
        <button type="button" aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}><strong>{resumen.viajes}</strong><span>{resumen.viajes === 1 ? "viaje" : "viajes"}</span></button>
        <button type="button" aria-pressed={filtro === "sin"} className={resumen.sinAsignar ? "is-warn" : ""} onClick={() => setFiltro("sin")}><strong>{resumen.sinAsignar}</strong><span>sin asignar</span></button>
        <div><strong>{resumen.enCurso}</strong><span>en camino</span></div>
        <div><strong>{resumen.listos}<small>/{resumen.tramos}</small></strong><span>tramos listos</span></div>
        <button type="button" aria-pressed={filtro === "cobrar"} className={resumen.porCobrar ? "is-warn" : ""} onClick={() => setFiltro("cobrar")}><strong>{plata(resumen.montoPorCobrar)}</strong><span>por cobrar de viajes hechos{resumen.sinPrecio ? ` · ${resumen.sinPrecio} sin precio` : ""}</span></button>
      </div>}
    </section>

    {toast && <div className={`bh-toast${toast.tipo === "error" ? " is-error" : ""}`} role={toast.tipo === "error" ? "alert" : "status"}>{toast.msg}</div>}
    {catalogs.error && <div className="bh-card bh-aviso" role="alert"><p>{catalogs.error}</p><button type="button" className="bh-btn" onClick={loadCatalogs}>Reintentar</button></div>}
    {admin && catalogs.loaded && !catalogs.error && (!choferesActivos.length || !catalogs.vehicles.some((v) => v.activo)) && <section className="bh-card bh-setup">
      <h2>Para empezar</h2>
      <ol>
        <li className={catalogs.vehicles.some((v) => v.activo) ? "is-done" : ""}>{catalogs.vehicles.some((v) => v.activo) ? "✓ Hay un móvil cargado" : <>Cargá un móvil en <Link to="/traslados/configuracion">Configuración</Link></>}</li>
        <li className={choferesActivos.length ? "is-done" : ""}>{choferesActivos.length ? "✓ Hay choferes" : <>Marcá quién maneja en <Link to="/employees">Equipo</Link> («También realiza traslados»)</>}</li>
        <li>Agendá el turno con traslado desde la <Link to={NUEVO_TRASLADO}>Agenda</Link>. Después asignás todo acá.</li>
      </ol>
    </section>}

    {error ? <div className="bh-card bh-aviso" role="alert"><p>{error}</p><button type="button" className="bh-btn" onClick={() => { setLoading(true); load(); }}>Reintentar</button></div>
      : loading ? <p className="bh-empty" role="status">Cargando el día…</p> : <>
        {sinChofer.length > 0 && choferesActivos.length > 0 && <section className="bh-card bh-quick" aria-label="Asignación rápida">
          <p><strong>{sinChofer.length} {sinChofer.length === 1 ? "tramo sin chofer" : "tramos sin chofer"}.</strong> Asigná todos de una vez:</p>
          <div className="bh-chips">{choferesActivos.map((d) => <button type="button" key={d.id} className="bh-chip bh-chip--big" disabled={busy} onClick={() => asignarTodos(d.id, d.name)}>Todos a {d.name}</button>)}</div>
          <small>O elegí chofer y móvil en cada tarjeta. Si el chofer ya usa un móvil hoy, se completa solo.</small>
        </section>}

        {choferesDelDia.length > 1 && <nav className="bh-filtros" aria-label="Ver por chofer">
          <button type="button" aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos</button>
          {choferesDelDia.map(([id, name]) => <button type="button" key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{name}</button>)}
        </nav>}

        {!data.viajes.length ? <div className="bh-card bh-empty"><span aria-hidden="true">🚐</span><h2>No hay traslados {hoy ? "hoy" : "este día"}</h2><p>Agendá un turno con traslado y aparece acá para asignar chofer, seguir el viaje y cobrarlo.</p><Link className="bh-btn bh-btn--primary" to={NUEVO_TRASLADO}>+ Agendar traslado</Link></div>
          : !ordenados.length ? <div className="bh-card bh-empty"><h2>Nada en este filtro</h2><button type="button" className="bh-btn" onClick={() => setFiltro("todos")}>Ver todos</button></div>
            : <div className="bh-list">{ordenados.map((v) => <ViajeCard key={v.id} viaje={v} fecha={fecha} catalogs={catalogs} viajes={data.viajes} busy={busy} run={run} />)}</div>}

        {cobrarOtrosDias.length > 0 && (filtro === "todos" || filtro === "cobrar") && <section className="bh-card bh-pendientes" aria-label="Por cobrar de otros días">
          <h2>Por cobrar de otros días</h2>
          <ul>{cobrarOtrosDias.map((v) => <li key={v.id}>
            <div><strong>{v.pet_name}</strong><span>{fechaCorta(v.turno_fecha)} · {v.owner_name || "sin dueño"}</span></div>
            {v.precio_total == null ? <Precio viaje={v} busy={busy} run={run} /> : <CobroEstado viaje={v} catalogs={catalogs} busy={busy} run={run} compacto />}
          </li>)}</ul>
        </section>}

        {admin && hoy && <CuentasResumen />}

        {data.historicos_pendientes > 0 && admin && <p className="bh-muted">Hay {data.historicos_pendientes} turnos con traslado del formato anterior este día. Se revisan en <Link to="/traslados/dia">Rutas</Link> → Registros anteriores.</p>}
      </>}
  </div>;
}
