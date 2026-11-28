import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { avanzarTramo, cobrarComoChofer, getHojaDeRuta } from "../../services/trasladosApi";
import { mapsLink } from "../../lib/booking/format";
import { whatsAppLink } from "../../utils/whatsapp";
import { getSubscriptionStatus, subscribeToPush } from "../../services/pushNotifications";
import { addDaysISO, todayISO } from "../../utils/dates";
import { NOMBRE_TRAMO, estadoTramo, faltantes, hhmm, mensajesCliente, ordenChofer, plata, siguientePaso } from "../../lib/bandimoviles";
import "../../styles/bandimoviles-hoy.css";

// El chofer registra lo que le pagaron. Queda a su nombre, fuera de la caja del local.
function Cobro({ tramo, medios, busy, onCobrar }) {
  const [abierto, setAbierto] = useState(false);
  const efectivo = medios.find((m) => /efectivo/i.test(m.name)) || medios[0];
  const [medio, setMedio] = useState(efectivo?.id || "");
  if (tramo.bonificado) return null;
  if (tramo.cobrado) return <p className="bh-cobro bh-cobro--ok">✓ Traslado cobrado</p>;
  if (tramo.precio == null) return <p className="bh-cobro bh-cobro--warn">Precio sin cargar: si te pagan, avisá al local.</p>;
  if (!abierto) return <button type="button" className="bh-btn bhc-cobrar" disabled={busy} onClick={() => setAbierto(true)}>💵 Me pagaron {plata(tramo.precio)}</button>;
  return <div className="bh-cobro-form" role="group" aria-label="Registrar lo que te pagaron">
    <p><strong>¿Cómo te pagaron {plata(tramo.precio)}?</strong></p>
    <div className="bh-chips">{medios.map((m) => <button type="button" key={m.id} className="bh-chip bh-chip--big" aria-pressed={medio === m.id} onClick={() => setMedio(m.id)}>{m.name}</button>)}</div>
    <small>Queda a tu nombre: esa plata la rendís al local.</small>
    <div className="bh-inline"><button type="button" className="bh-btn bh-btn--primary" disabled={busy || !medio} onClick={() => onCobrar(tramo, medio)}>Registrar cobro</button><button type="button" className="bh-btn" onClick={() => setAbierto(false)}>Cancelar</button></div>
  </div>;
}

// Mensajes listos para el cliente según el momento. «Voy en camino» en una
// búsqueda también marca el tramo «en camino» para que el local lo vea.
function AvisoCliente({ tramo, onEnCamino }) {
  const [abierto, setAbierto] = useState(false);
  const mensajes = mensajesCliente(tramo).map((m) => ({ ...m, link: whatsAppLink(tramo.owner_phone, m.texto) })).filter((m) => m.link);
  if (!mensajes.length) return <span className="bh-btn" aria-disabled="true"><span aria-hidden="true">💬</span>{tramo.owner_phone ? "Sin aviso" : "Sin celular"}</span>;
  return <div className="bhc-aviso">
    <button type="button" className="bh-btn" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}><span aria-hidden="true">💬</span>Avisar</button>
    {abierto && <div className="bhc-aviso__menu" role="menu">{mensajes.map((m) => <a key={m.id} role="menuitem" className="bh-btn" href={m.link} target="_blank" rel="noopener noreferrer"
      onClick={() => { setAbierto(false); if (m.id === "camino" && tramo.tipo === "busqueda" && tramo.estado === "pendiente") onEnCamino(tramo); }}>{m.label}</a>)}</div>}
  </div>;
}

function AvisosPush() {
  const soportado = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
  const [estado, setEstado] = useState(soportado ? "cargando" : "no");
  useEffect(() => {
    if (!soportado) return;
    let vivo = true;
    getSubscriptionStatus().then((ok) => vivo && setEstado(ok ? "activo" : "inactivo")).catch(() => vivo && setEstado("inactivo"));
    return () => { vivo = false; };
  }, [soportado]);
  if (estado !== "inactivo" && estado !== "error" && estado !== "activando") return null;
  async function activar() {
    setEstado("activando");
    try { await subscribeToPush(); setEstado("activo"); } catch { setEstado("error"); }
  }
  return <div className="bh-card bhc-push">
    <p><strong>🔔 Activá los avisos</strong><br />Te llega una notificación cuando te asignan o cambian un viaje.</p>
    <button type="button" className="bh-btn bh-btn--primary" disabled={estado === "activando"} onClick={activar}>{estado === "activando" ? "Activando…" : "Activar"}</button>
    {estado === "error" && <small role="alert">No se pudieron activar. Revisá que el navegador tenga permiso para notificaciones.</small>}
  </div>;
}

