-- =============================================================================
-- Sesiones diarias (D77, hallazgo 06): lista de asistencia por día en eventos de varios días
-- Ref: docs/01 RN-50, RN-53, RN-62, RN-111…114; docs/05; docs/06; D19 (porcentaje de constancia)
--  · tabla `sesiones` (día, hora de inicio y fin) de un evento autónomo o una actividad;
--  · `asistencias.sesion_id`: una asistencia por (evento, persona, sesión);
--  · la ventana de acceso, el escaneo y la sincronización se resuelven por sesión;
--  · la constancia usa el porcentaje de sesiones atendidas (RN-62);
--  · los reportes cuentan personas distintas y suman la columna `sesiones`.
-- Un evento sin sesiones se comporta como antes (una sola ventana, una asistencia).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabla y vista
-- -----------------------------------------------------------------------------
create table public.sesiones (
  id        uuid primary key default gen_random_uuid(),
  evento_id uuid not null references public.eventos (id) on delete cascade,
  inicia_en timestamptz not null,
  termina_en timestamptz not null,
  creado_en timestamptz not null default now(),
  constraint sesiones_fechas_ck check (termina_en > inicia_en)
);
create index sesiones_evento_idx on public.sesiones (evento_id, inicia_en);
alter table public.sesiones enable row level security;
revoke all on public.sesiones from public, anon, authenticated;
comment on table public.sesiones is
  'Sesiones diarias de un evento autónomo o una actividad (D77, RN-111). Se escriben solo con guardar_sesiones; se leen por la vista sesiones_evento.';

-- Públicas las del catálogo (como eventos_publicos), más las de los eventos del miembro y todas las del ADM.
create or replace view public.sesiones_evento
with (security_invoker = false, security_barrier = true)
as
select s.id, s.evento_id, s.inicia_en, s.termina_en
from public.sesiones s
where exists (select 1 from public.eventos_publicos p where p.id = s.evento_id)
   or public.es_miembro(s.evento_id) or public.es_admin();
comment on view public.sesiones_evento is
  'Sesiones visibles: las de eventos del catálogo, las de los eventos del miembro y todas para el ADM. Vista con privilegios del dueño, intencional (BD-13).';
revoke all on public.sesiones_evento from public;
grant select on public.sesiones_evento to anon, authenticated;

-- Auditoría: acción nueva
alter table public.auditoria drop constraint auditoria_accion_ck;
alter table public.auditoria add constraint auditoria_accion_ck check (accion in (
  'solicitud_aprobada', 'solicitud_rechazada', 'solicitud_reenviada',
  'evento_estado_cambiado', 'evento_configurado', 'suspension', 'reactivacion',
  'invitacion_revocada', 'credencial_regenerada', 'credencial_revocada',
  'colaborador_asignado', 'colaborador_retirado', 'entrada_excepcional', 'registro_manual',
  'conflicto_resuelto', 'constancias_emitidas', 'sesiones_actualizadas'));

-- -----------------------------------------------------------------------------
-- asistencias.sesion_id: una asistencia por (evento, persona, sesión)
-- -----------------------------------------------------------------------------
alter table public.asistencias add column sesion_id uuid references public.sesiones (id);
alter table public.asistencias drop constraint asistencias_evento_perfil_uk;     -- RN-50 pasa a ser por sesión
alter table public.asistencias drop constraint asistencias_inscripcion_uk;
create unique index asistencias_sesion_uk
  on public.asistencias (evento_id, perfil_id, coalesce(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid));
create unique index asistencias_inscripcion_sesion_uk
  on public.asistencias (inscripcion_id, coalesce(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where inscripcion_id is not null;
create index asistencias_sesion_idx on public.asistencias (sesion_id) where sesion_id is not null;

-- -----------------------------------------------------------------------------
-- Internas: qué sesión corresponde a una hora
--  sesion_de: la que admite accesos a esa hora (2 h antes de empezar hasta que termina); si
--    hay dos, la que ya empezó o la más cercana. Nula si el evento no tiene sesiones o ninguna admite.
--  sesion_cercana: la de inicio más próximo (para aceptar un conflicto fuera de horario).
-- -----------------------------------------------------------------------------
create or replace function public.sesion_de(p_evento_id uuid, p_en timestamptz)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.sesiones s
   where s.evento_id = p_evento_id
     and p_en >= s.inicia_en - interval '120 minutes' and p_en <= s.termina_en
   order by (p_en >= s.inicia_en) desc, abs(extract(epoch from (s.inicia_en - p_en)))
   limit 1;
$$;
create or replace function public.sesion_cercana(p_evento_id uuid, p_en timestamptz)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.sesiones s where s.evento_id = p_evento_id
   order by abs(extract(epoch from (s.inicia_en - p_en))) limit 1;
$$;
revoke execute on function public.sesion_de(uuid, timestamptz), public.sesion_cercana(uuid, timestamptz)
  from public, anon, authenticated;

-- Ventana de acceso (RN-53): con sesiones, la de alguna sesión.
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
       and case when exists (select 1 from public.sesiones s where s.evento_id = e.id)
                then public.sesion_de(e.id, now()) is not null           -- D77: por sesión
                else now() >= e.inicia_en - interval '120 minutes'       -- VENTANA_ACCESO_MIN (D5)
                     and now() <= e.termina_en end
    from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
    where e.id = p_evento_id), false);
