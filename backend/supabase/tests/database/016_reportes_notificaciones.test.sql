-- Paso 11: reportes y notificaciones (RF14, RF15). R1–R4 de 08:
-- reporte_evento (RN-80, RN-81; alcance por rol de 02 fila 21) y
-- marcar_notificacion_leida (RN-72; RLS de notificaciones).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(32);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG de R (agrupador) y de N (autónomo de entrada libre) · a2 STAFF de R
-- a3 RESP de A2 · a4 ORG de Q · a6 ADM · p1…p6 participantes
insert into auth.users (id, email) values
  ('96000000-0000-4000-a000-000000000001', 'org@rep.test'),
  ('96000000-0000-4000-a000-000000000002', 'staff@rep.test'),
  ('96000000-0000-4000-a000-000000000003', 'resp@rep.test'),
  ('96000000-0000-4000-a000-000000000004', 'orgq@rep.test'),
  ('96000000-0000-4000-a000-000000000006', 'adm@rep.test'),
  ('96000000-0000-4000-a000-000000000011', 'p1@rep.test'),
  ('96000000-0000-4000-a000-000000000012', 'p2@rep.test'),
  ('96000000-0000-4000-a000-000000000013', 'p3@rep.test'),
  ('96000000-0000-4000-a000-000000000014', 'p4@rep.test'),
  ('96000000-0000-4000-a000-000000000015', 'p5@rep.test'),
  ('96000000-0000-4000-a000-000000000016', 'p6@rep.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '96000000-0000-4000-a000-000000000006';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('96000000-0000-4000-b000-000000000001', 'Org prueba reportes', 'universidad', 'o@rep.test',
        '96000000-0000-4000-a000-000000000001');

insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, estado)
values
  ('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'semana_cultural', 'Semana R', 'Campus', now() - interval '3 days', now() + interval '3 days', true, true, 'publicado'),
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000001',
   'baile', 'Baile N', 'Explanada', now() - interval '2 hours', now() + interval '2 hours', false, false, 'publicado'),
  ('96000000-0000-4000-c000-000000000070', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-a000-000000000004',
   'taller', 'Taller Q', 'Aula', now() - interval '2 hours', now() + interval '2 hours', false, true, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-c000-0000000000a0',
   '96000000-0000-4000-a000-000000000001', 'conferencia', 'A1', 'Aula 1', now() - interval '2 days', now() - interval '2 days' + interval '2 hours', 'publicado'),
  ('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-b000-000000000001', '96000000-0000-4000-c000-0000000000a0',
   '96000000-0000-4000-a000-000000000001', 'taller', 'A2', 'Aula 2', now() - interval '1 day', now() - interval '1 day' + interval '2 hours', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-a000-000000000003', 'responsable_actividad'),
  ('96000000-0000-4000-c000-000000000070', '96000000-0000-4000-a000-000000000004', 'organizador_principal');

-- A1: p1, p2, p3 confirmadas; p4 canceló. A2: p1 y p2.
insert into public.inscripciones (evento_id, perfil_id) values
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000011'),
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000012'),
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000013'),
  ('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-a000-000000000011'),
  ('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-a000-000000000012');
insert into public.inscripciones (evento_id, perfil_id, estado, cancelada_en) values
  ('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000014', 'cancelada', now());

-- Asistencias como las deja registrar_asistencia: tipo (inscrito/excepcional) y método (qr/manual).
create function pg_temp.asistir(p_evento uuid, p_perfil uuid, p_metodo text, p_motivo text default null)
returns void language sql as $$
  insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                  tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
  select p_evento, p_perfil, c.id, i.id, '96000000-0000-4000-a000-000000000002',
         case when p_motivo is null then 'inscrito' else 'excepcional' end, p_motivo, now(), 'en_linea',
         gen_random_uuid(), p_metodo
  from public.credenciales c
  left join public.inscripciones i on i.evento_id = p_evento and i.perfil_id = p_perfil and p_motivo is null
  where c.perfil_id = p_perfil;
$$;
-- A1: p1 por QR, p2 manual, p5 excepcional por QR.
select pg_temp.asistir('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000011', 'qr');
select pg_temp.asistir('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000012', 'manual');
select pg_temp.asistir('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-a000-000000000015', 'qr', 'Invitada');
-- A2: p1 por QR, p6 excepcional manual.
select pg_temp.asistir('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-a000-000000000011', 'qr');
select pg_temp.asistir('96000000-0000-4000-c000-0000000000a2', '96000000-0000-4000-a000-000000000016', 'manual', 'Prensa');
-- N (entrada libre, D2): p1 sin inscripción.
select pg_temp.asistir('96000000-0000-4000-c000-0000000000b0', '96000000-0000-4000-a000-000000000011', 'qr');

-- Notificaciones: dos de p1 y una de p2.
insert into public.notificaciones (id, perfil_id, evento_id, tipo, titulo, mensaje) values
  ('96000000-0000-4000-e000-000000000001', '96000000-0000-4000-a000-000000000011', '96000000-0000-4000-c000-0000000000a1',
   'inscripcion_confirmada', 'Inscripción confirmada', 'Te inscribiste en «A1».'),
  ('96000000-0000-4000-e000-000000000002', '96000000-0000-4000-a000-000000000011', '96000000-0000-4000-c000-0000000000a2',
   'inscripcion_confirmada', 'Inscripción confirmada', 'Te inscribiste en «A2».'),
  ('96000000-0000-4000-e000-000000000003', '96000000-0000-4000-a000-000000000012', '96000000-0000-4000-c000-0000000000a1',
   'inscripcion_confirmada', 'Inscripción confirmada', 'Te inscribiste en «A1».');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_uid), true);
