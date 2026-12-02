-- Paso 13: observabilidad (RNF21) y límite de intentos de verificar_folio (RN-65, RN-103).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

insert into auth.users (id, email) values
  ('98000000-0000-4000-a000-000000000006', 'adm@obs.test'),
  ('98000000-0000-4000-a000-000000000011', 'p1@obs.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '98000000-0000-4000-a000-000000000006';

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_uid), true);
$$;
create function pg_temp.desde_ip(p_ip text) returns void language sql as $$
  select set_config('request.headers', format('{"x-forwarded-for":"%s, 10.0.0.1"}', p_ip), true);
$$;

-- RNF21 · errores_cliente ------------------------------------------------------------------
set local role authenticated;
select pg_temp.como('98000000-0000-4000-a000-000000000011');
select lives_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                   values ('/obs-prueba/:id', 'TypeError: x is undefined', '0.1.0', 'Chrome 140', 'app') $$,
  'RNF21: un usuario con sesión registra un error');
select lives_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                   values ('/obs-prueba/acceso', 'Failed to fetch', '0.1.0', 'Firefox 140', 'sincronizacion') $$,
  'RNF21: también los de sincronización (06)');
select throws_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                    values ('/obs-prueba', 'x', '0.1.0', 'Chrome', 'otro') $$,
  '23514', null, 'origen fuera del catálogo');
select throws_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                    values ('/obs-prueba', repeat('x', 1001), '0.1.0', 'Chrome', 'app') $$,
  '22001', null, 'mensaje de más de 1000 caracteres');
select throws_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                    values ('/obs-prueba', '   ', '0.1.0', 'Chrome', 'app') $$,
  '23514', null, 'mensaje vacío');
select throws_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen, creado_en)
                    values ('/obs-prueba', 'x', '0.1.0', 'Chrome', 'app', now() - interval '1 year') $$,
  '42501', null, 'la fecha la pone la BD');
select is((select count(*)::int from public.errores_cliente), 0, 'RNF21: el usuario no lee los errores (ni los suyos)');
select throws_ok($$ delete from public.errores_cliente $$, '42501', null, 'ni los borra');
select pg_temp.como('98000000-0000-4000-a000-000000000006');
select is((select count(*)::int from public.errores_cliente where ruta like '/obs-prueba%'), 2, 'RNF21: el ADM los lee');
select ok(not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'errores_cliente'
                        and column_name in ('perfil_id', 'usuario_id', 'correo')),
  'RNF21: sin datos personales (no guarda quién)');
reset role;
set local role anon;
select throws_ok($$ insert into public.errores_cliente (ruta, mensaje, version_app, navegador, origen)
                    values ('/obs-prueba', 'x', '0.1.0', 'Chrome', 'app') $$,
  '42501', null, 'sin sesión no se registra (se guardan en el dispositivo hasta iniciar sesión)');

-- verificar_folio · 30 por minuto por dirección -------------------------------------------
select pg_temp.desde_ip('203.0.113.5');
select is((select count(*)::int from generate_series(1, 30) n, lateral public.verificar_folio('EVT-2026-ZZZZZ' || n) v
           where not v.valido), 30, 'verificar_folio responde 30 consultas por minuto desde una dirección');
select throws_ok($$ select * from public.verificar_folio('EVT-2026-ZZZZZZ') $$, 'P0001', 'DEMASIADOS_INTENTOS',
  'la 31 en el mismo minuto se rechaza');
select throws_ok($$ select * from public.verificar_folio('EVT-2026-ZZZZZY') $$, 'P0001', 'DEMASIADOS_INTENTOS',
  'y sigue rechazada');
select pg_temp.desde_ip('198.51.100.7');
select is((select valido from public.verificar_folio('EVT-2026-ZZZZZZ')), false, 'otra dirección sigue consultando');
reset role;
select ok(not exists (select 1 from public.limites_intentos where clave like '%203.0.113.5%'),
  'no guarda la dirección, solo su huella');
select is((select conteo from public.limites_intentos
           where clave = 'folio:' || encode(extensions.digest('203.0.113.5', 'sha256'), 'hex')), 30,
  'cuenta por la huella de la primera dirección de x-forwarded-for');

select * from finish();
rollback;
