import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest } from "../../../services/apiClient";
import { copyToClipboard } from "../../../services/bookingApi";
import { whatsAppLink } from "../../../utils/whatsapp";
import { errorLinkPago, estadoLink, medioDelLink, mensajeLinkPago } from "../../../lib/linksPago";
import { formatoPlata, montoDe } from "../../../lib/planilla";

// Link de pago con Mercado Pago para el turno. Antes se pedía por el grupo
// («me hacen un link de tarjeta de $34.500») y había que esperar a un socio.
export default function LinkPagoTurno(props) {
  const { user } = useAuth();
  // Lo arman administración y recepción (el backend permite admin y staff).
  if (!["admin", "staff", "super_admin"].includes(user?.role)) return null;
  return <LinkPago {...props} />;
}

function LinkPago({ turno, saldo, medios, onUsarComoPago }) {
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState(saldo > 0 ? String(Math.round(saldo)) : "");
  const [links, setLinks] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const telefono = turno.pet?.owner_phone || turno.owner_phone || "";
  const medio = medioDelLink(medios);

  const cargar = useCallback(async () => {
    try {
      setLinks(await apiRequest(`/v2/agenda/${turno.id}/links-pago`));
    } catch {
      setLinks([]);
    }
  }, [turno.id]);

  useEffect(() => {
    if (abierto) cargar();
  }, [abierto, cargar]);

  async function crear() {
    if (!(montoDe(monto) > 0) || busy) return;
    setBusy(true);
    setError("");
    setAviso("");
    try {
      const link = await apiRequest(`/v2/agenda/${turno.id}/link-pago`, { method: "POST", body: { amount: montoDe(monto) } });
      setLinks((prev) => [link, ...(prev || [])]);
      const ok = await copyToClipboard(texto(link));
      setAviso(ok ? "Link creado y mensaje copiado. Pegalo en el chat del cliente." : "Link creado.");
    } catch (err) {
      setError(errorLinkPago(err));
    } finally {
      setBusy(false);
    }
  }

  const texto = (link) => mensajeLinkPago({ ownerName: turno.owner_name, petName: turno.pet_name, amount: link.amount, url: link.checkout_url });

  async function copiar(link) {
    setAviso((await copyToClipboard(texto(link))) ? "Mensaje copiado." : "No se pudo copiar.");
  }

  const visibles = (links || []).filter((l) => l.checkout_url);
  return (
    <details className="pl-group pl-linkpago" onToggle={(e) => {
      const open = e.currentTarget.open;
      setAbierto(open);
      if (open && !montoDe(monto) && saldo > 0) setMonto(String(Math.round(saldo)));
    }}>
      <summary className="pl-label">💳 Link de pago (tarjeta o Mercado Pago)</summary>
      <div className="pl-linkpago-crear">
        <label>Monto<input value={monto ? formatoPlata(monto) : ""} onChange={(e) => setMonto(String(montoDe(e.target.value) || ""))} inputMode="numeric" placeholder="$" autoComplete="off" /></label>
        <button type="button" className="pl-btn" onClick={crear} disabled={busy || !(montoDe(monto) > 0)}>{busy ? "Creando…" : "Crear link"}</button>
      </div>
      {error && <p className="pl-tag note" role="alert">{error}</p>}
      {aviso && <p className="pl-help" role="status">{aviso}</p>}
      {links === null && abierto && <p className="pl-help">Cargando links…</p>}
      {visibles.map((link) => {
        const estado = estadoLink(link);
        const wa = whatsAppLink(telefono, texto(link));
        return (
          <div key={link.id} className="pl-linkpago-item">
            <div><strong>{formatoPlata(link.amount)}</strong> <span className={`pl-tag ${estado.tono}`}>{estado.texto}</span></div>
            <div className="pl-opts">
              {link.pago_estado !== "aprobado" && <>
                <button type="button" className="pl-opt small" onClick={() => copiar(link)}>Copiar mensaje</button>
                {wa && <a className="pl-opt small" href={wa} target="_blank" rel="noreferrer">Enviar por WhatsApp</a>}
              </>}
              {link.pago_estado === "aprobado" && medio && onUsarComoPago && (
                <button type="button" className="pl-opt small" onClick={() => onUsarComoPago(String(medio.id), montoDe(link.amount))}>Cargar como pago ({medio.name})</button>
              )}
              <button type="button" className="pl-opt small" onClick={cargar}>Actualizar</button>
            </div>
          </div>
        );
      })}
      <p className="pl-help">El cliente paga en la cuenta de Mercado Pago del local. Cuando se aprueba, llega un aviso y acá figura «Pagado».</p>
    </details>
  );
}