$$;
set local role authenticated;

-- R1 + R4 · reporte_evento del ORG -------------------------------------------------------
select pg_temp.como('96000000-0000-4000-a000-000000000001');
select results_eq(
  $$ select nombre, inscritos, asistentes, normales, manuales, excepcionales, porcentaje
     from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$,
  $$ values ('A1'::text, 3, 2, 1, 1, 1, 66.7::numeric), ('A2'::text, 2, 1, 1, 0, 1, 50.0::numeric) $$,
  'R1/R4: el agrupador da una fila por actividad; normales, manuales y excepcionales por separado');
select is((select count(*)::int from public.reporte_evento('96000000-0000-4000-c000-0000000000a0')
           where evento_id = '96000000-0000-4000-c000-0000000000a0'), 0,
  'R1: el agrupador no tiene fila propia (no recibe inscripciones, RN-31)');
select results_eq(
  $$ select nombre, inscritos, asistentes from public.reporte_evento('96000000-0000-4000-c000-0000000000a0',
                                                                     '96000000-0000-4000-c000-0000000000a2') $$,
  $$ values ('A2'::text, 2, 1) $$,
  'R1: el filtro de actividad deja solo esa');
select results_eq(
  $$ select nombre, inscritos, asistentes from public.reporte_evento('96000000-0000-4000-c000-0000000000a1') $$,
  $$ values ('A1'::text, 3, 2) $$,
  'R1: el ORG del raíz pide una actividad directamente (herencia RN-24)');
select throws_ok(
  $$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0', '96000000-0000-4000-c000-000000000070') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'R1: la actividad debe pertenecer al evento');
select throws_ok(
  $$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a1', '96000000-0000-4000-c000-0000000000a2') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'R1: una actividad no filtra por otra');
select results_eq(
  $$ select inscritos, asistentes, normales, excepcionales, porcentaje
     from public.reporte_evento('96000000-0000-4000-c000-0000000000b0') $$,
  $$ values (0, 1, 1, 0, null::numeric) $$,
  'R1: entrada libre (D2) cuenta asistentes sin porcentaje');
select is((select inscritos from public.reporte_evento('96000000-0000-4000-c000-0000000000a0')
           where nombre = 'A1'), 3, 'R1: la inscripción cancelada no cuenta (RN-81)');
select is((select sum(asistentes_inscritos)::int from public.reporte_evento('96000000-0000-4000-c000-0000000000a0')), 3,
  'R1: el numerador de RN-81 sale aparte para sumar el total');

-- R2 · alcance por rol ---------------------------------------------------------------------
select pg_temp.como('96000000-0000-4000-a000-000000000003');
select results_eq(
  $$ select nombre, inscritos, asistentes from public.reporte_evento('96000000-0000-4000-c000-0000000000a2') $$,
  $$ values ('A2'::text, 2, 1) $$,
  'R2: el RESP ve el reporte de su actividad');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a1') $$,
  'P0001', 'SIN_PERMISO', 'R2: el RESP no ve otra actividad');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$,
  'P0001', 'SIN_PERMISO', 'R2: el RESP no ve el raíz completo');
