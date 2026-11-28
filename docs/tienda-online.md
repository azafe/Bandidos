# Tienda online

La tienda vive dentro de Bandidos, no en un sistema aparte: los productos son
los del **PetShop** (un solo stock) y la página pública usa el mismo link y los
mismos datos del local que la web de reservas.

Link: `/tienda/:slug` (el mismo slug de `/reservar/:slug`).

## Etapa 1 (esta)

- **Publicar:** PetShop → tocar un producto → bloque "Tienda online": tilde
  *Publicar en la tienda*, descripción y foto. Al dar de alta un producto
  también se puede tildar. En la lista aparece la marca "En tienda".
- **Prender la tienda:** Reservas online → "La tienda online está
  prendida/apagada" (necesita el link guardado). Ahí están "Copiar link" y
  "Ver la tienda". La portada de reservas muestra el botón "Tienda" solo si
  está prendida.
- **Vitrina:** productos publicados, con foto o un dibujo según el nombre;
  categorías = las del PetShop. Sin stock se ve pero no se puede agregar;
  con 1 a 3 unidades dice "Quedan pocos". Nunca se muestra el costo, el
  proveedor, el SKU ni el stock exacto.
- **Pedido:** carrito (queda guardado en el celular) y checkout con nombre,
  celular, perro, entrega (retiro en la peluquería, con el próximo turno, con
  el Bandimóvil o envío) y forma de pago. Se manda armado por WhatsApp al
  número del local, con un código `BND-XXXX`.

Backend (`azafe/Bandidos-backend`): migración `038_tienda_online.sql`
(aplicar **antes** de desplegar), `GET /public/tienda/:slug`,
`POST /v2/petshop/products/:id/photo` y `tienda_enabled` en
`/v2/booking/settings`. Lógica en `src/tienda.js`, tests en
`tests/tienda.test.js`.

## Próximas etapas

2. Pedidos guardados en el panel: descuentan stock del PetShop y quedan en la
   ficha del cliente.
3. Pago con Mercado Pago.
4. Zonas de envío y pedidos como paradas del Bandimóvil.
5. Precios para peluquerías.

Las reglas de envío y de precios para peluquerías ya están escritas y
probadas en `azafe/bandidos-tienda` (`apps/backend/src/envio.js`,
`peluquerias.js`): se traen de ahí.
