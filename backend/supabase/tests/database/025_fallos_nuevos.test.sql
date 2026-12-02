-- Fallos nuevos (checar/Fallos_nuevos.docx, 2026-11-30):
--  · retirar_miembro avisa al colaborador retirado (`colaborador_retirado`, RN-71);
--  · canjear_invitacion rechaza un traslape con una inscripción o una colaboración (RN-27a);
--  · buscar_perfil_por_nombre para la entrada excepcional sin QR (RN-58b, D78).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

-- a1 ORG de E · u1 apoyo de E (se retira) · u2 sin nada · u3 inscrito en X (traslapa) ·
-- u4 apoyo de Y (traslapa) · u5 con evento cancelado traslapado · u6 ya es apoyo de E · u7 inscrito en E
insert into auth.users (id, email) values
  ('98000000-0000-4000-a000-000000000001', 'org@nue.test'),
  ('98000000-0000-4000-a000-000000000011', 'u1@nue.test'),
  ('98000000-0000-4000-a000-000000000012', 'u2@nue.test'),
  ('98000000-0000-4000-a000-000000000013', 'u3@nue.test'),
  ('98000000-0000-4000-a000-000000000014', 'u4@nue.test'),
  ('98000000-0000-4000-a000-000000000015', 'u5@nue.test'),
  ('98000000-0000-4000-a000-000000000016', 'u6@nue.test'),
  ('98000000-0000-4000-a000-000000000017', 'u7@nue.test');
update public.perfiles set nombre_completo = 'Ana Lucero' where id = '98000000-0000-4000-a000-000000000012';
update public.perfiles set nombre_completo = 'Ana Lucero Dos', suspendido_en = now(), suspendido_por = '98000000-0000-4000-a000-000000000001', motivo_suspension = 'prueba' where id = '98000000-0000-4000-a000-000000000016';
update public.perfiles set nombre_completo = 'Anabel Torres' where id = '98000000-0000-4000-a000-000000000013';
update public.perfiles set nombre_completo = 'Ana Inscrita' where id = '98000000-0000-4000-a000-000000000017';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('98000000-0000-4000-b000-000000000001', 'Org nuevos fallos', 'universidad', 'o@nue.test', '98000000-0000-4000-a000-000000000001');
-- E: el evento del código (mañana, 10 h–14 h, permite excepcional) · X y Y traslapan · Z no · C cancelado
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-b000-000000000001', '98000000-0000-4000-a000-000000000001',
   'taller', 'E', 'Aula', date_trunc('day', now()) + interval '1 day 10 hours', date_trunc('day', now()) + interval '1 day 14 hours', false, true, true, 'publicado'),
  ('98000000-0000-4000-c000-0000000000e1', '98000000-0000-4000-b000-000000000001', '98000000-0000-4000-a000-000000000001',
   'taller', 'X', 'Aula', date_trunc('day', now()) + interval '1 day 12 hours', date_trunc('day', now()) + interval '1 day 16 hours', false, true, false, 'publicado'),
  ('98000000-0000-4000-c000-0000000000e2', '98000000-0000-4000-b000-000000000001', '98000000-0000-4000-a000-000000000001',
   'taller', 'Y', 'Aula', date_trunc('day', now()) + interval '1 day 13 hours', date_trunc('day', now()) + interval '1 day 15 hours', false, false, false, 'publicado'),
  ('98000000-0000-4000-c000-0000000000e3', '98000000-0000-4000-b000-000000000001', '98000000-0000-4000-a000-000000000001',
   'taller', 'Z', 'Aula', date_trunc('day', now()) + interval '1 day 14 hours', date_trunc('day', now()) + interval '1 day 18 hours', false, true, false, 'publicado'),
  ('98000000-0000-4000-c000-0000000000e4', '98000000-0000-4000-b000-000000000001', '98000000-0000-4000-a000-000000000001',
   'taller', 'C', 'Aula', date_trunc('day', now()) + interval '1 day 11 hours', date_trunc('day', now()) + interval '1 day 13 hours', false, true, false, 'cancelado');
insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('98000000-0000-4000-c000-0000000000e1', '98000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-a000-000000000011', 'personal_apoyo'),
  ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-a000-000000000016', 'personal_apoyo'),
  ('98000000-0000-4000-c000-0000000000e2', '98000000-0000-4000-a000-000000000014', 'personal_apoyo');
