-- =============================================================================
-- 20261119000005_rls_base.sql
-- Funciones auxiliares de autorización y políticas base (perfil, credencial,
-- notificaciones, lectura de eventos y catálogo público).
-- Ref: 02-matriz-permisos.md (Reglas transversales 1–6), RN-05, RN-24 [PROPUESTA],
--      RN-72, RN-90, pruebas A3, E5, R3 (parcial).
-- El resto de tablas sigue denegado hasta su migración de funcionalidad.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funciones auxiliares (SECURITY DEFINER para evitar recursión de RLS)
-- -----------------------------------------------------------------------------

-- ¿El usuario actual es administrador general?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol_plataforma = 'administrador'
  );
$$;

-- ¿El usuario actual tiene alguno de los roles en el evento? Con herencia RN-24:
-- una membresía en el raíz aplica a sus actividades; una en la actividad, solo a ella.
-- p_roles nulo = cualquier rol.
create or replace function public.es_miembro(p_evento_id uuid, p_roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.eventos e
    join public.membresias_evento m
      on m.evento_id = e.id or m.evento_id = e.evento_padre_id
    where e.id = p_evento_id
      and m.usuario_id = (select auth.uid())
      and (p_roles is null or m.rol = any (p_roles))
  );
$$;

-- ¿Puede el usuario actual ver un evento no publicado? Miembro del evento, de su raíz
-- o de alguna de sus actividades (un responsable necesita ver el raíz de su actividad).
create or replace function public.es_miembro_en_arbol(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.eventos e
    join public.membresias_evento m
      on m.evento_id = e.id
      or m.evento_id = e.evento_padre_id
      or m.evento_id in (select h.id from public.eventos h where h.evento_padre_id = e.id)
    where e.id = p_evento_id
      and m.usuario_id = (select auth.uid())
  );
$$;

revoke execute on function public.es_admin() from public, anon;
revoke execute on function public.es_miembro(uuid, text[]) from public, anon;
revoke execute on function public.es_miembro_en_arbol(uuid) from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.es_miembro(uuid, text[]) to authenticated;
grant execute on function public.es_miembro_en_arbol(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- perfiles: SELECT propio (ADM todos), UPDATE propio sin rol_plataforma ni correo.
-- La protección de rol_plataforma es por privilegio de columna (A3).
-- La lectura de inscritos por miembros irá en una vista dedicada (02 regla 4).
-- -----------------------------------------------------------------------------
grant select on public.perfiles to authenticated;
grant update (nombre_completo, telefono, avatar_url) on public.perfiles to authenticated;

create policy perfiles_select_propio_o_admin on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

create policy perfiles_update_propio on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- credenciales: SELECT propio. ADM no ve códigos (02). Regenerar irá por RPC.
-- -----------------------------------------------------------------------------
grant select on public.credenciales to authenticated;

create policy credenciales_select_propia on public.credenciales
  for select to authenticated
  using (perfil_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- notificaciones: SELECT propio, UPDATE solo de la columna leida (RN-72).
-- -----------------------------------------------------------------------------
grant select on public.notificaciones to authenticated;
grant update (leida) on public.notificaciones to authenticated;

create policy notificaciones_select_propias on public.notificaciones
  for select to authenticated
  using (perfil_id = (select auth.uid()));

create policy notificaciones_update_propias on public.notificaciones
  for update to authenticated
  using (perfil_id = (select auth.uid()))
  with check (perfil_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- eventos: lectura para usuarios autenticados (RN-05).
-- Escrituras (INSERT actividad, UPDATE, DELETE, cambio de estado) llegan en la
-- migración de la funcionalidad de eventos (paso 5 de 10-guia-desarrollo.md).
-- -----------------------------------------------------------------------------
grant select on public.eventos to authenticated;

create policy eventos_select on public.eventos
  for select to authenticated
  using (
    estado = 'publicado'
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
  );

-- -----------------------------------------------------------------------------
-- Catálogo público (ANON y autenticados): vista sin campos internos (02 regla 5).
-- Corre con los privilegios del dueño a propósito: anon no tiene acceso a la
-- tabla eventos ni a organizaciones; la vista filtra estado = 'publicado'.
-- -----------------------------------------------------------------------------
create view public.eventos_publicos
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
  e.portada_url
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
where e.estado = 'publicado';

comment on view public.eventos_publicos is
  'Catálogo público (RN-05, P5/P6). Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional.';

revoke all on public.eventos_publicos from anon, authenticated;
grant select on public.eventos_publicos to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop view if exists public.eventos_publicos;
--   drop policy if exists eventos_select on public.eventos;
--   drop policy if exists notificaciones_update_propias on public.notificaciones;
--   drop policy if exists notificaciones_select_propias on public.notificaciones;
--   drop policy if exists credenciales_select_propia on public.credenciales;
--   drop policy if exists perfiles_update_propio on public.perfiles;
--   drop policy if exists perfiles_select_propio_o_admin on public.perfiles;
--   revoke all on public.eventos, public.notificaciones, public.credenciales, public.perfiles
--     from authenticated;
--   drop function if exists public.es_miembro_en_arbol(uuid);
--   drop function if exists public.es_miembro(uuid, text[]);
--   drop function if exists public.es_admin();
-- -----------------------------------------------------------------------------
