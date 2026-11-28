import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { avanzarTramo, getHojaDeRuta } from "../../services/trasladosApi";
import { mapsLink } from "../../lib/booking/format";
import { bandimovilWhatsAppLink } from "../../utils/whatsapp";
import { addDaysISO, todayISO } from "../../utils/dates";
import { NOMBRE_TRAMO, estadoTramo, faltantes, hhmm, ordenChofer, siguientePaso } from "../../lib/bandimoviles";
import "../../styles/bandimoviles-hoy.css";

function Parada({ tramo, ahora, busy, onAvanzar }) {
  const paso = siguientePaso(tramo, tramo.pet_name);
  const estado = estadoTramo(tramo);
  const falta = faltantes(tramo);
  const maps = mapsLink(tramo.direccion?.trim());
  const wa = bandimovilWhatsAppLink(tramo.owner_phone, tramo.owner_name, tramo.pet_name, tramo.tipo);
  return <article className={`bhc-parada${ahora ? " is-ahora" : ""}`} aria-label={`${NOMBRE_TRAMO[tramo.tipo]} a ${tramo.pet_name || "mascota"}`}>
    <div className="bhc-parada__top">
      <span className={`bh-kind bh-kind--${tramo.tipo}`}>{tramo.tipo === "busqueda" ? "🏠→✂️ Buscar" : "✂️→🏠 Llevar a casa"}</span>
      <strong>{hhmm(tramo.hora_programada) || "Sin hora"}</strong>
      <span className={`bh-pill bh-pill--${estado.tono || "base"}`}>{estado.texto === "Sin asignar" ? "Faltan datos" : estado.texto}</span>
    </div>
    <h2>{tramo.pet_name || "Mascota sin nombre"}</h2>
    <p className="bhc-dir">{tramo.direccion || "Sin dirección cargada"}</p>
    <p className="bhc-dueno">{tramo.owner_name || "Dueño sin registrar"}{tramo.owner_phone ? ` · ${tramo.owner_phone}` : ""}</p>
    {tramo.notas && <p className="bh-nota">{tramo.notas}</p>}
    <div className="bhc-acciones">
      {maps ? <a className="bh-btn" href={maps} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">🗺️</span>Maps</a> : <span className="bh-btn" aria-disabled="true"><span aria-hidden="true">🗺️</span>Sin dirección</span>}
      {wa ? <a className="bh-btn" href={wa} target="_blank" rel="noopener noreferrer"><span aria-hidden="true">💬</span>Avisar</a> : <span className="bh-btn" aria-disabled="true"><span aria-hidden="true">💬</span>Sin celular</span>}
      {tramo.owner_phone ? <a className="bh-btn" href={`tel:${tramo.owner_phone}`}><span aria-hidden="true">📞</span>Llamar</a> : <span className="bh-btn" aria-disabled="true"><span aria-hidden="true">📞</span>Sin teléfono</span>}
    </div>
    {falta.length > 0 ? <p className="bhc-falta">Falta {falta.join(", ")}. Pedile al local que lo complete.</p>
      : paso && <button type="button" className="bh-btn bh-btn--primary bhc-grande" disabled={busy} onClick={() => onAvanzar(tramo, paso)}>{paso.label}</button>}
  </article>;
}

export default function MisTrasladosPage() {
  const { user } = useAuth();
  const [fecha, setFecha] = useState(todayISO);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const generation = useRef(0);
  const timer = useRef(null);

  const load = useCallback(async () => {
    const id = ++generation.current;
    setError("");
    try {
      const result = await getHojaDeRuta({ fecha });
      if (id === generation.current) setItems(result.items || []);
    } catch (err) {
      if (id === generation.current) { setItems([]); setError(err.message || "No se pudieron cargar tus traslados."); }
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }, [fecha]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  // El local puede asignar o cambiar viajes mientras el chofer está en la calle.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", refresh);
    const interval = setInterval(refresh, 60000);
    return () => { document.removeEventListener("visibilitychange", refresh); clearInterval(interval); };
  }, [load]);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function avanzar(tramo, paso) {
    setBusy(true);
    clearTimeout(timer.current);
    try {
      await avanzarTramo(tramo.id, tramo.estado, paso.estado);
      setToast({ msg: paso.estado === "entregado" ? `✓ ${tramo.pet_name || "Mascota"}: listo.` : `${tramo.pet_name || "Mascota"} a bordo.` });
    } catch (err) {
      setToast({ msg: err.message || "No se pudo guardar. Probá de nuevo.", error: true });
    } finally {
      await load();
      setBusy(false);
      timer.current = setTimeout(() => setToast(null), 4000);
    }
  }

  const activos = ordenChofer(items.filter((t) => t.estado !== "cancelado"));
  const pendientes = activos.filter((t) => t.estado !== "entregado");
  const hechos = activos.filter((t) => t.estado === "entregado");
  const [ahora, ...despues] = pendientes;
  const hoy = fecha === todayISO();
  const manana = fecha === addDaysISO(todayISO(), 1);
  const fechaLabel = new Date(`${fecha}T12:00:00`).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });

  if (user?.chofer_activo === false) return <div className="bhc"><div className="bh-card bh-empty"><h2>Tu acceso de chofer está inactivo</h2><p>Hablá con el administrador del local.</p></div></div>;

  return <div className="bhc">
    <section className="bh-card bh-head">
      <div className="bh-nav">
        <div className="bh-nav__title"><h1>Mis traslados</h1><span>{fechaLabel}</span></div>
      </div>
      <div className="bhc-dias">
        <button type="button" className={`bh-btn${hoy ? " bh-btn--primary" : ""}`} onClick={() => setFecha(todayISO())}>Hoy</button>
        <button type="button" className={`bh-btn${manana ? " bh-btn--primary" : ""}`} onClick={() => setFecha(addDaysISO(todayISO(), 1))}>Mañana</button>
        <button type="button" className="bh-btn" onClick={() => { setLoading(true); load(); }} disabled={loading}>↻</button>
      </div>
      {!loading && !error && activos.length > 0 && <div className="bhc-progress"><strong>{hechos.length} de {activos.length} listos</strong><progress value={hechos.length} max={activos.length} aria-label="Paradas listas" /></div>}
    </section>
    {toast && <div className={`bh-toast${toast.error ? " is-error" : ""}`} role={toast.error ? "alert" : "status"}>{toast.msg}</div>}
    {error ? <div className="bh-card bh-aviso" role="alert"><p>{error}</p><button type="button" className="bh-btn" onClick={() => { setLoading(true); load(); }}>Reintentar</button></div>
      : loading ? <p className="bh-empty" role="status">Cargando…</p>
        : !activos.length ? <div className="bh-card bh-empty"><span aria-hidden="true">🐾</span><h2>No tenés traslados {hoy ? "hoy" : manana ? "mañana" : "este día"}</h2><p>Cuando te asignen uno, aparece acá.</p></div>
          : <>
            {ahora ? <><p className="bhc-label">Ahora</p><Parada tramo={ahora} ahora busy={busy} onAvanzar={avanzar} /></>
              : <div className="bh-card bh-empty"><span aria-hidden="true">🎉</span><h2>¡Terminaste el recorrido!</h2></div>}
            {despues.length > 0 && <><p className="bhc-label">Después</p>{despues.map((t) => <Parada key={t.id} tramo={t} busy={busy} onAvanzar={avanzar} />)}</>}
            {hechos.length > 0 && <details className="bhc-hechas"><summary>Listos ({hechos.length})</summary><ul>{hechos.map((t) => <li key={t.id}>✓ {hhmm(t.hora_programada) || "—"} · {NOMBRE_TRAMO[t.tipo]} · {t.pet_name}</li>)}</ul></details>}
          </>}
  </div>;
}
