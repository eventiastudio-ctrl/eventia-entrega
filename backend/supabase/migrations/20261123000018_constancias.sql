-- =============================================================================
-- Paso 10 · Plantillas, constancias, gafete y verificación (RF13, RF25, RF31)
-- Ref: RN-60…65, RN-60a, RN-60b, RN-62a, RN-90; D3, D4, D19, D23, D59–D63;
--      02 (plantillas, constancias), 03 §7, §11, §12, 11 §8; pruebas K1–K8 (015).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema
-- -----------------------------------------------------------------------------
-- RN-60a: la imagen base vive en `plantillas/{evento_id}/{plantilla_id}.png|jpg`.
alter table public.plantillas
  add constraint plantillas_archivo_ck check (
    archivo_url ~ ('^' || evento_id::text || '/' || id::text || '\.(png|jpg)$')),
  add constraint plantillas_nombre_ck check (length(btrim(nombre)) > 0);

-- RN-61: el folio tiene forma fija.
alter table public.constancias
  add constraint constancias_folio_ck check (folio ~ '^EVT-[0-9]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$');
create index constancias_evento_idx on public.constancias (evento_id);

-- -----------------------------------------------------------------------------
-- Funciones auxiliares
-- -----------------------------------------------------------------------------

-- ¿Es el evento un raíz (sin padre)? Para la política de plantillas de gafete (D59).
create or replace function public.es_evento_raiz(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.eventos where id = p_evento_id and evento_padre_id is null);
$$;
revoke execute on function public.es_evento_raiz(uuid) from public, anon;
grant execute on function public.es_evento_raiz(uuid) to authenticated;

-- Elegibilidad (RN-62, D19). Sin comprobar permisos: la llaman las RPC después de hacerlo.
-- Participante: actividad o autónomo → asistió; agrupador → asistidas / base ≥ % mínimo,
-- con base = actividades con inscripción confirmada + actividades a las que asistió sin
-- inscripción (no cuentan las actividades en borrador ni las canceladas).
-- Responsable: miembros `responsable_actividad` del evento (en un agrupador, de sus actividades).
create or replace function public.elegibilidad_constancia(p_evento_id uuid, p_concepto text)
returns table (perfil_id uuid, elegible boolean, asistidas integer, base integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    return;
  end if;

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
      with candidatos as (
        select i.perfil_id from public.inscripciones i
        where i.evento_id = p_evento_id and i.estado = 'confirmada'
        union
        select a.perfil_id from public.asistencias a where a.evento_id = p_evento_id
      )
      select c.perfil_id,
             exists (select 1 from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id),
             (select count(*)::int from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id),
             1
      from candidatos c;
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
             count(*)::int as base,
             count(*) filter (where exists (
               select 1 from public.asistencias a where a.evento_id = c.evento_id and a.perfil_id = c.perfil_id))::int as asistidas
      from cuenta c
      group by c.perfil_id
    ),
    candidatos as (                                     -- quien se inscribió al agrupador sin actividades: base 0
      select r.perfil_id from resumen r
      union
      select i.perfil_id from public.inscripciones i where i.evento_id = p_evento_id and i.estado = 'confirmada'
    )
    select c.perfil_id,
           coalesce(r.base, 0) > 0 and coalesce(r.asistidas, 0) * 100 >= v_e.porcentaje_minimo_constancia * r.base,
           coalesce(r.asistidas, 0),
           coalesce(r.base, 0)
    from candidatos c
    left join resumen r on r.perfil_id = c.perfil_id;
end;
$$;
revoke execute on function public.elegibilidad_constancia(uuid, text) from public, anon, authenticated;

