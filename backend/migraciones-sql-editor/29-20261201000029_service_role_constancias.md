# 29 · 20261201000029_service_role_constancias

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- Hallazgo de producción 2026-12-01 (PDF de constancias: «error interno del servidor»).
--
-- La Edge Function `generar_constancias` sube el PDF a Storage y después fija
-- `constancias.archivo_url` con la service_role del servidor (regla 7, D4, RN-63). En la
-- nube la service_role NO tiene privilegios de tabla sobre `public` (en local sí, por los
-- privilegios por omisión de la imagen de Supabase), así que ese UPDATE falla con
-- «permission denied» y la función responde ERROR_INTERNO. Por eso en local la E2E pasaba.
--
-- Privilegio mínimo: solo lo que la función toca. `service_role` salta RLS, pero no los GRANT.
-- No se concede nada a anon ni authenticated: las escrituras siguen siendo solo por RPC (regla 2).
grant select, update on public.constancias to service_role;

-- -----------------------------------------------------------------------------
-- Reversa:
--   revoke select, update on public.constancias from service_role;
-- -----------------------------------------------------------------------------
```
