# 19 · 20261127000019_reportes_notificaciones

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- =============================================================================
-- Paso 11 · Reportes y notificaciones (RF14, RF15)
-- Ref: RN-70…72, RN-80…82, RN-95; 02 (fila 21, notificaciones), 03 §13, §14, 05;
--      pruebas R1–R4 (016).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- reporte_evento (RF14; RN-80, RN-81) · P21, P22
-- Sin tabla propia (RN-80): se cuenta sobre inscripciones y asistencias.
-- Una fila por actividad: las de un agrupador (no recibe inscripciones, RN-31), o la del
-- propio evento si es autónomo o actividad. Los totales los suma el cliente (P21).
--   inscritos      inscripciones confirmadas
--   asistentes     asistencias de tipo inscrito (= normales + manuales)
--   normales       tipo inscrito registradas con el QR
--   manuales       tipo inscrito registradas por búsqueda de nombre (RN-58)
--   excepcionales  tipo excepcional, aparte y fuera del denominador (RN-81)
--   asistentes_inscritos  asistentes con inscripción confirmada (numerador de RN-81; en la
--                  entrada libre, D2, no hay inscripción y vale 0)
--   porcentaje     asistentes_inscritos / inscritos × 100, a un decimal; nulo sin inscritos
-- Alcance (02 fila 21): ORG del evento o de su raíz; RESP solo de sus actividades. Ni STAFF
-- ni ADM. Un evento inexistente responde igual que uno ajeno (SIN_PERMISO).
-- -----------------------------------------------------------------------------
create or replace function public.reporte_evento(p_evento_id uuid, p_actividad_id uuid default null)
returns table (evento_id uuid, nombre text, inicia_en timestamptz, termina_en timestamptz, estado text,
               requiere_inscripcion boolean, inscritos integer, asistentes integer, normales integer,
               manuales integer, excepcionales integer, asistentes_inscritos integer, porcentaje numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_roles constant text[] := array['organizador_principal', 'responsable_actividad'];
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos e where e.id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, v_roles) then
    raise exception 'SIN_PERMISO';
  end if;
  if p_actividad_id is not null and not (
       (v_e.es_agrupador and exists (select 1 from public.eventos h
                                     where h.id = p_actividad_id and h.evento_padre_id = p_evento_id))
       or (not v_e.es_agrupador and p_actividad_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  return query
    with actividades as (
      select a.*
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), ins as (
      select i.evento_id, count(*)::integer as n
      from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      group by i.evento_id
    ), asi as (
      select s.evento_id,
             count(*) filter (where s.tipo_registro = 'inscrito')::integer as asistentes,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'qr')::integer as normales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'manual')::integer as manuales,
             count(*) filter (where s.tipo_registro = 'excepcional')::integer as excepcionales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.inscripcion_id is not null)::integer as con_inscripcion
      from public.asistencias s
      where s.evento_id in (select id from actividades)
      group by s.evento_id
    )
    select a.id, a.nombre::text, a.inicia_en, a.termina_en, a.estado::text, a.requiere_inscripcion,
           coalesce(ins.n, 0), coalesce(asi.asistentes, 0), coalesce(asi.normales, 0),
           coalesce(asi.manuales, 0), coalesce(asi.excepcionales, 0), coalesce(asi.con_inscripcion, 0),
           case when coalesce(ins.n, 0) = 0 then null
                else round(coalesce(asi.con_inscripcion, 0) * 100.0 / ins.n, 1) end
    from actividades a
    left join ins on ins.evento_id = a.id
    left join asi on asi.evento_id = a.id
    order by a.inicia_en, a.nombre;
end;
$$;
revoke execute on function public.reporte_evento(uuid, uuid) from public, anon;
grant execute on function public.reporte_evento(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- marcar_notificacion_leida (RF15; RN-72) · P4
-- Con id marca esa, si es propia; sin id, todas las propias. Devuelve cuántas cambió: una
-- ajena o inexistente da 0 sin decir por qué (R3). Escritura: rechaza al suspendido (RN-95).
-- La lectura sigue por SELECT con RLS (005); el UPDATE directo de `leida` se conserva (02).
-- -----------------------------------------------------------------------------
create or replace function public.marcar_notificacion_leida(p_id uuid default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_n   integer;
begin
  update public.notificaciones n
  set leida = true
  where n.perfil_id = v_uid and not n.leida and (p_id is null or n.id = p_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function public.marcar_notificacion_leida(uuid) from public, anon;
grant execute on function public.marcar_notificacion_leida(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.marcar_notificacion_leida(uuid), public.reporte_evento(uuid, uuid);
-- -----------------------------------------------------------------------------
```
