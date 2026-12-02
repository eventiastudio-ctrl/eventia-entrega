-- =============================================================================
-- Paso 12 · Administración: supervisión, suspensiones y bitácora (RF18, RF32, RF33)
-- Ref: RN-91, RN-93…95, RN-100…102; 02 (suspensión, auditoria), 03 §18, §19, 05;
--      pruebas U2–U5 (017).
-- Las columnas suspendido_* y la bitácora existen desde 006; aquí llegan las RPC del ADM
-- y la vista de lectura de la bitácora (P32).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Comprobaciones comunes de suspender y reactivar: ADM activo, entidad del catálogo.
-- -----------------------------------------------------------------------------
create or replace function public.exigir_admin_suspension(p_entidad text, p_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;
  if p_entidad is null or p_entidad not in ('organizacion', 'evento', 'usuario') or p_id is null then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- Un ADM no se suspende a sí mismo (dejaría la plataforma sin quien la reactive).
  if p_entidad = 'usuario' and p_id = v_uid then
    raise exception 'SIN_PERMISO';
  end if;
  return v_uid;
end;
$$;
revoke execute on function public.exigir_admin_suspension(text, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- suspender (RF32; RN-93) · P30. Motivo obligatorio (MOTIVO_REQUERIDO). Devuelve true si
-- suspendió; false si ya estaba suspendido (no cambia el motivo ni repite la auditoría).
-- No toca `estado`: al reactivar el evento vuelve a lo que era (D24).
-- -----------------------------------------------------------------------------
create or replace function public.suspender(p_entidad text, p_id uuid, p_motivo text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_admin_suspension(p_entidad, p_id);
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_antes  timestamptz;
begin
  if v_motivo is null then
    raise exception 'MOTIVO_REQUERIDO';
  end if;

  if p_entidad = 'organizacion' then
    select suspendido_en into v_antes from public.organizaciones where id = p_id for update;
  elsif p_entidad = 'evento' then
    select suspendido_en into v_antes from public.eventos where id = p_id for update;
  else
    select suspendido_en into v_antes from public.perfiles where id = p_id for update;
  end if;
  if not found then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if v_antes is not null then
    return false;
  end if;

  if p_entidad = 'organizacion' then
    update public.organizaciones set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  elsif p_entidad = 'evento' then
    update public.eventos set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  else
    update public.perfiles set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  end if;

  perform public.registrar_auditoria('suspension', p_entidad, p_id,
    case when p_entidad = 'evento' then p_id end, jsonb_build_object('motivo', v_motivo));
  return true;
end;
$$;
revoke execute on function public.suspender(text, uuid, text) from public, anon;
grant execute on function public.suspender(text, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- reactivar (RF32; RN-93) · P30. Limpia la marca. Devuelve true si reactivó; false si no
-- estaba suspendido. La auditoría guarda el motivo que tenía y desde cuándo.
-- -----------------------------------------------------------------------------
create or replace function public.reactivar(p_entidad text, p_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_admin_suspension(p_entidad, p_id);
  v_antes  timestamptz;
  v_motivo text;
begin
  if p_entidad = 'organizacion' then
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.organizaciones where id = p_id for update;
  elsif p_entidad = 'evento' then
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.eventos where id = p_id for update;
  else
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.perfiles where id = p_id for update;
  end if;
  if not found then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if v_antes is null then
    return false;
  end if;

  if p_entidad = 'organizacion' then
    update public.organizaciones set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  elsif p_entidad = 'evento' then
    update public.eventos set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  else
    update public.perfiles set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  end if;

  perform public.registrar_auditoria('reactivacion', p_entidad, p_id,
    case when p_entidad = 'evento' then p_id end,
    jsonb_build_object('motivo_anterior', v_motivo, 'suspendido_desde', v_antes));
  return true;
end;
$$;
revoke execute on function public.reactivar(text, uuid) from public, anon;
grant execute on function public.reactivar(text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- bitacora (RF33; RN-102) · P32. La tabla auditoria conserva su RLS (006); esta vista
-- agrega los nombres que la RLS de perfiles y eventos no deja leer al ORG: actor, evento,
-- raíz y la persona afectada (detalle.perfil_id o detalle.usuario_id; nombre y correo,
-- como en las listas de inscritos, RN-90). Al ORG, una acción del ADM le aparece como
-- «Administración de Eventia», sin nombre ni correo. Mismo filtro que la RLS:
-- ADM todo; ORG su raíz y sus actividades (es_miembro hereda, RN-24).
-- Corre con privilegios del dueño (como inscritos_evento, BD-13): el filtro es la seguridad.
-- -----------------------------------------------------------------------------
create or replace view public.bitacora
with (security_invoker = false, security_barrier = true)
as
with visor as (select public.es_admin() as es_admin)
select a.id, a.creado_en, a.accion, a.entidad, a.entidad_id, a.evento_id,
       e.nombre as evento_nombre,
       coalesce(e.evento_padre_id, e.id) as raiz_id,
       coalesce(r.nombre, e.nombre) as raiz_nombre,
       case when oculto.si then null else a.actor_id end as actor_id,
       case when oculto.si then 'Administración de Eventia' else p.nombre_completo end::text as actor_nombre,
       case when oculto.si then null else p.correo end::text as actor_correo,
       af.nombre_completo::text as afectado_nombre,
       af.correo::text as afectado_correo,
       a.detalle
from public.auditoria a
cross join visor v
left join public.eventos e on e.id = a.evento_id
left join public.eventos r on r.id = e.evento_padre_id
left join public.perfiles p on p.id = a.actor_id
left join public.perfiles af
  on af.id = case when coalesce(a.detalle ->> 'perfil_id', a.detalle ->> 'usuario_id')
                       ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then coalesce(a.detalle ->> 'perfil_id', a.detalle ->> 'usuario_id')::uuid end
cross join lateral (select not v.es_admin and coalesce(p.rol_plataforma = 'administrador', false) as si) oculto
where v.es_admin
   or (a.evento_id is not null and public.es_miembro(a.evento_id, array['organizador_principal']));

comment on view public.bitacora is
  'Bitácora con nombres para P32 (RN-102): ADM todo; ORG su raíz y actividades. Vista con privilegios del dueño, intencional (BD-13).';
revoke all on public.bitacora from public, anon;
grant select on public.bitacora to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop view if exists public.bitacora;
--   drop function if exists public.reactivar(text, uuid), public.suspender(text, uuid, text),
--     public.exigir_admin_suspension(text, uuid);
-- -----------------------------------------------------------------------------