$$;
create or replace function public.en_ventana_acceso(p_evento_id uuid, p_en timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select case when exists (select 1 from public.sesiones s where s.evento_id = e.id)
                               then public.sesion_de(e.id, p_en) is not null
                               else p_en >= e.inicia_en - interval '120 minutes' and p_en <= e.termina_en end
                     from public.eventos e where e.id = p_evento_id), false);
$$;
revoke execute on function public.en_ventana_acceso(uuid, timestamptz) from public, anon, authenticated;

-- Capacidad excepcional (RN-55): una persona cuenta una vez aunque tenga varias sesiones.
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
           - (select count(distinct perfil_id) from public.asistencias where evento_id = p_evento_id and tipo_registro = 'excepcional')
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
-- buscar_inscritos: «ya entró» se mide en la sesión de ahora (D77).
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
                                      and a.sesion_id is not distinct from public.sesion_de(p_evento_id, now())
     where i.evento_id = p_evento_id
       and (lower(p.nombre_completo) like v_t or lower(p.correo) like v_t)
     order by i.estado, p.nombre_completo
     limit 20;
end;
$$;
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
  v_ses    uuid;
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
  -- RN-51a (D72): nadie registra su propia asistencia; lo hace otra persona del equipo.
  if v_c.perfil_id = v_uid then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO', 'motivo', 'AUTORREGISTRO');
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

  v_ses := public.sesion_de(p_evento_id, now());                                                -- D77: sesión de ahora
  -- RN-50: una por (evento, persona, sesión), con la hora del primer registro.
  select * into v_prev from public.asistencias
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses;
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
                                    metodo_registro, sesion_id)
    values (p_evento_id, v_c.perfil_id, v_c.id, v_insc, v_uid,
            case when v_insc is null and v_e.requiere_inscripcion then 'excepcional' else 'inscrito' end,
            case when v_insc is null and v_e.requiere_inscripcion then btrim(p_motivo) end,
            p_escaneado_en, 'en_linea', p_id_cliente, p_metodo, v_ses)
    returning id into v_id;
  exception when unique_violation then
    -- Otro escáner (o un reintento) ganó la carrera: se responde como si llegara después.
    select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en);
    end if;
    select * into v_prev from public.asistencias
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses;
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
create or replace function public.sincronizar_asistencias(p_lote jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_activo   boolean;
  v_x        jsonb;
  v_id       uuid;
  v_ev       uuid;
  v_en       timestamptz;
  v_tipo     text;
  v_metodo   text;
  v_motivo   text;
  v_k_estado  text;
  v_k_motivo  text;
  v_k_detalle text;
  v_e        public.eventos%rowtype;
  v_r        public.eventos%rowtype;
  v_c        public.credenciales%rowtype;
  v_p        public.perfiles%rowtype;
  v_insc     public.inscripciones%rowtype;
  v_asis     uuid;
  v_ses      uuid;
  v_conf     text;
  v_detalle  text;
  v_final    text;
  v_salida   jsonb := '[]'::jsonb;
  v_avisar   uuid[] := '{}';
  v_uuid     constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if v_uid is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if jsonb_typeof(p_lote) is distinct from 'array' or jsonb_array_length(p_lote) > 50 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- 06: cuenta suspendida → todo RECHAZADO (NO_AUTORIZADO), no un error: así se vacía la cola.
  v_activo := not public.esta_suspendido_usuario();

  for v_x in
    select x from jsonb_array_elements(p_lote) x
     order by case when x ->> 'escaneado_en' ~ '^\d{4}-' then (x ->> 'escaneado_en')::timestamptz end nulls last
  loop
    v_conf := null; v_detalle := null; v_final := null; v_asis := null; v_ses := null;
    v_c := null; v_p := null; v_e := null; v_r := null; v_insc := null;

    -- Forma del elemento
    if coalesce(v_x ->> 'id_cliente', '') !~ v_uuid or coalesce(v_x ->> 'evento_id', '') !~ v_uuid
       or coalesce(v_x ->> 'escaneado_en', '') !~ '^\d{4}-'
       or (v_x ->> 'perfil_id' is not null and v_x ->> 'perfil_id' !~ v_uuid)
       or (v_x ->> 'codigo' is null and v_x ->> 'perfil_id' is null)
       or coalesce(v_x ->> 'tipo', 'inscrito') not in ('inscrito', 'excepcional')
       or coalesce(v_x ->> 'metodo', 'qr') not in ('qr', 'manual') then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_x ->> 'id_cliente', 'resultado', 'RECHAZADO',
                                                 'motivo', 'DATOS_INCOMPLETOS');
      continue;
    end if;
    v_id := (v_x ->> 'id_cliente')::uuid;
    v_ev := (v_x ->> 'evento_id')::uuid;
    v_en := (v_x ->> 'escaneado_en')::timestamptz;
    v_tipo := coalesce(v_x ->> 'tipo', 'inscrito');
    v_metodo := coalesce(v_x ->> 'metodo', 'qr');
    v_motivo := nullif(btrim(coalesce(v_x ->> 'motivo', '')), '');

    -- Idempotencia (RN-57): ya está como asistencia → DUPLICADO. Ya está como conflicto →
    -- se repite su respuesta (el cliente pudo cerrarse antes de recibirla): pendiente →
    -- CONFLICTO, rechazado → RECHAZADO, aceptado → DUPLICADO.
    if exists (select 1 from public.asistencias where id_cliente = v_id) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'DUPLICADO');
      continue;
    end if;
    select k.estado, k.motivo, k.detalle into v_k_estado, v_k_motivo, v_k_detalle
      from public.conflictos_asistencia k where k.id_cliente = v_id;
    if found then
      v_salida := v_salida || jsonb_strip_nulls(jsonb_build_object(
        'id_cliente', v_id,
        'resultado', case v_k_estado when 'pendiente' then 'CONFLICTO' when 'rechazado' then 'RECHAZADO' else 'DUPLICADO' end,
        'motivo', case when v_k_estado = 'aceptado' then null else v_k_motivo end,
        'detalle', case when v_k_estado = 'aceptado' then null else v_k_detalle end));
      continue;
    end if;

    -- Autorización vigente (RN-51): retirado o suspendido → RECHAZADO
    if not v_activo or not public.es_miembro(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO');
      continue;
    end if;
    if v_tipo = 'excepcional' and v_motivo is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'MOTIVO_REQUERIDO');
      continue;
    end if;

    -- Evento: cancelado, suspendido, borrador o agrupador → RECHAZADO (06)
    select * into v_e from public.eventos where id = v_ev;
    if v_e.evento_padre_id is not null then
      select * into v_r from public.eventos where id = v_e.evento_padre_id for update;
    end if;
    perform 1 from public.eventos where id = v_ev for update;
    if v_e.es_agrupador or v_e.estado not in ('publicado', 'cerrado')
       or (v_r.id is not null and v_r.estado not in ('publicado', 'cerrado'))
       or public.esta_suspendido_evento(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'EVENTO_NO_ACTIVO');
      continue;
    end if;

    -- Credencial: por código; si el código ya no existe pero viene el perfil de la precarga,
    -- fue reemplazado (RN-42) después de la precarga → revisión (06).
    if v_x ->> 'codigo' is not null then
      select * into v_c from public.credenciales where codigo = v_x ->> 'codigo';
      if not found and v_x ->> 'perfil_id' is not null then
        select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
        if found then
          v_conf := 'CREDENCIAL_REVOCADA';
          v_detalle := 'El código fue reemplazado por uno nuevo después de la precarga.';
        end if;
      end if;
    else
      select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
    end if;
    if v_c.id is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'QR_INVALIDO');
      continue;
    end if;
    -- RN-51a (D72): sin autorregistro, tampoco al sincronizar.
    if v_c.perfil_id = v_uid then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO',
                    'detalle', 'Tu propia asistencia la registra otra persona del equipo.');
      continue;
    end if;
    select * into v_p from public.perfiles where id = v_c.perfil_id;

    v_ses := public.sesion_de(v_ev, v_en);                                                       -- D77: sesión de esa hora

    -- Conflictos (RN-59), del más grave al más leve
    if v_conf is null and (v_en > now() + interval '5 minutes' or not public.en_ventana_acceso(v_ev, v_en)) then
      v_conf := 'EVENTO_NO_ACTIVO';
      v_detalle := case when v_en > now() + interval '5 minutes'
                        then 'Hora del dispositivo incorrecta: el escaneo dice ' || to_char(v_en at time zone 'America/Merida', 'DD/MM HH24:MI') || '.'
                        else 'Escaneado fuera del horario de acceso (hora del dispositivo).' end;
    end if;
    if v_conf is null and (v_c.estado = 'revocada' or v_p.suspendido_en is not null) then
      v_conf := 'CREDENCIAL_REVOCADA';
    end if;
    if v_conf is null and exists (select 1 from public.asistencias
                                        where evento_id = v_ev and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses) then
      v_conf := 'YA_REGISTRADO';
      v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
    end if;
    if v_e.requiere_inscripcion then
      select * into v_insc from public.inscripciones where evento_id = v_ev and perfil_id = v_c.perfil_id;
    end if;
    if v_insc.estado = 'confirmada' then
      v_final := 'inscrito';
    elsif not v_e.requiere_inscripcion then
      v_final := 'inscrito';                                                                   -- RN-37, D56
    elsif v_tipo = 'excepcional' then
      v_final := 'excepcional';
      if v_conf is null and (not public.permite_excepcional(v_ev)
                             or coalesce(public.capacidad_excepcional(v_ev, v_c.perfil_id) <= 0, false)) then
        v_conf := 'SIN_CAPACIDAD';
        v_detalle := case when public.permite_excepcional(v_ev) then 'La entrada excepcional supera el aforo.'
                          else 'El evento ya no permite entradas excepcionales.' end;
      end if;
    elsif v_conf is null then
      v_conf := 'INSCRIPCION_CANCELADA';
      v_detalle := case when v_insc.id is null then 'No tiene inscripción en esta actividad.' end;
    end if;

    if v_conf is null then
      begin
        insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                        tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro,
                                        sesion_id)
        values (v_ev, v_c.perfil_id, v_c.id, case when v_final = 'inscrito' then v_insc.id end, v_uid,
                v_final, case when v_final = 'excepcional' then v_motivo end, v_en, 'sin_conexion', v_id, v_metodo, v_ses)
        returning id into v_asis;
      exception when unique_violation then
        v_conf := 'YA_REGISTRADO';
        v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
      end;
    end if;

    if v_conf is not null then
      insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro,
                                                metodo_registro, motivo_excepcion, escaneado_en, motivo, detalle)
      values (v_id, v_ev, v_c.perfil_id, v_uid, coalesce(v_final, v_tipo), v_metodo, v_motivo, v_en, v_conf, v_detalle);
      if not v_ev = any (v_avisar) then
        v_avisar := v_avisar || v_ev;
      end if;
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'CONFLICTO', 'motivo', v_conf,
                                                 'detalle', v_detalle, 'perfil_nombre', v_p.nombre_completo);
      continue;
    end if;

    if v_final = 'excepcional' then
      perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', v_motivo, 'origen', 'sin_conexion'));
    end if;
    if v_metodo = 'manual' then
      perform public.registrar_auditoria('registro_manual', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'origen', 'sin_conexion'));
    end if;
    v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                               'tipo_registro', v_final);
  end loop;

  -- RN-59: un aviso por evento a sus ORG (también los del raíz)
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select distinct m.usuario_id, e.id, 'asistencias_en_revision', 'Asistencias en revisión',
         format('Hay asistencias sin conexión de «%s» que esperan tu revisión.', e.nombre)
    from unnest(v_avisar) a(evento_id)
    join public.eventos e on e.id = a.evento_id
    join public.membresias_evento m on (m.evento_id = e.id or m.evento_id = e.evento_padre_id)
   where m.rol = 'organizador_principal';

  return v_salida;
