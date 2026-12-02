-- D67: el RESP edita solo la descripción de su actividad (02 fila 15). E11 de 08:
-- editar_descripcion_actividad (RPC SECURITY DEFINER; la tabla no le da UPDATE al RESP).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG de R (agrupador) · a2 STAFF de R · a3 RESP de A1, A3 (cancelada) y A4 (suspendida)
-- a5 participante inscrito en A1
insert into auth.users (id, email) values
  ('99000000-0000-4000-a000-000000000001', 'org@desc.test'),
  ('99000000-0000-4000-a000-000000000002', 'staff@desc.test'),
  ('99000000-0000-4000-a000-000000000003', 'resp@desc.test'),
  ('99000000-0000-4000-a000-000000000005', 'part@desc.test');

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('99000000-0000-4000-b000-000000000001', 'Org prueba descripción', 'universidad', 'o@desc.test',
        '99000000-0000-4000-a000-000000000001');

insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, estado)
values ('99000000-0000-4000-c000-0000000000a0', '99000000-0000-4000-b000-000000000001', '99000000-0000-4000-a000-000000000001',
        'semana_cultural', 'Semana D', 'Campus', now() + interval '1 day', now() + interval '5 days', true, true, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, descripcion, lugar,
                            inicia_en, termina_en, estado)
values
  ('99000000-0000-4000-c000-0000000000a1', '99000000-0000-4000-b000-000000000001', '99000000-0000-4000-c000-0000000000a0',
   '99000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Original', 'Aula 1',
   now() + interval '2 days', now() + interval '2 days 2 hours', 'publicado'),
  ('99000000-0000-4000-c000-0000000000a2', '99000000-0000-4000-b000-000000000001', '99000000-0000-4000-c000-0000000000a0',
   '99000000-0000-4000-a000-000000000001', 'taller', 'A2', 'Ajena', 'Aula 2',
   now() + interval '3 days', now() + interval '3 days 2 hours', 'publicado'),
  ('99000000-0000-4000-c000-0000000000a3', '99000000-0000-4000-b000-000000000001', '99000000-0000-4000-c000-0000000000a0',
   '99000000-0000-4000-a000-000000000001', 'taller', 'A3', 'Cancelada', 'Aula 3',
   now() + interval '3 days', now() + interval '3 days 2 hours', 'cancelado'),
  ('99000000-0000-4000-c000-0000000000a4', '99000000-0000-4000-b000-000000000001', '99000000-0000-4000-c000-0000000000a0',
   '99000000-0000-4000-a000-000000000001', 'taller', 'A4', 'Suspendida', 'Aula 4',
   now() + interval '4 days', now() + interval '4 days 2 hours', 'publicado');
update public.eventos set suspendido_en = now(), suspendido_por = '99000000-0000-4000-a000-000000000001',
                          motivo_suspension = 'Prueba'
where id = '99000000-0000-4000-c000-0000000000a4';

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('99000000-0000-4000-c000-0000000000a0', '99000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('99000000-0000-4000-c000-0000000000a0', '99000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('99000000-0000-4000-c000-0000000000a1', '99000000-0000-4000-a000-000000000003', 'responsable_actividad'),
  ('99000000-0000-4000-c000-0000000000a3', '99000000-0000-4000-a000-000000000003', 'responsable_actividad'),
  ('99000000-0000-4000-c000-0000000000a4', '99000000-0000-4000-a000-000000000003', 'responsable_actividad');
insert into public.inscripciones (evento_id, perfil_id) values
  ('99000000-0000-4000-c000-0000000000a1', '99000000-0000-4000-a000-000000000005');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_uid), true);
$$;
set local role authenticated;

-- E11 · el RESP edita la descripción de su actividad --------------------------------------
select pg_temp.como('99000000-0000-4000-a000-000000000003');
select is(public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', '  Traer laptop.  '),
  'Traer laptop.', 'E11: devuelve la descripción guardada, sin espacios a los lados');
select is((select descripcion from public.eventos where id = '99000000-0000-4000-c000-0000000000a1'),
  'Traer laptop.', 'E11: la descripción cambió');
select is(public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', '   '),
  '', 'E11: se puede dejar vacía (la columna es opcional)');
select is(public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', 'Traer laptop.'),
  'Traer laptop.', 'E11: vuelve a escribirla');

-- Sin efectos secundarios: no avisa a los inscritos ni toca horario o lugar (D67).
reset role;
select is((select count(*)::int from public.notificaciones
           where evento_id = '99000000-0000-4000-c000-0000000000a1'), 0,
  'D67: cambiar la descripción no avisa a los inscritos');
select results_eq(
  $$ select nombre::text, lugar::text, estado::text from public.eventos where id = '99000000-0000-4000-c000-0000000000a1' $$,
  $$ values ('A1'::text, 'Aula 1'::text, 'publicado'::text) $$,
  'D67: nombre, lugar y estado siguen igual');
set local role authenticated;
select pg_temp.como('99000000-0000-4000-a000-000000000003');

-- El RESP sigue sin UPDATE directo sobre eventos (02 fila 15, regla 2 de CONTRIBUTING.md).
update public.eventos set descripcion = 'Directo', inicia_en = now()
where id = '99000000-0000-4000-c000-0000000000a1';
reset role;
select is((select descripcion from public.eventos where id = '99000000-0000-4000-c000-0000000000a1'),
  'Traer laptop.', 'E11: el UPDATE directo del RESP no cambia nada (RLS)');
set local role authenticated;
select pg_temp.como('99000000-0000-4000-a000-000000000003');

-- Alcance -------------------------------------------------------------------------------
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a2', 'X') $$,
  'P0001', 'SIN_PERMISO', 'E11: no edita una actividad que no le asignaron');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a0', 'X') $$,
  'P0001', 'SIN_PERMISO', 'E11: no edita el evento principal');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000ff', 'X') $$,
  'P0001', 'SIN_PERMISO', 'E11: un evento inexistente responde igual que uno ajeno');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a3', 'X') $$,
  'P0001', 'EVENTO_NO_DISPONIBLE', 'E11: una actividad cancelada ya no admite cambios (D51)');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a4', 'X') $$,
  'P0001', 'EVENTO_SUSPENDIDO', 'E11: una actividad suspendida tampoco (RN-94)');

select pg_temp.como('99000000-0000-4000-a000-000000000002');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', 'X') $$,
  'P0001', 'SIN_PERMISO', 'E11: el STAFF no edita actividades');
select pg_temp.como('99000000-0000-4000-a000-000000000005');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', 'X') $$,
  'P0001', 'SIN_PERMISO', 'E11: un participante tampoco');

-- Suspensión de la cuenta (RN-95) y sin sesión ------------------------------------------
reset role;
update public.perfiles set suspendido_en = now(), motivo_suspension = 'Prueba'
where id = '99000000-0000-4000-a000-000000000003';
set local role authenticated;
select pg_temp.como('99000000-0000-4000-a000-000000000003');
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', 'X') $$,
  'P0001', 'CUENTA_SUSPENDIDA', 'RN-95: un RESP suspendido no edita');
reset role;
set local role anon;
select throws_ok(
  $$ select public.editar_descripcion_actividad('99000000-0000-4000-c000-0000000000a1', 'X') $$,
  '42501', null, 'Sin sesión no se edita');

select * from finish();
rollback;
