// src/pages/public/TiendaPage.jsx
// Tienda online del local (/tienda/:slug), etapa 1. Sin login: los productos
// son los del PetShop marcados "Publicar en la tienda" y los datos del local
// (nombre, logo, color, WhatsApp, dirección) son los de la web de reservas
// (GET /public/tienda/:slug). El pedido se manda armado por WhatsApp.
// Ver docs/tienda-online.md.
//
// La categoría elegida va en la URL (?cat=...) para compartir un link directo.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { createPedido, getPedidoPublico, getTienda, pagarPedido } from "../../services/publicBookingApi";
import { accentStyle } from "../../lib/booking/accent";
import { mapsLink, whatsappLink } from "../../lib/booking/format";
import {
  DELIVERY_OPTIONS,
  MAX_QTY,
  paymentOptionsFor,
  addToCart,
  buildOrderMessage,
  cartSummary,
  money,
  needsAddress,
  orderCode,
  sanitizeCart,
  setNote,
  setQty,
  validateCheckout,
} from "../../lib/tienda/carrito";
import { BottomSheet, Button, Field, Notice, PawWatermark, ShopAvatar } from "../../components/booking/BookingUI";
import { CalendarIcon, PawIcon, PinIcon, WhatsAppIcon } from "../../components/booking/Icons";
import Celebration from "../../components/booking/Celebration";
import ProductArt from "../../components/tienda/ProductArt";
import "../../styles/booking-ui.css";
import "../../styles/tienda.css";

const cartKey = (slug) => `bandidos_tienda_carrito_${slug}`;
const formKey = (slug) => `bandidos_tienda_datos_${slug}`;
const EMPTY_FORM = { name: "", phone: "", petName: "", isPro: false, business: "", delivery: "", address: "", payment: "", notes: "", website: "" };
// Productos donde conviene aclarar algo (talle, variante): por el nombre.
function noteHint(product) {
  const texto = `${product.name} ${product.category ?? ""}`;
  if (/bandana|collar|pechera|correa|ropa|abrigo|buzo/i.test(texto)) return "Talle o color (ej.: M, celeste)";
  if (/cuchilla|m[aá]quina/i.test(texto)) return "Marca o modelo de tu máquina";
  if (/afilad/i.test(texto)) return "Cantidad y tipo de piezas";
  return "Aclaración (opcional)";
}

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) || "null");
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sin localStorage: el carrito vive mientras esté abierta la página */
  }
}

function CartIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" />
      <circle cx="10" cy="20.5" r="1.3" />
      <circle cx="17" cy="20.5" r="1.3" />
    </svg>
  );
}

function Stepper({ qty, onChange, label }) {
  return (
    <div className="tn-stepper" role="group" aria-label={`Cantidad de ${label}`}>
      <button type="button" onClick={() => onChange(qty - 1)} aria-label={qty === 1 ? `Sacar ${label}` : "Uno menos"}>
        −
      </button>
      <span aria-live="polite">{qty}</span>
      <button type="button" onClick={() => onChange(qty + 1)} disabled={qty >= MAX_QTY} aria-label="Uno más">
        +
      </button>
    </div>
  );
}

