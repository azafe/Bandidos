import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest } from "../../../services/apiClient";
import { getTablero } from "../../../services/trasladosApi";
import { liquidacionPeluqueros, resumenCierre, totalesLiquidacion } from "../../../lib/cierreDia";
import { efectivoDelDia, entregadoEnFecha, lineaTraslados, pagosARegistrar, plataCierre as plata, textoCierreGrupo, trasladosPorChofer } from "../../../lib/cierreCaja";
import { employeeStatementActivity } from "../../../lib/employeeStatement";
import { diaSemana, fechaCorta, hora, montoDe } from "../../../lib/planilla";
import { monthBoundsISO } from "../../../utils/dates";

const cantidad = (n) => Number(n.toFixed(2)).toLocaleString("es-AR");
const esIdEmpleado = (id) => id && id !== "unassigned";

// Saldo de la cuenta de la peluquera según el servidor (null si todavía no
// se registran pagos para esa fecha).
function saldoDeCuenta(cuenta) {
  if (!cuenta?.summary) return null;
  if (employeeStatementActivity(cuenta).beforePayroll) return null;
  const n = Number(cuenta.summary.balance);
  return Number.isFinite(n) ? n : null;
}

function PagoPeluquera({ fila, fecha, cuenta, onRegistrado }) {
  const [form, setForm] = useState({ efectivo: "", transferencia: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saldo = saldoDeCuenta(cuenta);
  const entregado = cuenta ? entregadoEnFecha(cuenta.payments, fecha) : null;
  const sugerido = Math.max(0, Math.round((saldo ?? fila.payout - (entregado?.total || 0)) * 100) / 100);
  const pagos = pagosARegistrar({ fecha, ...form, nota: `Cierre del ${fechaCorta(fecha)} (planilla)` });

  async function registrar(e) {
    e.preventDefault();
    if (!pagos.length || busy) return;
    setBusy(true);
    setError("");
    try {
      for (const pago of pagos) {
        await apiRequest(`/v2/employees/${fila.groomerId}/payments`, { method: "POST", body: { ...pago, id: crypto.randomUUID() } });
      }
      setForm({ efectivo: "", transferencia: "" });
      await onRegistrado(fila.groomerId);
    } catch (err) {
      setError(err.message || "No se pudo registrar. Revisá en su cuenta antes de volver a intentar.");
      await onRegistrado(fila.groomerId);
    } finally {
      setBusy(false);
    }
  }

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
  return (
    <form className="pl-liq" onSubmit={registrar} aria-label={`Pago a ${fila.groomerName}`}>
      <div className="pl-liq-head">
        <strong>{fila.groomerName}</strong>
        <span>{cantidad(fila.finishedCount)} {fila.finishedCount === 1 ? "servicio" : "servicios"} · hoy le toca <b>{plata(fila.payout)}</b></span>
      </div>
      <dl className="pl-liq-datos">
        <div><dt>Hoy se le dio</dt><dd>{entregado ? plata(entregado.total) : "—"}</dd></div>
        <div><dt>Saldo en su cuenta</dt><dd className={saldo > 0 ? "debe" : ""}>{saldo == null ? (cuenta ? "Por confirmar" : "—") : saldo > 0 ? `le falta ${plata(saldo)}` : saldo < 0 ? `${plata(-saldo)} a cuenta` : "al día ✅"}</dd></div>
      </dl>
      <fieldset disabled={busy} className="pl-liq-campos">
        <label>Efectivo<input type="number" min="0" step="0.01" inputMode="decimal" value={form.efectivo} onChange={set("efectivo")} placeholder="0" /></label>
        <label>Transferencia<input type="number" min="0" step="0.01" inputMode="decimal" value={form.transferencia} onChange={set("transferencia")} placeholder="0" /></label>
        {sugerido > 0 && <button type="button" className="pl-btn ghost" onClick={() => setForm({ efectivo: String(sugerido), transferencia: "" })}>Todo {plata(sugerido)}</button>}
        <button type="submit" className="pl-btn" disabled={!pagos.length}>{busy ? "Guardando…" : "Registrar pago"}</button>
      </fieldset>
      {error && <p role="alert" className="pl-tag note">{error}</p>}
    </form>
  );
}

// Cierre del día: las mismas cuentas que la agenda clásica (src/lib/cierreDia.js)
// más lo que recepción escribía a mano en el grupo (src/lib/cierreCaja.js).
export default function CierreDia({ fecha, turnos, servicios, medios, empleados, trasladosOn = false, onCopiar }) {
  const { user } = useAuth();
  const admin = user?.role === "admin" || user?.role === "super_admin";
  const resumen = useMemo(() => resumenCierre(turnos, servicios, medios), [turnos, servicios, medios]);
  const filas = useMemo(() => liquidacionPeluqueros(turnos, servicios, empleados), [turnos, servicios, empleados]);
  const totales = totalesLiquidacion(filas);
  const visibles = filas.filter((f) => f.finishedCount > 0);
  const pendientes = turnos.filter((t) => (t.status || "reserved") === "reserved");
  const trasladosTurnos = turnos.filter((t) => t.status === "finished" && t.traslado && !t.traslado_bonificado).reduce((a, t) => a + montoDe(t.traslado_amount), 0);

  // Cada dato se guarda con la fecha a la que corresponde: al cambiar de día,
  // lo anterior no se muestra mientras carga lo nuevo.
  const [caja, setCaja] = useState({ fecha: "", data: null });
  const [tablero, setTablero] = useState({ fecha: "", data: null });
  const [cuentasState, setCuentas] = useState({ fecha: "", data: {} });
  const totalesSistema = caja.fecha === fecha ? caja.data : null;
  const viajes = tablero.fecha === fecha ? tablero.data : null;
  const cuentas = cuentasState.fecha === fecha ? cuentasState.data : {};
  const idsPeluqueras = visibles.map((f) => f.groomerId).filter(esIdEmpleado).join(",");

  // Totales en efectivo (los mismos de Rendición de Caja) y traslados del día.
  useEffect(() => {
    let activo = true;
    apiRequest("/v2/daily-incomes/system-totals", { params: { date: fecha } })
      .then((r) => activo && setCaja({ fecha, data: r || [] }))
      .catch(() => activo && setCaja({ fecha, data: false }));
    if (trasladosOn) {
      getTablero(fecha)
        .then((r) => activo && setTablero({ fecha, data: r?.viajes || [] }))
        .catch(() => activo && setTablero({ fecha, data: false }));
    }
    return () => { activo = false; };
  }, [fecha, trasladosOn, resumen.finished]);

  const cargarCuenta = useCallback(async (id) => {
    const { first } = monthBoundsISO(fecha);
    let data;
    try {
      data = await apiRequest(`/v2/employees/${id}/statement`, { params: { from: first, to: fecha } });
    } catch {
      data = false;
    }
    setCuentas((c) => ({ fecha, data: { ...(c.fecha === fecha ? c.data : {}), [id]: data } }));
  }, [fecha]);

  useEffect(() => {
    if (!admin || !idsPeluqueras) return;
    idsPeluqueras.split(",").forEach((id) => { cargarCuenta(id); });
  }, [admin, idsPeluqueras, cargarCuenta, resumen.finished]);

  const efectivo = totalesSistema ? efectivoDelDia(totalesSistema, medios) : null;
  const choferes = viajes ? trasladosPorChofer(viajes, fecha) : [];
  const peluquerasTexto = visibles.map((f) => {
    const cuenta = cuentas[f.groomerId];
    return {
      nombre: f.groomerName,
      corresponde: f.payout,
      entregado: admin && cuenta ? entregadoEnFecha(cuenta.payments, fecha) : undefined,
      saldo: admin && cuenta ? saldoDeCuenta(cuenta) : null,
    };
  });
  const entregadoEfectivo = peluquerasTexto.reduce((a, p) => a + (p.entregado?.efectivo || 0), 0);

  function copiar() {
    onCopiar(textoCierreGrupo({
      titulo: `Cierre ${diaSemana(fecha)} ${fechaCorta(fecha)}`,
      peluqueras: peluquerasTexto,
      traslados: choferes,
      efectivo,
      entregadoEfectivo,
      porMedio: resumen.byPaymentMethod,
      totalServicios: resumen.finishedIncome,
      pendientes: pendientes.map((t) => `${hora(t.time)} ${t.pet_name}`),
    }));
  }

  return (
    <details className="pl-card pl-cierre" open={resumen.finished > 0}>
      <summary><h2>Cierre del día</h2><span>{resumen.finished} de {resumen.totalScheduled} terminados · {plata(resumen.finishedIncome)}</span></summary>
      <div className="pl-cierre-body">
        {pendientes.length > 0 && <p className="pl-tag note" style={{ margin: 0 }}>Faltan cerrar {pendientes.length} {pendientes.length === 1 ? "turno" : "turnos"}: {pendientes.map((t) => `${hora(t.time)} ${t.pet_name}`).join(", ")}.</p>}
        <div className="pl-cierre-kpis">
          <div><span>Servicios cobrados</span><strong>{plata(resumen.finishedIncome)}</strong></div>
          <div><span>A pagar a peluqueras</span><strong>{plata(totales.payout)}</strong></div>
          <div><span>Queda para el local</span><strong>{plata(resumen.finishedIncome - totales.payout)}</strong></div>
          {efectivo && <div><span>Queda en efectivo (antes de retiros)</span><strong>{plata(efectivo.total - entregadoEfectivo)}</strong></div>}
        </div>

        <section aria-labelledby="pl-h-pelu">
          <h3 id="pl-h-pelu">Peluqueras: lo de hoy y lo pendiente</h3>
          {!visibles.length && <p className="pl-help">Cuando termines turnos, acá aparece lo de cada una.</p>}
          {visibles.length > 0 && admin && (
            <div className="pl-liq-lista">
              {visibles.map((f) => esIdEmpleado(f.groomerId)
                ? <PagoPeluquera key={`${fecha}-${f.groomerId}`} fila={f} fecha={fecha} cuenta={cuentas[f.groomerId] || null} onRegistrado={cargarCuenta} />
                : <p key={f.groomerId} className="pl-tag note">{cantidad(f.finishedCount)} turno(s) terminados sin peluquera: asignala para que cuente en su liquidación.</p>)}
            </div>
          )}
          {visibles.length > 0 && !admin && (
            <table className="pl-table">
              <thead><tr><th>Peluquera</th><th>Servicios</th><th>Facturado</th><th>A pagar</th></tr></thead>
              <tbody>
                {visibles.map((f) => <tr key={f.groomerId}><td>{f.groomerName}</td><td>{cantidad(f.finishedCount)}</td><td>{plata(f.finishedIncome)}</td><td><strong>{plata(f.payout)}</strong></td></tr>)}
                <tr className="total"><td>Total</td><td>{cantidad(totales.finishedCount)}</td><td>{plata(totales.finishedIncome)}</td><td>{plata(totales.payout)}</td></tr>
              </tbody>
            </table>
          )}
          <p className="pl-help">
            {admin
              ? "Lo que registres acá queda en la cuenta de cada una (Equipo › Liquidación) y el saldo suma lo pendiente de días anteriores."
              : "Los pagos los registra administración."}
            {" "}Un servicio compartido reparte la comisión de la principal en partes iguales.
          </p>
        </section>

        <div className="pl-cierre-cols">
          <section aria-labelledby="pl-h-caja">
            <h3 id="pl-h-caja">Efectivo del día</h3>
            {totalesSistema === null && <p className="pl-help">Cargando…</p>}
            {totalesSistema === false && <p className="pl-help">No se pudo cargar el efectivo. Miralo en Rendición de Caja.</p>}
            {efectivo && (
              <table className="pl-table"><tbody>
                <tr><td>Servicios (con señas)</td><td>{plata(efectivo.servicios + efectivo.senas)}</td></tr>
                <tr><td>Petshop</td><td>{plata(efectivo.petshop)}</td></tr>
                {efectivo.traslados > 0 && <tr><td>Traslados cobrados por el local</td><td>{plata(efectivo.traslados)}</td></tr>}
                {entregadoEfectivo > 0 && <tr><td>Pagado a peluqueras</td><td>−{plata(entregadoEfectivo)}</td></tr>}
                <tr className="total"><td>Queda en efectivo</td><td>{plata(efectivo.total - entregadoEfectivo)}</td></tr>
              </tbody></table>
            )}
            <p className="pl-help">Los retiros de socios y choferes se registran en Bandimóviles › Rendiciones.</p>
          </section>
          <section aria-labelledby="pl-h-medios">
            <h3 id="pl-h-medios">Por medio de pago</h3>
            {resumen.byPaymentMethod.length ? (
              <table className="pl-table"><tbody>
                {resumen.byPaymentMethod.map((m) => <tr key={m.name}><td>{m.name}</td><td>{plata(m.total)}</td></tr>)}
                <tr className="total"><td>Total (incluye señas)</td><td>{plata(resumen.finishedIncome)}</td></tr>
              </tbody></table>
            ) : <p className="pl-help">Todavía no hay turnos terminados.</p>}
            {resumen.finishedWithoutPayment.length > 0 && <p className="pl-tag note">⚠ Sin medio de pago: {resumen.finishedWithoutPayment.map((t) => t.pet_name).join(", ")}.</p>}
            {!trasladosOn && trasladosTurnos > 0 && <p className="pl-help">Traslados cobrados aparte: {plata(trasladosTurnos)}. Se ven en Rendición de Caja.</p>}
          </section>
        </div>

        {trasladosOn && (
          <section aria-labelledby="pl-h-traslados">
            <h3 id="pl-h-traslados">Traslados por chofer</h3>
            {viajes === null && <p className="pl-help">Cargando…</p>}
            {viajes === false && <p className="pl-help">No se pudieron cargar los traslados.</p>}
            {viajes && !choferes.length && <p className="pl-help">No hubo traslados este día.</p>}
            {choferes.map((g) => <p key={g.chofer} className="pl-traslados-linea">{lineaTraslados(g)}</p>)}
          </section>
        )}

        <div className="pl-actions" style={{ justifyContent: "flex-start" }}>
          <button type="button" className="pl-btn ghost" onClick={copiar} disabled={!resumen.finished}>Copiar cierre para WhatsApp</button>
          <Link className="pl-link" to="/expenses/daily-incomes">Rendición de Caja →</Link>
          <Link className="pl-link" to={`/agenda/clasica?date=${fecha}`}>Ver en la agenda clásica →</Link>
        </div>
      </div>
    </details>
  );
}
