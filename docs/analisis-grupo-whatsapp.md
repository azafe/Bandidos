# Análisis del grupo «Bandidos 2.0» y qué llevar a la app

Período analizado: 11/11/2026 al 1/12/2026 (unas 3 semanas, ~1.600 líneas).
Participan recepción (cuenta «Bandidos peluquería canina»), Flor (encargada),
J y Cesar (traslados y compras) y Álvaro (la app).

> Este documento no copia teléfonos ni direcciones de clientes del chat.

## 1. Qué pasa en el grupo, en números

| Qué se hace por el grupo | Veces en 3 semanas |
|---|---|
| Listas de traslados escritas a mano (TRASLADO LUNES…) | **50** |
| «Le doy X en efectivo, le falta pasarle Y» (pago a peluqueras) | **34** |
| Retiros de plata («Flor retira», «J retiró 250 mil») | **26** |
| «Dejo en efectivo de servicios / petshop» | **21** |
| Imágenes (fotos de la agenda, del cuaderno, de productos, de perros) | **116** |
| Teléfonos sueltos de clientes («3815…», «381… Luciano») | ~20 |
| Pedidos de link de pago con tarjeta | 2 |
| Propinas anotadas en el chat | 5 |

El grupo funciona como **cuaderno, caja, planilla de sueldos, hoja de ruta y
lista de compras**, todo mezclado con charla del equipo. Lo social (pizzas,
stickers, Bandifest) está bien que quede ahí; el resto es lo que hay que
llevar a la app.

## 2. Hallazgo principal: la app ya lo hace, pero no se usa

El 14/11 se mandó al grupo la lista de lo que la app ya resuelve (traslados,
rendiciones, cierre, link de reservas, Mi cuenta). **Después de ese mensaje,
el grupo siguió igual**: 40 de las 50 listas de traslados y casi todos los
cierres son posteriores.

Por qué, según lo que se ve en el chat:

1. **El texto de la app es peor que el que escriben a mano.** El 28/11 se pegó
   en el grupo la lista generada por la app: salió «Sin horario» en todos,
   cada mascota aparecía dos veces (buscar y llevar) y J respondió «Falta uno».
   Recepción escribe un bloque por mascota con hora, dirección + monto,
   dueño, nombre + raza + «nuevo» y avisos («tira mordiscón»). Causa en el
   código: `textoTrasladosDia` (`src/lib/mensajesGrupo.js`) usa la hora del
   tramo y, si no está cargada, pone «Sin horario»; además arma un bloque por
   tramo, no por mascota.
2. **El cierre de la app no cubre lo que ellas cierran.** La planilla calcula
   cuánto le toca a cada peluquera, pero el cierre real del día incluye:
   cuánto se le dio en efectivo, cuánto quedó debiendo (y lo de días
   anteriores), propinas, efectivo de servicios y de petshop por separado,
   retiros de socios y lo que se le paga al chofer por traslados, separado en
   efectivo y transferencia.
3. **Lo que la app guarda solo en el dispositivo** (lista de espera, quién
   viene cada día, horarios de peluqueras) no lo ve nadie más, así que se
   sigue avisando por el grupo.
4. **Todavía hay cuaderno.** El 16/11 se mandó la «última foto del cuaderno» y
   el 12/11 un turno no se agendó («la Tamara se olvidó de agendar a Mora»).

**Conclusión:** la prioridad no es sumar pantallas nuevas, sino que lo que la
app copia para WhatsApp sea **igual o mejor** que lo que escriben a mano y que
el cierre de la app sea el cierre real.

## 3. Propuestas, por prioridad

### Prioridad 1 — que la app reemplace los mensajes de todos los días

**1.1 Lista de traslados con el formato del equipo.**
- Un bloque por mascota (no por tramo), con el encabezado que ya usan:
  `TRASLADOS MARTES 1/12`.
- Hora: la del tramo o, si falta, la del turno. Nunca «Sin horario» si el
  turno tiene hora.