end;
$$;
create or replace function public.resolver_conflicto_asistencia(p_conflicto_id uuid, p_decision text, p_nota text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.exigir_usuario_activo();
  v_k    public.conflictos_asistencia%rowtype;
  v_e    public.eventos%rowtype;
  v_insc uuid;
  v_asis uuid;
  v_tipo text;
  v_ses  uuid;
begin
  select * into v_k from public.conflictos_asistencia where id = p_conflicto_id for update;
  if not found or not public.es_miembro(v_k.evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if v_k.estado <> 'pendiente' then
    raise exception 'CONFLICTO_YA_RESUELTO';
  end if;
  if p_decision is null or p_decision not in ('aceptar', 'rechazar') then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_decision = 'aceptar' then
    v_ses := coalesce(public.sesion_de(v_k.evento_id, v_k.escaneado_en), public.sesion_cercana(v_k.evento_id, v_k.escaneado_en));  -- D77
    select id into v_asis from public.asistencias
     where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and sesion_id is not distinct from v_ses;
    if v_asis is null then
      select * into v_e from public.eventos where id = v_k.evento_id;
      select id into v_insc from public.inscripciones
       where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and estado = 'confirmada';
      -- Con inscripción confirmada (o sin inscripción requerida) es «inscrito»; si no, el
      -- acceso aceptado es una excepcional con el motivo que dio el personal o la revisión.
      v_tipo := case when v_insc is not null or not v_e.requiere_inscripcion then 'inscrito' else 'excepcional' end;
      insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                      tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro, sesion_id)
      select v_k.evento_id, v_k.perfil_id, c.id, v_insc, coalesce(v_k.registrado_por, v_uid), v_tipo,
             case when v_tipo = 'excepcional' then coalesce(v_k.motivo_excepcion, nullif(btrim(p_nota), ''),
                                                            'Aceptada en revisión (' || v_k.motivo || ')') end,
             v_k.escaneado_en, 'sin_conexion', v_k.id_cliente, v_k.metodo_registro, v_ses
        from public.credenciales c where c.perfil_id = v_k.perfil_id
      returning id into v_asis;
    end if;
  end if;

  update public.conflictos_asistencia
     set estado = case when p_decision = 'aceptar' then 'aceptado' else 'rechazado' end,
         resuelto_por = v_uid, resuelto_en = now(), nota = nullif(btrim(coalesce(p_nota, '')), ''),
         asistencia_id = v_asis
   where id = v_k.id;

  perform public.registrar_auditoria('conflicto_resuelto', 'conflicto_asistencia', v_k.id, v_k.evento_id,
    jsonb_build_object('decision', p_decision, 'motivo', v_k.motivo, 'perfil_id', v_k.perfil_id,
                       'asistencia_id', v_asis, 'nota', nullif(btrim(coalesce(p_nota, '')), '')));
end;
$$;
-- snapshot_actividad: agrega `sesiones` y, por persona, `asistio_sesiones` (D77).
create or replace function public.snapshot_actividad(p_evento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found or v_e.es_agrupador or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return jsonb_build_object(
    'descargado_en', now(),
    'evento', jsonb_build_object(
      'id', v_e.id, 'nombre', v_e.nombre, 'inicia_en', v_e.inicia_en, 'termina_en', v_e.termina_en,
      'expira_en', v_e.termina_en, 'aforo_maximo', v_e.aforo_maximo,
      'requiere_inscripcion', v_e.requiere_inscripcion,
      'permite_excepcional', public.permite_excepcional(v_e.id),
      'capacidad_disponible', public.capacidad_excepcional(v_e.id),
      'inscritos_confirmados', (select count(*) from public.inscripciones
                                 where evento_id = v_e.id and estado = 'confirmada'),
      'excepcionales', (select count(distinct perfil_id) from public.asistencias
                         where evento_id = v_e.id and tipo_registro = 'excepcional'),
      'sesiones', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'inicia_en', s.inicia_en, 'termina_en', s.termina_en)
                                             order by s.inicia_en)
                              from public.sesiones s where s.evento_id = v_e.id), '[]'::jsonb)),
    'filas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'codigo', c.codigo, 'perfil_id', p.id, 'nombre', p.nombre_completo, 'correo', p.correo,
               'inscrito', coalesce(i.estado = 'confirmada', false),
               'revocada', c.estado = 'revocada' or p.suspendido_en is not null,
               'ya_asistio', exists (select 1 from public.asistencias a
                                      where a.evento_id = v_e.id and a.perfil_id = p.id and a.sesion_id is null),
               'asistio_sesiones', coalesce((select jsonb_agg(a.sesion_id) from public.asistencias a
                                              where a.evento_id = v_e.id and a.perfil_id = p.id
                                                and a.sesion_id is not null), '[]'::jsonb)) order by p.nombre_completo)
        from public.perfiles p
        join public.credenciales c on c.perfil_id = p.id
        left join public.inscripciones i on i.evento_id = v_e.id and i.perfil_id = p.id
       where i.id is not null
          or exists (select 1 from public.asistencias a where a.evento_id = v_e.id and a.perfil_id = p.id)), '[]'::jsonb));
