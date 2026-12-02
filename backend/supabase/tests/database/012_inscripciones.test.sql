-- Paso 7: inscripción, aforo y lista de inscritos (RF07, RF08, RF22). N1–N9 de 08 (N1 en
-- serie; la versión concurrente está en supabase/tests/concurrencia/n1.sh), D53 (traslape),
-- D54 (cancelar solo antes de empezar), RLS de inscripciones (02), vista inscritos_evento
-- (RN-90) y conteo de inscritos en eventos_publicos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(44);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG · a2 STAFF del raíz · a3 RESP de B · u1…u4 participantes
insert into auth.users (id, email) values
  ('92000000-0000-4000-a000-000000000001', 'org@insc.test'),
  ('92000000-0000-4000-a000-000000000002', 'staff@insc.test'),
  ('92000000-0000-4000-a000-000000000003', 'resp@insc.test'),
  ('92000000-0000-4000-a000-000000000011', 'u1@insc.test'),
  ('92000000-0000-4000-a000-000000000012', 'u2@insc.test'),
  ('92000000-0000-4000-a000-000000000013', 'u3@insc.test'),
  ('92000000-0000-4000-a000-000000000014', 'u4@insc.test');
update public.perfiles set telefono = '9991234567' where id = '92000000-0000-4000-a000-000000000011';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('92000000-0000-4000-b000-000000000001', 'Org prueba inscripciones', 'universidad', 'o@insc.test',
        '92000000-0000-4000-a000-000000000001');

-- Raíces: R agrupador aforo general 2 · L autónomo sin aforo · D borrador · K cerrado ·
-- F terminó · S suspendido · N sin inscripción · X cancelado (u4 inscrito) · Z a la hora de X
-- Días: d = current_date + 11 a las 00:00 UTC; las horas se suman.
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, aforo_maximo, requiere_inscripcion, estado, suspendido_en, motivo_suspension)
select v.id::uuid, '92000000-0000-4000-b000-000000000001', '92000000-0000-4000-a000-000000000001', 'taller', v.nombre,
       'Aula', v.ini, v.fin, v.agr, v.aforo, v.req, v.estado, v.susp, case when v.susp is null then null else 'Prueba' end
from (values
  ('92000000-0000-4000-c000-0000000000a0', 'R', current_date + 10, current_date + 14, true, 2, true, 'publicado', null::timestamptz),
  ('92000000-0000-4000-c000-0000000000b0', 'L', current_date + 20, current_date + 21, false, null, true, 'publicado', null),
  ('92000000-0000-4000-c000-0000000000d0', 'D', current_date + 20, current_date + 21, false, null, true, 'borrador', null),
  ('92000000-0000-4000-c000-0000000000e0', 'K', current_date + 20, current_date + 21, false, null, true, 'cerrado', null),
  ('92000000-0000-4000-c000-0000000000f0', 'F', now() - interval '3 days', now() - interval '2 days', false, null, true, 'publicado', null),
  ('92000000-0000-4000-c000-000000000050', 'S', current_date + 20, current_date + 21, false, null, true, 'publicado', now()),
  ('92000000-0000-4000-c000-000000000060', 'N', current_date + 20, current_date + 21, false, null, false, 'publicado', null),
  ('92000000-0000-4000-c000-000000000070', 'G', now() - interval '1 hour', now() + interval '2 hours', false, null, true, 'publicado', null),
  ('92000000-0000-4000-c000-000000000080', 'X', current_date + 30 + interval '10 hours', current_date + 30 + interval '12 hours', false, null, true, 'cancelado', null),
  ('92000000-0000-4000-c000-000000000090', 'Z', current_date + 30 + interval '10 hours', current_date + 30 + interval '12 hours', false, null, true, 'publicado', null)
) as v(id, nombre, ini, fin, agr, aforo, req, estado, susp);

-- Actividades de R: A aforo 1 (10–12 h) · B sin aforo (13–15 h) · C día siguiente · T se traslapa con A
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo, estado)
select v.id::uuid, '92000000-0000-4000-b000-000000000001', '92000000-0000-4000-c000-0000000000a0',
       '92000000-0000-4000-a000-000000000001', 'taller', v.nombre, 'Aula', current_date + 11 + v.ini, current_date + 11 + v.fin, v.aforo, 'publicado'