function ProductCard({ product, qty, onAdd, onQty }) {
  const agotado = !product.disponible;
  return (
    <article className={`tn-card${agotado ? " is-out" : ""}`}>
      <div className="tn-card__media">
        <ProductArt product={product} />
        {agotado ? (
          <span className="tn-badge">Sin stock</span>
        ) : (
          product.pocas_unidades && <span className="tn-badge">Quedan pocos</span>
        )}
      </div>
      <div className="tn-card__body">
        <h3 className="tn-card__name">{product.name}</h3>
        {product.category && <p className="tn-card__size">{product.category}</p>}
        {product.description && <p className="tn-card__desc">{product.description}</p>}
        <div className="tn-card__foot">
          <span className="tn-price">{money(product.price)}</span>
          {agotado ? (
            <span className="tn-out">Sin stock</span>
          ) : qty > 0 ? (
            <Stepper qty={qty} label={product.name} onChange={onQty} />
          ) : (
            <button type="button" className="tn-add" onClick={onAdd}>
              Agregar
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Chips({ options, value, onChange, label, allLabel }) {
  return (
    <div className="tn-chips" role="group" aria-label={label}>
      {allLabel && (
        <button type="button" className={`tn-chip${!value ? " is-on" : ""}`} aria-pressed={!value} onClick={() => onChange(null)}>
          {allLabel}
        </button>
      )}
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          className={`tn-chip${value === o.key ? " is-on" : ""}`}
          aria-pressed={value === o.key}
          onClick={() => onChange(value === o.key ? null : o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ChoiceList({ name, options, value, onChange }) {
  return (
    <div className="tn-choices" role="radiogroup">
      {options.map((o) => (
        <label key={o.key} className={`tn-choice${value === o.key ? " is-on" : ""}`}>
          <input type="radio" name={name} value={o.key} checked={value === o.key} onChange={() => onChange(o.key)} />
          <span className="tn-choice__dot" aria-hidden="true" />
          <span>
            <span className="tn-choice__label">{o.label}</span>
            {o.help && <span className="tn-choice__help">{o.help}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

export default function TiendaPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const category = params.get("cat");

  const [loadState, setLoadState] = useState("loading");
  const [business, setBusiness] = useState(null);
  const [bookingEnabled, setBookingEnabled] = useState(false);
  const [mpEnabled, setMpEnabled] = useState(false);
  // Vuelta de Mercado Pago: /tienda/:slug?pedido=<token>.
  const returnToken = params.get("pedido");
  const [retorno, setRetorno] = useState(null); // { code, pago_estado, status, total, customer_first_name } | { error }
  const [paying, setPaying] = useState(false);
  const [products, setProducts] = useState([]);
  // El carrito guardado se valida recién cuando llegan los productos.
  const [cart, setCart] = useState([]);
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, ...readJSON(formKey(slug), {}), notes: "" }));
  const [sheet, setSheet] = useState(null); // null | "cart" | "checkout"
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(null); // { code, link, firstName, saved }
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null); // { message, fallback }

  useEffect(() => {
    let active = true;
    getTienda(slug)
      .then((data) => {
        if (!active) return;
        setBusiness(data.business);
        setBookingEnabled(Boolean(data.booking_enabled));
        setMpEnabled(Boolean(data.mp_enabled));
        setProducts(data.products ?? []);
        const disponibles = new Map((data.products ?? []).filter((p) => p.disponible).map((p) => [p.id, p]));
        setCart(sanitizeCart(readJSON(cartKey(slug), []), (id) => disponibles.get(id) ?? null));
        setLoadState("ready");
      })
      .catch((err) => {
        if (active) setLoadState(err?.status === 404 ? "not_found" : "error");
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!returnToken) return undefined;
    let active = true;
    let intentos = 0;
    let timer = null;
    const mpDijoAprobado = params.get("status") === "approved" || params.get("collection_status") === "approved";
    const consultar = () => {
      getPedidoPublico(slug, returnToken)
        .then((data) => {
          if (!active) return;
          setRetorno(data);
          // El aviso de Mercado Pago puede tardar unos segundos.
          if (mpDijoAprobado && data.pago_estado !== "aprobado" && intentos < 4) {
            intentos += 1;
            timer = setTimeout(consultar, 2500);
          }
        })
        .catch(() => active && setRetorno({ error: true }));
    };
    consultar();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [slug, returnToken, params]);

  useEffect(() => {
    if (loadState === "ready") writeJSON(cartKey(slug), cart);
  }, [slug, cart, loadState]);

  useEffect(() => {
    if (business?.name) document.title = `Tienda · ${business.name}`;
  }, [business]);

  const updateParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(params);
      for (const [k, v] of Object.entries(changes)) {
        if (v == null) next.delete(k);
        else next.set(k, v);
      }
      setParams(next, { replace: true });
    },
    [params, setParams]
  );

  const productById = useMemo(() => {
    const map = new Map(products.map((p) => [p.id, p]));
    return (id) => map.get(id) ?? null;
  }, [products]);
  const summary = useMemo(() => cartSummary(cart, productById), [cart, productById]);
  const qtyOf = (id) => cart.find((l) => l.id === id)?.qty || 0;

  // Las categorías son las que el local usa en el PetShop.
  const categories = useMemo(
    () =>
      [...new Set(products.map((p) => p.category).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "es"))
        .map((c) => ({ key: c, label: c })),
    [products]
  );
  const visible = useMemo(
    () => (category ? products.filter((p) => p.category === category) : products),
    [products, category]
  );

  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function openCheckout() {
    setSheet("checkout");
  }

  function finish(code, saved, payRetryToken = null) {
    const text = buildOrderMessage({ code, summary, form, shopName: business.name });
    const link = whatsappLink(business.whatsapp, text);
    const { name, phone, petName, isPro, business: shopName, address } = form;
    writeJSON(formKey(slug), { name, phone, petName, isPro, business: shopName, address });
    setSent({ code, link, firstName: name.trim().split(/\s+/)[0], saved, payRetryToken });
    setCart([]);
    setSheet(null);
    setSendError(null);
  }

  async function retryPayment(token) {
    setPaying(true);
    try {
      const res = await pagarPedido(slug, token);
      if (res.checkout_url) window.location.assign(res.checkout_url);
    } catch {
      setRetorno((r) => ({ ...(r ?? {}), retryError: true }));
      setSent((s) => (s ? { ...s, retryError: true } : s));
    } finally {
      setPaying(false);
    }
  }

  function leaveReturn() {
    const next = new URLSearchParams(params);
    ["pedido", "status", "collection_status", "payment_id", "collection_id", "external_reference",
      "payment_type", "merchant_order_id", "preference_id", "site_id", "processing_mode", "merchant_account_id"].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
    setRetorno(null);
  }

  // Si el backend no responde, el pedido igual puede salir por WhatsApp.
  function sendByWhatsAppOnly() {
    const code = orderCode();
    finish(code, false);
    const text = buildOrderMessage({ code, summary, form, shopName: business.name });
    window.open(whatsappLink(business.whatsapp, text), "_blank", "noopener");
  }

  async function sendOrder() {
    const errs = validateCheckout(form);
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      const first = Object.keys(errs)[0];
      document.getElementById(`tn-${first}`)?.focus();
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      const res = await createPedido(slug, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        pet_name: form.isPro ? null : form.petName.trim() || null,
        is_pro: Boolean(form.isPro),
        business_name: form.isPro ? form.business.trim() : null,
        delivery: form.delivery,
        address: needsAddress(form.delivery) ? form.address.trim() : null,
        // Una elección vieja de Mercado Pago no vale si el local lo desconectó.
        payment: form.payment === "mercadopago" && !mpEnabled ? null : form.payment || null,
        notes: form.notes.trim() || null,
        website: form.website || "",
        items: cart.map((l) => ({ product_id: l.id, quantity: l.qty, note: l.note?.trim() || null })),
      });
      if (res.checkout_url) {
        // El carrito ya es un pedido: se vacía antes de salir a pagar.
        const { name, phone, petName, isPro, business: shopName, address } = form;
        writeJSON(formKey(slug), { name, phone, petName, isPro, business: shopName, address });
        writeJSON(cartKey(slug), []);
        window.location.assign(res.checkout_url);
        return;
      }
      finish(res.code, true, res.payment_error ? res.token : null);
    } catch (err) {
      if (err?.status === 409) {
        // Algo se agotó o se despublicó mientras armaba el pedido: se recarga.
        try {
          const data = await getTienda(slug);
          setProducts(data.products ?? []);
          const disponibles = new Map((data.products ?? []).filter((p) => p.disponible).map((p) => [p.id, p]));
          setCart((c) => sanitizeCart(c, (id) => disponibles.get(id) ?? null));
        } catch {
          /* se queda con lo que había */
        }
        setSendError({ message: "Uno de los productos se agotó recién. Revisá el pedido y volvé a enviarlo." });
        setSheet("cart");
      } else if (err?.status === 429) {
        setSendError({ message: "Ya tenés varios pedidos esperando confirmación. Escribinos por WhatsApp y lo vemos.", fallback: true });
      } else if (err?.status === 400) {
        setSendError({ message: "Revisá los datos: el celular o la dirección no parecen válidos." });
      } else {
        setSendError({ message: "No pudimos registrar el pedido. Revisá tu conexión o mandalo por WhatsApp.", fallback: true });
      }
    } finally {
      setSending(false);
    }
  }

  // ── Estados de carga ────────────────────────────────────────────────
  if (loadState === "loading") {
    return (
      <div className="bk-page">
        <div className="bk-center">
          <p className="bk-loading-text"><PawIcon size={16} /> Cargando la tienda…</p>
        </div>
      </div>
    );
  }
  if (loadState === "not_found") {
    return (
      <div className="bk-page">
        <div className="bk-center">
          <h1 className="bk-center__title">No encontramos esta tienda</h1>
          <p className="bk-center__text">Revisá el link o pedíselo de nuevo a la peluquería.</p>
        </div>
      </div>
    );
  }
  if (loadState === "error") {
    return (
      <div className="bk-page">
        <div className="bk-center">
          <h1 className="bk-center__title">Algo salió mal</h1>
          <p className="bk-center__text">Revisá tu conexión y probá recargar la página.</p>
          <Button onClick={() => window.location.reload()}>Reintentar</Button>
        </div>
      </div>
    );
  }

  const themeStyle = accentStyle(business.primary_color);
  const pageClass = `bk-page tn-page${summary.count > 0 ? " has-cart" : ""}`;
  const canOrder = Boolean(whatsappLink(business.whatsapp));
  const waHello = whatsappLink(business.whatsapp, "¡Hola! Tengo una consulta sobre la tienda.");

  // ── Vuelta de Mercado Pago ──────────────────────────────────────────
  if (returnToken) {
    const pago = retorno?.pago_estado;
    const aprobado = pago === "aprobado";
    const pendiente = pago === "pendiente" && (params.get("status") === "approved" || params.get("collection_status") === "approved" || params.get("status") === "pending" || params.get("collection_status") === "in_process");
    const wa = retorno?.code ? whatsappLink(business.whatsapp, `¡Hola! Te escribo por mi pedido ${retorno.code}.`) : null;
    return (
      <div className={pageClass} style={themeStyle}>
        <div className="bk-wrap bk-done">
          {!retorno ? (
            <p className="bk-loading-text"><PawIcon size={16} /> Buscando tu pedido…</p>
          ) : retorno.error ? (
            <>
              <h1 className="bk-done__title">No encontramos el pedido</h1>
              <p className="bk-done__lead">Revisá el link o escribinos por WhatsApp.</p>
            </>
          ) : aprobado ? (
            <>
              <Celebration accent={themeStyle["--accent"]} />
              <h1 className="bk-done__title">¡Pago aprobado, {retorno.customer_first_name}!</h1>
              <p className="bk-done__lead">
                Tu pedido <strong>{retorno.code}</strong> está pagado ({money(retorno.total)}). La peluquería lo prepara y te
                avisa por WhatsApp.
              </p>
            </>
          ) : pendiente ? (
            <>
              <h1 className="bk-done__title">Estamos confirmando tu pago</h1>
              <p className="bk-done__lead">
                Tu pedido <strong>{retorno.code}</strong> quedó registrado. Apenas Mercado Pago confirme el pago, la peluquería
                lo prepara. No hace falta que vuelvas a pagar.
              </p>
            </>
          ) : (
            <>
              <h1 className="bk-done__title">El pago no se completó</h1>
              <p className="bk-done__lead">
                Tu pedido <strong>{retorno.code}</strong> quedó registrado, pero sin pagar. Podés intentar de nuevo o pagar al
                retirarlo.
              </p>
              {retorno.status !== "cancelado" && (
                <Button size="lg" className="bk-btn--block" disabled={paying} onClick={() => retryPayment(returnToken)}>
                  {paying ? "Abriendo Mercado Pago…" : "Pagar con Mercado Pago"}
                </Button>
              )}
              {retorno.retryError && <Notice variant="error">No pudimos abrir Mercado Pago. Probá en un rato o escribinos.</Notice>}
            </>
          )}
          {wa && (
            <Button variant="whatsapp-outline" className="bk-btn--block" href={wa}>
              <WhatsAppIcon /> Escribir por WhatsApp
            </Button>
          )}
          <button type="button" className="bk-link bk-again tn-again" onClick={leaveReturn}>
            Seguir comprando
          </button>
        </div>
      </div>
    );
  }

  // ── Pedido enviado ──────────────────────────────────────────────────
  if (sent) {
    return (
      <div className={pageClass} style={themeStyle}>
        <div className="bk-wrap bk-done">
          <Celebration accent={themeStyle["--accent"]} />
          <h1 className="bk-done__title">¡Gracias, {sent.firstName}!</h1>
          {sent.saved ? (
            <p className="bk-done__lead">
              Recibimos tu pedido <strong>{sent.code}</strong>. La peluquería lo confirma y te escribe por WhatsApp. Si
              querés avisar ya, mandá el mensaje.
            </p>
          ) : (
            <p className="bk-done__lead">
              Tu pedido <strong>{sent.code}</strong> quedó armado en WhatsApp. <strong>Tocá enviar</strong> en el chat y
              te respondemos para confirmar stock, precio final y entrega.
            </p>
          )}
          {sent.payRetryToken && (
            <>
              <Notice variant="warn">No pudimos abrir Mercado Pago. El pedido quedó registrado: podés reintentar el pago o pagar al retirar.</Notice>
              <Button size="lg" className="bk-btn--block" disabled={paying} onClick={() => retryPayment(sent.payRetryToken)}>
                {paying ? "Abriendo Mercado Pago…" : "Pagar con Mercado Pago"}
              </Button>
              {sent.retryError && <Notice variant="error">Sigue sin responder. Probá en un rato.</Notice>}
            </>
          )}
          {sent.link && (
            <Button variant="whatsapp" size="lg" className="bk-btn--block" href={sent.link}>
              <WhatsAppIcon /> {sent.saved ? "Avisar por WhatsApp" : "Abrir WhatsApp de nuevo"}
            </Button>
          )}
          <button type="button" className="bk-link bk-again tn-again" onClick={() => setSent(null)}>
            Seguir comprando
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={pageClass} style={themeStyle}>
      <header className="tn-hero">
        <PawWatermark />
        <div className="bk-wrap">
          <div className="tn-hero__top">
            <ShopAvatar name={business.name} logoUrl={business.logo_url} size={52} />
            <div className="tn-hero__id">
              <p className="tn-hero__kicker">Tienda</p>
              <h1 className="tn-hero__name">{business.name}</h1>
            </div>
            <button type="button" className="tn-cart-btn" onClick={() => setSheet("cart")} aria-label={`Ver pedido, ${summary.count} productos`}>
              <CartIcon />
              {summary.count > 0 && <span className="tn-cart-btn__count">{summary.count}</span>}
            </button>
          </div>
          <p className="tn-hero__lead">Lo que usamos en la peluquería, para tu perro. Pedilo y retiralo, o te lo llevamos.</p>
          <div className="tn-hero__links">
            {bookingEnabled && (
              <Link className="tn-pill" to={`/reservar/${slug}`}>
                <CalendarIcon size={15} /> Reservar turno
              </Link>
            )}
            {waHello && (
              <a className="tn-pill" href={waHello} target="_blank" rel="noreferrer">
                <WhatsAppIcon size={15} /> Consultas
              </a>
            )}
            {business.address && (
              <a className="tn-pill" href={mapsLink(business.address)} target="_blank" rel="noreferrer">
                <PinIcon size={15} /> Cómo llegar
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="bk-wrap tn-main">
        {!canOrder && (
          <Notice variant="warn">
            Esta tienda todavía no tiene un WhatsApp cargado para recibir pedidos. Podés mirar el catálogo y consultarnos en la peluquería.
          </Notice>
        )}


        {categories.length > 1 && (
          <Chips options={categories} value={category} onChange={(v) => updateParams({ cat: v })} label="Categorías" allLabel="Todo" />
        )}

        {products.length === 0 && (
          <Notice variant="info">Todavía no hay productos publicados. Volvé en unos días o escribinos por WhatsApp.</Notice>
        )}

        <div className="tn-grid">
          {visible.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              qty={qtyOf(p.id)}
              onAdd={() => setCart((c) => addToCart(c, p.id))}
              onQty={(q) => setCart((c) => setQty(c, p.id, q))}
            />
          ))}
        </div>

        <p className="tn-fineprint">
          Los precios pueden cambiar sin aviso y se confirman por WhatsApp junto con el stock. Las fotos son ilustrativas.
        </p>
        <p className="bk-powered">
          Tienda con <strong>Pelucann</strong>
        </p>
      </main>

      {summary.count > 0 && sheet === null && (
        <div className="bk-bar tn-bar">
          <div className="bk-bar__inner tn-bar__inner">
            <div className="tn-bar__text">
              <p className="bk-bar__line1">
                {summary.count} {summary.count === 1 ? "producto" : "productos"}
                {summary.total > 0 && ` · ${money(summary.total)}`}
              </p>
              {summary.quoteCount > 0 && <p className="tn-bar__line2">+ {summary.quoteCount} a cotizar</p>}
            </div>
            <Button onClick={() => setSheet("cart")}>
              <CartIcon size={18} /> Ver pedido
            </Button>
          </div>
        </div>
      )}

      <BottomSheet open={sheet === "cart"} onClose={() => setSheet(null)} labelledBy="tn-cart-title">
        <h2 id="tn-cart-title" className="bk-sheet__title">Tu pedido</h2>
        {sendError && !sendError.fallback && sheet === "cart" && <Notice variant="warn">{sendError.message}</Notice>}
        {summary.lines.length === 0 ? (
          <>
            <p className="bk-sheet__text">Todavía no agregaste nada.</p>
            <Button variant="secondary" className="bk-btn--block" onClick={() => setSheet(null)}>
              Ver productos
            </Button>
          </>
        ) : (
          <>
            <ul className="tn-lines">
              {summary.lines.map((l) => {
                const hint = noteHint(l.product);
                return (
                  <li key={l.product.id} className="tn-line">
                    <div className="tn-line__art">
                      <ProductArt product={l.product} />
                    </div>
                    <div className="tn-line__info">
                      <p className="tn-line__name">{l.product.name}</p>
                      <p className="tn-line__meta">
                        {l.qty} × {money(l.product.price)} = {money(l.subtotal)}
                      </p>
                      {hint && (
                        <input
                          className="tn-line__note"
                          value={l.note}
                          placeholder={hint}
                          aria-label={`Aclaración para ${l.product.name}`}
                          maxLength={120}
                          onChange={(e) => setCart((c) => setNote(c, l.product.id, e.target.value))}
                        />
                      )}
                    </div>
                    <Stepper qty={l.qty} label={l.product.name} onChange={(q) => setCart((c) => setQty(c, l.product.id, q))} />
                  </li>
                );
              })}
            </ul>
            <div className="tn-total">
              <span>Total</span>
              <strong>{summary.total > 0 ? money(summary.total) : "A cotizar"}</strong>
            </div>
            {summary.quoteCount > 0 && summary.total > 0 && (
              <p className="tn-total__note">Más {summary.quoteCount === 1 ? "1 producto" : `${summary.quoteCount} productos`} que te cotizamos por WhatsApp.</p>
            )}
            <Button size="lg" className="bk-btn--block" disabled={!canOrder} onClick={openCheckout}>
              Continuar
            </Button>
            <Button variant="ghost" className="bk-btn--block" onClick={() => setSheet(null)}>
              Seguir comprando
            </Button>
          </>
        )}
      </BottomSheet>

      <BottomSheet open={sheet === "checkout"} onClose={() => setSheet(null)} labelledBy="tn-checkout-title">
        <h2 id="tn-checkout-title" className="bk-sheet__title">¿A nombre de quién?</h2>
        <p className="bk-sheet__text">Te llega la confirmación por WhatsApp. No se cobra nada todavía.</p>
        <div className="bk-form tn-form">
          <Field label="Tu nombre" required htmlFor="tn-name" error={errors.name}>
            <input id="tn-name" className="bk-input" autoComplete="name" value={form.name} onChange={(e) => setField("name", e.target.value)} />
          </Field>
          <Field label="Celular" required htmlFor="tn-phone" error={errors.phone}>
            <input
              id="tn-phone"
              className="bk-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="11 2345 6789"
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
            />
          </Field>
          <label className="bk-check tn-check">
            <input type="checkbox" checked={form.isPro} onChange={(e) => setField("isPro", e.target.checked)} />
            <span>Compro para mi peluquería</span>
          </label>
          {form.isPro ? (
            <Field label="Nombre de la peluquería" required htmlFor="tn-business" error={errors.business}>
              <input id="tn-business" className="bk-input" value={form.business} onChange={(e) => setField("business", e.target.value)} />
            </Field>
          ) : (
            <Field label="¿Cómo se llama tu perro?" optional htmlFor="tn-petName" help="Así lo encontramos en la agenda.">
              <input id="tn-petName" className="bk-input" value={form.petName} onChange={(e) => setField("petName", e.target.value)} />
            </Field>
          )}

          <fieldset className="tn-fieldset" id="tn-delivery" tabIndex={-1}>
            <legend className="bk-field__label">¿Cómo lo recibís? <span className="bk-field__req">*</span></legend>
            <ChoiceList name="delivery" options={DELIVERY_OPTIONS} value={form.delivery} onChange={(v) => setField("delivery", v)} />
            {errors.delivery && <p className="bk-field__error">{errors.delivery}</p>}
          </fieldset>

          {needsAddress(form.delivery) && (
            <Field label="Dirección" required htmlFor="tn-address" error={errors.address}>
              <input
                id="tn-address"
                className="bk-input"
                autoComplete="street-address"
                placeholder="Calle, número, piso"
                value={form.address}
                onChange={(e) => setField("address", e.target.value)}
              />
            </Field>
          )}

          <fieldset className="tn-fieldset">
            <legend className="bk-field__label">¿Cómo preferís pagar? <span className="bk-field__opt">(opcional)</span></legend>
            <ChoiceList name="payment" options={paymentOptionsFor(mpEnabled)} value={form.payment} onChange={(v) => setField("payment", v)} />
          </fieldset>

          <Field label="Algo más" optional htmlFor="tn-notes">
            <textarea id="tn-notes" className="bk-textarea" rows={2} value={form.notes} onChange={(e) => setField("notes", e.target.value)} />
          </Field>
        </div>
        {sendError && (
          <div className="tn-send-error">
            <Notice variant="error" role="alert">{sendError.message}</Notice>
            {sendError.fallback && canOrder && (
              <Button variant="whatsapp-outline" className="bk-btn--block" onClick={sendByWhatsAppOnly}>
                <WhatsAppIcon /> Mandarlo por WhatsApp
              </Button>
            )}
          </div>
        )}
        {/* Trampa para bots: una persona no ve ni completa este campo. */}
        <input
          className="bk-hp"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={form.website || ""}
          onChange={(e) => setField("website", e.target.value)}
        />
        <Button size="lg" className="bk-btn--block" disabled={sending} onClick={sendOrder}>
          {sending ? "Enviando…" : form.payment === "mercadopago" && mpEnabled ? "Ir a pagar con Mercado Pago" : "Enviar pedido"}
        </Button>
        <Button variant="ghost" className="bk-btn--block" onClick={() => setSheet("cart")}>
          Volver al pedido
        </Button>
      </BottomSheet>
    </div>
  );
}