- `Dirección: … $7.000 (efectivo/transferencia)`, `Dueño: nombre + tel.`,
  `Bandido: LEÓN, caniche negro, nuevo` y la nota de comportamiento de la
  ficha (hoy se escribe a mano: «tira mordiscón cuando lo querés agarrar»).
- Botones «Copiar lo que queda hoy» y «Copiar mañana». Hoy la lista de un día
  se reenvía completa 3 o 4 veces cada vez que se suma uno.

**1.2 Cierre del día = cierre real.** En la planilla, al cierre:
- Por peluquera: *le corresponde* (ya existe) · *se le da en efectivo* ·
  *se le transfiere* · *queda pendiente*, sumando lo pendiente de días
  anteriores. Que se registre como pago en su cuenta (lo que hoy está en
  `/v2/employees/:id/payments`, solo para administración). Esto evita lo del
  28/11 («¿o vos le pasaste algo de eso?»: no se sabía qué ya se había pagado).
- Chofer: «Traslados J: 09hs $7.000 efectivo + León $6.000 transfe… = $18.000».
  Sale solo de Bandimóviles. El 25/11 se olvidaron uno ($13.000) y hubo que
  corregirlo por el grupo.
- Caja: efectivo de servicios y de petshop por separado, retiros (quién y
  cuánto) y «queda en caja». Que el texto copiado tenga el mismo orden que el
  que manda recepción.

**1.3 Propinas.** Campo «propina» al terminar el turno, para una peluquera,
que se suma a su liquidación del día. Hoy se anota en texto («+ propina de
Delia $1.500»).

**1.4 Link de pago con tarjeta desde el turno.** Recepción pide por el grupo
«me hacen un link de tarjeta de $34.500» y espera a un socio. La tienda ya
tiene Mercado Pago conectado: un botón en el turno que genere el link por el
saldo y lo deje listo para mandar al cliente.

### Prioridad 2 — lo que hoy se pierde

**2.1 Lista de espera en la base**, no en el navegador. Casos del chat: «Panda
esperando un turnito, vive al lado, 19hs», «Mylo esperando si se desocupa
algo», «si alguien cancela, Dibu antes del sábado», «si hay lugar para baño
hoy 19hs avisarle a India». Cada pedido con: mascota, servicio, desde/hasta
cuándo y franja. Cuando se cancela o se libera un renglón, la planilla lo
muestra y deja el mensaje de WhatsApp listo para el cliente.

**2.2 Bandeja de «pendientes de agendar».** Pegar teléfono + nombre + mascota
(«381… Diego/Julieta, Baby») y que quede pendiente hasta agendarlo o
descartarlo, avisando si el teléfono ya es de un cliente.

**2.3 Próximo turno sugerido / turno recurrente.** «Cada vez que venga Bombón,
programar un turno a los 15 días». Frecuencia en la ficha de la mascota y, al
terminar el turno, ofrecer agendar el siguiente (Comunicaciones ya detecta a
los que hace rato no vienen; esto lo adelanta).

**2.4 Equipo: ausencias y horarios en la base.** «Flor no viene del 27 al 30»,
«el jueves 26 no podré venir», «viernes hasta las 12 último turno para
Melina», «horarios de J», «el lunes se trabaja hasta las 17». Que se pidan y
se aprueben en la app, que Flor reciba el aviso (el 19/11 se enteró tarde de
una ausencia) y que la web de reservas no ofrezca horarios sin peluquera.

**2.5 Cobros pendientes.** Turno terminado con «paga después»: lista de
deudores y recordatorio por WhatsApp. Hoy: «¿Pagó Bibiana?», «recordarle OTRA
vez que pase lo de Aiken», «finalizado Aiken».

**2.6 Precio según tamaño y pelaje.** Matilda y Bruno, «caniches re grandes»,
se cobraron como chicos; Flor: «a ellos tendrían que cobrarles más». Al
agendar o terminar, mostrar el último precio pagado por esa mascota, y un
aviso si es raza o tamaño de precio especial (precio base, «para hacer de a
dos»).