from (values
  ('92000000-0000-4000-c000-0000000000a1', 'A', interval '10 hours', interval '12 hours', 1),
  ('92000000-0000-4000-c000-0000000000a2', 'B', interval '13 hours', interval '15 hours', null),
  ('92000000-0000-4000-c000-0000000000a3', 'C', interval '34 hours', interval '36 hours', null),
  ('92000000-0000-4000-c000-0000000000a4', 'T', interval '11 hours', interval '13 hours', null)
) as v(id, nombre, ini, fin, aforo);

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('92000000-0000-4000-c000-0000000000a0', '92000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('92000000-0000-4000-c000-0000000000a0', '92000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('92000000-0000-4000-c000-0000000000a2', '92000000-0000-4000-a000-000000000003', 'responsable_actividad');
insert into public.inscripciones (evento_id, perfil_id) values
  ('92000000-0000-4000-c000-000000000080', '92000000-0000-4000-a000-000000000014');

set local role authenticated;
-- u1 ----------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
select is((public.inscribirse('92000000-0000-4000-c000-0000000000a1')) ->> 'cupos_restantes', '0',
  'RN-32: inscribirse en A devuelve los cupos restantes');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a1') $$,
  'P0001', 'YA_INSCRITO', 'N4: inscribirse dos veces');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a4') $$,
  'P0001', 'HORARIO_TRASLAPADO', 'D53: no se inscribe en una actividad que se traslapa');

-- u2 ----------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a1') $$,
  'P0001', 'ACTIVIDAD_LLENA', 'N1 (en serie): sin cupo en la actividad');
select is((public.inscribirse('92000000-0000-4000-c000-0000000000a2')) ->> 'cupos_restantes', null,
  'N8: actividad sin aforo propio no da cupos restantes');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
select lives_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a3') $$,
  'N3: quien ya cuenta en el general se inscribe en otra actividad con el raíz lleno');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a2') $$,
  'P0001', 'EVENTO_LLENO', 'N2: tercer participante distinto con aforo general 2');

-- Cancelar y reinscribirse (N5, N7) ----------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
select set_config('t.insc_a', (select id::text from public.inscripciones
                               where evento_id = '92000000-0000-4000-c000-0000000000a1'), true);
select lives_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-0000000000a1') $$, 'N5: cancelar');
select lives_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-0000000000a1') $$, 'Cancelar de nuevo no falla');
select is((select estado from public.inscripciones where id = current_setting('t.insc_a')::uuid), 'cancelada',
  'RN-36: queda cancelada');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
select lives_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a1') $$, 'N5: el cupo liberado se usa');
select lives_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-0000000000a1') $$, 'u2 vuelve a soltarlo');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
select is((public.inscribirse('92000000-0000-4000-c000-0000000000a1')) ->> 'inscripcion_id', current_setting('t.insc_a'),
  'N7: reinscribirse reactiva el mismo registro');
select is((select count(*)::int from public.inscripciones where evento_id = '92000000-0000-4000-c000-0000000000a1'
           and perfil_id = '92000000-0000-4000-a000-000000000011'), 1, 'N7: sin fila nueva');
select is((select cancelada_en from public.inscripciones where id = current_setting('t.insc_a')::uuid), null,
  'N7: cancelada_en vuelve a nulo');

-- N8: sin aforo ------------------------------------------------------------------------
select lives_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000b0') $$, 'N8: u1 en L');
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select lives_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000b0') $$, 'N8: u3 en L');

-- N6, N9 y RN-31 -----------------------------------------------------------------------
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000d0') $$, 'P0001', 'INSCRIPCION_CERRADA', 'N6: borrador');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000e0') $$, 'P0001', 'INSCRIPCION_CERRADA', 'N6: cerrado');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000f0') $$, 'P0001', 'INSCRIPCION_CERRADA', 'N6: ya terminó');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000a0') $$, 'P0001', 'INSCRIPCION_CERRADA', 'RN-31: nunca en un agrupador');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-000000000060') $$, 'P0001', 'INSCRIPCION_CERRADA', 'RN-31: sin inscripción (entrada libre)');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-000000000050') $$, 'P0001', 'EVENTO_SUSPENDIDO', 'N9: suspendido');
select throws_ok($$ select public.inscribirse(gen_random_uuid()) $$, 'P0001', 'SIN_PERMISO', 'Evento inexistente');
select throws_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-0000000000a2') $$,
  'P0001', 'SIN_PERMISO', 'Cancelar sin inscripción');

