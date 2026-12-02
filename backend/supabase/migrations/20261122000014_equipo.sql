-- =============================================================================
-- Paso 6 · Equipo del evento (RF06, RF21, RF17)
-- Ref: RN-20…27, RN-71, RN-94, RN-101; D50 (aviso responsable_designado), D51 (evento
--      cancelado o suspendido no admite equipo nuevo); 02 (membresias_evento, invitaciones),
--      03 §4 y §17, 11 BD-09; pruebas I1–I7 (011).
-- Las membresías solo cambian por RPC (regla 2). Las invitaciones también: el código lo
-- genera la BD y la revocación se audita.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RN-71 + D50: aviso a quien designan responsable.
-- -----------------------------------------------------------------------------
alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado'));

-- -----------------------------------------------------------------------------
-- Lectura directa (02): membresías del evento para ORG y RESP (es_miembro hereda RN-24:
-- el ORG del raíz ve las de sus actividades; el RESP, las de su actividad). ADM todas.
-- Invitaciones: ORG del evento (o de su raíz) y ADM. Sin INSERT/UPDATE/DELETE directos.
-- -----------------------------------------------------------------------------
create policy membresias_select_equipo on public.membresias_evento
  for select to authenticated
  using (
    (select public.es_admin())
    or public.es_miembro(evento_id, array['organizador_principal', 'responsable_actividad'])
  );

grant select on public.invitaciones to authenticated;

create policy invitaciones_select on public.invitaciones
  for select to authenticated
  using ((select public.es_admin()) or public.es_miembro(evento_id, array['organizador_principal']));

-- -----------------------------------------------------------------------------
-- Comprobación común de las RPC de escritura: ORG del evento (SIN_PERMISO), evento no
-- suspendido (EVENTO_SUSPENDIDO, RN-94) y, si se pide, no cancelado (EVENTO_NO_DISPONIBLE, D51).
-- Bloquea la fila del evento: serializa los cambios de equipo de un mismo evento.
-- -----------------------------------------------------------------------------
create or replace function public.exigir_organizador(p_evento_id uuid, p_admite_cancelado boolean default false)
returns public.eventos
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' and not p_admite_cancelado then
    raise exception 'EVENTO_NO_DISPONIBLE';
  end if;
  return v_e;
end;
$$;
revoke execute on function public.exigir_organizador(uuid, boolean) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- crear_invitacion (RF06; RN-21, RN-25; BD-09) · 03 §4
-- Personal de apoyo: en el evento raíz (00 §Roles: alcance «Evento»; se hereda, RN-24).
-- Responsable: en una actividad o en un evento autónomo, nunca en un agrupador (RN-25).
-- -----------------------------------------------------------------------------
create or replace function public.crear_invitacion(
  p_evento_id    uuid,
  p_rol          text,
  p_usos_maximos integer default null,
  p_expira_en    timestamptz default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_e      public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_codigo text;
begin
  if p_rol is null or p_rol not in ('responsable_actividad', 'personal_apoyo')                 -- RN-21 (I4)
     or (p_rol = 'personal_apoyo' and v_e.evento_padre_id is not null)
     or (p_rol = 'responsable_actividad' and v_e.es_agrupador)                                  -- RN-25
     or (p_usos_maximos is not null and p_usos_maximos < 1)
     or (p_expira_en is not null and p_expira_en <= now()) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  loop
    v_codigo := public.generar_codigo_legible(10);
    begin
      insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado, usos_maximos, expira_en)
      values (p_evento_id, v_uid, v_codigo, p_rol, p_usos_maximos, p_expira_en);
      exit;
    exception when unique_violation then
      -- 32^10 combinaciones: un choque es casi imposible, pero se reintenta.
    end;
  end loop;
  return v_codigo;
