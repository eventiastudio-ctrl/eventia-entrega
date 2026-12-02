-- Sesiones diarias (D77, RN-111…114): lista de asistencia por día, constancia por porcentaje
-- de sesiones, reportes por persona y reglas de guardar_sesiones. También D75 en una feria:
-- las actividades futuras de un agrupador ya empezado admiten inscripción.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(23);

-- a1 ORG de S, S2, S3 y de la feria R · a2 STAFF de S · p1 inscrito en S · p2 sin inscripción
insert into auth.users (id, email) values
  ('96000000-0000-4000-a000-000000000001', 'org@ses.test'),
  ('96000000-0000-4000-a000-000000000002', 'staff@ses.test'),
  ('96000000-0000-4000-a000-000000000011', 'p1@ses.test'),
  ('96000000-0000-4000-a000-000000000012', 'p2@ses.test');
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('96000000-0000-4000-b000-000000000001', 'Org prueba sesiones', 'universidad', 'o@ses.test',
        '96000000-0000-4000-a000-000000000001');
-- S autónomo de 5 días · S2 con una sola sesión mañana · S3 sin sesiones · R feria ya empezada
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'taller', 'S', 'Aula', now() - interval '2 days', now() + interval '3 days', false, true, true, 'publicado'),
  ('96000000-0000-4000-c000-0000000000b1', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'taller', 'S2', 'Aula', now() - interval '2 days', now() + interval '3 days', false, true, false, 'publicado'),
  ('96000000-0000-4000-c000-0000000000b2', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'taller', 'S3', 'Aula', now() - interval '1 hour', now() + interval '3 hours', false, true, false, 'publicado'),
  ('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Patio', now() - interval '1 day', now() + interval '6 days', true, true, false, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-c000-0000000000a0',
   '96000000-0000-4000-a000-000000000001', 'taller', 'A futura', 'Aula', now() + interval '3 days', now() + interval '3 days 2 hours', 'publicado'),
  ('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-c000-0000000000a0',
   '96000000-0000-4000-a000-000000000001', 'taller', 'A empezada', 'Aula', now() - interval '1 hour', now() + interval '1 hour', 'publicado');
insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000b1', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000b2', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('96000000-0000-4000-c000-0000000000b1', '96000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('96000000-0000-4000-c000-0000000000b2', '96000000-0000-4000-a000-000000000002', 'personal_apoyo');
insert into public.inscripciones (evento_id, perfil_id) values
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-a000-000000000011'),
  ('96000000-0000-4000-c000-0000000000b1', '96000000-0000-4000-a000-000000000011'),
  ('96000000-0000-4000-c000-0000000000b2', '96000000-0000-4000-a000-000000000011');
select set_config('t.p1', (select codigo from public.credenciales where perfil_id = '96000000-0000-4000-a000-000000000011'), true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

-- guardar_sesiones (RN-112) ----------------------------------------------------------------
select is(public.guardar_sesiones('96000000-0000-4000-c000-0000000000b0', jsonb_build_array(
    jsonb_build_object('inicia_en', now() - interval '1 day 1 hour', 'termina_en', now() - interval '1 day' + interval '2 hours'),
    jsonb_build_object('inicia_en', now() - interval '30 minutes', 'termina_en', now() + interval '2 hours'),
    jsonb_build_object('inicia_en', now() + interval '1 day', 'termina_en', now() + interval '1 day 3 hours'))),
  3, 'RN-112: el ORG guarda tres sesiones');
select throws_ok($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b0', jsonb_build_array(
    jsonb_build_object('inicia_en', now() + interval '4 days', 'termina_en', now() + interval '4 days 1 hour'))) $$,
  'P0001', 'SESION_FUERA_DE_RANGO', 'RN-112: una sesión fuera del rango del evento');
select throws_ok($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b2', jsonb_build_array(
    jsonb_build_object('inicia_en', now(), 'termina_en', now() + interval '2 hours'),
    jsonb_build_object('inicia_en', now() + interval '1 hour', 'termina_en', now() + interval '3 hours'))) $$,
  'P0001', 'SESIONES_TRASLAPADAS', 'RN-112: sesiones traslapadas');
select throws_ok($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000a0', '[]'::jsonb) $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-112: un agrupador no tiene sesiones');
select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b1', jsonb_build_array(
    jsonb_build_object('inicia_en', now() + interval '1 day', 'termina_en', now() + interval '1 day 2 hours')));
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b0', '[]'::jsonb) $$,
  'P0001', 'SIN_PERMISO', 'RN-112: el personal de apoyo no define sesiones');

-- Asistencia por sesión (RN-50, RN-53) -----------------------------------------------------
reset role;
select set_config('t.s1', (select id::text from public.sesiones where evento_id = '96000000-0000-4000-c000-0000000000b0' order by inicia_en limit 1), true);
select set_config('t.s2', (select id::text from public.sesiones where evento_id = '96000000-0000-4000-c000-0000000000b0' order by inicia_en offset 1 limit 1), true);
select set_config('t.s3', (select id::text from public.sesiones where evento_id = '96000000-0000-4000-c000-0000000000b0' order by inicia_en offset 2 limit 1), true);
-- p1 ya asistió ayer (sesión 1)
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por, tipo_registro,
                                escaneado_en, origen, id_cliente, sesion_id)
select i.evento_id, i.perfil_id, c.id, i.id, '96000000-0000-4000-a000-000000000002', 'inscrito',
       now() - interval '1 day', 'en_linea', gen_random_uuid(), current_setting('t.s1')::uuid
