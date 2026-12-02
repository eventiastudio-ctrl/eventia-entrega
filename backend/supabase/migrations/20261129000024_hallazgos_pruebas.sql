-- =============================================================================
-- Hallazgos de las pruebas (informe 2026-11-29): D72, D73, D74, D75, D76
--  · inscribirse: la inscripción ordinaria cierra al empezar (RN-31, D75).
--  · registrar_asistencia y sincronizar_asistencias: sin autorregistro (RN-51a, D72).
--  · canjear_invitacion y asignar_responsable: un ORG no se asigna apoyo ni responsable en
--    su propio evento (RN-24a, D76; `YA_ES_ORGANIZADOR`).
--  · buscar_perfil_por_correo: entrada excepcional desde el registro manual (RN-58a, D73).
--  · reporte_asistencia_detalle: reporte nominal de asistencia (RN-83, D74).
-- Ref: docs/01, 05, 07; docs/revisiones/2026-11-29-hallazgos.md
-- =============================================================================

create or replace function public.inscribirse(p_evento_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_e      public.eventos%rowtype;
  v_raiz   public.eventos%rowtype;
  v_previa public.inscripciones%rowtype;
  v_id     uuid;
  v_n      integer;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_e.evento_padre_id is not null then
    select * into v_raiz from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  select * into v_e from public.eventos where id = p_evento_id for update;

  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';                                                        -- N9
  end if;
  if v_e.estado <> 'publicado' or v_e.inicia_en <= now() or v_e.es_agrupador
     or not v_e.requiere_inscripcion
     or (v_raiz.id is not null and v_raiz.estado <> 'publicado') then
    raise exception 'INSCRIPCION_CERRADA';                                                      -- RN-31 (N6), D75: cierra al empezar
  end if;

  select * into v_previa from public.inscripciones
   where evento_id = v_e.id and perfil_id = v_uid for update;
  if found and v_previa.estado = 'confirmada' then
    raise exception 'YA_INSCRITO';                                                              -- N4
  end if;

  -- D53: ningún traslape con otra inscripción confirmada en un evento no cancelado.
  if exists (
    select 1 from public.inscripciones i join public.eventos x on x.id = i.evento_id
     where i.perfil_id = v_uid and i.estado = 'confirmada' and x.estado <> 'cancelado'
       and x.id <> v_e.id and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
  ) then
    raise exception 'HORARIO_TRASLAPADO';
  end if;

  v_n := public.contar_inscritos(v_e.id, false);
  if v_e.aforo_maximo is not null and v_n >= v_e.aforo_maximo then
    raise exception 'ACTIVIDAD_LLENA';                                                          -- RN-32
  end if;
  if v_raiz.aforo_maximo is not null
     and not exists (select 1 from public.inscripciones i join public.eventos h on h.id = i.evento_id
                      where h.evento_padre_id = v_raiz.id and i.perfil_id = v_uid and i.estado = 'confirmada')
     and public.contar_inscritos(v_raiz.id, true) >= v_raiz.aforo_maximo then
    raise exception 'EVENTO_LLENO';                                                             -- RN-33 (N2, N3)
  end if;

  if v_previa.id is not null then                                                               -- D7 (N7)
    update public.inscripciones set estado = 'confirmada', cancelada_en = null, inscrita_en = now()
     where id = v_previa.id;
    v_id := v_previa.id;
  else
    insert into public.inscripciones (evento_id, perfil_id) values (v_e.id, v_uid) returning id into v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_uid, v_e.id, 'inscripcion_confirmada', 'Inscripción confirmada',
          format('Quedaste inscrito en «%s».', v_e.nombre));

  return jsonb_build_object(
    'inscripcion_id', v_id,
    'cupos_restantes', case when v_e.aforo_maximo is null then null else v_e.aforo_maximo - v_n - 1 end);
end;
$$;
revoke execute on function public.inscribirse(uuid) from public, anon;
grant execute on function public.inscribirse(uuid) to authenticated;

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
    -- RN-51a (D72): sin autorregistro, tampoco al sincronizar.
    if v_c.perfil_id = v_uid then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO',
                    'detalle', 'Tu propia asistencia la registra otra persona del equipo.');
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