-- Comprobación de lectura para el ORG (sin bloquear la fila, para las funciones STABLE).
create or replace function public.exigir_organizador_lectura(p_evento_id uuid)
returns public.eventos
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos where id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return v_e;
end;
$$;
revoke execute on function public.exigir_organizador_lectura(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Plantillas: CRUD del ORG del evento (02). `activa` solo cambia con activar_plantilla
-- (RN-60): no se concede UPDATE de esa columna y el INSERT exige activa = false.
-- La de gafete solo en un raíz o autónomo (D59).
-- -----------------------------------------------------------------------------
grant select, delete on public.plantillas to authenticated;
grant insert (id, evento_id, tipo, nombre, archivo_url, configuracion) on public.plantillas to authenticated;
grant update (nombre, configuracion) on public.plantillas to authenticated;

create policy plantillas_select on public.plantillas
  for select to authenticated
  using ((select public.es_admin()) or public.es_miembro(evento_id, array['organizador_principal']));
create policy plantillas_insert on public.plantillas
  for insert to authenticated
  with check (public.puede_gestionar_evento(evento_id) and not activa
              and (tipo = 'constancia' or public.es_evento_raiz(evento_id)));
create policy plantillas_update on public.plantillas
  for update to authenticated
  using (public.puede_gestionar_evento(evento_id))
  with check (public.puede_gestionar_evento(evento_id));
create policy plantillas_delete on public.plantillas
  for delete to authenticated
  using (public.puede_gestionar_evento(evento_id));

-- activar_plantilla (RN-60) · P19. Con p_activa = false la desactiva (vuelve el diseño de
-- Eventia, RN-60b). Desactiva la anterior del mismo (evento, tipo) en la misma transacción.
create or replace function public.activar_plantilla(p_plantilla_id uuid, p_activa boolean default true)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_p public.plantillas%rowtype;
begin
  perform public.exigir_usuario_activo();
  select * into v_p from public.plantillas where id = p_plantilla_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_p.evento_id);   -- bloquea el evento: serializa activaciones
  if coalesce(p_activa, true) then
    update public.plantillas set activa = false
     where evento_id = v_p.evento_id and tipo = v_p.tipo and activa and id <> v_p.id;
    update public.plantillas set activa = true where id = v_p.id;
  else
    update public.plantillas set activa = false where id = v_p.id;
  end if;
