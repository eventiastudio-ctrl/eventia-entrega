-- =============================================================================
-- 20261121000008_cuenta.sql
-- Paso 2 de docs/13: reglas de cuenta en BD (RF01, D41 del 2026-11-21).
-- El teléfono es opcional y, si existe, tiene 10 dígitos (México). El cliente lo
-- normaliza antes de enviarlo (src/lib/validacion.ts); aquí se vuelve a validar.
-- La contraseña (8+, letras y números) la aplica Supabase Auth: supabase/config.toml.
-- Ref: 03 §1, pruebas A1, A2 y 006_cuenta.
-- =============================================================================

-- Filas previas con otro formato: se guardan solo los dígitos, o nulo si no son 10.
update public.perfiles
   set telefono = case when regexp_replace(telefono, '[^0-9]', '', 'g') ~ '^[0-9]{10}$'
                       then regexp_replace(telefono, '[^0-9]', '', 'g') end
 where telefono is not null and telefono !~ '^[0-9]{10}$';

alter table public.perfiles
  add constraint perfiles_telefono_ck check (telefono is null or telefono ~ '^[0-9]{10}$');

-- -----------------------------------------------------------------------------
-- Reversión:
--   alter table public.perfiles drop constraint perfiles_telefono_ck;
-- -----------------------------------------------------------------------------
