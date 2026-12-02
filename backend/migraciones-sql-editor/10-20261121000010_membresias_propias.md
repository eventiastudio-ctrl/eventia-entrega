# 10 · 20261121000010_membresias_propias

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- Paso 4 · Navegación por rol (D44): cada usuario lee sus propias membresías para
-- saber si mostrar la pestaña «Organizar». Es la parte «SELECT 🔒 propias» de 02;
-- la lectura del equipo del evento (RESP/ORG) y el DELETE del ORG llegan en el paso 6.
-- Sin INSERT/UPDATE/DELETE: las membresías solo cambian por RPC (regla 2).

grant select on public.membresias_evento to authenticated;

create policy membresias_select_propias on public.membresias_evento
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Reversa:
--   drop policy if exists membresias_select_propias on public.membresias_evento;
--   revoke select on public.membresias_evento from authenticated;
```
