-- Hallazgos de las pruebas (informe 2026-11-29): D72 autorregistro (RN-51a), D73 entrada
-- excepcional desde el registro manual (RN-58a), D74 reporte nominal (RN-83), D76 sin
-- roles redundantes (RN-24a). D75 (cierre al empezar) está en 012.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

-- a1 ORG de R y de S · a2 STAFF de R · p1, p3 inscritos en A1 · p2 sin inscripción
insert into auth.users (id, email) values
  ('95000000-0000-4000-a000-000000000001', 'org@hall.test'),
  ('95000000-0000-4000-a000-000000000002', 'staff@hall.test'),
  ('95000000-0000-4000-a000-000000000011', 'p1@hall.test'),
  ('95000000-0000-4000-a000-000000000012', 'p2@hall.test'),
  ('95000000-0000-4000-a000-000000000013', 'p3@hall.test');
update public.perfiles set nombre_completo = 'Personal Apoyo' where id = '95000000-0000-4000-a000-000000000002';
update public.perfiles set nombre_completo = 'Pedro Uno', telefono = '9990001111' where id = '95000000-0000-4000-a000-000000000011';
update public.perfiles set nombre_completo = 'Paula Dos' where id = '95000000-0000-4000-a000-000000000012';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('95000000-0000-4000-b000-000000000001', 'Org prueba hallazgos', 'universidad', 'o@hall.test',
        '95000000-0000-4000-a000-000000000001');
-- R agrupador (permite excepcional) · S autónomo que no la permite
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Aula', now() - interval '1 day', now() + interval '1 day', true, true, true, 'publicado'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'S', 'Aula', now() - interval '1 hour', now() + interval '2 hours', false, true, false, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-c000-0000000000a0',
        '95000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Aula 1', now() - interval '1 hour', now() + interval '2 hours', 'publicado');
insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000002', 'personal_apoyo');
insert into public.inscripciones (evento_id, perfil_id) values
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000002'),
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000013');

select set_config('t.staff', (select codigo from public.credenciales where perfil_id = '95000000-0000-4000-a000-000000000002'), true);
select set_config('t.p1', (select codigo from public.credenciales where perfil_id = '95000000-0000-4000-a000-000000000011'), true);

set local role authenticated;
-- D72 · RN-51a: sin autorregistro ---------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((public.registrar_asistencia('95000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_codigo => current_setting('t.staff'))) ->> 'motivo', 'AUTORREGISTRO',
  'RN-51a: el personal no registra su propia asistencia con su QR');
select is((public.registrar_asistencia('95000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_perfil_id => '95000000-0000-4000-a000-000000000002', p_metodo => 'manual')) ->> 'resultado', 'NO_AUTORIZADO',
  'RN-51a: ni por registro manual');
reset role;
select is((select count(*)::int from public.asistencias where perfil_id = '95000000-0000-4000-a000-000000000002'), 0,
  'RN-51a: no quedó asistencia');
set local role authenticated;
select is((public.sincronizar_asistencias(jsonb_build_array(jsonb_build_object(
    'id_cliente', gen_random_uuid(), 'evento_id', '95000000-0000-4000-c000-0000000000a1',
    'codigo', current_setting('t.staff'), 'escaneado_en', now(), 'tipo', 'inscrito', 'metodo', 'qr')))) -> 0 ->> 'motivo',
  'NO_AUTORIZADO', 'RN-51a: tampoco al sincronizar la cola sin conexión');

-- Otra persona del equipo sí puede registrarla
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((public.registrar_asistencia('95000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_codigo => current_setting('t.staff'))) ->> 'resultado', 'OK', 'RN-51a: el organizador sí registra al personal inscrito');

-- D73 · RN-58a: buscar a un no inscrito por correo completo ---------------------------------
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((select nombre from public.buscar_perfil_por_correo('95000000-0000-4000-c000-0000000000a1', ' P2@Hall.test ')),
  'Paula Dos', 'RN-58a: correo completo, sin importar mayúsculas ni espacios');
select is_empty($$ select * from public.buscar_perfil_por_correo('95000000-0000-4000-c000-0000000000a1', 'p2@') $$,
  'RN-58a: una parte del correo no encuentra a nadie (no es un directorio)');
select throws_ok($$ select * from public.buscar_perfil_por_correo('95000000-0000-4000-c000-0000000000b0', 'p2@hall.test') $$,
  'P0001', 'SIN_PERMISO', 'RN-58a: solo el personal del evento');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is_empty($$ select * from public.buscar_perfil_por_correo('95000000-0000-4000-c000-0000000000b0', 'p2@hall.test') $$,
  'RN-58a: si el evento no permite entradas excepcionales no devuelve nada');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((public.registrar_asistencia('95000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_perfil_id => '95000000-0000-4000-a000-000000000012', p_tipo => 'excepcional',
           p_motivo => 'Llegó con el grupo', p_metodo => 'manual')) ->> 'tipo_registro', 'excepcional',
  'RN-58a: la excepcional manual queda como excepcional, con motivo');
-- p1 asiste por QR (registrado por staff)
select is((public.registrar_asistencia('95000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_codigo => current_setting('t.p1'))) ->> 'resultado', 'OK', 'p1 asiste por QR');

-- D74 · RN-83: reporte nominal ------------------------------------------------------------
select throws_ok($$ select * from public.reporte_asistencia_detalle('95000000-0000-4000-c000-0000000000a0') $$,
  'P0001', 'SIN_PERMISO', 'RN-83: el personal de apoyo no ve el reporte');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.reporte_asistencia_detalle('95000000-0000-4000-c000-0000000000a0')), 4,
  'RN-83: el organizador ve a los 3 inscritos y al asistente excepcional');
select is((select asistio from public.reporte_asistencia_detalle('95000000-0000-4000-c000-0000000000a0') where correo = 'p3@hall.test'),
  false, 'RN-83: un inscrito que no asistió figura como no asistió');
select is((select row(inscrito, tipo_registro, metodo_registro, registrado_por)::text
           from public.reporte_asistencia_detalle('95000000-0000-4000-c000-0000000000a0') where correo = 'p2@hall.test'),
  '(f,excepcional,manual,"Personal Apoyo")', 'RN-83: el excepcional trae tipo, método y quién lo registró');

-- D76 · RN-24a: sin roles redundantes ---------------------------------------------------------
select public.crear_invitacion('95000000-0000-4000-c000-0000000000a0', 'personal_apoyo') as codigo \gset
select throws_ok(format($$ select public.canjear_invitacion(%L) $$, :'codigo'),
  'P0001', 'YA_ES_ORGANIZADOR', 'RN-24a: el organizador no canjea un código de apoyo de su propio evento');
select throws_ok($$ select public.asignar_responsable('95000000-0000-4000-c000-0000000000a1', 'org@hall.test') $$,
  'P0001', 'YA_ES_ORGANIZADOR', 'RN-24a: ni se designa responsable de su propia actividad');

select * from finish();
rollback;