create or replace function public.canjear_invitacion(p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_i     public.invitaciones%rowtype;
  v_e     public.eventos%rowtype;
  v_usos  integer;
  v_nueva uuid;
  v_nombre text;
begin
  select * into v_i from public.invitaciones
   where codigo = upper(btrim(coalesce(p_codigo, ''))) for update;                               -- serializa los usos
  if not found then
    raise exception 'INVITACION_NO_EXISTE';
  end if;
  if v_i.estado = 'revocada' then
    raise exception 'INVITACION_REVOCADA';
  end if;
  select * into v_e from public.eventos where id = v_i.evento_id;
  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';                                                     -- D51
  end if;

  -- RN-24a (D76): quien ya organiza el evento (o su raíz) no necesita ser apoyo ni responsable.
  if exists (select 1 from public.membresias_evento
              where usuario_id = v_uid and rol = 'organizador_principal'
                and evento_id in (v_e.id, v_e.evento_padre_id)) then
    raise exception 'YA_ES_ORGANIZADOR';
  end if;

  if not exists (select 1 from public.membresias_evento
                  where evento_id = v_e.id and usuario_id = v_uid and rol = v_i.rol_otorgado) then  -- RN-22 (I3)
    if v_i.expira_en is not null and v_i.expira_en <= now() then
      raise exception 'INVITACION_VENCIDA';
    end if;
    select count(*) into v_usos from public.membresias_evento where invitacion_id = v_i.id;
    if v_i.usos_maximos is not null and v_usos >= v_i.usos_maximos then
      raise exception 'INVITACION_AGOTADA';                                                     -- I1
    end if;

    insert into public.membresias_evento (evento_id, usuario_id, rol, invitacion_id)
    values (v_e.id, v_uid, v_i.rol_otorgado, v_i.id)
    on conflict (evento_id, usuario_id, rol) do nothing
    returning id into v_nueva;

    if v_nueva is not null then
      select nombre_completo into v_nombre from public.perfiles where id = v_uid;
      -- Aviso a los organizadores del evento y de su raíz (RN-24).
      insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
      select distinct m.usuario_id, v_e.id, 'colaborador_unido', 'Se unió un colaborador',
             format('%s se unió a «%s» como %s.', v_nombre, v_e.nombre,
                    case v_i.rol_otorgado when 'personal_apoyo' then 'personal de apoyo' else 'responsable' end)
      from public.membresias_evento m
      where m.rol = 'organizador_principal' and m.evento_id in (v_e.id, v_e.evento_padre_id);
    end if;
  end if;

  return jsonb_build_object('evento_id', v_e.id, 'evento_nombre', v_e.nombre, 'rol', v_i.rol_otorgado);
end;
$$;
revoke execute on function public.canjear_invitacion(text) from public, anon;
grant execute on function public.canjear_invitacion(text) to authenticated;

create or replace function public.asignar_responsable(p_actividad_id uuid, p_correo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := public.exigir_usuario_activo();
  v_e       public.eventos%rowtype := public.exigir_organizador(p_actividad_id);
  v_usuario uuid;
  v_id      uuid;
begin
  if v_e.es_agrupador then
    raise exception 'DATOS_INCOMPLETOS';                                                        -- RN-25
  end if;
  select id into v_usuario from public.perfiles where lower(correo) = lower(btrim(coalesce(p_correo, '')));
  if not found then
    raise exception 'USUARIO_NO_EXISTE';                                                        -- RN-26 (I5)
  end if;

  if exists (select 1 from public.membresias_evento
              where usuario_id = v_usuario and rol = 'organizador_principal'
                and evento_id in (v_e.id, v_e.evento_padre_id)) then
    raise exception 'YA_ES_ORGANIZADOR';                                                        -- RN-24a (D76)
  end if;

  insert into public.membresias_evento (evento_id, usuario_id, rol)
  values (v_e.id, v_usuario, 'responsable_actividad')
  on conflict (evento_id, usuario_id, rol) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.membresias_evento
     where evento_id = v_e.id and usuario_id = v_usuario and rol = 'responsable_actividad';
    return v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_usuario, v_e.id, 'responsable_designado', 'Te designaron responsable',
          format('Ahora eres responsable de «%s».', v_e.nombre));
  perform public.registrar_auditoria('colaborador_asignado', 'membresia', v_id, v_e.id,
    jsonb_build_object('usuario_id', v_usuario, 'rol', 'responsable_actividad'));
  return v_id;
end;
$$;
revoke execute on function public.asignar_responsable(uuid, text) from public, anon;
grant execute on function public.asignar_responsable(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- buscar_perfil_por_correo (RN-58a, D73) · registro manual de alguien sin inscripción
-- Correo COMPLETO (sin importar mayúsculas): devuelve nombre y correo de esa cuenta y nada
-- más (RN-90). No es un directorio: no hay búsqueda parcial. Solo en eventos que permiten
-- la entrada excepcional, para su personal, con el límite de 60 por minuto (RN-103).
-- -----------------------------------------------------------------------------
create or replace function public.buscar_perfil_por_correo(p_evento_id uuid, p_correo text)
returns table (perfil_id uuid, nombre text, correo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  if not public.permite_excepcional(p_evento_id) then
    return;
  end if;
  return query
    select p.id, p.nombre_completo::text, p.correo::text
      from public.perfiles p
     where lower(p.correo) = lower(btrim(coalesce(p_correo, '')))
       and p.suspendido_en is null;
end;
$$;
revoke execute on function public.buscar_perfil_por_correo(uuid, text) from public, anon;
grant execute on function public.buscar_perfil_por_correo(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- reporte_asistencia_detalle (RF14; RN-83, D74) · P21
-- Una fila por inscrito confirmado y por asistente sin inscripción (excepcional o entrada
-- libre): quién, si asistió, a qué hora, cómo y quién lo registró. Mismo alcance que
-- reporte_evento (ORG del evento o su raíz; RESP solo de sus actividades). Sin teléfono.
-- -----------------------------------------------------------------------------
create or replace function public.reporte_asistencia_detalle(p_evento_id uuid, p_actividad_id uuid default null)
returns table (actividad_id uuid, actividad text, inicia_en timestamptz, nombre text, correo text,
               inscrito boolean, asistio boolean, tipo_registro text, metodo_registro text,
               escaneado_en timestamptz, registrado_por text)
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
           rp.nombre_completo::text
    from filas f
    join actividades a on a.id = f.evento_id
    join public.perfiles p on p.id = f.perfil_id
    left join public.asistencias s on s.evento_id = f.evento_id and s.perfil_id = f.perfil_id
    left join public.perfiles rp on rp.id = s.registrado_por
    order by a.inicia_en, a.nombre, p.nombre_completo;
end;
$$;
revoke execute on function public.reporte_asistencia_detalle(uuid, uuid) from public, anon;
grant execute on function public.reporte_asistencia_detalle(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa: volver a crear inscribirse (015), registrar_asistencia (016),
--   sincronizar_asistencias (017), canjear_invitacion y asignar_responsable (014) con sus
--   textos originales; y
--   drop function if exists public.buscar_perfil_por_correo(uuid, text),
--     public.reporte_asistencia_detalle(uuid, uuid);
-- -----------------------------------------------------------------------------