select pg_temp.como('96000000-0000-4000-a000-000000000002');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$,
  'P0001', 'SIN_PERMISO', 'R2: el STAFF no ve reportes (02 fila 21)');
select pg_temp.como('96000000-0000-4000-a000-000000000004');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$,
  'P0001', 'SIN_PERMISO', 'R2: el ORG de otro evento no lo ve');
select pg_temp.como('96000000-0000-4000-a000-000000000011');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a1') $$,
  'P0001', 'SIN_PERMISO', 'R2: un participante no lo ve');
select pg_temp.como('96000000-0000-4000-a000-000000000006');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$,
  'P0001', 'SIN_PERMISO', 'R2: el ADM no ve reportes (02 fila 21)');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-000000000099') $$,
  'P0001', 'SIN_PERMISO', 'R2: un evento inexistente no se distingue de uno ajeno');

-- R3 · notificaciones ----------------------------------------------------------------------
select pg_temp.como('96000000-0000-4000-a000-000000000011');
select is((select count(*)::int from public.notificaciones), 2, 'R3: cada quien lee solo las suyas');
select is(public.marcar_notificacion_leida('96000000-0000-4000-e000-000000000003'), 0,
  'R3: marcar una ajena no hace nada');
select is(public.marcar_notificacion_leida('96000000-0000-4000-e000-000000000001'), 1, 'R3: marca una propia');
select is(public.marcar_notificacion_leida('96000000-0000-4000-e000-000000000001'), 0,
  'R3: marcarla otra vez no cuenta');
select is(public.marcar_notificacion_leida(), 1, 'R3: sin id marca todas las propias que faltaban');
select is((select count(*)::int from public.notificaciones where not leida), 0, 'R3: ya no quedan no leídas');
select throws_ok($$ update public.notificaciones set titulo = 'Otro' where id = '96000000-0000-4000-e000-000000000001' $$,
  '42501', null, 'R3: el título no se edita (RN-72)');
select lives_ok($$ update public.notificaciones set leida = true where id = '96000000-0000-4000-e000-000000000003' $$,
  'R3: la escritura directa sobre una ajena no falla, pero no la alcanza (se ve abajo)');
select pg_temp.como('96000000-0000-4000-a000-000000000012');
select is((select leida from public.notificaciones where id = '96000000-0000-4000-e000-000000000003'), false,
  'R3: la de p2 sigue sin leer');
select is((select count(*)::int from public.notificaciones), 1, 'R3: p2 solo ve la suya');

-- Suspensión (RN-95) y sin sesión --------------------------------------------------------
reset role;
update public.perfiles set suspendido_en = now(), motivo_suspension = 'Prueba'
where id in ('96000000-0000-4000-a000-000000000012', '96000000-0000-4000-a000-000000000003');
set local role authenticated;
select pg_temp.como('96000000-0000-4000-a000-000000000012');
select throws_ok($$ select public.marcar_notificacion_leida() $$, 'P0001', 'CUENTA_SUSPENDIDA',
  'RN-95: un suspendido no marca notificaciones');
select is((select count(*)::int from public.notificaciones), 1, 'RN-95: pero sigue leyéndolas');
select pg_temp.como('96000000-0000-4000-a000-000000000003');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a2') $$,
  'P0001', 'CUENTA_SUSPENDIDA', 'RN-95: un RESP suspendido no consulta reportes');
reset role;
set local role anon;
select throws_ok($$ select public.marcar_notificacion_leida() $$, '42501', null, 'Sin sesión no se marca nada');
select throws_ok($$ select * from public.reporte_evento('96000000-0000-4000-c000-0000000000a0') $$, '42501', null,
  'Sin sesión no hay reportes');

select * from finish();
rollback;
