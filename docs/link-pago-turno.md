# Link de pago con Mercado Pago desde el turno

Recepción pedía por el grupo «me hacen un link de tarjeta de $34.500» y
esperaba a un socio. Ahora lo arma desde la Planilla.

## Cómo se usa

1. En la Planilla, tocar el turno.
2. Abrir **💳 Link de pago (tarjeta o Mercado Pago)**. El monto viene con lo
   que falta cobrar (precio menos seña) y se puede cambiar.
3. **Crear link**: se copia el mensaje para el cliente:
   > Hola Magui! 🐾 Te paso el link para pagar el turno de Frida: $34.500.
   > Podés pagar con tarjeta de crédito, débito o Mercado Pago 👉 …

   Si la mascota tiene celular cargado, también aparece **Enviar por WhatsApp**.
4. Cuando el cliente paga, llega una notificación («💳 Pago con link
   aprobado») y el link figura **✅ Pagado**. **Cargar como pago** deja el
   turno en Terminado con ese monto en el medio «Mercado Pago» (o «Tarjeta» si
   no existe). Después se guarda como siempre.

![Link pagado dentro del turno](imagenes/cierre/link-pagado.png)

## Requisitos

- Mercado Pago conectado en **Tienda online › Configuración** (la misma cuenta
  del local). Si no está, el botón lo avisa.
- Lo pueden usar administración y recepción (usuarios admin y staff).
- Backend con la migración `041_links_pago.sql` aplicada y la ruta nueva
  (repo `bandidos-backend`, `src/linksPago.js`).

## Seguridad

- El cobro va a la cuenta de Mercado Pago del local; el token sigue cifrado.
- El aviso de Mercado Pago no se cree: el backend consulta el pago y controla
  que sea de ese link y por ese monto antes de marcarlo pagado.
- «Cargar como pago» no guarda nada solo: completa el cobro del turno para que
  recepción lo revise y toque Guardar.

Código: `src/lib/linksPago.js` (pruebas en `linksPago.test.js`) y
`src/pages/agenda/planilla/LinkPagoTurno.jsx`.
