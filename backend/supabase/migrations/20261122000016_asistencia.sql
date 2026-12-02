-- =============================================================================
-- Paso 8 · Credencial y escáner en línea (RF09, RF28, RF10, RF11, RF29)
-- Ref: RN-40…44, RN-50…58, RN-37 (D2), RN-90, RN-95, RN-103 (D27); D21, D22, D55;
--      02 (asistencias, credenciales), 03 §7, §8, §8b, §9; pruebas C1–C17 (013).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema (11 §10)
-- -----------------------------------------------------------------------------
-- D2 / RN-37: en un evento sin inscripción, una asistencia `inscrito` no tiene inscripción.
-- Que solo pase en esos eventos lo garantiza registrar_asistencia (única vía de alta).
alter table public.asistencias drop constraint asistencias_inscrito_con_inscripcion_ck;

-- D21 / RN-58
alter table public.asistencias
  add column metodo_registro varchar(10) not null default 'qr',
  add constraint asistencias_metodo_ck check (metodo_registro in ('qr', 'manual'));

-- D22 / RN-44
alter table public.credenciales add column motivo_revocacion text;

-- RN-44: aviso al usuario
alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada'));

-- D27 / RN-103: llamadas por escáner y minuto. Sin privilegios para clientes; solo la
-- escribe registrar_asistencia, que borra las filas de más de un día del mismo escáner
-- (purga diaria sin tareas programadas).
create table public.limites_validacion (
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  minuto    timestamptz not null,
  conteo    integer not null default 1,
  constraint limites_validacion_pk primary key (perfil_id, minuto)
);
alter table public.limites_validacion enable row level security;
revoke all on public.limites_validacion from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Lectura directa (02): el participante, sus asistencias; los miembros, las de sus eventos
-- (es_miembro hereda del raíz, RN-24); ADM todas. Sin escritura directa (regla 2).
-- -----------------------------------------------------------------------------
grant select on public.asistencias to authenticated;

create policy asistencias_select on public.asistencias
  for select to authenticated
  using (perfil_id = (select auth.uid()) or (select public.es_admin()) or public.es_miembro(evento_id));

-- -----------------------------------------------------------------------------
-- regenerar_credencial (RF28; RN-42) · P10. Mismo renglón, código nuevo, vuelve a activa.
-- -----------------------------------------------------------------------------
create or replace function public.regenerar_credencial()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_id     uuid;
  v_codigo text;
  v_antes  text;
begin
  select estado into v_antes from public.credenciales where perfil_id = v_uid for update;
  update public.credenciales
     set codigo = public.generar_codigo_credencial(), estado = 'activa', emitida_en = now(),
         revocada_en = null, motivo_revocacion = null
   where perfil_id = v_uid
  returning id, codigo into v_id, v_codigo;
  if v_id is null then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.registrar_auditoria('credencial_regenerada', 'credencial', v_id, null,
    jsonb_build_object('estado_anterior', v_antes));
  return v_codigo;
end;
$$;
revoke execute on function public.regenerar_credencial() from public, anon;
grant execute on function public.regenerar_credencial() to authenticated;

