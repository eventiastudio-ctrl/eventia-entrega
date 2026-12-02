-- =============================================================================
-- 20261119000001_utilidades.sql
-- Extensiones y funciones utilitarias sin dependencia de tablas.
-- Ref: docs/11-base-de-datos.md §3, RN-41 (entropía del QR), RN-22 / RN-61 (códigos legibles).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Código de credencial (RN-41): 32 bytes aleatorios en base64url sin relleno (43 caracteres).
-- No deriva de ningún ID interno. Es lo único que va dentro del QR.
create or replace function public.generar_codigo_credencial()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
$$;

-- Código legible para invitaciones (RN-22) y folios (RN-61).
-- Alfabeto de 32 símbolos sin ambiguos (sin I, O, 0, 1): 256 % 32 = 0, sin sesgo.
create or replace function public.generar_codigo_legible(p_longitud integer)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  resultado text := '';
  i integer;
begin
  if p_longitud is null or p_longitud < 1 or p_longitud > 64 then
    raise exception 'longitud inválida: %', p_longitud;
  end if;
  bytes := extensions.gen_random_bytes(p_longitud);
  for i in 0 .. p_longitud - 1 loop
    resultado := resultado || substr(alfabeto, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return resultado;
end;
$$;

-- Trigger genérico para columnas actualizado_en.
create or replace function public.fijar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- Las funciones de este archivo son internas: el cliente no las llama.
revoke execute on function public.generar_codigo_credencial() from public, anon, authenticated;
revoke execute on function public.generar_codigo_legible(integer) from public, anon, authenticated;
revoke execute on function public.fijar_actualizado_en() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.fijar_actualizado_en();
--   drop function if exists public.generar_codigo_legible(integer);
--   drop function if exists public.generar_codigo_credencial();
-- -----------------------------------------------------------------------------