from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
where i.evento_id = '96000000-0000-4000-c000-0000000000b0';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((public.registrar_asistencia('96000000-0000-4000-c000-0000000000b0', gen_random_uuid(), now(),
           p_codigo => current_setting('t.p1'))) ->> 'resultado', 'OK',
  'RN-50: haber asistido ayer no impide registrar la sesión de hoy');
select is((public.registrar_asistencia('96000000-0000-4000-c000-0000000000b0', gen_random_uuid(), now(),
           p_codigo => current_setting('t.p1'))) ->> 'resultado', 'YA_REGISTRADO',
  'RN-50: dos veces en la misma sesión es YA_REGISTRADO');
reset role;
select is((select sesion_id::text from public.asistencias where evento_id = '96000000-0000-4000-c000-0000000000b0'
            and escaneado_en > now() - interval '1 minute'), current_setting('t.s2'),
  'la asistencia de hoy queda en la sesión 2');
select is((select count(*)::int from public.asistencias where evento_id = '96000000-0000-4000-c000-0000000000b0'), 2,
  'dos filas para la misma persona: una por sesión');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((public.registrar_asistencia('96000000-0000-4000-c000-0000000000b1', gen_random_uuid(), now(),
           p_codigo => current_setting('t.p1'))) ->> 'resultado', 'EVENTO_NO_ACTIVO',
  'RN-53: con sesiones, entre sesiones no hay acceso (aunque el evento esté en su rango)');
select is((select count(*)::int from public.buscar_inscritos('96000000-0000-4000-c000-0000000000b0', 'p1@') where registrado_en is not null), 1,
  'buscar_inscritos: una fila por persona, con la hora de la sesión de hoy');

-- Constancia por porcentaje de sesiones (RN-62) ---------------------------------------------
reset role;
select is((select asistidas || '/' || base || ' ' || elegible from public.elegibilidad_constancia('96000000-0000-4000-c000-0000000000b0', 'participante')
           where perfil_id = '96000000-0000-4000-a000-000000000011'), '2/3 false',
  'RN-62: 2 de 3 sesiones (66,7 %) no alcanzan el 80 %');
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por, tipo_registro,
                                escaneado_en, origen, id_cliente, sesion_id)
select i.evento_id, i.perfil_id, c.id, i.id, '96000000-0000-4000-a000-000000000002', 'inscrito',
       now() + interval '1 day', 'en_linea', gen_random_uuid(), current_setting('t.s3')::uuid
from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
where i.evento_id = '96000000-0000-4000-c000-0000000000b0';
select is((select asistidas || '/' || base || ' ' || elegible from public.elegibilidad_constancia('96000000-0000-4000-c000-0000000000b0', 'participante')
           where perfil_id = '96000000-0000-4000-a000-000000000011'), '3/3 true',
  'RN-62: 3 de 3 sesiones sí');
select is((select base from public.elegibilidad_constancia('96000000-0000-4000-c000-0000000000b2', 'participante')
           where perfil_id = '96000000-0000-4000-a000-000000000011'), 1,
  'RN-62: sin sesiones la base sigue siendo 1');

-- Reportes (RN-81, RN-83) ----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select asistentes || '/' || sesiones from public.reporte_evento('96000000-0000-4000-c000-0000000000b0')), '1/3',
  'RF14: tres registros de una persona cuentan como 1 asistente; 3 sesiones');
select is((select count(*)::int from public.reporte_asistencia_detalle('96000000-0000-4000-c000-0000000000b0')), 3,
  'RN-83: una fila por persona y sesión');
select is((select count(*)::int from public.reporte_asistencia_detalle('96000000-0000-4000-c000-0000000000b0') where asistio), 3,
  'RN-83: asistió en las tres');
select is((select count(*)::int from public.sesiones_evento where evento_id = '96000000-0000-4000-c000-0000000000b0'), 3,
  'la vista sesiones_evento muestra las sesiones al ORG');

-- Reglas de cambio -----------------------------------------------------------------------
reset role;
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por, tipo_registro,
                                escaneado_en, origen, id_cliente)
select i.evento_id, i.perfil_id, c.id, i.id, '96000000-0000-4000-a000-000000000002', 'inscrito', now(), 'en_linea', gen_random_uuid()
from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
where i.evento_id = '96000000-0000-4000-c000-0000000000b2';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select throws_ok(format($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b0', jsonb_build_array(
    jsonb_build_object('id', %L, 'inicia_en', now() + interval '1 day', 'termina_en', now() + interval '1 day 3 hours'))) $$,
    current_setting('t.s3')), 'P0001', 'SESION_CON_ASISTENCIAS', 'RN-112: no se borra una sesión con asistencias');
select throws_ok($$ select public.guardar_sesiones('96000000-0000-4000-c000-0000000000b2', jsonb_build_array(
    jsonb_build_object('inicia_en', now() - interval '30 minutes', 'termina_en', now() + interval '1 hour'))) $$,
  'P0001', 'EVENTO_CON_ASISTENCIAS', 'RN-112: si el evento ya tiene asistencias sin sesión, no se pasa a sesiones')
  ;
reset role;
select throws_ok($$ update public.eventos set termina_en = now() where id = '96000000-0000-4000-c000-0000000000b0' $$,
  'P0001', 'SESION_FUERA_DE_RANGO', 'RN-112: el rango del evento no deja fuera a sus sesiones');

-- D75 en una feria ya empezada -------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"96000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
select lives_ok($$ select public.inscribirse('96000000-0000-4000-c000-0000000000a1') $$,
  'D75: la feria ya empezó, pero una actividad que aún no empieza admite inscripción');
select throws_ok($$ select public.inscribirse('96000000-0000-4000-c000-0000000000a2') $$,
  'P0001', 'INSCRIPCION_CERRADA', 'D75: la actividad que ya empezó no');

select * from finish();
rollback;
