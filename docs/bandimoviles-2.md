# Bandimóviles 2.0

Todo el día de traslados en una sola pantalla. Ya no hace falta ir a la agenda
clásica para asignar un chofer ni para registrar un cobro.

## Qué cambió

**Hoy** (`/traslados`) reemplaza al Inicio con guía. Cada traslado es una tarjeta
por mascota, con la búsqueda y la entrega juntas:

- **Asignar en un toque.** Chofer y móvil se eligen en la misma tarjeta. Si el otro
  tramo del viaje no tiene chofer, se asigna a los dos. Si ese chofer ya usa un móvil
  ese día, o hay un único móvil activo, el móvil se completa solo.
- **«Todos a Jorge».** Cuando hay tramos sin chofer, un botón por chofer asigna
  todos de una vez.
- **Editar el tramo** (hora, día, dirección, chofer, móvil) sin salir de la
  pantalla. Tocar la hora abre la edición.
- **Precio y cobro en la tarjeta.** Montos rápidos o «Sin cargo». El cobro se
  registra con dos preguntas (quién recibió la plata y cómo pagó), con el chofer
  de la entrega y Efectivo ya propuestos.
- **Por cobrar.** Los viajes terminados sin cobro siguen apareciendo, aunque sean
  de días anteriores (hasta 60 días), hasta que se registra el cobro.
- **Resumen arriba** (viajes, sin asignar, en camino, tramos listos y monto por
  cobrar). Cada número filtra las tarjetas. También se puede filtrar por chofer.
- **Cuentas con choferes en una frase**, por ejemplo «Jorge tiene que entregar
  $6.500 al local». El detalle y las confirmaciones siguen en Cuentas con choferes.

**Mis traslados** (chofer): arriba está la parada actual, después las siguientes y
al final las terminadas. Cada parada tiene botones grandes para Maps, avisar por
WhatsApp y llamar. Hay **dos toques por tramo**: «Ya tengo a Luna» / «Salí con
Luna» y después «Llegó al local» / «Entregué a Luna». La lista se actualiza sola
cada minuto y al volver a la app.

**Rutas por chofer** (`/traslados/dia`) conserva el orden de paradas y la revisión
de registros anteriores, con los mismos dos toques.

**Cuentas con choferes** (antes Rendiciones) muestra arriba de cada persona quién
le debe a quién. Si faltan datos del mes, lo dice en lugar de mostrar «al día».
**Resultados** muestra una ganancia provisoria solo cuando se conocen los cobros, el
pago a choferes y los gastos. Un importe desconocido nunca se toma como cero.

## 2.1: el chofer cobra y la Planilla agenda el traslado completo

**El chofer registra el cobro.** En «Mis traslados», cada parada con precio
muestra «💵 Me pagaron $8.000». El chofer elige cómo le pagaron y queda
registrado a su nombre: fuera de la caja del local, en su rendición, como
cualquier cobro de chofer. Se ve en «Hoy» como «Cobrado · Jorge · Transferencia».
Si el precio no está cargado, se le pide avisar al local. Si ya se cobró, aparece
«✓ Traslado cobrado». Se registra con la fecha de hoy de Argentina. Repetir el
mismo pedido no lo duplica.

**La Planilla agenda el traslado completo.** Al marcar «¿Va con traslado? Sí»
ahora se elige también:

- qué necesita: ida y vuelta, solo buscar o solo llevar;
- las horas de buscar y de llevar (opcionales);
- quién maneja y con qué móvil (opcional). Si hay un único móvil, se completa solo.

Así el traslado aparece en «Hoy» y en el celular del chofer listo para salir.

![Cobro desde el celular del chofer](imagenes/bandimoviles-2/chofer-cobro.png)

![Traslado completo desde la Planilla](imagenes/bandimoviles-2/planilla-traslado.png)

## 2.2: avisos por WhatsApp y notificaciones

**WhatsApp al cliente, según el momento.** Los mensajes se abren en WhatsApp ya
escritos, para revisarlos y enviarlos. No se mandan solos: para eso haría falta la
API de WhatsApp Business.