function Parada({ tramo, ahora, busy, onAvanzar, medios, onCobrar, onEnCamino }) {
  const paso = siguientePaso(tramo, tramo.pet_name);
  const estado = estadoTramo(tramo);
  const falta = faltantes(tramo);
  const maps = mapsLink(tramo.direccion?.trim());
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
      <AvisoCliente tramo={tramo} onEnCamino={onEnCamino} />
      {tramo.owner_phone ? <a className="bh-btn" href={`tel:${tramo.owner_phone}`}><span aria-hidden="true">📞</span>Llamar</a> : <span className="bh-btn" aria-disabled="true"><span aria-hidden="true">📞</span>Sin teléfono</span>}
    </div>
    {falta.length > 0 ? <p className="bhc-falta">Falta {falta.join(", ")}. Pedile al local que lo complete.</p>
      : paso && <button type="button" className="bh-btn bh-btn--primary bhc-grande" disabled={busy} onClick={() => onAvanzar(tramo, paso)}>{paso.label}</button>}
    <Cobro tramo={tramo} medios={medios} busy={busy} onCobrar={onCobrar} />
  </article>;
}

export default function MisTrasladosPage() {
  const { user } = useAuth();
  const [fecha, setFecha] = useState(todayISO);
  const [items, setItems] = useState([]);
  const [medios, setMedios] = useState([]);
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
      if (id === generation.current) { setItems(result.items || []); setMedios(result.medios_pago || []); }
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

  // Silencioso: el aviso al cliente ya se abrió en WhatsApp.
  async function enCamino(tramo) {
    try { await avanzarTramo(tramo.id, "pendiente", "en_camino"); } catch { /* se puede seguir sin este estado */ }
    load();
  }

  async function cobrar(tramo, medio) {
    setBusy(true);
    clearTimeout(timer.current);
    try {
      await cobrarComoChofer(tramo.id, medio);
      setToast({ msg: `💵 Cobro de ${tramo.pet_name || "la mascota"} registrado.` });
    } catch (err) {
      setToast({ msg: err.message || "No se pudo registrar el cobro.", error: true });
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
    <AvisosPush />
    {toast && <div className={`bh-toast${toast.error ? " is-error" : ""}`} role={toast.error ? "alert" : "status"}>{toast.msg}</div>}
    {error ? <div className="bh-card bh-aviso" role="alert"><p>{error}</p><button type="button" className="bh-btn" onClick={() => { setLoading(true); load(); }}>Reintentar</button></div>
      : loading ? <p className="bh-empty" role="status">Cargando…</p>
        : !activos.length ? <div className="bh-card bh-empty"><span aria-hidden="true">🐾</span><h2>No tenés traslados {hoy ? "hoy" : manana ? "mañana" : "este día"}</h2><p>Cuando te asignen uno, aparece acá.</p></div>
          : <>
            {ahora ? <><p className="bhc-label">Ahora</p><Parada tramo={ahora} ahora busy={busy} onAvanzar={avanzar} medios={medios} onCobrar={cobrar} onEnCamino={enCamino} /></>
              : <div className="bh-card bh-empty"><span aria-hidden="true">🎉</span><h2>¡Terminaste el recorrido!</h2></div>}
            {despues.length > 0 && <><p className="bhc-label">Después</p>{despues.map((t) => <Parada key={t.id} tramo={t} busy={busy} onAvanzar={avanzar} medios={medios} onCobrar={cobrar} onEnCamino={enCamino} />)}</>}
            {hechos.length > 0 && <details className="bhc-hechas"><summary>Listos ({hechos.length})</summary><ul>{hechos.map((t) => <li key={t.id}>✓ {hhmm(t.hora_programada) || "—"} · {NOMBRE_TRAMO[t.tipo]} · {t.pet_name}{t.tipo === "entrega" && <Cobro tramo={t} medios={medios} busy={busy} onCobrar={cobrar} />}</li>)}</ul></details>}
          </>}
  </div>;
}
