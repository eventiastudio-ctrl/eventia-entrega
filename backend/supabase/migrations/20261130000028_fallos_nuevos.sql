-- Fallos nuevos (checar/Fallos_nuevos.docx, 2026-11-30)
--  1. retirar_miembro avisa al colaborador retirado: tipo `colaborador_retirado` (RN-71).
--  2. canjear_invitacion rechaza el canje si la persona tiene una inscripción confirmada o una
--     colaboración (apoyo o responsable) en otro evento cuyo horario se traslapa: `COLABORACION_TRASLAPADA` (RN-27a).
--  3. buscar_perfil_por_nombre: búsqueda por nombre para la entrada excepcional sin QR (RN-58b, D78),
--     con las salvaguardas de RN-58a/RN-90 (ver el comentario de la función).

alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada', 'asistencias_en_revision', 'colaborador_retirado'));

-- -----------------------------------------------------------------------------
-- retirar_miembro (RF17; RN-27, RN-71)
-- Igual que en 014, más el aviso al retirado (no si se retira a sí mismo).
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
  v_nombre text;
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

  if v_m.usuario_id <> v_uid then
    select nombre into v_nombre from public.eventos where id = v_m.evento_id;
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_m.usuario_id, v_m.evento_id, 'colaborador_retirado', 'Te retiraron del equipo',
            format('Fuiste retirado del equipo de «%s». Ya no tienes acceso a las funciones de colaboración de este evento.', v_nombre));
  end if;
end;
$$;
revoke execute on function public.retirar_miembro(uuid) from public, anon;
grant execute on function public.retirar_miembro(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- canjear_invitacion (RN-22…24a, RN-27a). Igual que en 024, más el control de horario antes de
-- crear la membresía. «Otro evento» excluye al propio evento y a su familia directa (sus
-- actividades y su agrupador): ahí no hay conflicto. Un evento cancelado no cuenta.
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

    -- RN-27a: sin traslape con una inscripción confirmada ni con otra colaboración.
    if exists (
      select 1 from public.inscripciones i join public.eventos x on x.id = i.evento_id
       where i.perfil_id = v_uid and i.estado = 'confirmada' and x.estado <> 'cancelado'
         and x.id <> v_e.id and x.id is distinct from v_e.evento_padre_id and x.evento_padre_id is distinct from v_e.id
         and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
    ) or exists (
      select 1 from public.membresias_evento m join public.eventos x on x.id = m.evento_id
       where m.usuario_id = v_uid and m.rol in ('personal_apoyo', 'responsable_actividad') and x.estado <> 'cancelado'
         and x.id <> v_e.id and x.id is distinct from v_e.evento_padre_id and x.evento_padre_id is distinct from v_e.id
         and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
    ) then
      raise exception 'COLABORACION_TRASLAPADA';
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
-- buscar_perfil_por_nombre (RN-58b, D78) · entrada excepcional sin QR
-- El personal busca por NOMBRE a quien no está inscrito. Salvaguardas para no ser un directorio
-- (RN-90): al menos 3 letras, máximo 8 resultados, solo para el equipo de un evento que permite
-- entradas excepcionales, límite de 60 por minuto (RN-103, compartido con la búsqueda por correo),
-- sin cuentas suspendidas, sin quien ya está inscrito (ese va por «Registro manual») ni la propia
-- (RN-51a), y el correo sale enmascarado (`ab***@dominio`): solo distingue homónimos.
-- -----------------------------------------------------------------------------
create or replace function public.buscar_perfil_por_nombre(p_evento_id uuid, p_texto text)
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
  v_t      text := lower(btrim(coalesce(p_texto, '')));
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
  if char_length(v_t) < 3 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if not public.permite_excepcional(p_evento_id) then
    return;
  end if;
  return query
    select p.id, p.nombre_completo::text,
           (left(p.correo, 2) || '***' || substring(p.correo from position('@' in p.correo)))::text
      from public.perfiles p
     where strpos(lower(p.nombre_completo), v_t) > 0                        -- sin LIKE: «%» y «_» se buscan tal cual
       and p.suspendido_en is null
       and p.id <> v_uid
       and not exists (select 1 from public.inscripciones i
                        where i.evento_id = p_evento_id and i.perfil_id = p.id and i.estado = 'confirmada')
     order by p.nombre_completo
     limit 8;
end;
$$;
revoke execute on function public.buscar_perfil_por_nombre(uuid, text) from public, anon;
grant execute on function public.buscar_perfil_por_nombre(uuid, text) to authenticated;

-- sesiones_evento (025) está concedida a `anon` pero falla para ellos (es_miembro está revocada a anon).
-- Los visitantes usan sesiones_publicas (027): se retira el permiso engañoso.
revoke select on public.sesiones_evento from anon;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function public.buscar_perfil_por_nombre(uuid, text);
--   restaurar retirar_miembro (014) y canjear_invitacion (024) con sus textos anteriores;
--   notificaciones_tipo_ck: volver a la de 017 (sin colaborador_retirado);
--   grant select on public.sesiones_evento to anon;
-- -----------------------------------------------------------------------------