end;
$$;
-- -----------------------------------------------------------------------------
-- elegibilidad_constancia (RN-62, D19, D77): con sesiones, el porcentaje es de sesiones
-- atendidas. base = sesiones de la actividad (1 si no tiene); asistidas = sesiones a las que
-- asistió (máximo la base). En un agrupador se suman las de cada actividad con inscripción o
-- asistencia. El porcentaje mínimo es el del raíz (se configura ahí, RF27).
-- -----------------------------------------------------------------------------
create or replace function public.elegibilidad_constancia(p_evento_id uuid, p_concepto text)
returns table (perfil_id uuid, elegible boolean, asistidas integer, base integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e   public.eventos%rowtype;
  v_pct smallint;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    return;
  end if;
  v_pct := coalesce((select r.porcentaje_minimo_constancia from public.eventos r where r.id = v_e.evento_padre_id),
                    v_e.porcentaje_minimo_constancia);

  if p_concepto = 'responsable' then
    return query
      select distinct m.usuario_id, true, 0, 0
      from public.membresias_evento m
      join public.eventos e on e.id = m.evento_id
      where m.rol = 'responsable_actividad'
        and (e.id = p_evento_id or (v_e.es_agrupador and e.evento_padre_id = p_evento_id));
    return;
  end if;

  if not v_e.es_agrupador then
    return query
      with ses as (select count(*)::int as n from public.sesiones s where s.evento_id = p_evento_id),
      candidatos as (
        select i.perfil_id from public.inscripciones i
        where i.evento_id = p_evento_id and i.estado = 'confirmada'
        union
        select a.perfil_id from public.asistencias a where a.evento_id = p_evento_id
      ),
      cuenta as (
        select c.perfil_id,
               (select count(*)::int from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id) as n
        from candidatos c
      )
      select c.perfil_id,
             c.n > 0 and (ses.n = 0 or c.n * 100 >= v_pct * ses.n),
             least(c.n, greatest(ses.n, 1)),
             greatest(ses.n, 1)
      from cuenta c cross join ses;
    return;
  end if;

  return query
    with actividades as (
      select h.id from public.eventos h
      where h.evento_padre_id = p_evento_id and h.estado in ('publicado', 'cerrado')
    ),
    cuenta as (                                         -- una fila por (persona, actividad) en la base
      select i.perfil_id, i.evento_id from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select a.perfil_id, a.evento_id from public.asistencias a
      where a.evento_id in (select id from actividades)
    ),
    resumen as (
      select c.perfil_id,
             sum(greatest((select count(*) from public.sesiones s where s.evento_id = c.evento_id), 1))::int as base,
             sum(least((select count(*) from public.asistencias a where a.evento_id = c.evento_id and a.perfil_id = c.perfil_id),
                       greatest((select count(*) from public.sesiones s where s.evento_id = c.evento_id), 1)))::int as asistidas
      from cuenta c
      group by c.perfil_id
    ),
    candidatos as (                                     -- quien se inscribió al agrupador sin actividades: base 0
      select r.perfil_id from resumen r
      union
      select i.perfil_id from public.inscripciones i where i.evento_id = p_evento_id and i.estado = 'confirmada'
    )
    select c.perfil_id,
           coalesce(r.base, 0) > 0 and coalesce(r.asistidas, 0) * 100 >= v_pct * r.base,
           coalesce(r.asistidas, 0),
           coalesce(r.base, 0)
    from candidatos c
    left join resumen r on r.perfil_id = c.perfil_id;
end;
$$;
revoke execute on function public.elegibilidad_constancia(uuid, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- reporte_evento (RF14): con sesiones, `asistentes`, `excepcionales` y `asistentes_inscritos`
-- cuentan PERSONAS distintas (al menos una sesión); `normales` y `manuales` cuentan registros
-- (una persona con tres sesiones suma tres). Nueva columna `sesiones`. Cambia el tipo de
-- retorno: hay que recrearla.
-- -----------------------------------------------------------------------------
drop function public.reporte_evento(uuid, uuid);
create or replace function public.reporte_evento(p_evento_id uuid, p_actividad_id uuid default null)
returns table (evento_id uuid, nombre text, inicia_en timestamptz, termina_en timestamptz, estado text,
               requiere_inscripcion boolean, inscritos integer, asistentes integer, normales integer,
               manuales integer, excepcionales integer, asistentes_inscritos integer, porcentaje numeric,
               sesiones integer)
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
    ), ses as (
      select x.evento_id, count(*)::integer as n
      from public.sesiones x
      where x.evento_id in (select id from actividades)
      group by x.evento_id
    ), asi as (
      select s.evento_id,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'inscrito')::integer as asistentes,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'qr')::integer as normales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'manual')::integer as manuales,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'excepcional')::integer as excepcionales,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'inscrito' and s.inscripcion_id is not null)::integer as con_inscripcion
      from public.asistencias s
      where s.evento_id in (select id from actividades)
      group by s.evento_id
    )
    select a.id, a.nombre::text, a.inicia_en, a.termina_en, a.estado::text, a.requiere_inscripcion,
           coalesce(ins.n, 0), coalesce(asi.asistentes, 0), coalesce(asi.normales, 0),
           coalesce(asi.manuales, 0), coalesce(asi.excepcionales, 0), coalesce(asi.con_inscripcion, 0),
           case when coalesce(ins.n, 0) = 0 then null
                else round(coalesce(asi.con_inscripcion, 0) * 100.0 / ins.n, 1) end,
           coalesce(ses.n, 0)
    from actividades a
    left join ins on ins.evento_id = a.id
    left join asi on asi.evento_id = a.id
    left join ses on ses.evento_id = a.id
    order by a.inicia_en, a.nombre;
