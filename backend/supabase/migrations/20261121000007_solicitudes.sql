-- =============================================================================
-- 20261121000007_solicitudes.sql
-- Paso 4 de docs/13: solicitudes de evento, aprobación y reenvío.
-- Ref: RF02, RF24, RF26, RF03 · RN-08, RN-10…15, RN-70, RN-101 · 03 §2 · 04 · 05 ·
--      02 (organizaciones, solicitudes_evento, revisiones_solicitud) · pruebas S1–S8.
-- Decisiones del 2026-11-21 (usuario): cualquier usuario elige organización existente
-- con buscador; justificación obligatoria; el evento nace con días completos en
-- America/Merida; los datos de la organización los edita quien la creó y el ADM.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RF02: justificación obligatoria. Las filas previas (si las hay) toman la descripción.
-- -----------------------------------------------------------------------------
alter table public.solicitudes_evento add column justificacion text;
update public.solicitudes_evento set justificacion = descripcion where justificacion is null;
alter table public.solicitudes_evento
  alter column justificacion set not null,
  add constraint solicitudes_justificacion_ck check (length(btrim(justificacion)) > 0);

-- -----------------------------------------------------------------------------
-- revisiones_solicitud (D15, RN-15): historial de revisiones antes de cada reenvío.
-- -----------------------------------------------------------------------------
create table public.revisiones_solicitud (
  id            uuid primary key default gen_random_uuid(),
  solicitud_id  uuid not null references public.solicitudes_evento (id) on delete cascade,
  numero        smallint not null,
  datos         jsonb not null,                 -- lo que se había enviado
  observaciones text not null,
  revisado_por  uuid references public.perfiles (id) on delete set null,
  revisado_en   timestamptz not null,
  constraint revisiones_solicitud_numero_uk unique (solicitud_id, numero),
  constraint revisiones_solicitud_numero_ck check (numero > 0)
);
alter table public.revisiones_solicitud enable row level security;
revoke all on public.revisiones_solicitud from public, anon, authenticated;
grant select on public.revisiones_solicitud to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura (02)
-- -----------------------------------------------------------------------------
grant select on public.solicitudes_evento to authenticated;

create policy solicitudes_select_propias_o_admin on public.solicitudes_evento
  for select to authenticated
  using (solicitante_id = (select auth.uid()) or (select public.es_admin()));

create policy revisiones_select_propias_o_admin on public.revisiones_solicitud
  for select to authenticated
  using (
    (select public.es_admin())
    or exists (select 1 from public.solicitudes_evento s
                where s.id = solicitud_id and s.solicitante_id = (select auth.uid()))
  );

-- ¿La organización está relacionada con el usuario actual? (02: «propias/relacionadas»
-- para PART, «la del evento» para STAFF/RESP/ORG.) SECURITY DEFINER: lee solicitudes y
-- membresías sin depender de su RLS.
create or replace function public.es_relacionado_organizacion(p_organizacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizaciones o
                  where o.id = p_organizacion_id and o.creado_por = (select auth.uid()))
      or exists (select 1 from public.solicitudes_evento s
                  where s.organizacion_id = p_organizacion_id and s.solicitante_id = (select auth.uid()))
      or exists (select 1 from public.membresias_evento m
                   join public.eventos e on e.id = m.evento_id
                  where e.organizacion_id = p_organizacion_id and m.usuario_id = (select auth.uid()));
$$;
revoke execute on function public.es_relacionado_organizacion(uuid) from public, anon;
grant execute on function public.es_relacionado_organizacion(uuid) to authenticated;

grant select on public.organizaciones to authenticated;
-- Edición (decisión del 2026-11-21): tipo, correo y sitio web; el nombre no cambia.
grant update (tipo, correo_contacto, sitio_web) on public.organizaciones to authenticated;

create policy organizaciones_select on public.organizaciones
  for select to authenticated
  using ((select public.es_admin()) or public.es_relacionado_organizacion(id));

create policy organizaciones_update_creador_o_admin on public.organizaciones
  for update to authenticated
  using (
    (creado_por = (select auth.uid()) or (select public.es_admin()))
    and not (select public.esta_suspendido_usuario()))
  with check (
    (creado_por = (select auth.uid()) or (select public.es_admin()))
    and not (select public.esta_suspendido_usuario()));

-- Buscador de P12 (decisión del 2026-11-21): cualquier usuario con sesión elige entre
-- las organizaciones activas. Solo id, nombre y tipo. Vista con privilegios del dueño,
-- igual que eventos_publicos (BD-13).
create view public.organizaciones_disponibles
with (security_invoker = false, security_barrier = true)
as
select o.id, o.nombre, o.tipo
from public.organizaciones o
where o.suspendido_en is null;

comment on view public.organizaciones_disponibles is
  'Buscador de organizaciones para solicitar (P12). Sin datos de contacto ni de suspensión. Privilegios del dueño, intencional.';

revoke all on public.organizaciones_disponibles from public, anon, authenticated;
grant select on public.organizaciones_disponibles to authenticated;

-- -----------------------------------------------------------------------------
-- Funciones internas
-- -----------------------------------------------------------------------------

