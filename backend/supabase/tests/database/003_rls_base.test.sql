-- RLS base: denegar por defecto, E5 (catálogo), privacidad de perfiles/credenciales/notificaciones (R3).
-- Ver docs/02-matriz-permisos.md y docs/08-plan-pruebas.md §Seguridad.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

-- Estructura ------------------------------------------------------------------
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'RNF-01: RLS activa en todas las tablas de public');

-- Tablas de escritura solo por RPC: ningún cliente tiene INSERT/UPDATE/DELETE directo (⚙️)
select ok(
  not exists (
    select 1
    from unnest(array['inscripciones','asistencias','constancias','notificaciones','membresias_evento',
                      'solicitudes_evento','credenciales']) t,
         unnest(array['anon','authenticated']) r,
         unnest(array['INSERT','DELETE']) p
    where has_table_privilege(r, 'public.' || t, p)
  ), '⚙️: sin INSERT/DELETE directo en tablas solo-RPC');
select ok(
  not has_column_privilege('authenticated', 'public.perfiles', 'rol_plataforma', 'UPDATE'),
  '02: rol_plataforma no es actualizable por el cliente');
select ok(
  not has_column_privilege('authenticated', 'public.notificaciones', 'titulo', 'UPDATE'),
  'RN-72: el cliente no edita título de notificaciones');
select ok(not has_table_privilege('anon', 'public.eventos', 'SELECT'), '02 regla 5: anon no lee la tabla eventos');

-- Datos -----------------------------------------------------------------------
insert into auth.users (id, email) values
  ('30000000-0000-4000-a000-000000000001', 'part@prueba.test'),
  ('30000000-0000-4000-a000-000000000002', 'otro@prueba.test'),
  ('30000000-0000-4000-a000-000000000003', 'org@prueba.test'),
  ('30000000-0000-4000-a000-000000000004', 'adm@prueba.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '30000000-0000-4000-a000-000000000004';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por) values
  ('30000000-0000-4000-b000-000000000001', 'Org RLS', 'universidad', 'o@prueba.test', '30000000-0000-4000-a000-000000000003');

insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, inicia_en, termina_en, es_agrupador, estado) values
  ('30000000-0000-4000-c000-000000000001', '30000000-0000-4000-b000-000000000001', '30000000-0000-4000-a000-000000000003',
   'feria', 'Publicado', '2026-12-10 00:00Z', '2026-12-15 00:00Z', true, 'publicado'),
  ('30000000-0000-4000-c000-000000000002', '30000000-0000-4000-b000-000000000001', '30000000-0000-4000-a000-000000000003',
   'feria', 'Borrador', '2026-12-10 00:00Z', '2026-12-15 00:00Z', true, 'borrador');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en, estado) values
  ('30000000-0000-4000-c000-000000000003', '30000000-0000-4000-b000-000000000001', '30000000-0000-4000-c000-000000000002',
   '30000000-0000-4000-a000-000000000003', 'taller', 'Actividad borrador', '2026-12-11 10:00Z', '2026-12-11 12:00Z', 'borrador');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('30000000-0000-4000-c000-000000000002', '30000000-0000-4000-a000-000000000003', 'organizador_principal');

insert into public.notificaciones (perfil_id, tipo, titulo, mensaje) values
  ('30000000-0000-4000-a000-000000000001', 'inscripcion_confirmada', 'Hola', 'Para part'),
  ('30000000-0000-4000-a000-000000000002', 'inscripcion_confirmada', 'Hola', 'Para otro');

-- ANON ------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from public.eventos_publicos where nombre in ('Publicado','Borrador','Actividad borrador')),
          1, 'E5: anon solo ve eventos publicados en el catálogo');
select throws_ok($$ select * from public.perfiles $$, '42501', null, 'ANON: perfiles denegado');
select throws_ok($$ select * from public.eventos $$, '42501', null, 'ANON: tabla eventos denegada');
reset role;

-- PART ------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.perfiles), 1, 'PART: solo ve su perfil');
select is((select count(*)::int from public.credenciales), 1, 'PART: solo ve su credencial');
select is((select count(*)::int from public.notificaciones), 1, 'R3: solo ve sus notificaciones');
update public.notificaciones set leida = true
 where perfil_id = '30000000-0000-4000-a000-000000000002';  -- ajena: no afecta filas
select is((select count(*)::int from public.eventos where id::text like '30000000%'), 1, 'RN-05: PART ve solo el publicado');
select is((select count(*)::int from public.organizaciones), 0, '02: PART no ve organizaciones no relacionadas (paso 4)');
select throws_ok(
  $$ insert into public.inscripciones (evento_id, perfil_id) values
     ('30000000-0000-4000-c000-000000000001', '30000000-0000-4000-a000-000000000001') $$,
  '42501', null, 'Regla 2: inscripción directa denegada');
reset role;
select is((select count(*)::int from public.notificaciones where leida and perfil_id::text like '30000000%'),
          0, 'R3: no puede marcar notificaciones ajenas');

-- ORG del borrador ---------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.eventos where id::text like '30000000%'),
          3, 'RN-05/RN-24: ORG ve su borrador y sus actividades');
reset role;

-- ADM -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select ok((select count(*)::int from public.perfiles) >= 4, 'ADM: ve todos los perfiles');
select is((select count(*)::int from public.eventos where id::text like '30000000%'), 3, 'ADM: ve todos los eventos');
select is((select count(*)::int from public.credenciales), 1, 'ADM: no ve códigos ajenos (02: credenciales ❌)');
reset role;

select * from finish();
rollback;