end;
$$;
revoke execute on function public.reporte_evento(uuid, uuid) from public, anon;
grant execute on function public.reporte_evento(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- reporte_asistencia_detalle (RN-83, D77): con sesiones, una fila por persona y sesión (la
-- lista de cada día). Sin sesiones, una por persona, como antes. Columnas nuevas al final.
-- -----------------------------------------------------------------------------
drop function public.reporte_asistencia_detalle(uuid, uuid);
create or replace function public.reporte_asistencia_detalle(p_evento_id uuid, p_actividad_id uuid default null)
returns table (actividad_id uuid, actividad text, inicia_en timestamptz, nombre text, correo text,
               inscrito boolean, asistio boolean, tipo_registro text, metodo_registro text,
               escaneado_en timestamptz, registrado_por text, sesion_id uuid, sesion_inicia_en timestamptz)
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
      select a.id, a.nombre, a.inicia_en
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), filas as (
      select i.evento_id, i.perfil_id, true as inscrito from public.inscripciones i
       where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select s.evento_id, s.perfil_id, false from public.asistencias s
       where s.evento_id in (select id from actividades)
         and not exists (select 1 from public.inscripciones i
                          where i.evento_id = s.evento_id and i.perfil_id = s.perfil_id and i.estado = 'confirmada')
    )
    select a.id, a.nombre::text, a.inicia_en, p.nombre_completo::text, p.correo::text,
           f.inscrito, s.id is not null, s.tipo_registro::text, s.metodo_registro::text, s.escaneado_en,
           rp.nombre_completo::text, z.id, z.inicia_en
    from filas f
    join actividades a on a.id = f.evento_id
    join public.perfiles p on p.id = f.perfil_id
    cross join lateral (
      select x.id, x.inicia_en from public.sesiones x where x.evento_id = f.evento_id
      union all
      select null::uuid, null::timestamptz where not exists (select 1 from public.sesiones x where x.evento_id = f.evento_id)
    ) z
    left join public.asistencias s on s.evento_id = f.evento_id and s.perfil_id = f.perfil_id
                                  and s.sesion_id is not distinct from z.id
    left join public.perfiles rp on rp.id = s.registrado_por
    order by a.inicia_en, a.nombre, z.inicia_en nulls first, p.nombre_completo;
