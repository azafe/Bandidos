// src/pages/petshop/pedidos/TiendaPedidosPage.jsx
// Pedidos de la tienda online (etapa 2). Un pedido nuevo no toca el stock;
// al confirmarlo se crea una venta del PetShop (descuenta stock y entra en
// los reportes). Cancelar uno confirmado borra esa venta y devuelve el stock.
// Ver docs/tienda-online.md.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useApiResource } from "../../../hooks/useApiResource";
import { useAuth } from "../../../context/AuthContext";
import { cambiarEstadoPedido, getPedidos } from "../../../services/tiendaApi";
import { showApiError } from "../../../utils/errorDialog";
import {
  ACCION_LABEL,
  ENTREGAS,
  ESTADOS,
  PAGOS,
  PAGO_ESTADOS,
  VISTAS,
  accionesPara,
  faltantes,
  formatFechaHora,
  medioDePagoSugerido,
  whatsappCliente,
} from "../../../lib/tienda/pedidos";
import "../../../styles/petshop-stock.css";
import "../../../styles/tienda-pedidos.css";

const money = (n) => `$${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Number(n) || 0)}`;

function PedidoCard({ pedido, medios, negocio, onChanged }) {
  const [medio, setMedio] = useState(() => medioDePagoSugerido(pedido.payment, medios));
  const [busy, setBusy] = useState(null);
  const [aviso, setAviso] = useState(null);
  const estado = ESTADOS[pedido.status] ?? { label: pedido.status, tone: "muted" };
  const acciones = accionesPara(pedido.status);
  const sinStock = pedido.status === "nuevo" ? faltantes(pedido) : [];

  useEffect(() => {
    if (!medio) setMedio(medioDePagoSugerido(pedido.payment, medios));
  }, [medios, pedido.payment, medio]);

  async function hacer(accion) {
    if (accion === "confirmado" && !medio) {
      setAviso("Elegí con qué medio de pago se registra la venta.");
      return;
    }
    if (accion === "cancelado") {
      const msg = [
        pedido.petshop_sale_id
          ? `¿Cancelar el pedido ${pedido.code}? Se borra la venta y el stock vuelve.`
          : `¿Cancelar el pedido ${pedido.code}?`,
        pedido.pago_estado === "aprobado"
          ? "Ojo: ya está pagado con Mercado Pago. La devolución del dinero se hace desde tu cuenta de Mercado Pago."
          : "",
      ].filter(Boolean).join("\n\n");
      if (!window.confirm(msg)) return;
    }
    setBusy(accion);
    setAviso(null);
    try {
      const updated = await cambiarEstadoPedido(pedido.id, accion, accion === "confirmado" ? medio : undefined);
      // El aviso va arriba de la página: la tarjeta puede cambiar de pestaña.
      const destino = { confirmado: "En curso", listo: "En curso", entregado: "Cerrados", cancelado: "Cerrados" }[accion];
      const negativo = updated.stock_negativo?.length
        ? ` Ojo: quedó stock negativo en ${updated.stock_negativo.map((p) => `${p.name} (${p.stock})`).join(", ")}. Revisalo en Stock y conteo.`
        : "";
      const venta = accion === "confirmado" ? " Se registró la venta en el PetShop." : accion === "cancelado" && pedido.petshop_sale_id ? " Se borró la venta y el stock volvió." : "";
      onChanged(updated, {
        tone: negativo ? "warn" : "ok",
        text: `Pedido ${pedido.code} ${{ confirmado: "confirmado", listo: "marcado como listo", entregado: "entregado", cancelado: "cancelado" }[accion]}.${venta}${destino ? ` Lo ves en «${destino}».` : ""}${negativo}`,
      });
    } catch (err) {
      if (err?.status === 409) {
        setAviso("El pedido cambió mientras lo mirabas. Actualizá la lista.");
      } else {
        showApiError(err, "No se pudo actualizar el pedido.");
      }
    } finally {
      setBusy(null);
    }
  }

  const waConfirmar = ["confirmado", "listo"].includes(pedido.status) ? whatsappCliente(pedido, pedido.status, negocio) : null;
  const waGeneral = whatsappCliente(pedido, null, negocio);

  return (
    <article className={`card tp-card tp-card--${pedido.status}`}>
      <header className="tp-card__head">
        <div>
          <p className="tp-card__code">{pedido.code}</p>
          <h3 className="tp-card__name">
            {pedido.customer_name}
            {pedido.is_pro && pedido.business_name && <span className="tp-pro">Peluquería · {pedido.business_name}</span>}
          </h3>
          <p className="ps-muted">
            {formatFechaHora(pedido.created_at)}
            {pedido.pet_name && (
              <>
                {" · "}
                {pedido.pet_id ? <Link to={`/pets/${pedido.pet_id}`}>{pedido.pet_name}</Link> : pedido.pet_name}
              </>
            )}
          </p>
        </div>
        <span className={`tp-badge tp-badge--${estado.tone}`}>{estado.label}</span>
      </header>

      <ul className="tp-items">
        {pedido.items.map((i) => (
          <li key={i.id}>
            <span className="tp-items__qty">{i.quantity}×</span>
            <span className="tp-items__name">
              {i.name}
              {i.note && <small>↳ {i.note}</small>}
              {!i.product_id && <small className="tp-warn">Ya no está en el PetShop: no entra en la venta.</small>}
            </span>
            <span className="tp-items__price">{money(Number(i.unit_price) * i.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="tp-total">
        Total <strong>{money(pedido.total)}</strong>
      </p>

      <dl className="tp-meta">
        <div><dt>Entrega</dt><dd>{ENTREGAS[pedido.delivery] ?? pedido.delivery}{pedido.address ? ` · ${pedido.address}` : ""}</dd></div>
        <div>
          <dt>Pago</dt>
          <dd>
            {PAGOS[pedido.payment] ?? "A coordinar"}
            {pedido.pago_estado && PAGO_ESTADOS[pedido.pago_estado] && (
              <span className={`tp-badge tp-badge--${PAGO_ESTADOS[pedido.pago_estado].tone} tp-pago`}>
                {PAGO_ESTADOS[pedido.pago_estado].label}
              </span>
            )}
          </dd>
        </div>
        <div><dt>Celular</dt><dd>{pedido.phone}</dd></div>
        {pedido.notes && <div><dt>Notas</dt><dd>{pedido.notes}</dd></div>}
      </dl>

      {sinStock.length > 0 && (
        <p className="tp-warn" role="status">
          Stock insuficiente: {sinStock.map((i) => `${i.name} (hay ${i.stock})`).join(", ")}. Si confirmás, queda en negativo.
        </p>
      )}
      {aviso && <p className="tp-warn" role="alert">{aviso}</p>}

      {acciones.length > 0 && (
        <div className="tp-actions">
          {pedido.status === "nuevo" && (
            <label className="tp-medio">
              <span>Se cobra con</span>
              <select value={medio} onChange={(e) => setMedio(e.target.value)}>
                <option value="">Elegí…</option>
                {medios.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
          )}
          {acciones.map((a) => (
            <button
              key={a}
              type="button"
              className={a === "cancelado" ? "btn-secondary tp-cancel" : "btn-primary"}
              disabled={Boolean(busy)}
              onClick={() => hacer(a)}
            >
              {busy === a ? "…" : ACCION_LABEL[a]}
            </button>
          ))}
        </div>
      )}

      <div className="tp-links">
        {waConfirmar && (
          <a className="btn-secondary" href={waConfirmar} target="_blank" rel="noreferrer">
            Avisarle por WhatsApp
          </a>
        )}
        {!waConfirmar && waGeneral && pedido.status !== "cancelado" && (
          <a className="ps-link" href={waGeneral} target="_blank" rel="noreferrer">
            Escribirle por WhatsApp
          </a>
        )}
        {pedido.petshop_sale_id && <span className="ps-muted">Venta registrada en el PetShop</span>}
      </div>
    </article>
  );
}

export default function TiendaPedidosPage() {
  const [params, setParams] = useSearchParams();
  const vista = VISTAS.find((v) => v.id === params.get("vista")) ?? VISTAS[0];
  const [pedidos, setPedidos] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const { items: medios } = useApiResource("/v2/payment-methods");
  const { user } = useAuth();
  const negocio = user?.tenant_name || "";

  useEffect(() => {
    let active = true;
    getPedidos()
      .then((data) => {
        if (!active) return;
        setPedidos(data.items ?? []);
        setCounts(data.counts ?? {});
        setError("");
      })
      .catch((err) => active && setError(err?.message || "No se pudieron cargar los pedidos."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reload]);

  const refresh = () => {
    setLoading(true);
    setReload((n) => n + 1);
  };

  const visibles = useMemo(() => pedidos.filter((p) => vista.estados.includes(p.status)), [pedidos, vista]);

  const [notice, setNotice] = useState(null);

  const onChanged = useCallback((updated, aviso) => {
    if (aviso) setNotice(aviso);
    setPedidos((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
    setCounts((prev) => {
      const before = pedidos.find((p) => p.id === updated.id)?.status;
      if (!before || before === updated.status) return prev;
      return { ...prev, [before]: Math.max(0, (prev[before] || 0) - 1), [updated.status]: (prev[updated.status] || 0) + 1 };
    });
  }, [pedidos]);

  const countFor = (v) => v.estados.reduce((acc, s) => acc + (counts[s] || 0), 0);

  return (
    <div className="page-content ps-page">
      <header className="page-header">
        <div>
          <Link to="/petshop" className="ps-back">← PetShop</Link>
          <h1 className="page-title">Pedidos online</h1>
          <p className="page-subtitle">
            Los pedidos de la tienda. Al confirmar se registra la venta y se descuenta el stock.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={refresh}>
          Actualizar
        </button>
      </header>

      <nav className="card ps-tabs" aria-label="Pedidos">
        {VISTAS.map((v) => (
          <button
            key={v.id}
            type="button"
            className={vista.id === v.id ? "tab tab--active" : "tab"}
            aria-current={vista.id === v.id ? "page" : undefined}
            onClick={() => setParams(v.id === "nuevos" ? {} : { vista: v.id })}
          >
            {v.label}
            {countFor(v) > 0 && <span className="tp-count">{countFor(v)}</span>}
          </button>
        ))}
      </nav>

      {notice && (
        <div className={`tp-notice tp-notice--${notice.tone}`} role="status">
          <span>{notice.text}</span>
          <button type="button" className="ps-link" onClick={() => setNotice(null)} aria-label="Cerrar aviso">
            ✕
          </button>
        </div>
      )}

      {loading ? (
        <div className="card ps-empty">Cargando pedidos…</div>
      ) : error ? (
        <div className="card ps-error" role="alert">
          {error}{" "}
          <button type="button" className="ps-link" onClick={refresh}>Reintentar</button>
        </div>
      ) : visibles.length === 0 ? (
        <div className="card ps-empty">
          {vista.id === "nuevos"
            ? "No hay pedidos nuevos. Cuando un cliente haga uno desde la tienda, aparece acá."
            : "No hay pedidos en esta lista."}
        </div>
      ) : (
        <div className="tp-list">
          {visibles.map((p) => (
            <PedidoCard key={p.id} pedido={p} medios={medios} negocio={negocio} onChanged={onChanged} />
          ))}
        </div>
      )}
    </div>
  );
}
