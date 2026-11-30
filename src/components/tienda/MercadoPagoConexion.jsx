// src/components/tienda/MercadoPagoConexion.jsx
// Conectar la cuenta de Mercado Pago del local para cobrar en la tienda
// (etapa 3). El Access Token se manda una vez al backend, que lo guarda
// cifrado: nunca vuelve a la pantalla, solo los últimos 4 caracteres.
import { useEffect, useState } from "react";
import { conectarMercadoPago, desconectarMercadoPago, getMercadoPago } from "../../services/tiendaApi";
import { showApiError } from "../../utils/errorDialog";

export default function MercadoPagoConexion() {
  const [estado, setEstado] = useState(null);
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let active = true;
    getMercadoPago()
      .then((data) => active && setEstado(data))
      .catch(() => active && setEstado({ unavailable: true }));
    return () => {
      active = false;
    };
  }, []);

  async function conectar(e) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    try {
      const data = await conectarMercadoPago(token.trim());
      setEstado(data);
      setToken("");
      setMsg("Listo: la tienda ya ofrece pagar con Mercado Pago.");
    } catch (err) {
      const code = err?.payload?.code || err?.data?.code;
      if (err?.status === 400 && code === "TOKEN_REJECTED") {
        setMsg("Mercado Pago no aceptó esa credencial. Revisá que sea el Access Token de producción y que esté completo.");
      } else if (err?.status === 400) {
        setMsg("Eso no parece un Access Token. Empieza con APP_USR-.");
      } else if (err?.status === 503) {
        setMsg("Falta configurar el servidor para guardar credenciales. Avisale a quien administra el sistema.");
      } else {
        showApiError(err, "No se pudo conectar Mercado Pago.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function desconectar() {
    if (!window.confirm("¿Desconectar Mercado Pago? La tienda deja de ofrecer pagar online.")) return;
    setSaving(true);
    try {
      setEstado(await desconectarMercadoPago());
      setMsg("");
    } catch (err) {
      showApiError(err, "No se pudo desconectar Mercado Pago.");
    } finally {
      setSaving(false);
    }
  }

  if (!estado) return <p className="card-subtitle">Cargando Mercado Pago…</p>;
  if (estado.unavailable) return null; // backend sin la etapa 3

  return (
    <div className="mp-conexion">
      <h3 className="mp-conexion__title">Cobrar con Mercado Pago</h3>
      {estado.connected ? (
        <>
          <p className="card-subtitle">
            Conectado{estado.account_nickname ? ` a ${estado.account_nickname}` : ""} · credencial terminada en{" "}
            <strong>{estado.token_last4}</strong>. Los clientes pueden pagar el pedido online y la plata entra en esa cuenta.
          </p>
          <div className="booking-link-actions">
            <button type="button" className="btn-secondary" disabled={saving} onClick={desconectar}>
              Desconectar
            </button>
          </div>
        </>
      ) : !estado.server_ready ? (
        <p className="card-subtitle">
          Todavía no se puede conectar: falta configurar el servidor (MP_TOKEN_KEY). Avisale a quien administra el sistema.
        </p>
      ) : (
        <form onSubmit={conectar} className="mp-conexion__form">
          <p className="card-subtitle">
            Pegá el <strong>Access Token de producción</strong> de tu cuenta: en Mercado Pago entrá a «Tus integraciones»,
            creá o abrí una aplicación y copiá la credencial de producción que empieza con <code>APP_USR-</code>. Se guarda
            cifrada y no se vuelve a mostrar.
          </p>
          <label htmlFor="mp-token" className="sr-only">Access Token de Mercado Pago</label>
          <input
            id="mp-token"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="APP_USR-…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={saving || token.trim().length < 20}>
            {saving ? "Conectando…" : "Conectar Mercado Pago"}
          </button>
        </form>
      )}
      {msg && <p className="card-subtitle mp-conexion__msg" role="status">{msg}</p>}
    </div>
  );
}
