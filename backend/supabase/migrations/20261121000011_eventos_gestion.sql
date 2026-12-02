-- =============================================================================
-- Paso 5 · Gestión de eventos (RF04, RF05, RF19, RF27)
-- Ref: RN-04…07, RN-16…18, RN-54, RN-62, RN-94; D8, D16, D17, D19, D28, D45…D47;
--      02 (eventos), 03 §3 y §15, 11 §8 y BD-07; pruebas E3–E10 (009).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columnas
-- -----------------------------------------------------------------------------
alter table public.eventos
  add column porcentaje_minimo_constancia smallint not null default 80,                   -- D19, RN-62
  add constraint eventos_porcentaje_ck check (porcentaje_minimo_constancia between 0 and 100),
  -- La portada se guarda como ruta dentro del bucket público `portadas`, en la carpeta del evento.
  add constraint eventos_portada_ck check (
    portada_url is null or portada_url ~ ('^' || id::text || '/portada\.(jpg|png|webp)$'));

-- Las actividades que crea el ORG llevan su id sin que el cliente lo mande.
alter table public.eventos alter column creado_por set default auth.uid();

-- -----------------------------------------------------------------------------
-- RN-17 (D28): aforo de la actividad ≤ aforo del padre, si este lo tiene.
-- Se amplía validar_jerarquia_evento (004) y su trigger también vigila aforo_maximo.
-- Una actividad sin aforo propio se permite: el del padre se aplica al inscribir (RN-32).
-- -----------------------------------------------------------------------------
create or replace function public.validar_jerarquia_evento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_padre public.eventos%rowtype;
begin
  -- Como actividad: el padre debe ser un agrupador raíz (RN-02) y contener sus fechas (RN-07).
  if new.evento_padre_id is not null then
    select * into v_padre from public.eventos where id = new.evento_padre_id;
    if found then  -- si no existe, la FK lanza su propio error
      if not v_padre.es_agrupador or v_padre.evento_padre_id is not null then
        raise exception using errcode = 'P0001', message = 'PADRE_NO_AGRUPADOR';
      end if;
      if new.inicia_en < v_padre.inicia_en or new.termina_en > v_padre.termina_en then
        raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
      end if;
      if v_padre.aforo_maximo is not null and new.aforo_maximo > v_padre.aforo_maximo then  -- RN-17
        raise exception using errcode = 'P0001', message = 'AFORO_EXCEDE_PADRE';
      end if;
      -- RN-09: la actividad pertenece a la organización de su padre.
      new.organizacion_id := v_padre.organizacion_id;
    end if;
  end if;

  -- Como padre (solo en UPDATE): no romper a las actividades existentes.
  if tg_op = 'UPDATE' and exists (select 1 from public.eventos h where h.evento_padre_id = new.id) then
    if not new.es_agrupador or new.evento_padre_id is not null then
      raise exception using errcode = 'P0001', message = 'TIENE_ACTIVIDADES';
    end if;
    if exists (
      select 1 from public.eventos h
      where h.evento_padre_id = new.id
        and (h.inicia_en < new.inicia_en or h.termina_en > new.termina_en)
    ) then
      raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
    end if;
    if new.aforo_maximo is not null and exists (                                               -- RN-17
      select 1 from public.eventos h
      where h.evento_padre_id = new.id and h.aforo_maximo > new.aforo_maximo
    ) then
      raise exception using errcode = 'P0001', message = 'AFORO_EXCEDE_PADRE';
    end if;
  end if;

  return new;
end;
$$;

drop trigger eventos_validar_jerarquia on public.eventos;
create trigger eventos_validar_jerarquia
  before insert or update of evento_padre_id, es_agrupador, inicia_en, termina_en, organizacion_id, aforo_maximo
  on public.eventos
  for each row execute function public.validar_jerarquia_evento();

-- -----------------------------------------------------------------------------
-- Funciones auxiliares
-- -----------------------------------------------------------------------------

-- ¿El usuario actual tiene (o tuvo) inscripción en el evento? E9: el inscrito sigue viendo
-- un evento cancelado o cerrado. SECURITY DEFINER para no depender de la RLS de inscripciones.
create or replace function public.tiene_inscripcion(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.inscripciones
    where evento_id = p_evento_id and perfil_id = (select auth.uid())
  );
$$;
revoke execute on function public.tiene_inscripcion(uuid) from public, anon;
grant execute on function public.tiene_inscripcion(uuid) to authenticated;