-- D53 no cuenta eventos cancelados; D54; YA_ASISTIO ------------------------------------
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000014","role":"authenticated"}', true);
select lives_ok($$ select public.inscribirse('92000000-0000-4000-c000-000000000090') $$,
  'D53: una inscripción en un evento cancelado no estorba');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-000000000070') $$,
  'P0001', 'INSCRIPCION_CERRADA', 'D75: la inscripción ordinaria cierra cuando la actividad empieza');
reset role;
insert into public.inscripciones (evento_id, perfil_id)
values ('92000000-0000-4000-c000-000000000070', '92000000-0000-4000-a000-000000000014');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000014","role":"authenticated"}', true);
select throws_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-000000000070') $$,
  'P0001', 'CANCELACION_CERRADA', 'D54: no se cancela una actividad que ya empezó');

reset role;
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por, tipo_registro,
                                escaneado_en, origen, id_cliente)
select i.evento_id, i.perfil_id, c.id, i.id, '92000000-0000-4000-a000-000000000001', 'inscrito', now(), 'en_linea', gen_random_uuid()
from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
where i.evento_id = '92000000-0000-4000-c000-0000000000b0' and i.perfil_id = '92000000-0000-4000-a000-000000000013';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select throws_ok($$ select public.cancelar_inscripcion('92000000-0000-4000-c000-0000000000b0') $$,
  'P0001', 'YA_ASISTIO', 'N5: no se cancela con asistencia');

-- RLS (02, RN-90) ----------------------------------------------------------------------
select is((select count(*)::int from public.inscripciones), 1, '02: el participante solo lee las suyas');
select throws_ok($$ insert into public.inscripciones (evento_id, perfil_id)
                    values ('92000000-0000-4000-c000-0000000000b0', '92000000-0000-4000-a000-000000000013') $$,
  '42501', null, 'Regla 2: sin INSERT directo');
select is((select count(*)::int from public.inscritos_evento), 0, 'RN-90: un participante no ve inscritos de nadie');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.inscritos_evento where evento_id in (select id from public.eventos
           where evento_padre_id = '92000000-0000-4000-c000-0000000000a0')),
          4, 'RN-90: el ORG ve los inscritos de las actividades (confirmados y cancelados)');
select is((select correo::text from public.inscritos_evento
           where evento_id = '92000000-0000-4000-c000-0000000000a1' and estado = 'confirmada'),
          'u1@insc.test', 'RN-90: nombre y correo');
select ok(not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'inscritos_evento' and column_name = 'telefono'),
  'RN-90: la vista no expone el teléfono');

select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.inscritos_evento where evento_id = '92000000-0000-4000-c000-0000000000a1'),
          2, 'STAFF del raíz ve los inscritos de sus actividades');
select set_config('request.jwt.claims', '{"sub":"92000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.inscritos_evento where evento_id = '92000000-0000-4000-c000-0000000000a2'),
          1, 'RESP ve los inscritos de su actividad');
select is((select count(*)::int from public.inscritos_evento where evento_id = '92000000-0000-4000-c000-0000000000a1'),
          0, 'RESP no ve los de otra actividad');

-- Conteos públicos ---------------------------------------------------------------------
reset role;
set local role anon;
select is((select inscritos from public.eventos_publicos where id = '92000000-0000-4000-c000-0000000000a1'), 1,
  'Catálogo: confirmados de A');
select is((select inscritos from public.eventos_publicos where id = '92000000-0000-4000-c000-0000000000a0'), 2,
  'Catálogo: el raíz cuenta participantes distintos (RN-33)');
select is((select inscritos from public.eventos_publicos where id = '92000000-0000-4000-c000-0000000000b0'), 2,
  'Catálogo: confirmados de L');
select throws_ok($$ select public.inscribirse('92000000-0000-4000-c000-0000000000b0') $$, '42501', null, 'ANON no se inscribe');

-- Avisos -------------------------------------------------------------------------------
reset role;
select is((select count(*)::int from public.notificaciones
           where perfil_id = '92000000-0000-4000-a000-000000000011' and tipo = 'inscripcion_confirmada'), 4,
  'Un aviso inscripcion_confirmada por inscripción (A, C, A otra vez, L)');
select is((select count(*)::int from public.notificaciones
           where perfil_id = '92000000-0000-4000-a000-000000000011' and tipo = 'inscripcion_cancelada'), 1,
  'Un aviso inscripcion_cancelada (cancelar de nuevo no avisa)');

select * from finish();
rollback;
