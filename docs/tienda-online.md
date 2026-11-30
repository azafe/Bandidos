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

## Etapa 2: pedidos en el panel

- **El pedido se guarda.** Al tocar "Enviar pedido", la tienda lo registra en
  el backend (precios del servidor, solo productos publicados con stock) y
  muestra el código. El mensaje de WhatsApp queda como aviso opcional. Si el
  backend no responde, ofrece mandarlo solo por WhatsApp como antes.
- **PetShop → Pedidos online** (`/petshop/pedidos`), con la cantidad de nuevos
  en el botón del PetShop y aviso push al local:
  - *Nuevos*: no tocan el stock. Muestra si algún producto no alcanza.
  - *Confirmar* (eligiendo el medio de pago, sugerido por lo que eligió el
    cliente): crea una **venta del PetShop**, descuenta stock y entra en los
    reportes. Avisa si algo quedó en negativo.
  - *Marcar listo*, *Entregado*, y *Cancelar* (si estaba confirmado, borra la
    venta y el stock vuelve).
  - Botón para avisarle al cliente por WhatsApp.
- **Ficha de la mascota:** "Compras en la tienda", por la mascota (mismo
  celular y nombre) o por el celular del dueño.

Backend: migración `039_tienda_pedidos.sql` (aplicar **antes** de desplegar),
`POST /public/tienda/:slug/pedidos`, `GET /v2/tienda/pedidos`,
`POST /v2/tienda/pedidos/:id/estado`. Lógica en `src/tiendaPedidos.js`, tests
en `tests/tienda-pedidos.test.js`.

## Etapa 3: pago con Mercado Pago

Cada local cobra en **su propia cuenta** de Mercado Pago.

- **Conectar:** Reservas online → tienda prendida → «Cobrar con Mercado Pago»:
  el admin pega el Access Token de producción (`APP_USR-…`). El backend lo
  valida con Mercado Pago y lo guarda **cifrado**; en pantalla solo se ve la
  cuenta y los últimos 4 caracteres. Se puede desconectar.
- **Tienda:** con la cuenta conectada aparece «Mercado Pago: pagás ahora». El
  pedido se guarda y el cliente va al Checkout de Mercado Pago. Al volver
  (`/tienda/:slug?pedido=<token>`) ve si el pago se aprobó, está en proceso o
  no se completó (con botón para reintentar). Si Mercado Pago no responde al
  armar el pago, el pedido queda igual y se puede reintentar.
- **Panel:** cada pedido muestra el estado del pago («Pagado con Mercado
  Pago», «Pago pendiente», «Pago rechazado»…) y sugiere el medio de pago
  «Mercado Pago» al confirmar. Confirmar sigue siendo manual. Cancelar un
  pedido pagado avisa que la devolución se hace desde Mercado Pago.
- **Seguridad:** el aviso de Mercado Pago no se cree: el backend consulta el
  pago con el token del local y controla pedido, monto y moneda.

Backend: migración `040_tienda_mercadopago.sql` y la variable **`MP_TOKEN_KEY`**
en el servidor (32 bytes: `openssl rand -base64 32`). La vuelta del pago usa
`PUBLIC_APP_URL` (o el origen de `PASSWORD_RESET_URL_BASE`).

## Próximas etapas

4. Zonas de envío y pedidos como paradas del Bandimóvil.
5. Precios para peluquerías.

Las reglas de envío y de precios para peluquerías ya están escritas y
probadas en `azafe/bandidos-tienda` (`apps/backend/src/envio.js`,
`peluquerias.js`): se traen de ahí.
