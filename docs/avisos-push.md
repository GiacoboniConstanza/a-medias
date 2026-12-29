# Avisos push (infra genérica)

## Cómo funciona

1. La PWA pide permiso en `/notificaciones` (`src/lib/push/permissions.ts`) y guarda una fila en `push_subscriptions` (endpoint + claves + `user_agent`). Los flags `daily_enabled` / `dues_enabled` son legacy de Finanzas en la UI; el despachador **no** los usa para filtrar.
2. Preferencias por módulo (M29): tabla `module_notification_prefs` (usuaria + módulo + prendido). Apagar Medicamentos o Finanzas deja de avisar ese módulo en **todos** sus celus.
3. `scheduled_reminders` sigue para avisos genéricos (`local_time` recurrente o `fire_at` de una vez).
4. Medicamentos (tomas): `claim_medication_due_slots` (tomas sin marcar, módulo prendido, lookback 5 min AR) → `medication_push_sends`.
5. Medicamentos (stock, S27): `claim_medication_stock_pushes` a las 9:00 AR (mismo cron + lookback 5 min) → `medication_stock_push_sends` por medicamento y tipo (`low_stock` / `out_of_stock`). No se repite hasta reponer. Varios el mismo día → un solo aviso. URL `/medicamentos/stock`.
6. Finanzas (diario / vencimientos / silencio / presupuesto): `claim_finance_due_pushes` según `reminder_preferences` + fijos + `daily_statuses` + presupuestos, módulo `finanzas` prendido → `finance_push_sends`. Ver `20261116140000_finance_push.sql` y `20261120120000_finance_budgets.sql`. URL típica `/recordatorios` (presupuesto → `/finanzas`).
7. Finanzas (gasto compartido + resumen del domingo): `claim_finance_shared_pushes` → mismos `finance_push_sends` con kinds `shared` / `sunday`. Ver `20261229120000_finance_shared_sunday_pushes.sql`.
   - **Compartido** (`notify_shared`, default true): cuando la compañera carga un gasto `is_shared` (no `paid_from_bag`), espera 10 min desde el último del mismo cargador, agrupa y avisa. Silencio 22:00–09:00 AR (sale a la mañana). Sin ráfaga retroactiva (>24 h). URL `/movimientos`.
   - **Domingo** (`sunday_summary`, default false): domingos 20:00 AR, una vez por fecha. Cuerpo: gasto de la semana (costo real propio), compartidos de la semana y saldo del mes con transferencias. Nunca privados de la otra. URL `/informes`.
8. Cada minuto, `pg_cron` + Vault llaman a la Edge Function `dispatch-push-reminders`. Ante 404/410 borra la suscripción.
9. Aviso de prueba (M21): `POST` a la misma función con `{ "action": "test", "endpoint": "…" }` y el JWT de la usuaria; solo ese celu.
10. El service worker muestra el aviso (`tag`) y al tocar navega a la `url` (recordatorios / movimientos / informes / stock).

Horas y días siempre en `America/Argentina/Buenos_Aires` (o `timezone` de la fila), nunca UTC pelado.

## Pasos en producción (Coty)

1. Generar VAPID: `npx web-push generate-vapid-keys`
2. Secrets: `npx supabase secrets set PUSH_DISPATCH_SECRET=… VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:…`
3. Vault: `push_dispatch_url` y `push_dispatch_secret`
4. Migraciones hasta `20261118120100_medication_stock_push` (si el cron no quedó, reprogramar; no hace falta un cron nuevo)
5. `npx supabase functions deploy dispatch-push-reminders --no-verify-jwt` (incluye Finanzas y poco stock)
6. Vercel: `VITE_VAPID_PUBLIC_KEY` (pública) + redeploy
7. Probar desde `/notificaciones` → «Mandarme un aviso de prueba» y prender Medicamentos / Finanzas en «Qué te avisa»