insert into public.inscripciones (evento_id, perfil_id) values
  ('98000000-0000-4000-c000-0000000000e1', '98000000-0000-4000-a000-000000000013'),
  ('98000000-0000-4000-c000-0000000000e4', '98000000-0000-4000-a000-000000000015'),
  ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-a000-000000000017');
insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado, usos_maximos)
values ('98000000-0000-4000-c000-0000000000e0', '98000000-0000-4000-a000-000000000001', 'NUEVOS12345', 'personal_apoyo', 10);

set local role authenticated;

-- Retirar: aviso al colaborador -------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.retirar_miembro((select id from public.membresias_evento
  where evento_id = '98000000-0000-4000-c000-0000000000e0' and usuario_id = '98000000-0000-4000-a000-000000000011')) $$,
  'el ORG retira al personal de apoyo');
reset role;
select is((select count(*)::int from public.notificaciones where perfil_id = '98000000-0000-4000-a000-000000000011' and tipo = 'colaborador_retirado'), 1,
  'el colaborador retirado recibe un aviso colaborador_retirado');
select is((select mensaje from public.notificaciones where perfil_id = '98000000-0000-4000-a000-000000000011' and tipo = 'colaborador_retirado'),
  'Fuiste retirado del equipo de «E». Ya no tienes acceso a las funciones de colaboración de este evento.',
  'el mensaje nombra el evento y el acceso perdido');
select is((select evento_id from public.notificaciones where perfil_id = '98000000-0000-4000-a000-000000000011' and tipo = 'colaborador_retirado'),
  '98000000-0000-4000-c000-0000000000e0'::uuid, 'el aviso lleva el evento');
set local role authenticated;

-- Canjear: traslape (RN-27a) ----------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select throws_ok($$ select public.canjear_invitacion('NUEVOS12345') $$, 'P0001', 'COLABORACION_TRASLAPADA',
  'RN-27a: inscrito en otro evento a esa hora no canjea');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000014","role":"authenticated"}', true);
select throws_ok($$ select public.canjear_invitacion('NUEVOS12345') $$, 'P0001', 'COLABORACION_TRASLAPADA',
  'RN-27a: colaborador de otro evento a esa hora no canjea');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000015","role":"authenticated"}', true);
select lives_ok($$ select public.canjear_invitacion('NUEVOS12345') $$,
  'RN-27a: un evento cancelado no cuenta como conflicto');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
select lives_ok($$ select public.canjear_invitacion('NUEVOS12345') $$, 'sin traslape sí canjea');
select lives_ok($$ select public.canjear_invitacion('NUEVOS12345') $$, 'canjear otra vez es idempotente (RN-22)');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000017","role":"authenticated"}', true);
select lives_ok($$ select public.canjear_invitacion('NUEVOS12345') $$,
  'estar inscrito en el mismo evento no es «otro evento»');

-- Entrada excepcional: buscar por nombre (RN-58b, D78) ---------------------------------------
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'ana lu')), 1,
  'busca por parte del nombre sin importar mayúsculas: solo la cuenta activa que no está inscrita');
select is((select nombre from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'ana lu')), 'Ana Lucero',
  'no devuelve a la cuenta suspendida («Ana Lucero Dos») ni a la inscrita («Ana Inscrita»)');
select is((select correo from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'ana lu')), 'u2***@nue.test',
  'el correo sale enmascarado (RN-90): solo distingue homónimos');
select throws_ok($$ select * from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'an') $$, 'P0001', 'DATOS_INCOMPLETOS',
  'menos de 3 letras no se busca (no es un directorio)');
select is((select count(*)::int from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e1', 'ana')), 0,
  'si el evento no permite entradas excepcionales no devuelve nada');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select throws_ok($$ select * from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'ana') $$, 'P0001', 'SIN_PERMISO',
  'quien no es del equipo del evento no busca');
select set_config('request.jwt.claims', '{"sub":"98000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.buscar_perfil_por_nombre('98000000-0000-4000-c000-0000000000e0', 'a_b')), 0,
  'los comodines de LIKE se buscan tal cual');

select * from finish();
rollback;
