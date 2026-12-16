# Conexión con Mercado Pago

Trae los **cobros recibidos** en Mercado Pago (pagos con QR, link, tarjeta y transferencias que te envían) y los muestra en **Gastos e ingresos → Mercado Pago** para que confirmes qué es cada uno. Nada cuenta en Ventas ni en Estadísticas hasta que lo confirmás.

- **Venta nueva:** crea una venta manual cobrada por Banco, con el pagador como cliente. El costo queda sin registrar, igual que una venta manual.
- **Ya la cargué como venta:** vincula el cobro a una venta que ya cargaste a mano. Se sugiere cuando coinciden el importe y la fecha (±3 días). No duplica la venta.
- **Ingreso por actividad / Plata mía / Préstamo:** crea un ingreso extra con esa clasificación.
- **No registrar:** lo marca como revisado sin crear nada.
- Si Mercado Pago cobró comisión, se crea un gasto "Comisión Mercado Pago" (Servicios, Banco). Las transferencias normalmente no tienen comisión, así que no se crea ningún gasto.
- Cada cobro guarda su número (`mpId`): no se puede registrar dos veces.

No incluye todavía lo que **sale** de Mercado Pago (pagos que hacés, retiros, transferencias a Ualá). Eso está en otro reporte de Mercado Pago y se puede agregar después.

## Seguridad

El Access Token vive solo en los secretos de Supabase. La web no lo ve nunca. La función `mp-sync` solo responde a la cuenta configurada en `MP_OWNER_USER_ID`. La tabla `mp_movements` solo la escribe la función. Cada cuenta lee únicamente sus filas (RLS).

## Instalación (una sola vez)

1. **Token:** en https://www.mercadopago.com.ar/developers/panel/app creá una aplicación (cualquier nombre) y copiá el **Access Token de producción** (empieza con `APP_USR-`). No lo pegues en el chat ni en el código.
2. **Tabla:** ejecutar `mercadopago.sql` en el SQL Editor del proyecto `mi-taller-3d`.
3. **Función:** `npx supabase functions deploy mp-sync --project-ref hhsexdgutclupjifhmbo --no-verify-jwt` (la función verifica el usuario ella misma).
4. **Secretos:** en Supabase → Edge Functions → Secrets, agregar
   - `MP_ACCESS_TOKEN` = el token del paso 1
   - `MP_OWNER_USER_ID` = el id de tu usuario (Authentication → Users)
5. Publicar `index.html`, `expenses.js`, `mercadopago-core.js` y `mercadopago.js`, recargar la web y tocar **Traer movimientos nuevos**.

La primera vez trae los últimos 90 días. Después, desde 3 días antes del último cobro guardado.

## Pruebas

`node --test --experimental-test-isolation=none finance.test.cjs production-loss.test.cjs cloud-features.test.cjs mercadopago.test.cjs`
