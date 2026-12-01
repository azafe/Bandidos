# Cierre real del día y traslados con el formato del grupo

Primeros dos puntos de `docs/analisis-grupo-whatsapp.md`: que lo que copia la
app para WhatsApp reemplace lo que recepción escribe a mano.

## Traslados para el grupo (Bandimóviles › Hoy y Traslados del día)

**📋 Copiar para el grupo** arma la lista como la escribe recepción:

```
*TRASLADOS MARTES 1/12*

🚗 *Jorge* · Kangoo

*Turno: 09hs* · buscar y llevar a casa 13hs · ✅ ya en el local
Dirección: Av. Avellaneda 761 · $7.000 (cobrado efectivo)
Dueño: Magui · 381 …
Bandido: FRIDA
Nota: casa antigua, parada de colectivo afuera
```

- Un bloque por mascota: buscar y llevar van juntos (antes, dos bloques).
- La hora es la del turno. Si el tramo tiene otra hora, se aclara
  («llevar a casa 13hs»). Ya no sale «Sin horario» si el turno tiene hora.
- Precio del traslado, si ya se cobró y con qué, «sin cargo» o
  «⚠️ falta precio».
- Si busca un chofer y lleva otro, o se devuelve en otra dirección, se aclara.
- Estado: «✅ ya en el local», «🚗 a bordo» o ✅ si terminó.
- **📋 Copiar lo que queda** (aparece cuando hay viajes terminados):
  «TRASLADOS QUE QUEDAN …», sin los ya hechos.

Código: `textoTrasladosDia` en `src/lib/mensajesGrupo.js`. `tramosParaGrupo`
(`src/lib/bandimoviles.js`) ahora le pasa los datos del viaje (precio, cobro,
hora del turno, notas).

## Cierre del día en la Planilla

![Cierre en escritorio](imagenes/cierre/cierre-escritorio.png)

- **Peluqueras:** por cada una, lo que le toca hoy, lo que se le dio hoy y el
  **saldo de su cuenta** (suma lo pendiente de días anteriores). Se carga
  efectivo y/o transferencia y **Registrar pago** lo guarda en su cuenta (el
  mismo registro de Equipo › Liquidación, `POST /v2/employees/:id/payments`,
  tipo «pago»). «Todo $X» completa el saldo pendiente.
- **Efectivo del día:** servicios (con señas), petshop y traslados cobrados por
  el local, en efectivo (los mismos totales de Rendición de Caja), menos lo
  pagado en efectivo a peluqueras = **queda en efectivo** (antes de retiros).
- **Traslados por chofer:** «Traslados Jorge: 09hs Frida $7.000 efectivo +
  10hs León $6.000 transferencia = $13.000».
- **Copiar cierre para WhatsApp** junta todo:

```
*Cierre martes 1/12*

Melina: $25.200 · se le dio $25.000 en efectivo · le falta $1.600
Jimena: $16.000 · le falta $16.000

Traslados Jorge: 09hs Frida $7.000 efectivo + 10hs León $6.000 transferencia = $13.000

Efectivo de servicios: $73.000
Efectivo de petshop: $10.000
Pagado en efectivo a peluqueras: $25.000
*Queda en efectivo: $58.000* (antes de retiros)

Efectivo: $73.000
Transferencia: $30.000
Total servicios: $103.000

⚠️ Faltan cerrar: 17:00 Kira
```

Quién ve qué: el registro de pagos y los saldos usan los mismos permisos que
la liquidación (administración). Con otro usuario el cierre muestra la tabla
de siempre y el texto lleva solo lo que le toca a cada una.

Código: cuentas en `src/lib/cierreCaja.js` (pruebas en `cierreCaja.test.js`),
pantalla en `src/pages/agenda/planilla/CierreDia.jsx`.

## Qué falta (necesita backend)

- **Propinas:** no hay campo en el turno para guardarlas a nombre de una
  peluquera.
- **Retiros de socios desde la planilla:** hoy van por Bandimóviles ›
  Rendiciones (administración).
- **Raza y avisos de comportamiento en la lista de traslados:** el tablero no
  los trae; habría que sumarlos a `/v2/traslados/tablero`.

No requiere migraciones. Revertir es volver a la versión anterior de los
archivos mencionados.
