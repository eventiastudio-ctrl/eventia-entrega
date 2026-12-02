-- Pruebas E1–E2 (RF-04/05) y restricciones RN-01, RN-03, RN-07, RN-09.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

insert into auth.users (id, email) values ('20000000-0000-4000-a000-000000000001', 'org@prueba.test');
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por) values
  ('20000000-0000-4000-b000-000000000001', 'Org A', 'universidad', 'a@prueba.test', '20000000-0000-4000-a000-000000000001'),
  ('20000000-0000-4000-b000-000000000002', 'Org B', 'empresa',     'b@prueba.test', '20000000-0000-4000-a000-000000000001');

-- Raíz agrupador del 10 al 15 y raíz independiente
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, inicia_en, termina_en, es_agrupador) values
  ('20000000-0000-4000-c000-000000000001', '20000000-0000-4000-b000-000000000001', '20000000-0000-4000-a000-000000000001',
   'feria', 'Agrupador', '2026-12-10 00:00Z', '2026-12-15 00:00Z', true),
  ('20000000-0000-4000-c000-000000000002', '20000000-0000-4000-b000-000000000001', '20000000-0000-4000-a000-000000000001',
   'conferencia', 'Independiente', '2026-12-10 10:00Z', '2026-12-10 12:00Z', false),
  ('20000000-0000-4000-c000-000000000004', '20000000-0000-4000-b000-000000000001', '20000000-0000-4000-a000-000000000001',
   'feria', 'Agrupador vacío', '2026-12-10 00:00Z', '2026-12-11 00:00Z', true);

-- E1: padre no agrupador
select throws_ok(
  $$ insert into public.eventos (organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en)
     values ('20000000-0000-4000-b000-000000000001', '20000000-0000-4000-c000-000000000002',
             '20000000-0000-4000-a000-000000000001', 'taller', 'X', '2026-12-10 10:00Z', '2026-12-10 11:00Z') $$,
  'P0001', 'PADRE_NO_AGRUPADOR', 'E1: padre no agrupador');

-- E2: fechas fuera del padre
select throws_ok(
  $$ insert into public.eventos (organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en)
     values ('20000000-0000-4000-b000-000000000001', '20000000-0000-4000-c000-000000000001',
             '20000000-0000-4000-a000-000000000001', 'taller', 'X', '2026-12-14 10:00Z', '2026-12-16 11:00Z') $$,
  'P0001', 'FECHAS_FUERA_DE_RANGO', 'E2: actividad fuera del rango del padre');

-- Actividad válida; hereda organización del padre aunque se envíe otra (RN-09)
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en)
values ('20000000-0000-4000-c000-000000000003', '20000000-0000-4000-b000-000000000002',
        '20000000-0000-4000-c000-000000000001', '20000000-0000-4000-a000-000000000001',
        'taller', 'Actividad', '2026-12-11 10:00Z', '2026-12-11 12:00Z');
select is(
  (select organizacion_id from public.eventos where id = '20000000-0000-4000-c000-000000000003'),
  '20000000-0000-4000-b000-000000000001'::uuid, 'RN-09: la actividad hereda la organización del padre');

-- RN-01: una actividad no puede ser padre ni agrupador
select throws_ok(
  $$ insert into public.eventos (organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en)
     values ('20000000-0000-4000-b000-000000000001', '20000000-0000-4000-c000-000000000003',
             '20000000-0000-4000-a000-000000000001', 'taller', 'Nieta', '2026-12-11 10:00Z', '2026-12-11 11:00Z') $$,
  'P0001', 'PADRE_NO_AGRUPADOR', 'RN-01: no hay segundo nivel');
select throws_ok(
  $$ update public.eventos set es_agrupador = true where id = '20000000-0000-4000-c000-000000000003' $$,
  '23514', null, 'RN-01: una actividad no puede ser agrupador');

-- Como padre: no puede dejar de ser agrupador ni encoger su rango
select throws_ok(
  $$ update public.eventos set es_agrupador = false where id = '20000000-0000-4000-c000-000000000001' $$,
  'P0001', 'TIENE_ACTIVIDADES', 'RN-01: un agrupador con actividades no deja de serlo');
select throws_ok(
  $$ update public.eventos set termina_en = '2026-12-11 11:00Z' where id = '20000000-0000-4000-c000-000000000001' $$,
  'P0001', 'FECHAS_FUERA_DE_RANGO', 'RN-07: el padre no puede dejar fuera a sus actividades');

-- RN-03
select throws_ok(
  $$ update public.eventos set evento_padre_id = id where id = '20000000-0000-4000-c000-000000000004' $$,
  '23514', null, 'RN-03: un evento no es su propio padre');
select throws_ok(
  $$ update public.eventos set termina_en = inicia_en where id = '20000000-0000-4000-c000-000000000002' $$,
  '23514', null, 'RN-03: termina_en > inicia_en');
select throws_ok(
  $$ update public.eventos set aforo_maximo = 0 where id = '20000000-0000-4000-c000-000000000002' $$,
  '23514', null, 'RN-03: aforo nulo o > 0');

-- RN-09: cambiar la organización del raíz la propaga
update public.eventos set organizacion_id = '20000000-0000-4000-b000-000000000002'
 where id = '20000000-0000-4000-c000-000000000001';
select is(
  (select organizacion_id from public.eventos where id = '20000000-0000-4000-c000-000000000003'),
  '20000000-0000-4000-b000-000000000002'::uuid, 'RN-09: la organización se propaga a las actividades');

select * from finish();
rollback;
