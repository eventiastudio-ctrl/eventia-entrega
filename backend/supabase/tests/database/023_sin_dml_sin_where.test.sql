-- Regresión del error «Ocurrió un error» al guardar sesiones (2026-11-30): PostgREST corre con la
-- extensión `pg_safeupdate` (session_preload_libraries del rol `authenticator`), que rechaza con
-- «DELETE requires a WHERE clause» cualquier UPDATE o DELETE sin WHERE, aunque sea sobre una tabla
-- temporal. pgTAP se conecta como superusuario y no la carga, así que `guardar_sesiones` pasaba las
-- pruebas y fallaba en la app. Esta prueba revisa el código de las funciones de `public`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(1);

select is_empty(
  $$ select p.proname, m[1] as sentencia
       from pg_proc p,
            lateral regexp_matches(p.prosrc,
              'update\s+[\w."]+\s+(?:\w+\s+)?set\s[^;]*;|delete\s+from\s+[\w."]+(?:\s+\w+)?\s*;', 'gi') as m
      where p.pronamespace = 'public'::regnamespace
        and m[1] !~* '\mwhere\M' $$,
  'ninguna función de public hace UPDATE o DELETE sin WHERE (pg_safeupdate de PostgREST lo rechaza)');

select * from finish();
rollback;