-- ¿Hay inscripciones (de cualquiera, en cualquier estado) en el evento? Para el DELETE (02).
create or replace function public.evento_tiene_inscripciones(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.inscripciones where evento_id = p_evento_id);
$$;
revoke execute on function public.evento_tiene_inscripciones(uuid) from public, anon;
grant execute on function public.evento_tiene_inscripciones(uuid) to authenticated;

-- ¿Puede el usuario actual gestionar el evento? ORG del evento (o de su raíz), evento no
-- cancelado ni suspendido (RN-94), usuario no suspendido (RN-95). Lo usan las políticas de
-- escritura: SECURITY DEFINER para no recursar en la RLS de eventos y porque
-- esta_suspendido_evento es interna.
create or replace function public.puede_gestionar_evento(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.eventos where id = p_evento_id and estado <> 'cancelado')
     and public.es_miembro(p_evento_id, array['organizador_principal'])
     and not public.esta_suspendido_evento(p_evento_id)
     and not public.esta_suspendido_usuario();
$$;
revoke execute on function public.puede_gestionar_evento(uuid) from public, anon;
grant execute on function public.puede_gestionar_evento(uuid) to authenticated;

-- ¿Está el evento en el catálogo para todos? (RN-05, RN-94). Para la política SELECT.
create or replace function public.esta_en_catalogo(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.eventos
    where id = p_evento_id
      and (estado = 'publicado' or (estado = 'cerrado' and termina_en > now()))
  ) and not public.esta_suspendido_evento(p_evento_id);
$$;
revoke execute on function public.esta_en_catalogo(uuid) from public, anon;
grant execute on function public.esta_en_catalogo(uuid) to authenticated;