end;
$$;
revoke execute on function public.crear_invitacion(uuid, text, integer, timestamptz) from public, anon;
grant execute on function public.crear_invitacion(uuid, text, integer, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- revocar_invitacion (RN-23) · Las membresías canjeadas se conservan. Revocar de nuevo no
-- hace nada (ni se vuelve a auditar).
-- -----------------------------------------------------------------------------
create or replace function public.revocar_invitacion(p_invitacion_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_i   public.invitaciones%rowtype;
begin
  select * into v_i from public.invitaciones where id = p_invitacion_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_i.evento_id, true);
  select * into v_i from public.invitaciones where id = p_invitacion_id for update;
  if v_i.estado = 'revocada' then
    return;
  end if;
  update public.invitaciones set estado = 'revocada', revocada_en = now() where id = p_invitacion_id;
  perform public.registrar_auditoria('invitacion_revocada', 'invitacion', v_i.id, v_i.evento_id,
    jsonb_build_object('codigo', v_i.codigo, 'rol', v_i.rol_otorgado));
end;
$$;
revoke execute on function public.revocar_invitacion(uuid) from public, anon;
grant execute on function public.revocar_invitacion(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- canjear_invitacion (RN-22; I1–I3; D51) · 03 §4
-- El código se compara sin espacios y en mayúsculas. Quien ya tiene la membresía no
-- consume uso ni genera aviso. Devuelve {evento_id, evento_nombre, rol}.
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- asignar_responsable (RF21; RN-25, RN-26; D50) · 03 §17
-- Correo exacto sin importar mayúsculas. Si ya era responsable, devuelve la misma membresía
-- sin repetir aviso ni auditoría.
-- -----------------------------------------------------------------------------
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
-- retirar_miembro (RF17; RN-27; I6, I7) · 03 §17
-- Se permite también en un evento cancelado (quitar acceso nunca estorba). Las asistencias
-- que registró se conservan: asistencias.registrado_por apunta al perfil, no a la membresía.
-- -----------------------------------------------------------------------------
create or replace function public.retirar_miembro(p_membresia_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_m   public.membresias_evento%rowtype;
begin
  select * into v_m from public.membresias_evento where id = p_membresia_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_m.evento_id, true);
  if v_m.rol = 'organizador_principal' and (
       select count(*) from public.membresias_evento
        where evento_id = v_m.evento_id and rol = 'organizador_principal') <= 1 then
    raise exception 'ULTIMO_ORGANIZADOR';                                                       -- I7
  end if;

  delete from public.membresias_evento where id = p_membresia_id;
  perform public.registrar_auditoria('colaborador_retirado', 'membresia', v_m.id, v_m.evento_id,
    jsonb_build_object('usuario_id', v_m.usuario_id, 'rol', v_m.rol));
end;
$$;
revoke execute on function public.retirar_miembro(uuid) from public, anon;
grant execute on function public.retirar_miembro(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura para P17 (solo ORG del raíz): equipo con nombre y correo, e invitaciones con sus
-- usos. Funciones y no RLS de perfiles: el ORG ve los datos mínimos de su equipo y nada más.
-- Se permiten con el evento suspendido o cancelado (solo lectura).
-- -----------------------------------------------------------------------------
create or replace function public.equipo_evento(p_evento_id uuid)
returns table (
  membresia_id      uuid,
  evento_id         uuid,
  evento_nombre     text,
  usuario_id        uuid,
  nombre            text,
  correo            text,
  rol               text,
  codigo_invitacion text,
  creado_en         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select m.id, e.id, e.nombre::text, p.id, p.nombre_completo::text, p.correo::text, m.rol::text,
           i.codigo::text, m.creado_en
    from public.membresias_evento m
    join public.eventos e on e.id = m.evento_id
    join public.perfiles p on p.id = m.usuario_id
    left join public.invitaciones i on i.id = m.invitacion_id
    where e.id = p_evento_id or e.evento_padre_id = p_evento_id
    order by (m.rol = 'organizador_principal') desc, e.evento_padre_id nulls first, e.inicia_en, p.nombre_completo;
end;
$$;
revoke execute on function public.equipo_evento(uuid) from public, anon;
grant execute on function public.equipo_evento(uuid) to authenticated;

create or replace function public.invitaciones_evento(p_evento_id uuid)
returns table (
  id            uuid,
  evento_id     uuid,
  evento_nombre text,
  codigo        text,
  rol_otorgado  text,
  estado        text,
  usos_maximos  integer,
  usos          integer,
  expira_en     timestamptz,
  creado_en     timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select i.id, e.id, e.nombre::text, i.codigo::text, i.rol_otorgado::text, i.estado::text, i.usos_maximos,
           (select count(*)::int from public.membresias_evento m where m.invitacion_id = i.id), i.expira_en, i.creado_en
    from public.invitaciones i
    join public.eventos e on e.id = i.evento_id
    where e.id = p_evento_id or e.evento_padre_id = p_evento_id
    order by i.creado_en desc;
end;
$$;
revoke execute on function public.invitaciones_evento(uuid) from public, anon;
grant execute on function public.invitaciones_evento(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.invitaciones_evento(uuid), public.equipo_evento(uuid),
--     public.retirar_miembro(uuid), public.asignar_responsable(uuid, text),
--     public.canjear_invitacion(text), public.revocar_invitacion(uuid),
--     public.crear_invitacion(uuid, text, integer, timestamptz), public.exigir_organizador(uuid, boolean);
--   drop policy if exists invitaciones_select on public.invitaciones;
--   revoke select on public.invitaciones from authenticated;
--   drop policy if exists membresias_select_equipo on public.membresias_evento;
--   notificaciones_tipo_ck: volver a la de 002 (sin responsable_designado)
-- -----------------------------------------------------------------------------