### Prioridad 3 — petshop, compras y gastos

**3.1 Lista de faltantes compartida.** Hoy aparece en «Sugerencias»
y «FALTAN»: rollo de papel, bolsas, guantes de látex, orejitas, paños, limpia
oídos, Natunack… Botón «falta» en el producto (o texto libre), separado en
*petshop* e *insumos de peluquería*, que el que compra marque como comprado.

**3.2 Encargos de clientes.** «Encargar Pipí Aquí para Marta, mandar por Uber
Flash, precio $9.000», «snack de pollo para Copito de Ivana». Encargo ligado
al cliente, con estado (pedido → llegó → avisado → entregado).

**3.3 Recepción de mercadería.** Flor: «avísenme si llega Derma, necesito
controlar», y «no hagan otro producto igual, súmenlo al que ya está». Ingreso
contra lo pedido, con foto del remito y buscador que proponga el producto
existente antes de crear uno nuevo (para no duplicar).

**3.4 Gasto rápido desde el celular.** Rollos de papel $10.000, afilado
$70.000, cadete $5.000, Uber Flash, préstamos chicos: monto, motivo, medio y
foto del comprobante, en dos toques.

### Prioridad 4 — coordinación del chofer

Gran parte de los mensajes de J son «afuera», «toy», «llegando, a 3 cuadras»,
«¿ya está León o busco a Nina?», y recepción los pasa al dueño. Bandimóviles ya
tiene avisos por WhatsApp según el momento: hay que comprobar que el chofer
los use y sumar dos cosas: que recepción vea en la planilla dónde está cada
traslado, y que el chofer vea en su lista cuándo un perro quedó **listo para
entregar**.

### Otros puntos

- **Reconocer mascotas.** «¿Cómo se llama la hermana de Blacky?», «¿cómo se
  llama el chow chow?», «¿cómo se llama?» con foto. Foto de la mascota en el
  renglón de la planilla y búsqueda por raza/dueño.
- **Reseñas.** La queja de Emilia (pelo lacio, el corte no era lo esperado) se
  resolvió por el grupo. Nota de «qué corte pidió» en el turno y fotos
  antes/después en la ficha dan respaldo y evitan el malentendido.
- **Privacidad y equipos.** El grupo acumula teléfonos y direcciones de
  clientes. La compu de recepción está sin espacio y no puede tener WhatsApp
  abierto todo el día, y el celular anda lento. Pasar los datos a la app
  ayuda, y conviene resolver el equipo de recepción.

## 4. ¿Bot de WhatsApp («Bandibot»)?

Tiene sentido **después** de la prioridad 1. Un bot que responda «traslados
jueves» o «cierre» necesita que la app ya arme bien esos textos; hoy no los
arma como el equipo los quiere. Además requiere un número aparte, la API de
WhatsApp Business (con costo por conversación) y plantillas aprobadas por
Meta para los mensajes automáticos. Recomendación: primero 1.1–1.4; si después
el equipo sigue sin abrir la app, evaluar el bot con 2 o 3 comandos.

## 5. Acuerdo de uso para el grupo (propuesta)

- **En el grupo:** charla, urgencias, «llegué», fotos lindas.
- **En la app:** turnos (todo trabajo se agenda), traslados, cobros, pagos a
  peluqueras, retiros, gastos, faltantes, lista de espera, ausencias.
- **Al grupo solo se pega lo que copia la app** (traslados, libres, cierre).

## 6. Cómo saber si funciona

Medir cada semana, comparando con este análisis:
- listas de traslados escritas a mano en el grupo (hoy ~17 por semana);
- cierres del día escritos a mano (hoy uno o dos por día);
- turnos terminados sin peluquera o sin cobro al cierre;
- pagos a peluqueras registrados en la app vs. «le falta pasarle» en el chat.