end;
$$;
revoke execute on function public.reporte_asistencia_detalle(uuid, uuid) from public, anon;
grant execute on function public.reporte_asistencia_detalle(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- guardar_sesiones (RN-112) · P34 (pantalla «Sesiones»)
-- Reemplaza el conjunto de sesiones de un evento autónomo o actividad: cada elemento
-- {id?, inicia_en, termina_en}; sin id es nueva, con id actualiza, las que no vienen se borran.
-- Solo el ORG. Reglas: dentro del rango del evento, sin traslapes, máximo 31, no borrar una
-- sesión con asistencias, y no empezar a usar sesiones si el evento ya tiene asistencias.
-- Avisa a los inscritos de un evento publicado o cerrado (D46) y se audita.
-- -----------------------------------------------------------------------------
create or replace function public.guardar_sesiones(p_evento_id uuid, p_sesiones jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_n   integer;
begin
  if v_e.es_agrupador or jsonb_typeof(p_sesiones) is distinct from 'array'
     or jsonb_array_length(p_sesiones) > 31 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  create temporary table if not exists pg_temp.ses_nuevas (id uuid, inicia_en timestamptz, termina_en timestamptz) on commit drop;
  delete from pg_temp.ses_nuevas;
  begin
    insert into pg_temp.ses_nuevas
    select x.id, x.inicia_en, x.termina_en
      from jsonb_to_recordset(p_sesiones) as x(id uuid, inicia_en timestamptz, termina_en timestamptz);
  exception when others then
    raise exception 'DATOS_INCOMPLETOS';
  end;
  select count(*) into v_n from pg_temp.ses_nuevas;

  if exists (select 1 from pg_temp.ses_nuevas where inicia_en is null or termina_en is null or termina_en <= inicia_en)
     or exists (select 1 from pg_temp.ses_nuevas n
                 where n.id is not null and not exists (select 1 from public.sesiones s where s.id = n.id and s.evento_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas where inicia_en < v_e.inicia_en or termina_en > v_e.termina_en) then
    raise exception 'SESION_FUERA_DE_RANGO';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas a join pg_temp.ses_nuevas b
               on a.inicia_en < b.termina_en and b.inicia_en < a.termina_en
              and (a.inicia_en, a.termina_en) < (b.inicia_en, b.termina_en)) then
    raise exception 'SESIONES_TRASLAPADAS';
  end if;
  if not exists (select 1 from public.sesiones where evento_id = p_evento_id)
     and v_n > 0
     and exists (select 1 from public.asistencias where evento_id = p_evento_id) then
    raise exception 'EVENTO_CON_ASISTENCIAS';
  end if;
  if exists (select 1 from public.asistencias a join public.sesiones s on s.id = a.sesion_id
              where s.evento_id = p_evento_id
                and s.id not in (select id from pg_temp.ses_nuevas where id is not null)) then
    raise exception 'SESION_CON_ASISTENCIAS';
  end if;

  delete from public.sesiones
   where evento_id = p_evento_id and id not in (select id from pg_temp.ses_nuevas where id is not null);
  update public.sesiones s set inicia_en = n.inicia_en, termina_en = n.termina_en
    from pg_temp.ses_nuevas n where s.id = n.id and s.evento_id = p_evento_id;
  insert into public.sesiones (evento_id, inicia_en, termina_en)
    select p_evento_id, n.inicia_en, n.termina_en from pg_temp.ses_nuevas n where n.id is null;

  if v_e.estado in ('publicado', 'cerrado') then
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    select i.perfil_id, v_e.id, 'evento_modificado', 'Cambió un evento',
           format('Cambiaron las sesiones (fechas y horas) de «%s». Revisa los detalles.', v_e.nombre)
      from public.inscripciones i where i.evento_id = v_e.id and i.estado = 'confirmada';
  end if;
  perform public.registrar_auditoria('sesiones_actualizadas', 'evento', v_e.id, v_e.id,
    jsonb_build_object('sesiones', v_n));
  return v_n;
end;
$$;
revoke execute on function public.guardar_sesiones(uuid, jsonb) from public, anon;
grant execute on function public.guardar_sesiones(uuid, jsonb) to authenticated;

-- El rango de un evento no puede dejar fuera a sus sesiones (RN-112).
create or replace function public.validar_rango_sesiones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.sesiones s
              where s.evento_id = new.id and (s.inicia_en < new.inicia_en or s.termina_en > new.termina_en)) then
    raise exception 'SESION_FUERA_DE_RANGO';
  end if;
  return new;
end;
$$;
revoke execute on function public.validar_rango_sesiones() from public, anon, authenticated;
create trigger eventos_validar_sesiones
  before update of inicia_en, termina_en on public.eventos
  for each row
  when (old.inicia_en is distinct from new.inicia_en or old.termina_en is distinct from new.termina_en)
  execute function public.validar_rango_sesiones();

-- -----------------------------------------------------------------------------
-- Reversa:
--   restaurar con sus textos anteriores: evento_admite_acceso, capacidad_excepcional, buscar_inscritos (016),
--   en_ventana_acceso, snapshot_actividad, resolver_conflicto_asistencia (017), elegibilidad_constancia (018),
--   registrar_asistencia y sincronizar_asistencias y reporte_asistencia_detalle (024), reporte_evento (019);
--   drop trigger eventos_validar_sesiones on public.eventos;
--   drop function public.validar_rango_sesiones(), public.guardar_sesiones(uuid, jsonb),
--     public.sesion_de(uuid, timestamptz), public.sesion_cercana(uuid, timestamptz);
--   solo si no hay filas con sesion_id: drop index asistencias_sesion_uk, asistencias_inscripcion_sesion_uk,
--     asistencias_sesion_idx; alter table asistencias drop column sesion_id, add constraint asistencias_evento_perfil_uk
--     unique (evento_id, perfil_id), add constraint asistencias_inscripcion_uk unique (inscripcion_id);
--   alter table auditoria: volver a auditoria_accion_ck sin 'sesiones_actualizadas';
--   drop view public.sesiones_evento; drop table public.sesiones;
-- -----------------------------------------------------------------------------
