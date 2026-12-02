# 22 · 20261128000022_descripcion_actividad

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- =============================================================================
-- D67 · El responsable de una actividad edita solo su descripción (02 fila 15, P22)
-- Ref: RN-24 (el RESP solo en sus actividades), RN-94, RN-95, D51; prueba E11 (019).
-- El horario y el lugar los sigue cambiando el ORG: avisan a los inscritos (D46) y deben
-- caber en las fechas del evento. La descripción no tiene efectos secundarios: no avisa a
-- nadie ni se audita (tampoco se audita cuando la cambia el ORG por UPDATE directo).
-- El RESP no tiene UPDATE sobre eventos; por eso es una RPC SECURITY DEFINER.
-- =============================================================================
create or replace function public.editar_descripcion_actividad(p_evento_id uuid, p_descripcion text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e public.eventos%rowtype;
  v_texto text := btrim(coalesce(p_descripcion, ''));
begin
  -- Solo la membresía de responsable en ese mismo evento (no hereda del raíz: RN-24).
  -- Un evento inexistente responde igual que uno ajeno.
  select e.* into v_e
  from public.eventos e
  where e.id = p_evento_id
    and exists (select 1 from public.membresias_evento m
                where m.evento_id = e.id and m.usuario_id = v_uid and m.rol = 'responsable_actividad')
  for update;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';
  end if;

  update public.eventos set descripcion = v_texto where id = p_evento_id;
  return v_texto;
end;
$$;
revoke execute on function public.editar_descripcion_actividad(uuid, text) from public, anon;
grant execute on function public.editar_descripcion_actividad(uuid, text) to authenticated;

comment on function public.editar_descripcion_actividad(uuid, text) is
  'D67: el RESP cambia la descripción de su actividad (P22). Errores: SIN_PERMISO, EVENTO_SUSPENDIDO, EVENTO_NO_DISPONIBLE, CUENTA_SUSPENDIDA.';

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.editar_descripcion_actividad(uuid, text);
-- -----------------------------------------------------------------------------
```
