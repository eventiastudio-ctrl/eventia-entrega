# 03 · 20261119000003_perfiles_credenciales

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- =============================================================================
-- 20261119000003_perfiles_credenciales.sql
-- Alta automática de perfil y credencial al registrarse.
-- Ref: RF-01, RN-40, RN-41, RN-92, secuencia §1, pruebas A1–A2.
--
-- Metadatos esperados en signUp (options.data): { nombre_completo, telefono? }.
-- =============================================================================

-- auth.users INSERT → perfiles
create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre   text := nullif(btrim(new.raw_user_meta_data ->> 'nombre_completo'), '');
  v_telefono text := nullif(btrim(new.raw_user_meta_data ->> 'telefono'), '');
begin
  insert into public.perfiles (id, nombre_completo, correo, telefono)
  values (new.id, coalesce(v_nombre, split_part(new.email, '@', 1)), new.email, v_telefono);
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_de_usuario();

-- auth.users UPDATE email → perfiles.correo (RN-92 [PROPUESTA]: Auth es la fuente del correo)
create or replace function public.sincronizar_correo_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles set correo = new.email where id = new.id;
  return new;
end;
$$;

create trigger al_cambiar_correo_usuario
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sincronizar_correo_perfil();

-- perfiles INSERT → credenciales activa (RN-40)
create or replace function public.crear_credencial_de_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.credenciales (perfil_id, codigo)
  values (new.id, public.generar_codigo_credencial());
  return new;
end;
$$;

create trigger al_crear_perfil
  after insert on public.perfiles
  for each row execute function public.crear_credencial_de_perfil();

revoke execute on function public.crear_perfil_de_usuario() from public, anon, authenticated;
revoke execute on function public.sincronizar_correo_perfil() from public, anon, authenticated;
revoke execute on function public.crear_credencial_de_perfil() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop trigger if exists al_crear_perfil on public.perfiles;
--   drop trigger if exists al_cambiar_correo_usuario on auth.users;
--   drop trigger if exists al_crear_usuario on auth.users;
--   drop function if exists public.crear_credencial_de_perfil();
--   drop function if exists public.sincronizar_correo_perfil();
--   drop function if exists public.crear_perfil_de_usuario();
-- -----------------------------------------------------------------------------
```
