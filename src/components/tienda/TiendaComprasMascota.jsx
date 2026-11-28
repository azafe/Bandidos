// src/components/tienda/TiendaComprasMascota.jsx
// En la ficha de la mascota: lo que su dueño pidió en la tienda online (por
// la mascota o por el celular del dueño). No se muestra si no hay pedidos.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getPedidos } from "../../services/tiendaApi";
import { ESTADOS, formatFechaHora } from "../../lib/tienda/pedidos";
import "../../styles/tienda-pedidos.css";

const money = (n) => `$${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(Number(n) || 0)}`;

export default function TiendaComprasMascota({ petId }) {
  const [pedidos, setPedidos] = useState([]);

  useEffect(() => {
    if (!petId) return undefined;
    let active = true;
    getPedidos({ petId })
      .then((data) => active && setPedidos(data.items ?? []))
      .catch(() => active && setPedidos([])); // la ficha no depende de esto
    return () => {
      active = false;
    };
  }, [petId]);

  if (pedidos.length === 0) return null;
  const comprado = pedidos
    .filter((p) => ["confirmado", "listo", "entregado"].includes(p.status))
    .reduce((acc, p) => acc + Number(p.total || 0), 0);

  return (
    <section className="card tp-ficha" aria-labelledby={`tp-ficha-${petId}`}>
      <h2 id={`tp-ficha-${petId}`} className="card-title">
        Compras en la tienda
      </h2>
      {comprado > 0 && <p className="card-subtitle">Total comprado: {money(comprado)}</p>}
      {pedidos.slice(0, 8).map((p) => (
        <div key={p.id} className="tp-ficha__row">
          <div>
            <strong>{p.code}</strong> · {formatFechaHora(p.created_at)}
            <div className="tp-ficha__items">{p.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div>{money(p.total)}</div>
            <div className="tp-ficha__items">{ESTADOS[p.status]?.label ?? p.status}</div>
          </div>
        </div>
      ))}
      <Link to="/petshop/pedidos?vista=cerrados" className="ps-link">
        Ver pedidos online →
      </Link>
    </section>
  );
}
