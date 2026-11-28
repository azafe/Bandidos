import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { revisarRendiciones } from "../../../services/trasladosApi";
import { cuentaEnPalabras } from "../../../lib/bandimoviles";
import { todayISO } from "../../../utils/dates";

// Quién le debe a quién, en una frase por persona. El detalle y las
// confirmaciones siguen en «Cuentas con choferes».
export default function CuentasResumen() {
  const [state, setState] = useState({ loading: true, personas: [], pendientes: 0, error: "" });
  useEffect(() => {
    let vivo = true;
    revisarRendiciones({ from: `${todayISO().slice(0, 7)}-01`, to: todayISO() })
      .then((d) => vivo && setState({ loading: false, personas: d.personas || [], pendientes: (d.pendientes || []).length, error: "" }))
      .catch(() => vivo && setState({ loading: false, personas: [], pendientes: 0, error: "No se pudieron cargar las cuentas." }));
    return () => { vivo = false; };
  }, []);
  if (state.loading) return null;
  const todas = state.personas.map((p) => ({ p, c: cuentaEnPalabras(p) }));
  // Las personas sin saldo y con datos faltantes se resumen en una sola línea.
  const sinDatos = todas.filter(({ c }) => c.incompleto && c.total === 0);
  const cuentas = todas.filter(({ p, c }) => !sinDatos.some((x) => x.p === p) && (c.total !== 0 || p.cantidad > 0));
  if (!state.error && !cuentas.length && !sinDatos.length) return null;
  return <section className="bh-card bh-cuentas" aria-label="Cuentas con choferes">
    <div className="bh-cuentas__head"><h2>Cuentas con choferes</h2><Link to="/traslados/rendiciones" className="bh-link">Ver y rendir →</Link></div>
    {state.error ? <p className="bh-muted">{state.error}</p> : cuentas.length > 0 && <ul>{cuentas.map(({ p, c }) => <li key={p.id} className={c.total > 0 ? "is-entrega" : c.total < 0 ? "is-pago" : ""}>
      <strong>{c.texto}</strong>
      {(c.sinConfirmar || c.incompleto) && <small>{c.incompleto ? "Lo de este mes todavía no se puede calcular: completá los datos en Resultados." : "Incluye lo de este mes que todavía no se rindió."}</small>}
    </li>)}</ul>}
    {sinDatos.length > 0 && <p className="bh-muted">Para calcular lo de este mes de {sinDatos.map(({ p }) => p.name).join(", ")} faltan datos (pago a choferes, gastos o repartos). Se completan en <Link to="/traslados/resultados">Resultados</Link>.</p>}
    {state.pendientes > 0 && <p className="bh-muted">Hay {state.pendientes} {state.pendientes === 1 ? "dato" : "datos"} por completar antes de rendir el mes.</p>}
  </section>;
}