- Chofer, botón «Avisar»:
  - al buscar: «Voy en camino» y «Llegué»;
  - con la mascota a bordo: «Ya la tengo»;
  - al llevar: «Está lista», «Vamos para allá» y «Llegué».
- «Voy en camino» en una búsqueda también marca el tramo «En camino», así el local
  lo ve en Hoy.
- En Hoy, cada tramo ofrece el mensaje que corresponde a ese momento.
- **Recordar al cliente:** en Hoy, viendo un día futuro, cada viaje tiene un botón
  con el recordatorio listo («Te recordamos que mañana domingo pasamos a buscar a
  Simba a las 09:30… ¿Nos confirmás?»).

**Notificaciones push.**

- Al chofer, cuando le asignan un viaje, le cambian la hora, el día o la dirección,
  o le sacan un viaje (también si se cancela el turno). Solo para viajes de hoy en
  adelante. Los dos tramos del mismo viaje van en un solo aviso. Tocar la
  notificación abre Mis traslados.
- Al local, cuando un chofer registra un cobro: «💵 Jorge cobró $10.000 · Traslado
  de Toby · Transferencia».
- Los cambios de estado que hace el propio chofer no generan avisos.
- Los avisos se envían solo si la operación se guardó; si falla, no se envía nada.
- El chofer activa las notificaciones desde Mis traslados («🔔 Activá los avisos»)
  o desde el menú. Las cuentas de chofer siguen sin recibir los avisos generales de
  Agenda.
- Requiere las variables VAPID del backend, las mismas que ya usan los avisos de
  Agenda y del chat.

![Avisar al cliente desde el celular del chofer](imagenes/bandimoviles-2/chofer-aviso.png)

![Recordar al cliente el día anterior](imagenes/bandimoviles-2/recordar.png)

## Backend (`azafe/Bandidos-backend`)

No requiere migraciones.

- `GET /v2/traslados/tablero?fecha=YYYY-MM-DD` (admin, user, staff): viajes del
  día con tramos, precio y cobro, más `por_cobrar` de los últimos 60 días. Las
  cuentas de chofer no tienen acceso.
- `PATCH /v2/traslados/:id`: cambios parciales de un tramo (chofer, móvil,
  dirección, día, hora, notas). Conserva la zona y el resto de los datos.
- `POST /v2/traslados/asignar` `{ids, chofer_id?, vehiculo_id?}`: asignación en
  lote dentro de una transacción.
- `POST /v2/traslados/:id/cobro-chofer` `{payment_method_id}`: solo para una
  cuenta de chofer y sobre un tramo propio. La hoja de ruta ahora incluye
  `precio`, `bonificado`, `cobrado` y `medios_pago`, sin el detalle del cobro.
- `PATCH /v2/traslados/:id/estado` ahora admite avanzar varios pasos (por ejemplo,
  de pendiente a retirado). Nunca retrocede.

Las validaciones de siempre siguen vigentes: un tramo entregado no cambia, no se
sale sin dirección, chofer y móvil, y las referencias deben ser del mismo local.

## Publicación

Primero el backend, después el frontend. El frontend nuevo necesita los endpoints
nuevos. Con el backend nuevo, el frontend anterior sigue funcionando.

## Verificación

- Backend: 254 pruebas (incluye `tests/traslados-tablero.test.js` con PostgreSQL
  embebido). Una prueba anterior se ajustó porque ahora se puede avanzar varios
  pasos.
- Frontend: `npm test` (118 pruebas, incluye `bandimoviles.test.js`), build/PWA y
  ESLint de los archivos tocados.
- Navegador (Chromium, 390 y 1440 px, sin desbordes ni errores) contra el backend
  real con una base descartable y datos ficticios: asignar todos a un chofer con
  móvil sugerido, cargar precio, a bordo y entregado, cambiar la hora, cobrar por
  transferencia, cobrar un viaje del día anterior, el chofer avanzando su parada y
  el chofer sin acceso a Resultados. No se probó en un iPhone físico.

## Capturas

![Hoy en celular](imagenes/bandimoviles-2/hoy-movil.png)

![Hoy en escritorio](imagenes/bandimoviles-2/hoy-escritorio.png)

![Mis traslados del chofer](imagenes/bandimoviles-2/chofer-movil.png)
