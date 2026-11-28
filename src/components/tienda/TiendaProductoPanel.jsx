// src/components/tienda/TiendaProductoPanel.jsx
// En el detalle de un producto del PetShop: publicarlo en la tienda online,
// con la descripción y la foto que ve el cliente. Se guarda aparte del resto
// del producto (precio y stock siguen en "Editar").
import { useEffect, useState } from "react";
import { apiRequest } from "../../services/apiClient";
import { showApiError } from "../../utils/errorDialog";
import PhotoUpload from "../ui/PhotoUpload";

export default function TiendaProductoPanel({ product, onSaved }) {
  const [enTienda, setEnTienda] = useState(Boolean(product.en_tienda));
  const [descripcion, setDescripcion] = useState(product.descripcion || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnTienda(Boolean(product.en_tienda));
    setDescripcion(product.descripcion || "");
  }, [product.id, product.en_tienda, product.descripcion]);

  const dirty = enTienda !== Boolean(product.en_tienda) || descripcion.trim() !== (product.descripcion || "");

  async function save() {
    setSaving(true);
    try {
      const updated = await apiRequest(`/v2/petshop/products/${product.id}`, {
        method: "PUT",
        body: { en_tienda: enTienda, descripcion: descripcion.trim() || null },
      });
      onSaved?.(updated);
    } catch (err) {
      showApiError(err, "No se pudo guardar la publicación.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="tn-admin" aria-labelledby={`tn-admin-${product.id}`}>
      <h3 id={`tn-admin-${product.id}`} className="tn-admin__title">Tienda online</h3>
      <label className="tn-admin__check">
        <input type="checkbox" checked={enTienda} onChange={(e) => setEnTienda(e.target.checked)} />
        <span>
          Publicar en la tienda
          <small>Lo ven tus clientes en el link de la tienda. Si no hay stock, aparece como "sin stock".</small>
        </span>
      </label>
      <label className="form-field">
        <span>Descripción para la tienda</span>
        <textarea
          rows={2}
          maxLength={500}
          value={descripcion}
          placeholder="Ej.: Realza el blanco. El que usamos en caniches y bichones."
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </label>
      <div className="tn-admin__photo">
        <PhotoUpload
          photoUrl={product.foto_url}
          uploadPath={`/v2/petshop/products/${product.id}/photo`}
          onUploaded={(updated) => onSaved?.(updated)}
          label="Foto para la tienda"
          size={72}
          rounded={false}
          fallback={<span className="tn-admin__nophoto">Sin foto</span>}
        />
      </div>
      <button type="button" className="btn-primary" disabled={!dirty || saving} onClick={save}>
        {saving ? "Guardando…" : "Guardar en la tienda"}
      </button>
    </section>
  );
}
