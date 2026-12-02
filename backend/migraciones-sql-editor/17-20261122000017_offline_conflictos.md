# 17 · 20261122000017_offline_conflictos

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- =============================================================================
-- Paso 9 · Modo sin conexión y conflictos (RF23, RF12, RF30)
-- Ref: RN-57, RN-59, RN-90, RN-101; D20, D56 (código fuera de la precarga: provisional);
--      06-offline.md; 02 (conflictos_asistencia); 03 §10, §16; pruebas O3–O9 (014).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema (11 §10)
-- -----------------------------------------------------------------------------
create table public.conflictos_asistencia (
  id               uuid primary key default gen_random_uuid(),
  id_cliente       uuid not null,
  evento_id        uuid not null references public.eventos (id),
  perfil_id        uuid not null references public.perfiles (id) on delete cascade,
  registrado_por   uuid references public.perfiles (id) on delete set null,
  tipo_registro    varchar(12) not null,
  metodo_registro  varchar(10) not null default 'qr',
  motivo_excepcion text,
  escaneado_en     timestamptz not null,
  recibido_en      timestamptz not null default now(),
  motivo           varchar(30) not null,
  detalle          text,
  estado           varchar(10) not null default 'pendiente',
  resuelto_por     uuid references public.perfiles (id) on delete set null,
  resuelto_en      timestamptz,
  nota             text,
  asistencia_id    uuid references public.asistencias (id) on delete set null,
  constraint conflictos_id_cliente_uk unique (id_cliente),
  constraint conflictos_tipo_ck check (tipo_registro in ('inscrito', 'excepcional')),
  constraint conflictos_metodo_ck check (metodo_registro in ('qr', 'manual')),
  constraint conflictos_motivo_ck check (motivo in
    ('YA_REGISTRADO', 'INSCRIPCION_CANCELADA', 'CREDENCIAL_REVOCADA', 'SIN_CAPACIDAD', 'EVENTO_NO_ACTIVO')),
  constraint conflictos_estado_ck check (estado in ('pendiente', 'aceptado', 'rechazado')),
  constraint conflictos_resuelto_ck check ((estado = 'pendiente') = (resuelto_en is null))
);
create index conflictos_evento_estado_idx on public.conflictos_asistencia (evento_id, estado);
comment on table public.conflictos_asistencia is
  'Asistencias sin conexión que el servidor no pudo aceptar al sincronizar (RN-59, D20). Las resuelve el ORG.';

alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada', 'asistencias_en_revision'));

-- -----------------------------------------------------------------------------
-- RLS (02): ORG del evento (hereda del raíz) y ADM; el personal ve los que generó. Sin
-- escritura directa: sincronizar_asistencias y resolver_conflicto_asistencia.
-- -----------------------------------------------------------------------------
alter table public.conflictos_asistencia enable row level security;
grant select on public.conflictos_asistencia to authenticated;

create policy conflictos_select on public.conflictos_asistencia
  for select to authenticated
  using (registrado_por = (select auth.uid()) or (select public.es_admin())
         or public.es_miembro(evento_id, array['organizador_principal']));

-- P31: con nombre y correo de la persona y nombre de quien escaneó (RN-90; perfiles no deja
-- leer a otros). Privilegios del dueño, filtro igual a la política (BD-13).
create or replace view public.conflictos_evento
with (security_invoker = false, security_barrier = true)
as
select c.id, c.id_cliente, c.evento_id, e.nombre as evento_nombre, e.evento_padre_id,
       c.perfil_id, p.nombre_completo as nombre, p.correo,
       c.registrado_por, r.nombre_completo as registrado_por_nombre,
       c.tipo_registro, c.metodo_registro, c.motivo_excepcion, c.escaneado_en, c.recibido_en,
       c.motivo, c.detalle, c.estado, c.resuelto_en, c.nota
from public.conflictos_asistencia c
join public.eventos e on e.id = c.evento_id
join public.perfiles p on p.id = c.perfil_id
left join public.perfiles r on r.id = c.registrado_por
where c.registrado_por = auth.uid() or public.es_admin()
   or public.es_miembro(c.evento_id, array['organizador_principal']);
revoke all on public.conflictos_evento from public, anon;
grant select on public.conflictos_evento to authenticated;

-- -----------------------------------------------------------------------------
-- Ventana de acceso a una hora dada (RN-53 con la hora del dispositivo, 06 §Reloj)
-- -----------------------------------------------------------------------------
create or replace function public.en_ventana_acceso(p_evento_id uuid, p_en timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p_en >= e.inicia_en - interval '120 minutes' and p_en <= e.termina_en
                     from public.eventos e where e.id = p_evento_id), false);
