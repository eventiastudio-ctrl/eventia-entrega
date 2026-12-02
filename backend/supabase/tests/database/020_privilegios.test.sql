-- Auditoría 2026-11-28 (docs/revisiones/2026-11-28-auditoria.md, A-01 y A-02): privilegios
-- mínimos (BD-12, 11 §7). Una tabla creada después de la revocación general de `002` recibe
-- los privilegios por omisión de Supabase (todo para anon y authenticated); RLS frenaba las
-- escrituras, pero TRUNCATE no pasa por RLS. Esta prueba vigila todo el esquema.
begin;
select plan(6);

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v')
       and (has_table_privilege('anon', c.oid, 'INSERT') or has_table_privilege('anon', c.oid, 'UPDATE')
         or has_table_privilege('anon', c.oid, 'DELETE') or has_table_privilege('anon', c.oid, 'TRUNCATE')) $$,
  'anon no escribe en ninguna tabla ni vista');

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v')
       and (has_table_privilege('authenticated', c.oid, 'TRUNCATE') or has_table_privilege('authenticated', c.oid, 'TRIGGER')
         or has_table_privilege('authenticated', c.oid, 'REFERENCES')) $$,
  'authenticated no tiene TRUNCATE, TRIGGER ni REFERENCES');

select bag_eq(
  $$ select c.relname::text || ':' || p from pg_class c join pg_namespace n on n.oid = c.relnamespace,
       unnest(array['INSERT', 'UPDATE', 'DELETE']) p
     where n.nspname = 'public' and c.relkind in ('r', 'v') and has_table_privilege('authenticated', c.oid, p) $$,
  $$ values ('eventos:DELETE'), ('plantillas:DELETE') $$,
  'escritura de tabla completa de authenticated: solo DELETE en eventos y plantillas (el resto, por columnas o RPC)');

select ok(
  not has_table_privilege('anon', 'public.conflictos_asistencia', 'SELECT'),
  'anon no lee conflictos_asistencia');

select is_empty(
  $$ select c.conrelid::regclass::text || '.' || c.conname from pg_constraint c
     where c.contype = 'f' and c.connamespace = 'public'::regnamespace
       and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
                       and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] @> c.conkey::int2[]) $$,
  'toda llave foránea tiene un índice que empieza por sus columnas (A-05)');

select is_empty(
  $$ select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) x where x like 'search_path=%') $$,
  'toda función SECURITY DEFINER fija search_path');

select * from finish();
rollback;