-- ¿Puede el usuario actual escribir la portada de esta ruta? `{evento_id}/portada.{ext}`,
-- ORG del evento, ni el evento ni el usuario suspendidos (11 §8, RN-94, RN-95).
create or replace function public.es_portada_gestionable(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_evento uuid;
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/portada\.(jpg|png|webp)$' then
    return false;
  end if;
  v_evento := split_part(p_name, '/', 1)::uuid;
  return public.puede_gestionar_evento(v_evento);
end;
$$;
revoke execute on function public.es_portada_gestionable(text) from public, anon;
grant execute on function public.es_portada_gestionable(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura de eventos (02 filas 17–18; RN-05, RN-94; E9)
-- -----------------------------------------------------------------------------
alter policy eventos_select on public.eventos
  using (
    public.esta_en_catalogo(id)
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
    or public.tiene_inscripcion(id)
  );

-- Catálogo público (D17, RN-05): publicado, o cerrado sin terminar (con su estado para la
-- etiqueta «Inscripciones cerradas»); nunca suspendidos (RN-94). Una actividad solo sale si
-- su padre también está en el catálogo. Se agrega `estado` al final (CREATE OR REPLACE solo
-- admite columnas nuevas al final).
create or replace view public.eventos_publicos
with (security_invoker = false, security_barrier = true)
as
select
  e.id,
  e.evento_padre_id,
  e.organizacion_id,
  o.nombre as organizacion_nombre,
  e.tipo,
  e.nombre,
  e.descripcion,
  e.lugar,
  e.inicia_en,
  e.termina_en,
  e.es_agrupador,
  e.aforo_maximo,
  e.requiere_inscripcion,
  e.portada_url,
  e.estado
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
left join public.eventos p on p.id = e.evento_padre_id
where (e.estado = 'publicado' or (e.estado = 'cerrado' and e.termina_en > now()))
  and (p.id is null or p.estado in ('publicado', 'cerrado'))
  -- RN-94 en línea (misma regla que esta_suspendido_evento): dentro de la vista, una función
  -- se ejecuta con los permisos de quien consulta (anon), y esa función es interna.
  and e.suspendido_en is null and p.suspendido_en is null and o.suspendido_en is null;

comment on view public.eventos_publicos is
  'Catálogo público (RN-05, P5/P6): publicado o cerrado sin terminar, sin suspendidos. Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional (BD-13).';

-- -----------------------------------------------------------------------------
-- Escritura directa del ORG (02 filas 18–20; BD-07)
-- UPDATE por columnas, sin estado (cambiar_estado_evento), sin configuración
-- (configurar_evento), sin organización ni padre ni suspensión.
-- -----------------------------------------------------------------------------
grant update (nombre, tipo, descripcion, lugar, inicia_en, termina_en, es_agrupador, aforo_maximo,
              requiere_inscripcion, portada_url)
  on public.eventos to authenticated;

create policy eventos_update_org on public.eventos
  for update to authenticated
  using (public.puede_gestionar_evento(id))
  with check (public.puede_gestionar_evento(id));

-- INSERT: solo actividades del raíz que administra (RN-08: el raíz nace al aprobar).
grant insert (id, evento_padre_id, tipo, nombre, descripcion, lugar, inicia_en, termina_en, aforo_maximo,
              requiere_inscripcion)
  on public.eventos to authenticated;

create policy eventos_insert_actividad on public.eventos
  for insert to authenticated
  with check (
    evento_padre_id is not null
    and creado_por = (select auth.uid())
    and estado = 'borrador'
    and public.puede_gestionar_evento(evento_padre_id)
  );

-- DELETE: actividades en borrador y sin inscripciones. El raíz no se elimina: viene de una
-- solicitud aprobada y se cancela (D47).
grant delete on public.eventos to authenticated;

create policy eventos_delete_actividad on public.eventos
  for delete to authenticated
  using (
    evento_padre_id is not null
    and estado = 'borrador'
    and public.puede_gestionar_evento(id)
    and not public.evento_tiene_inscripciones(id)
  );

-- -----------------------------------------------------------------------------
-- evento_modificado (D46): al cambiar inicio, término o lugar de un evento publicado o
-- cerrado, aviso a sus inscritos confirmados. La función inserta notificaciones, que el
-- cliente no puede escribir: SECURITY DEFINER.
-- -----------------------------------------------------------------------------
create or replace function public.notificar_evento_modificado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select i.perfil_id, new.id, 'evento_modificado', 'Cambió un evento',
         format('Cambiaron la fecha, la hora o el lugar de «%s». Revisa los detalles.', new.nombre)
  from public.inscripciones i
  where i.evento_id = new.id and i.estado = 'confirmada';
  return null;
end;
$$;
revoke execute on function public.notificar_evento_modificado() from public, anon, authenticated;

create trigger eventos_notificar_modificado
  after update of inicia_en, termina_en, lugar on public.eventos
  for each row
  when (new.estado in ('publicado', 'cerrado')
        and (old.inicia_en is distinct from new.inicia_en
             or old.termina_en is distinct from new.termina_en
             or old.lugar is distinct from new.lugar))
  execute function public.notificar_evento_modificado();

-- -----------------------------------------------------------------------------
-- cambiar_estado_evento (RF04; RN-04, 06, 16, 18; D8, D16, D45) · 03 §3, §15
-- -----------------------------------------------------------------------------
create or replace function public.cambiar_estado_evento(p_evento_id uuid, p_nuevo_estado text)
returns public.eventos
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.exigir_usuario_activo();
  v_e         public.eventos%rowtype;
  v_padre     text;
  v_cascada   int := 0;
  v_de        text;
begin
  select * into v_e from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';                                   -- RN-94: solo lectura
  end if;
  v_de := v_e.estado;
  if v_e.evento_padre_id is not null then
    select estado into v_padre from public.eventos where id = v_e.evento_padre_id;
  end if;

  if v_e.estado = 'borrador' and p_nuevo_estado = 'publicado' then
    -- RN-18: datos mínimos
    if v_e.lugar is null or btrim(v_e.lugar) = ''
       or (v_e.es_agrupador and not exists (
             select 1 from public.eventos h where h.evento_padre_id = v_e.id and h.estado <> 'cancelado')) then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
    if v_padre is not null and v_padre <> 'publicado' then
      raise exception 'TRANSICION_INVALIDA';                               -- RN-06 (E3)
    end if;

  elsif v_e.estado = 'publicado' and p_nuevo_estado = 'borrador' then
    -- RN-04: solo sin inscripciones confirmadas (en el evento ni en sus actividades)
    if exists (select 1 from public.inscripciones i
               join public.eventos x on x.id = i.evento_id
               where (x.id = v_e.id or x.evento_padre_id = v_e.id) and i.estado = 'confirmada') then
      raise exception 'TRANSICION_INVALIDA';
    end if;
    -- D45: las actividades publicadas vuelven a borrador (RN-06)
    update public.eventos set estado = 'borrador'
     where evento_padre_id = v_e.id and estado = 'publicado';
    get diagnostics v_cascada = row_count;

  elsif v_e.estado = 'publicado' and p_nuevo_estado = 'cerrado' then
    update public.eventos set estado = 'cerrado'                          -- RN-06: cascada
     where evento_padre_id = v_e.id and estado = 'publicado';
    get diagnostics v_cascada = row_count;

  elsif v_e.estado = 'cerrado' and p_nuevo_estado = 'publicado' then
    -- RN-16: reabrir solo si no ha terminado; no reabre actividades (RN-06)
    if v_e.termina_en <= now() or (v_padre is not null and v_padre <> 'publicado') then
      raise exception 'TRANSICION_INVALIDA';
    end if;

  elsif v_e.estado in ('borrador', 'publicado', 'cerrado') and p_nuevo_estado = 'cancelado' then
    update public.eventos set estado = 'cancelado'                        -- RN-06, D8: cascada
     where evento_padre_id = v_e.id and estado <> 'cancelado';
    get diagnostics v_cascada = row_count;
    -- D8: un aviso por persona inscrita (en el raíz o en alguna actividad)
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    select distinct i.perfil_id, v_e.id, 'evento_cancelado', 'Evento cancelado',
           format('Se canceló «%s». Tu inscripción queda en tu historial.', v_e.nombre)
    from public.inscripciones i
    join public.eventos x on x.id = i.evento_id
    where (x.id = v_e.id or x.evento_padre_id = v_e.id) and i.estado = 'confirmada';

  else
    raise exception 'TRANSICION_INVALIDA';                                 -- RN-04
  end if;

  update public.eventos set estado = p_nuevo_estado where id = v_e.id returning * into v_e;

  perform public.registrar_auditoria('evento_estado_cambiado', 'evento', v_e.id, v_e.id,
    jsonb_build_object('de', v_de, 'a', p_nuevo_estado, 'actividades_en_cascada', v_cascada));
  return v_e;
end;
$$;
revoke execute on function public.cambiar_estado_evento(uuid, text) from public, anon;
grant execute on function public.cambiar_estado_evento(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- configurar_evento (RF27; RN-54, RN-62) · P33
-- -----------------------------------------------------------------------------
create or replace function public.configurar_evento(
  p_evento_id                    uuid,
  p_permite_entrada_excepcional  boolean,
  p_porcentaje_minimo_constancia integer
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_antes jsonb;
begin
  select jsonb_build_object('permite_entrada_excepcional', permite_entrada_excepcional,
                            'porcentaje_minimo_constancia', porcentaje_minimo_constancia)
    into v_antes
    from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if p_permite_entrada_excepcional is null or p_porcentaje_minimo_constancia is null
     or p_porcentaje_minimo_constancia not between 0 and 100 then
    raise exception 'DATOS_INCOMPLETOS';                                   -- E10
  end if;

  update public.eventos
     set permite_entrada_excepcional = p_permite_entrada_excepcional,
         porcentaje_minimo_constancia = p_porcentaje_minimo_constancia
   where id = p_evento_id;

  perform public.registrar_auditoria('evento_configurado', 'evento', p_evento_id, p_evento_id,
    jsonb_build_object('antes', v_antes, 'despues', jsonb_build_object(
      'permite_entrada_excepcional', p_permite_entrada_excepcional,
      'porcentaje_minimo_constancia', p_porcentaje_minimo_constancia)));
end;
$$;
revoke execute on function public.configurar_evento(uuid, boolean, integer) from public, anon;
grant execute on function public.configurar_evento(uuid, boolean, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Bucket `portadas` (11 §8): público, 2 MB, JPG/PNG/WebP. Lo escribe el ORG del evento.
-- La lectura es por URL pública; la política SELECT es para que el ORG pueda reemplazar (upsert).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy portadas_select_org on storage.objects
  for select to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_insert_org on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_update_org on storage.objects
  for update to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name))
  with check (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_delete_org on storage.objects
  for delete to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name));

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop policy if exists portadas_delete_org on storage.objects; (… y las otras tres)
--   delete from storage.buckets where id = 'portadas';
--   drop function if exists public.configurar_evento(uuid, boolean, integer);
--   drop function if exists public.cambiar_estado_evento(uuid, text);
--   drop trigger if exists eventos_notificar_modificado on public.eventos;
--   drop function if exists public.notificar_evento_modificado();
--   drop policy if exists eventos_delete_actividad / eventos_insert_actividad / eventos_update_org on public.eventos;
--   revoke insert, update, delete on public.eventos from authenticated;
--   vista eventos_publicos y política eventos_select: volver a las de 005
--   drop function if exists public.es_portada_gestionable(text), public.evento_tiene_inscripciones(uuid),
--                           public.puede_gestionar_evento(uuid), public.esta_en_catalogo(uuid),
--                           public.tiene_inscripcion(uuid);
--   validar_jerarquia_evento y su trigger: volver a 004
--   alter table public.eventos alter column creado_por drop default,
--     drop constraint eventos_portada_ck, drop constraint eventos_porcentaje_ck,
--     drop column porcentaje_minimo_constancia;
-- -----------------------------------------------------------------------------