-- Resuelve la organización de una solicitud (RN-13, RF24): una existente y activa,
-- o una nueva creada por el solicitante. Exactamente una de las dos.
create or replace function public.organizacion_para_solicitud(
  p_solicitante_id  uuid,
  p_organizacion_id uuid,
  p_org_nombre      text,
  p_org_tipo        text,
  p_org_correo      text,
  p_org_sitio_web   text
)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id uuid;
  v_suspendida boolean;
begin
  if (p_organizacion_id is null) = (p_org_nombre is null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_organizacion_id is not null then
    select suspendido_en is not null into v_suspendida
      from public.organizaciones where id = p_organizacion_id
      for share;
    if not found then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
    if v_suspendida then
      raise exception 'ORGANIZACION_SUSPENDIDA';
    end if;
    return p_organizacion_id;
  end if;

  begin
    insert into public.organizaciones (nombre, tipo, correo_contacto, sitio_web, creado_por)
    values (btrim(p_org_nombre), p_org_tipo, btrim(p_org_correo), nullif(btrim(p_org_sitio_web), ''),
            p_solicitante_id)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'ORGANIZACION_EXISTE';
  end;
  return v_id;
end;
$$;

-- Notifica solicitud_nueva a los administradores activos, salvo al solicitante (RN-70).
create or replace function public.notificar_solicitud_nueva(
  p_solicitante_id uuid,
  p_nombre_evento  text,
  p_reenvio        boolean
)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
  select a.id, 'solicitud_nueva',
         case when p_reenvio then 'Solicitud reenviada' else 'Nueva solicitud de evento' end,
         format('%s %s «%s».', s.nombre_completo,
                case when p_reenvio then 'corrigió y reenvió' else 'solicitó' end, p_nombre_evento)
  from public.perfiles a
  cross join (select nombre_completo from public.perfiles where id = p_solicitante_id) s
  where a.rol_plataforma = 'administrador'
    and a.suspendido_en is null
    and a.id <> p_solicitante_id;
$$;

revoke execute on function public.organizacion_para_solicitud(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.notificar_solicitud_nueva(uuid, text, boolean) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- crear_solicitud (RF02, RF24, RN-13, RN-14) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.crear_solicitud(
  p_nombre_evento         text,
  p_tipo_evento           text,
  p_descripcion           text,
  p_justificacion         text,
  p_fecha_inicio_estimada date,
  p_fecha_fin_estimada    date,
  p_organizacion_id       uuid default null,
  p_org_nombre            text default null,
  p_org_tipo              text default null,
  p_org_correo            text default null,
  p_org_sitio_web         text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_org uuid;
  v_id  uuid;
begin
  v_org := public.organizacion_para_solicitud(v_uid, p_organizacion_id, p_org_nombre, p_org_tipo,
                                              p_org_correo, p_org_sitio_web);

  insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento,
                                         descripcion, justificacion, fecha_inicio_estimada, fecha_fin_estimada)
  values (v_uid, v_org, btrim(p_nombre_evento), p_tipo_evento, btrim(p_descripcion), btrim(p_justificacion),
          p_fecha_inicio_estimada, p_fecha_fin_estimada)
  returning id into v_id;

  perform public.notificar_solicitud_nueva(v_uid, btrim(p_nombre_evento), false);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- resolver_solicitud (RF03, RN-10…12) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.resolver_solicitud(
  p_solicitud_id  uuid,
  p_decision      text,
  p_observaciones text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_s      public.solicitudes_evento;
  v_obs    text := nullif(btrim(p_observaciones), '');
  v_evento uuid;
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;

  select * into v_s from public.solicitudes_evento where id = p_solicitud_id for update;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_s.solicitante_id = v_uid then
    raise exception 'SIN_PERMISO';                       -- RN-11: nunca la propia
  end if;
  if v_s.estado <> 'pendiente' then
    raise exception 'SOLICITUD_YA_RESUELTA';
  end if;

  if p_decision = 'aprobar' then
    -- RN-12 / RN-08: el raíz nace en borrador, del solicitante, en su organización.
    -- Días completos en America/Merida (decisión del 2026-11-21); el ORG ajusta en P15.
    insert into public.eventos (organizacion_id, creado_por, tipo, nombre, descripcion, inicia_en, termina_en)
    values (v_s.organizacion_id, v_s.solicitante_id, v_s.tipo_evento, v_s.nombre_evento, v_s.descripcion,
            v_s.fecha_inicio_estimada::timestamp at time zone 'America/Merida',
            (v_s.fecha_fin_estimada + 1)::timestamp at time zone 'America/Merida')
    returning id into v_evento;

    insert into public.membresias_evento (evento_id, usuario_id, rol)
    values (v_evento, v_s.solicitante_id, 'organizador_principal');

    update public.solicitudes_evento
       set estado = 'aprobada', evento_id = v_evento,
           revisado_por = v_uid, revisado_en = now(), observaciones = v_obs
     where id = v_s.id;

    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_s.solicitante_id, v_evento, 'solicitud_resuelta', 'Solicitud aprobada',
            format('Tu solicitud «%s» fue aprobada. Ya puedes configurar tu evento.', v_s.nombre_evento));

    perform public.registrar_auditoria('solicitud_aprobada', 'solicitud', v_s.id, v_evento,
                                       jsonb_build_object('observaciones', v_obs));
    return v_evento;

  elsif p_decision = 'rechazar' then
    if v_obs is null then
      raise exception 'OBSERVACIONES_REQUERIDAS';
    end if;

    update public.solicitudes_evento
       set estado = 'rechazada', revisado_por = v_uid, revisado_en = now(), observaciones = v_obs
     where id = v_s.id;

    insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
    values (v_s.solicitante_id, 'solicitud_resuelta', 'Solicitud rechazada',
            format('Tu solicitud «%s» fue rechazada. Revisa las observaciones; puedes corregirla y reenviarla.',
                   v_s.nombre_evento));

    perform public.registrar_auditoria('solicitud_rechazada', 'solicitud', v_s.id, null,
                                       jsonb_build_object('observaciones', v_obs));
    return null;

  else
    raise exception 'DATOS_INCOMPLETOS';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- reenviar_solicitud (RF26, RN-15, D15) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.reenviar_solicitud(
  p_solicitud_id          uuid,
  p_nombre_evento         text,
  p_tipo_evento           text,
  p_descripcion           text,
  p_justificacion         text,
  p_fecha_inicio_estimada date,
  p_fecha_fin_estimada    date,
  p_organizacion_id       uuid default null,
  p_org_nombre            text default null,
  p_org_tipo              text default null,
  p_org_correo            text default null,
  p_org_sitio_web         text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_s      public.solicitudes_evento;
  v_org    uuid;
  v_numero smallint;
begin
  select * into v_s from public.solicitudes_evento where id = p_solicitud_id for update;
  if not found or v_s.solicitante_id <> v_uid then
    raise exception 'SIN_PERMISO';
  end if;
  if v_s.estado <> 'rechazada' then
    raise exception 'SOLICITUD_NO_REENVIABLE';
  end if;

  v_org := public.organizacion_para_solicitud(v_uid, p_organizacion_id, p_org_nombre, p_org_tipo,
                                              p_org_correo, p_org_sitio_web);

  select coalesce(max(numero), 0) + 1 into v_numero
    from public.revisiones_solicitud where solicitud_id = v_s.id;

  insert into public.revisiones_solicitud (solicitud_id, numero, datos, observaciones, revisado_por, revisado_en)
  values (v_s.id, v_numero,
          jsonb_build_object(
            'organizacion_id', v_s.organizacion_id, 'nombre_evento', v_s.nombre_evento,
            'tipo_evento', v_s.tipo_evento, 'descripcion', v_s.descripcion,
            'justificacion', v_s.justificacion, 'fecha_inicio_estimada', v_s.fecha_inicio_estimada,
            'fecha_fin_estimada', v_s.fecha_fin_estimada, 'decision', v_s.estado),
          v_s.observaciones, v_s.revisado_por, v_s.revisado_en);

  update public.solicitudes_evento
     set organizacion_id = v_org, nombre_evento = btrim(p_nombre_evento), tipo_evento = p_tipo_evento,
         descripcion = btrim(p_descripcion), justificacion = btrim(p_justificacion),
         fecha_inicio_estimada = p_fecha_inicio_estimada, fecha_fin_estimada = p_fecha_fin_estimada,
         estado = 'pendiente', revisado_por = null, revisado_en = null, observaciones = null
   where id = v_s.id;

  perform public.notificar_solicitud_nueva(v_uid, btrim(p_nombre_evento), true);
  perform public.registrar_auditoria('solicitud_reenviada', 'solicitud', v_s.id, null,
                                     jsonb_build_object('revision', v_numero));
end;
$$;

revoke execute on function public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text) from public, anon;
revoke execute on function public.resolver_solicitud(uuid, text, text) from public, anon;
revoke execute on function public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text) from public, anon;
grant execute on function public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text) to authenticated;
grant execute on function public.resolver_solicitud(uuid, text, text) to authenticated;
grant execute on function public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text);
--   drop function if exists public.resolver_solicitud(uuid, text, text);
--   drop function if exists public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text);
--   drop function if exists public.notificar_solicitud_nueva(uuid, text, boolean);
--   drop function if exists public.organizacion_para_solicitud(uuid, uuid, text, text, text, text);
--   drop view if exists public.organizaciones_disponibles;
--   drop policy if exists organizaciones_update_creador_o_admin on public.organizaciones;
--   drop policy if exists organizaciones_select on public.organizaciones;
--   revoke all on public.organizaciones from authenticated;
--   drop function if exists public.es_relacionado_organizacion(uuid);
--   drop policy if exists revisiones_select_propias_o_admin on public.revisiones_solicitud;
--   drop policy if exists solicitudes_select_propias_o_admin on public.solicitudes_evento;
--   revoke all on public.solicitudes_evento from authenticated;
--   drop table if exists public.revisiones_solicitud;
--   alter table public.solicitudes_evento drop constraint solicitudes_justificacion_ck,
--     drop column justificacion;
-- -----------------------------------------------------------------------------