$$;
revoke execute on function public.en_ventana_acceso(uuid, timestamptz) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- snapshot_actividad (RF23; RN-51, RN-58; RNF16) · 03 §10. Inscritos de la actividad (también
-- los que cancelaron, para responder bien) y quienes ya asistieron: código, perfil, nombre,
-- correo. Nunca teléfono. expira_en = termina_en (06: se borra al vencer).
-- -----------------------------------------------------------------------------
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
      'excepcionales', (select count(*) from public.asistencias
                         where evento_id = v_e.id and tipo_registro = 'excepcional')),
    'filas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'codigo', c.codigo, 'perfil_id', p.id, 'nombre', p.nombre_completo, 'correo', p.correo,
               'inscrito', coalesce(i.estado = 'confirmada', false),
               'revocada', c.estado = 'revocada' or p.suspendido_en is not null,
               'ya_asistio', a.id is not null) order by p.nombre_completo)
        from public.perfiles p
        join public.credenciales c on c.perfil_id = p.id
        left join public.inscripciones i on i.evento_id = v_e.id and i.perfil_id = p.id
        left join public.asistencias a on a.evento_id = v_e.id and a.perfil_id = p.id
       where i.id is not null or a.id is not null), '[]'::jsonb));
end;
$$;
revoke execute on function public.snapshot_actividad(uuid) from public, anon;
grant execute on function public.snapshot_actividad(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- sincronizar_asistencias (RF12, RF30; RN-57, RN-59; 06 §Sincronización y §Conflictos)
-- Lote de hasta 50 elementos de la cola local, procesados por escaneado_en ascendente. Cada
-- uno: {id_cliente, evento_id, codigo? | perfil_id?, tipo, metodo, motivo?, escaneado_en}.
-- Respuesta por elemento: OK · DUPLICADO · CONFLICTO (+motivo, queda en revisión) ·
-- RECHAZADO (+motivo). El servidor revalida con la hora original y el estado actual.
-- No cuenta para el límite de RN-103 (es un lote, no un escaneo).
-- -----------------------------------------------------------------------------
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
    v_conf := null; v_detalle := null; v_final := null; v_asis := null;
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
    select * into v_p from public.perfiles where id = v_c.perfil_id;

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
    if v_conf is null and exists (select 1 from public.asistencias where evento_id = v_ev and perfil_id = v_c.perfil_id) then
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
                                        tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
        values (v_ev, v_c.perfil_id, v_c.id, case when v_final = 'inscrito' then v_insc.id end, v_uid,
                v_final, case when v_final = 'excepcional' then v_motivo end, v_en, 'sin_conexion', v_id, v_metodo)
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
revoke execute on function public.sincronizar_asistencias(jsonb) from public, anon;
grant execute on function public.sincronizar_asistencias(jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- resolver_conflicto_asistencia (RF30; RN-59, RN-101) · 03 §16, P31
-- Aceptar: inserta la asistencia (la excepcional puede superar el aforo: el acceso ya
-- ocurrió); si ya había una de otro dispositivo, solo cierra. Rechazar: no inserta.
-- -----------------------------------------------------------------------------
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
    select id into v_asis from public.asistencias where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id;
    if v_asis is null then
      select * into v_e from public.eventos where id = v_k.evento_id;
      select id into v_insc from public.inscripciones
       where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and estado = 'confirmada';
      -- Con inscripción confirmada (o sin inscripción requerida) es «inscrito»; si no, el
      -- acceso aceptado es una excepcional con el motivo que dio el personal o la revisión.
      v_tipo := case when v_insc is not null or not v_e.requiere_inscripcion then 'inscrito' else 'excepcional' end;
      insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                      tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
      select v_k.evento_id, v_k.perfil_id, c.id, v_insc, coalesce(v_k.registrado_por, v_uid), v_tipo,
             case when v_tipo = 'excepcional' then coalesce(v_k.motivo_excepcion, nullif(btrim(p_nota), ''),
                                                            'Aceptada en revisión (' || v_k.motivo || ')') end,
             v_k.escaneado_en, 'sin_conexion', v_k.id_cliente, v_k.metodo_registro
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
revoke execute on function public.resolver_conflicto_asistencia(uuid, text, text) from public, anon;
grant execute on function public.resolver_conflicto_asistencia(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.resolver_conflicto_asistencia(uuid, text, text),
--     public.sincronizar_asistencias(jsonb), public.snapshot_actividad(uuid),
--     public.en_ventana_acceso(uuid, timestamptz);
--   drop view if exists public.conflictos_evento;
--   drop table if exists public.conflictos_asistencia;
--   notificaciones_tipo_ck: volver a la de 016 (sin asistencias_en_revision)
-- -----------------------------------------------------------------------------
```
