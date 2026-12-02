-- =============================================================================
-- 20261121000009_avatares.sql
-- Paso 2 de docs/13: foto de perfil (RF20). Bucket privado `avatares` (BD-14, 11 §8).
-- Ruta: {perfil_id}/avatar.{jpg|png|webp}. Escribe y lee el dueño; los miembros que
-- ven inscritos la leerán con URL firmada cuando exista su vista (paso 7).
-- perfiles.avatar_url guarda la ruta dentro del bucket (no una URL).
-- Ref: RN-90, RN-95, 02 regla 7, D12, pruebas 007_avatares.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ¿Es `name` la ruta de la foto del usuario actual? {uid}/avatar.{ext}
create or replace function public.es_ruta_avatar_propia(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and p_name ~ ('^' || (select auth.uid())::text || '/avatar\.(jpg|png|webp)$');
$$;
revoke execute on function public.es_ruta_avatar_propia(text) from public, anon;
grant execute on function public.es_ruta_avatar_propia(text) to authenticated;

create policy avatares_select_propio on storage.objects
  for select to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name));

create policy avatares_insert_propio on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
              and not (select public.esta_suspendido_usuario()));

create policy avatares_update_propio on storage.objects
  for update to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
         and not (select public.esta_suspendido_usuario()))
  with check (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name));

create policy avatares_delete_propio on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
         and not (select public.esta_suspendido_usuario()));

-- avatar_url solo puede apuntar a la carpeta propia (evita «tomar prestada» otra foto).
alter table public.perfiles
  add constraint perfiles_avatar_ck check (
    avatar_url is null or avatar_url ~ ('^' || id::text || '/avatar\.(jpg|png|webp)$'));

-- -----------------------------------------------------------------------------
-- Reversión:
--   alter table public.perfiles drop constraint perfiles_avatar_ck;
--   drop policy if exists avatares_delete_propio on storage.objects;
--   drop policy if exists avatares_update_propio on storage.objects;
--   drop policy if exists avatares_insert_propio on storage.objects;
--   drop policy if exists avatares_select_propio on storage.objects;
--   drop function if exists public.es_ruta_avatar_propia(text);
--   delete from storage.buckets where id = 'avatares';  -- solo si está vacío
-- -----------------------------------------------------------------------------