end;
$$;
revoke execute on function public.activar_plantilla(uuid, boolean) from public, anon;
grant execute on function public.activar_plantilla(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Constancias: lectura (02). El dueño, el ORG del evento (o de su raíz), el RESP de la
-- actividad y el ADM. Sin escritura directa (regla 2): nacen en emitir_constancias y la
-- Edge Function (service_role) fija archivo_url.
-- -----------------------------------------------------------------------------
grant select on public.constancias to authenticated;

create policy constancias_select on public.constancias
  for select to authenticated
  using (perfil_id = (select auth.uid()) or (select public.es_admin())
         or public.es_miembro(evento_id, array['organizador_principal', 'responsable_actividad']));

-- destinatarios_constancia (RN-62) · P20. Filtro `todos` (inscritos y asistentes, o los
-- responsables) o `asistieron` (solo los elegibles). Trae nombre y correo (RN-90, sin
-- teléfono) y la constancia ya emitida, si existe.
create or replace function public.destinatarios_constancia(p_evento_id uuid, p_filtro text, p_concepto text)
returns table (perfil_id uuid, nombre text, correo text, elegible boolean, asistidas integer, base integer,
               constancia_id uuid, folio text, archivo_listo boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_organizador_lectura(p_evento_id);
  if p_filtro is null or p_filtro not in ('todos', 'asistieron')
     or p_concepto is null or p_concepto not in ('participante', 'responsable') then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  return query
    select e.perfil_id, p.nombre_completo::text, p.correo::text, e.elegible, e.asistidas, e.base,
           c.id, c.folio::text, c.archivo_url is not null
    from public.elegibilidad_constancia(p_evento_id, p_concepto) e
    join public.perfiles p on p.id = e.perfil_id
    left join public.constancias c
      on c.evento_id = p_evento_id and c.perfil_id = e.perfil_id and c.concepto = p_concepto
    where p_filtro = 'todos' or e.elegible
    order by p.nombre_completo, p.correo;
end;
$$;
revoke execute on function public.destinatarios_constancia(uuid, text, text) from public, anon;
grant execute on function public.destinatarios_constancia(uuid, text, text) to authenticated;

-- emitir_constancias (RN-61…63, RN-62a) · P20. Idempotente: la existente se devuelve con
-- su folio (EXISTENTE); quien no cumple RN-62 vuelve como NO_ELEGIBLE, sin fila. Plantilla:
-- la indicada (del evento o de su raíz), si no la activa del evento, si no la de su raíz,
-- si no el diseño de Eventia (nulo, D61). Bloquea el evento (exigir_organizador): dos
-- emisiones del mismo evento no se cruzan; el folio se reintenta si choca (K3).
create or replace function public.emitir_constancias(
  p_evento_id    uuid,
  p_plantilla_id uuid,
  p_perfil_ids   uuid[],
  p_concepto     text
)
returns table (perfil_id uuid, resultado text, constancia_id uuid, folio text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.exigir_usuario_activo();
  v_e         public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_plantilla uuid;
  v_anio      text := to_char(now() at time zone 'America/Merida', 'YYYY');
  v_perfil    uuid;
  v_elegibles uuid[];
  v_id        uuid;
  v_folio     text;
  v_nuevas    integer := 0;
  v_existentes integer := 0;
begin
  -- D62: solo al terminar o cerrado; cancelado ya lo rechazó exigir_organizador.
  if v_e.estado = 'borrador' or (v_e.estado = 'publicado' and v_e.termina_en > now()) then
    raise exception 'EVENTO_NO_TERMINADO';
  end if;
  if p_concepto is null or p_concepto not in ('participante', 'responsable')
     or p_perfil_ids is null or cardinality(p_perfil_ids) = 0 or cardinality(p_perfil_ids) > 1000 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_plantilla_id is not null then
    select pl.id into v_plantilla from public.plantillas pl
    where pl.id = p_plantilla_id and pl.tipo = 'constancia'
      and pl.evento_id in (v_e.id, v_e.evento_padre_id);
    if v_plantilla is null then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
  else
    select pl.id into v_plantilla from public.plantillas pl
    where pl.tipo = 'constancia' and pl.activa and pl.evento_id in (v_e.id, v_e.evento_padre_id)
    order by (pl.evento_id = v_e.id) desc
    limit 1;
  end if;

  select coalesce(array_agg(el.perfil_id), '{}') into v_elegibles
  from public.elegibilidad_constancia(p_evento_id, p_concepto) el where el.elegible;

  for v_perfil in select distinct u from unnest(p_perfil_ids) u where u is not null order by 1 loop
    select c.id, c.folio into v_id, v_folio from public.constancias c
    where c.evento_id = p_evento_id and c.perfil_id = v_perfil and c.concepto = p_concepto;
    if v_id is not null then                                                                   -- RN-63
      v_existentes := v_existentes + 1;
      perfil_id := v_perfil; resultado := 'EXISTENTE'; constancia_id := v_id; folio := v_folio;
      return next;
      continue;
    end if;

    if not (v_perfil = any (v_elegibles)) then                                                     -- RN-62
      perfil_id := v_perfil; resultado := 'NO_ELEGIBLE'; constancia_id := null; folio := null;
      return next;
      continue;
    end if;

    loop
      v_folio := 'EVT-' || v_anio || '-' || public.generar_codigo_legible(6);
      begin
        insert into public.constancias (evento_id, perfil_id, plantilla_id, emitida_por, concepto, folio)
        values (p_evento_id, v_perfil, v_plantilla, v_uid, p_concepto, v_folio)
        returning id into v_id;
        exit;
      exception when unique_violation then
        -- 32^6 ≈ 10^9 folios por año: un choque es raro, pero se reintenta (K3).
      end;
    end loop;

    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_perfil, p_evento_id, 'constancia_emitida', 'Constancia disponible',
            format('Ya puedes descargar tu constancia de «%s» (folio %s).', v_e.nombre, v_folio));
    v_nuevas := v_nuevas + 1;
    perfil_id := v_perfil; resultado := 'EMITIDA'; constancia_id := v_id; folio := v_folio;
    return next;
  end loop;

  if v_nuevas > 0 then
    perform public.registrar_auditoria('constancias_emitidas', 'evento', p_evento_id, p_evento_id,
      jsonb_build_object('concepto', p_concepto, 'emitidas', v_nuevas, 'existentes', v_existentes,
                         'plantilla_id', v_plantilla));
  end if;
end;
$$;
revoke execute on function public.emitir_constancias(uuid, uuid, uuid[], text) from public, anon;
grant execute on function public.emitir_constancias(uuid, uuid, uuid[], text) to authenticated;

-- datos_constancias · Edge Function `generar_constancias`. La función llama con el JWT del
-- ORG: aquí se comprueba el permiso y se devuelven los datos del PDF (D63).
create or replace function public.datos_constancias(p_evento_id uuid, p_folios text[])
returns table (constancia_id uuid, folio text, nombre text, evento text, evento_principal text,
               concepto text, emitida_en timestamptz, termina_en timestamptz,
               plantilla_archivo text, plantilla_configuracion jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_organizador_lectura(p_evento_id);
  return query
    select c.id, c.folio::text, p.nombre_completo::text, e.nombre::text, r.nombre::text, c.concepto::text,
           c.emitida_en, e.termina_en, pl.archivo_url, pl.configuracion
    from public.constancias c
    join public.perfiles p on p.id = c.perfil_id
    join public.eventos e on e.id = c.evento_id
    left join public.eventos r on r.id = e.evento_padre_id
    left join public.plantillas pl on pl.id = c.plantilla_id
    where c.evento_id = p_evento_id and c.folio = any (p_folios);
end;
$$;
revoke execute on function public.datos_constancias(uuid, text[]) from public, anon;
grant execute on function public.datos_constancias(uuid, text[]) to authenticated;

-- mis_constancias · P11: las propias con el nombre del evento (que puede ya no estar en el
-- catálogo, y la RLS de eventos no dejaría leerlo).
create or replace function public.mis_constancias()
returns table (constancia_id uuid, folio text, concepto text, emitida_en timestamptz, archivo_url text,
               evento_id uuid, evento text, evento_principal text, termina_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.folio::text, c.concepto::text, c.emitida_en, c.archivo_url, e.id, e.nombre::text, r.nombre::text,
         e.termina_en
  from public.constancias c
  join public.eventos e on e.id = c.evento_id
  left join public.eventos r on r.id = e.evento_padre_id
  where c.perfil_id = (select auth.uid())
  order by c.emitida_en desc, c.folio;
$$;
revoke execute on function public.mis_constancias() from public, anon;
grant execute on function public.mis_constancias() to authenticated;

-- verificar_folio (RN-65, D23) · /verificar/:folio, también sin sesión. Una sola fila; si
-- el folio no existe, `valido = false` y lo demás nulo. Sin correo ni teléfono (K5).
create or replace function public.verificar_folio(p_folio text)
returns table (valido boolean, nombre text, evento text, evento_principal text, concepto text, fecha timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with buscado as (
    select c.* from public.constancias c
    where c.folio = upper(regexp_replace(coalesce(p_folio, ''), '\s', '', 'g'))
  )
  select true, p.nombre_completo::text, e.nombre::text, r.nombre::text, b.concepto::text, b.emitida_en
  from buscado b
  join public.perfiles p on p.id = b.perfil_id
  join public.eventos e on e.id = b.evento_id
  left join public.eventos r on r.id = e.evento_padre_id
  union all
  select false, null, null, null, null, null
  where not exists (select 1 from buscado);
$$;
revoke execute on function public.verificar_folio(text) from public;
grant execute on function public.verificar_folio(text) to anon, authenticated;

-- gafetes_disponibles (RN-64, D59) · P10. Un renglón por evento raíz o autónomo sin terminar,
-- publicado o cerrado y no suspendido, con inscripción confirmada del usuario en él o en una
-- de sus actividades (no canceladas). Trae la plantilla de gafete activa, si hay.
create or replace function public.gafetes_disponibles()
returns table (evento_id uuid, nombre text, lugar text, inicia_en timestamptz, termina_en timestamptz,
               plantilla_id uuid, plantilla_archivo text, plantilla_configuracion jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.nombre::text, r.lugar::text, r.inicia_en, r.termina_en, pl.id, pl.archivo_url, pl.configuracion
  from public.eventos r
  left join public.plantillas pl on pl.evento_id = r.id and pl.tipo = 'gafete' and pl.activa
  where r.evento_padre_id is null
    and r.estado in ('publicado', 'cerrado')
    and r.termina_en > now()
    and not public.esta_suspendido_evento(r.id)
    and exists (
      select 1 from public.inscripciones i
      join public.eventos e on e.id = i.evento_id
      where i.perfil_id = (select auth.uid()) and i.estado = 'confirmada'
        and e.estado <> 'cancelado' and (e.id = r.id or e.evento_padre_id = r.id))
  order by r.inicia_en, r.nombre;
$$;
revoke execute on function public.gafetes_disponibles() from public, anon;
grant execute on function public.gafetes_disponibles() to authenticated;

-- -----------------------------------------------------------------------------
-- Storage (11 §8). Ambos buckets privados.
--   plantillas: `{evento_id}/{plantilla_id}.png|jpg`, 5 MB. Escribe el ORG del evento; lee el
--     ORG y, si es la de gafete activa, quien tiene gafete de ese evento (P10).
--   constancias: `{evento_id}/{folio}.pdf`, 5 MB. Escribe solo la Edge Function (service_role);
--     lee el dueño (URL firmada de 60 s, K6), el ORG/RESP del evento y el ADM.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plantillas', 'plantillas', false, 5242880, array['image/png', 'image/jpeg']),
       ('constancias', 'constancias', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.es_plantilla_gestionable(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg)$' then
    return false;
  end if;
  return public.puede_gestionar_evento(split_part(p_name, '/', 1)::uuid);
end;
$$;
revoke execute on function public.es_plantilla_gestionable(text) from public, anon;
grant execute on function public.es_plantilla_gestionable(text) to authenticated;

create or replace function public.es_plantilla_legible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_admin()
      or exists (
        select 1 from public.plantillas pl
        where pl.archivo_url = p_name
          and (public.es_miembro(pl.evento_id, array['organizador_principal'])
               or (pl.tipo = 'gafete' and pl.activa
                   and exists (select 1 from public.gafetes_disponibles() g where g.evento_id = pl.evento_id))));
$$;
revoke execute on function public.es_plantilla_legible(text) from public, anon;
grant execute on function public.es_plantilla_legible(text) to authenticated;

create or replace function public.es_constancia_legible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.constancias c
    where (c.archivo_url = p_name or (c.evento_id::text || '/' || c.folio || '.pdf') = p_name)
      and (c.perfil_id = (select auth.uid()) or public.es_admin()
           or public.es_miembro(c.evento_id, array['organizador_principal', 'responsable_actividad'])));
$$;
revoke execute on function public.es_constancia_legible(text) from public, anon;
grant execute on function public.es_constancia_legible(text) to authenticated;

create policy plantillas_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_legible(name));
create policy plantillas_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy plantillas_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name))
  with check (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy plantillas_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy constancias_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'constancias' and public.es_constancia_legible(name));

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop policy if exists constancias_storage_select on storage.objects;
--   drop policy if exists plantillas_storage_select on storage.objects; (… insert, update, delete)
--   delete from storage.buckets where id in ('plantillas', 'constancias');
--   drop function if exists public.es_constancia_legible(text), public.es_plantilla_legible(text),
--     public.es_plantilla_gestionable(text), public.gafetes_disponibles(), public.verificar_folio(text),
--     public.mis_constancias(), public.datos_constancias(uuid, text[]),
--     public.emitir_constancias(uuid, uuid, uuid[], text), public.destinatarios_constancia(uuid, text, text),
--     public.activar_plantilla(uuid, boolean), public.exigir_organizador_lectura(uuid),
--     public.elegibilidad_constancia(uuid, text), public.es_evento_raiz(uuid);
--   drop policy if exists constancias_select on public.constancias;
--   drop policy if exists plantillas_select on public.plantillas; (… insert, update, delete)
--   revoke all on public.plantillas, public.constancias from authenticated;
--   drop index if exists public.constancias_evento_idx;
--   alter table public.constancias drop constraint constancias_folio_ck;
--   alter table public.plantillas drop constraint plantillas_archivo_ck, drop constraint plantillas_nombre_ck;
-- -----------------------------------------------------------------------------