-- -----------------------------------------------------------------------------
-- revocar_credencial (RF28; RN-44, D22). Solo ADM, con motivo; se avisa al usuario.
-- -----------------------------------------------------------------------------
create or replace function public.revocar_credencial(p_perfil_id uuid, p_motivo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_id  uuid;
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';
  end if;
  update public.credenciales
     set estado = 'revocada', revocada_en = now(), motivo_revocacion = btrim(p_motivo)
   where perfil_id = p_perfil_id
  returning id into v_id;
  if v_id is null then
    raise exception 'SIN_PERMISO';
  end if;
  insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
  values (p_perfil_id, 'credencial_revocada', 'Tu credencial fue revocada',
          format('Motivo: %s. Genera un código nuevo en «Mi gafete» para volver a entrar.', btrim(p_motivo)));
  perform public.registrar_auditoria('credencial_revocada', 'credencial', v_id, null,
    jsonb_build_object('perfil_id', p_perfil_id, 'motivo', btrim(p_motivo)));
end;
$$;
revoke execute on function public.revocar_credencial(uuid, text) from public, anon;
grant execute on function public.revocar_credencial(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Internas
-- -----------------------------------------------------------------------------
-- ¿Admite accesos ahora? (RN-53, RN-94). Actividad o evento autónomo, publicado o cerrado,
-- su raíz también, sin suspensión, dentro de [inicia_en − 2 h, termina_en].
create or replace function public.evento_admite_acceso(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select not e.es_agrupador
       and e.estado in ('publicado', 'cerrado')
       and (r.id is null or r.estado in ('publicado', 'cerrado'))
       and not public.esta_suspendido_evento(e.id)
       and now() >= e.inicia_en - interval '120 minutes'      -- VENTANA_ACCESO_MIN (D5)
       and now() <= e.termina_en
    from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
    where e.id = p_evento_id), false);
$$;

-- Lugares para una excepcional (RN-55): los de la actividad y los del aforo general del raíz
-- (RN-33). NULL = sin límite. p_perfil_id: si ya cuenta en el raíz, el raíz no limita.
create or replace function public.capacidad_excepcional(p_evento_id uuid, p_perfil_id uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with e as (select * from public.eventos where id = p_evento_id),
  r as (select * from public.eventos where id = (select evento_padre_id from e)),
  act as (
    select (select aforo_maximo from e)
           - (select count(*) from public.inscripciones where evento_id = p_evento_id and estado = 'confirmada')
           - (select count(*) from public.asistencias where evento_id = p_evento_id and tipo_registro = 'excepcional')
           as libres),
  personas_raiz as (
    select i.perfil_id from public.inscripciones i join public.eventos h on h.id = i.evento_id
     where h.evento_padre_id = (select id from r) and i.estado = 'confirmada'
    union
    select a.perfil_id from public.asistencias a join public.eventos h on h.id = a.evento_id
     where h.evento_padre_id = (select id from r) and a.tipo_registro = 'excepcional'),
  raiz as (
    select case
      when (select aforo_maximo from r) is null then null
      when p_perfil_id is not null and exists (select 1 from personas_raiz where perfil_id = p_perfil_id) then null
      else (select aforo_maximo from r) - (select count(*) from personas_raiz) end as libres)
  select case
    when (select libres from act) is null and (select libres from raiz) is null then null
    when (select libres from act) is null then greatest((select libres from raiz), 0)::int
    when (select libres from raiz) is null then greatest((select libres from act), 0)::int
    else greatest(least((select libres from act), (select libres from raiz)), 0)::int end;
$$;

-- «Permite entrada excepcional» (RF27) se configura en el raíz (P33): la actividad lo hereda.
create or replace function public.permite_excepcional(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(r.permite_entrada_excepcional, e.permite_entrada_excepcional)
  from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
  where e.id = p_evento_id;
$$;

revoke execute on function public.evento_admite_acceso(uuid), public.capacidad_excepcional(uuid, uuid),
  public.permite_excepcional(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- capacidad_actividad (RN-55) · 03 §9, P26
-- -----------------------------------------------------------------------------
create or replace function public.capacidad_actividad(p_evento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_cap integer;
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  v_cap := public.capacidad_excepcional(p_evento_id);
  return jsonb_build_object(
    'permite_excepcional', public.permite_excepcional(p_evento_id),
    'capacidad_disponible', v_cap);
end;
$$;
revoke execute on function public.capacidad_actividad(uuid) from public, anon;
grant execute on function public.capacidad_actividad(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- buscar_inscritos (RF29; RN-58, RN-90) · 03 §8b. Nombre, correo y estado (nunca teléfono),
-- de los inscritos de esa actividad, y si ya tiene asistencia. Máximo 20.
-- -----------------------------------------------------------------------------
create or replace function public.buscar_inscritos(p_evento_id uuid, p_texto text)
returns table (perfil_id uuid, nombre text, correo text, estado text, registrado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_t   text := '%' || lower(btrim(coalesce(p_texto, ''))) || '%';
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select p.id, p.nombre_completo::text, p.correo::text, i.estado::text, a.escaneado_en
      from public.inscripciones i
      join public.perfiles p on p.id = i.perfil_id
      left join public.asistencias a on a.evento_id = i.evento_id and a.perfil_id = i.perfil_id
     where i.evento_id = p_evento_id
       and (lower(p.nombre_completo) like v_t or lower(p.correo) like v_t)
     order by i.estado, p.nombre_completo
     limit 20;
end;
$$;
revoke execute on function public.buscar_inscritos(uuid, text) from public, anon;
grant execute on function public.buscar_inscritos(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- registrar_asistencia (RF10, RF11, RF29; RN-50…58, RN-37, RN-95, RN-103) · 03 §8, §8b, §9
-- Los resultados de escaneo se devuelven (no son excepciones) para que el contador de
-- RN-103 quede escrito. Solo los datos mal formados lanzan error.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_asistencia(
  p_evento_id    uuid,
  p_id_cliente   uuid,
  p_escaneado_en timestamptz,
  p_codigo       text default null,
  p_perfil_id    uuid default null,
  p_tipo         text default 'inscrito',
  p_motivo       text default null,
  p_metodo       text default 'qr'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
  v_e      public.eventos%rowtype;
  v_c      public.credenciales%rowtype;
  v_p      public.perfiles%rowtype;
  v_prev   public.asistencias%rowtype;
  v_insc   uuid;
  v_puede  boolean;
  v_id     uuid;
begin
  if p_evento_id is null or p_id_cliente is null or p_escaneado_en is null
     or (p_codigo is null) = (p_perfil_id is null)
     or p_tipo not in ('inscrito', 'excepcional') or p_metodo not in ('qr', 'manual')
     or (p_metodo = 'manual') <> (p_perfil_id is not null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if p_tipo = 'excepcional' and length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';                                                         -- C6
  end if;

  -- RN-51: personal del evento (o de su raíz), no suspendido (exigir_usuario_activo).
  if not public.es_miembro(p_evento_id) then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO');                                    -- C8, C9
  end if;

  -- RN-103: 60 por minuto por escáner.
  delete from public.limites_validacion where perfil_id = v_uid and minuto < now() - interval '1 day';
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    return jsonb_build_object('resultado', 'DEMASIADOS_INTENTOS');                              -- C16
  end if;

  -- Idempotencia (RN-57, C10): el mismo id_cliente devuelve lo que ya se registró.
  select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
  if found then
    select * into v_p from public.perfiles where id = v_prev.perfil_id;
    return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                              'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en,
                              'tipo_registro', v_prev.tipo_registro);
  end if;

  -- Credencial (RN-41, RN-42, RN-44, RN-95)
  if p_codigo is not null then
    select * into v_c from public.credenciales where codigo = p_codigo;
  else
    select * into v_c from public.credenciales where perfil_id = p_perfil_id;
  end if;
  if not found then
    return jsonb_build_object('resultado', 'QR_INVALIDO');
  end if;
  select * into v_p from public.perfiles where id = v_c.perfil_id;
  if v_c.estado = 'revocada' or v_p.suspendido_en is not null then
    return jsonb_build_object('resultado', 'CREDENCIAL_REVOCADA');                              -- C13, RN-95
  end if;

  -- Evento (RN-53, RN-94). Se bloquea raíz → actividad, como inscribirse (RN-35), para que
  -- la capacidad de una excepcional no cambie entre la cuenta y el alta (RN-55).
  select * into v_e from public.eventos where id = p_evento_id;
  if v_e.evento_padre_id is not null then
    perform 1 from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  perform 1 from public.eventos where id = p_evento_id for update;
  if not public.evento_admite_acceso(p_evento_id) then
    return jsonb_build_object('resultado', 'EVENTO_NO_ACTIVO');                                 -- C11
  end if;

  -- RN-50: una por (evento, persona), con la hora del primer registro.
  select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
  if found then
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);                           -- C4
  end if;

  if v_e.requiere_inscripcion then
    select id into v_insc from public.inscripciones
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and estado = 'confirmada';
  end if;

  if v_insc is null and v_e.requiere_inscripcion then
    v_puede := public.permite_excepcional(p_evento_id)
               and coalesce(public.capacidad_excepcional(p_evento_id, v_c.perfil_id) > 0, true);
    if p_tipo = 'inscrito' or not public.permite_excepcional(p_evento_id) then
      return jsonb_build_object('resultado', 'SIN_INSCRIPCION', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'puede_excepcional', v_puede);   -- C5, RN-54
    end if;
    if not v_puede then
      return jsonb_build_object('resultado', 'SIN_CAPACIDAD', 'perfil_nombre', v_p.nombre_completo); -- C7
    end if;
  end if;

  begin
    insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                    tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente,
                                    metodo_registro)
    values (p_evento_id, v_c.perfil_id, v_c.id, v_insc, v_uid,
            case when v_insc is null and v_e.requiere_inscripcion then 'excepcional' else 'inscrito' end,
            case when v_insc is null and v_e.requiere_inscripcion then btrim(p_motivo) end,
            p_escaneado_en, 'en_linea', p_id_cliente, p_metodo)
    returning id into v_id;
  exception when unique_violation then
    -- Otro escáner (o un reintento) ganó la carrera: se responde como si llegara después.
    select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en);
    end if;
    select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);
  end;

  if v_insc is null and v_e.requiere_inscripcion then
    perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', btrim(p_motivo)));               -- RN-56
  end if;
  if p_metodo = 'manual' then
    perform public.registrar_auditoria('registro_manual', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id));                                          -- RN-58
  end if;

  return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo, 'perfil_correo', v_p.correo,
                            'registrado_en', p_escaneado_en,
                            'tipo_registro', case when v_insc is null and v_e.requiere_inscripcion
                                                  then 'excepcional' else 'inscrito' end);
end;
$$;
revoke execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) from public, anon;
grant execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text),
--     public.buscar_inscritos(uuid, text), public.capacidad_actividad(uuid), public.permite_excepcional(uuid),
--     public.capacidad_excepcional(uuid, uuid), public.evento_admite_acceso(uuid),
--     public.revocar_credencial(uuid, text), public.regenerar_credencial();
--   drop policy if exists asistencias_select on public.asistencias;
--   revoke select on public.asistencias from authenticated;
--   drop table if exists public.limites_validacion;
--   notificaciones_tipo_ck: volver a la de 014 (sin credencial_revocada)
--   alter table public.credenciales drop column motivo_revocacion;
--   alter table public.asistencias drop constraint asistencias_metodo_ck, drop column metodo_registro;
--   asistencias_inscrito_con_inscripcion_ck: solo si no hay filas inscrito sin inscripción
-- -----------------------------------------------------------------------------
