-- Paso 6: equipo del evento (RF06, RF21, RF17). I1–I7 de 08, RLS de membresias_evento e
-- invitaciones (02), crear_/revocar_/canjear_invitacion (RN-20…25, D51), asignar_responsable
-- (RN-25, RN-26, D50), retirar_miembro (RN-27), equipo_evento e invitaciones_evento (P17).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(56);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG · a2, a3 canjean apoyo · a4 canjea responsable · a5 designada · a6 ADM
insert into auth.users (id, email) values
  ('91000000-0000-4000-a000-000000000001', 'org@equipo.test'),
  ('91000000-0000-4000-a000-000000000002', 'c1@equipo.test'),
  ('91000000-0000-4000-a000-000000000003', 'c2@equipo.test'),
  ('91000000-0000-4000-a000-000000000004', 'c3@equipo.test'),
  ('91000000-0000-4000-a000-000000000005', 'designada@equipo.test'),
  ('91000000-0000-4000-a000-000000000006', 'adm@equipo.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '91000000-0000-4000-a000-000000000006';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('91000000-0000-4000-b000-000000000001', 'Org prueba equipo', 'universidad', 'o@equipo.test',
        '91000000-0000-4000-a000-000000000001');

-- R: agrupador publicado con R1 · X: cancelado · S: suspendido
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, estado, suspendido_en, motivo_suspension)
values
  ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-b000-000000000001', '91000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Aula', now() + interval '10 days', now() + interval '20 days', true, 'publicado', null, null),
  ('91000000-0000-4000-c000-00000000000c', '91000000-0000-4000-b000-000000000001', '91000000-0000-4000-a000-000000000001',
   'taller', 'X', 'Aula', now() + interval '5 days', now() + interval '6 days', false, 'cancelado', null, null),
  ('91000000-0000-4000-c000-000000000005', '91000000-0000-4000-b000-000000000001', '91000000-0000-4000-a000-000000000001',
   'taller', 'S', 'Aula', now() + interval '5 days', now() + interval '6 days', false, 'publicado', now(), 'Prueba');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values ('91000000-0000-4000-c000-0000000000a1', '91000000-0000-4000-b000-000000000001', '91000000-0000-4000-c000-00000000000a',
        '91000000-0000-4000-a000-000000000001', 'taller', 'R1', 'Aula 1', now() + interval '11 days', now() + interval '12 days', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol)
select id, '91000000-0000-4000-a000-000000000001', 'organizador_principal'
from public.eventos where evento_padre_id is null and organizacion_id = '91000000-0000-4000-b000-000000000001';
insert into public.membresias_evento (id, evento_id, usuario_id, rol) values
  ('91000000-0000-4000-d000-000000000005', '91000000-0000-4000-c000-000000000005', '91000000-0000-4000-a000-000000000003', 'personal_apoyo');

-- Invitaciones que el ORG no podría crear (vencida, de un evento cancelado y de uno suspendido)
insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado, expira_en) values
  ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-a000-000000000001', 'VENCIDA234', 'personal_apoyo', now() - interval '1 day'),
  ('91000000-0000-4000-c000-00000000000c', '91000000-0000-4000-a000-000000000001', 'CANCELADA2', 'personal_apoyo', null),
  ('91000000-0000-4000-c000-000000000005', '91000000-0000-4000-a000-000000000001', 'SUSPENDID2', 'personal_apoyo', null);

-- crear_invitacion (RN-21, RN-25, D51) --------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'organizador_principal') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'I4: una invitación nunca otorga organizador_principal');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'responsable_actividad') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-25: una invitación de responsable no apunta a un agrupador');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-0000000000a1', 'personal_apoyo') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Personal de apoyo se invita al evento raíz, no a una actividad');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'personal_apoyo', 0) $$,
  'P0001', 'DATOS_INCOMPLETOS', 'usos_maximos debe ser mayor que 0');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'personal_apoyo', null, now() - interval '1 hour') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'El vencimiento debe ser futuro');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000c', 'personal_apoyo') $$,
  'P0001', 'EVENTO_NO_DISPONIBLE', 'D51: un evento cancelado no admite invitaciones');
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-000000000005', 'personal_apoyo') $$,
  'P0001', 'EVENTO_SUSPENDIDO', 'RN-94: un evento suspendido no admite invitaciones');

select set_config('t.codigo', public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'personal_apoyo', 2,
                                                       now() + interval '7 days'), true);
select matches(current_setting('t.codigo'), '^[A-HJ-NP-Z2-9]{10}$', 'BD-09: código de 10 caracteres sin ambiguos');
select set_config('t.codigo_resp', public.crear_invitacion('91000000-0000-4000-c000-0000000000a1', 'responsable_actividad'), true);

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.crear_invitacion('91000000-0000-4000-c000-00000000000a', 'personal_apoyo') $$,
  'P0001', 'SIN_PERMISO', 'Quien no es ORG no crea invitaciones');

-- canjear_invitacion (RN-22, I1, I3) ----------------------------------------------------
select is((public.canjear_invitacion('  ' || lower(current_setting('t.codigo')) || ' ')) ->> 'rol', 'personal_apoyo',
  'RN-22: canje válido (sin importar mayúsculas ni espacios) devuelve el rol');
select is((public.canjear_invitacion(current_setting('t.codigo'))) ->> 'evento_id', '91000000-0000-4000-c000-00000000000a',
  'I3: canjear dos veces devuelve el mismo evento');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select lives_ok(format($$ select public.canjear_invitacion(%L) $$, current_setting('t.codigo')), 'Segundo usuario canjea');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select throws_ok(format($$ select public.canjear_invitacion(%L) $$, current_setting('t.codigo')),
  'P0001', 'INVITACION_AGOTADA', 'I1: tercer canje distinto con usos_maximos = 2');
select throws_ok($$ select public.canjear_invitacion('ZZZZZZZZZZ') $$, 'P0001', 'INVITACION_NO_EXISTE', 'Código inexistente');
select throws_ok($$ select public.canjear_invitacion('VENCIDA234') $$, 'P0001', 'INVITACION_VENCIDA', 'I2: código vencido no canjea');
select throws_ok($$ select public.canjear_invitacion('CANCELADA2') $$, 'P0001', 'EVENTO_NO_DISPONIBLE', 'D51: no se canjea en un evento cancelado');
select throws_ok($$ select public.canjear_invitacion('SUSPENDID2') $$, 'P0001', 'EVENTO_SUSPENDIDO', 'RN-94: no se canjea en un evento suspendido');
select is((public.canjear_invitacion(current_setting('t.codigo_resp'))) ->> 'evento_id', '91000000-0000-4000-c000-0000000000a1',
  'RN-25: la invitación de responsable da la membresía en su actividad');

reset role;
select is((select count(*)::int from public.membresias_evento
           where evento_id = '91000000-0000-4000-c000-00000000000a' and usuario_id = '91000000-0000-4000-a000-000000000002'),
          1, 'I3: el doble canje no duplica la membresía');
select is((select count(*)::int from public.membresias_evento m join public.invitaciones i on i.id = m.invitacion_id
           where i.codigo = current_setting('t.codigo')),
          2, 'I3: el doble canje no consume uso');
select is((select count(*)::int from public.notificaciones
           where perfil_id = '91000000-0000-4000-a000-000000000001' and tipo = 'colaborador_unido'),
          3, 'colaborador_unido al ORG por cada canje nuevo (no por el repetido)');

-- revocar_invitacion (RN-23, I2) --------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok(format($$ select public.revocar_invitacion((select id from public.invitaciones where codigo = %L)) $$,
                        current_setting('t.codigo')),
  'P0001', 'SIN_PERMISO', 'Quien no es ORG no revoca (ni ve la invitación)');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$ select public.revocar_invitacion((select id from public.invitaciones where codigo = %L)) $$,
                       current_setting('t.codigo')), 'El ORG revoca el código');
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select throws_ok(format($$ select public.canjear_invitacion(%L) $$, current_setting('t.codigo')),
  'P0001', 'INVITACION_REVOCADA', 'I2: código revocado no canjea');

reset role;
select is((select count(*)::int from public.membresias_evento m join public.invitaciones i on i.id = m.invitacion_id
           where i.codigo = current_setting('t.codigo')),
          2, 'RN-23: revocar conserva las membresías ya canjeadas');
select is((select count(*)::int from public.auditoria a join public.invitaciones i on i.id = a.entidad_id
           where a.accion = 'invitacion_revocada' and i.codigo = current_setting('t.codigo')),
          1, 'RN-101: la revocación se audita');

-- RLS de invitaciones y membresías (02) -------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.invitaciones where evento_id in
           ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-c000-0000000000a1')),
          3, '02: el ORG lee las invitaciones de su evento y sus actividades');
select is((select count(*)::int from public.membresias_evento where evento_id in
           ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-c000-0000000000a1')),
          4, '02: el ORG lee todo el equipo de su evento');
select throws_ok($$ insert into public.membresias_evento (evento_id, usuario_id, rol)
                    values ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-a000-000000000005', 'personal_apoyo') $$,
  '42501', null, 'Regla 2: nadie inserta membresías directamente');
select throws_ok($$ delete from public.membresias_evento where usuario_id = '91000000-0000-4000-a000-000000000002' $$,
  '42501', null, 'Regla 2: el retiro va por retirar_miembro (se audita)');
select throws_ok($$ insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado)
                    values ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-a000-000000000001', 'DIRECTA234', 'personal_apoyo') $$,
  '42501', null, 'Las invitaciones se crean por crear_invitacion');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.invitaciones), 0, '02: STAFF no lee invitaciones');
select is((select count(*)::int from public.membresias_evento), 1, '02: STAFF solo lee su propia membresía');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000006","role":"authenticated"}', true);
select is((select count(*)::int from public.invitaciones where evento_id in
           ('91000000-0000-4000-c000-00000000000a', '91000000-0000-4000-c000-0000000000a1')),
          3, '02: el ADM lee las invitaciones');

-- asignar_responsable (RN-25, RN-26, I5, D50) -------------------------------------------
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select public.asignar_responsable('91000000-0000-4000-c000-0000000000a1', 'nadie@equipo.test') $$,
  'P0001', 'USUARIO_NO_EXISTE', 'I5: correo inexistente');
select throws_ok($$ select public.asignar_responsable('91000000-0000-4000-c000-00000000000a', 'designada@equipo.test') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-25: no se designa responsable de un agrupador');
select set_config('t.designada', public.asignar_responsable('91000000-0000-4000-c000-0000000000a1', ' Designada@Equipo.test ')::text, true);
select is(public.asignar_responsable('91000000-0000-4000-c000-0000000000a1', 'designada@equipo.test')::text,
          current_setting('t.designada'), 'Designar dos veces devuelve la misma membresía');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.asignar_responsable('91000000-0000-4000-c000-0000000000a1', 'c1@equipo.test') $$,
  'P0001', 'SIN_PERMISO', 'Quien no es ORG no designa');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.membresias_evento where evento_id = '91000000-0000-4000-c000-0000000000a1'),
          2, '02: RESP lee el equipo de su actividad');

reset role;
select is((select rol from public.membresias_evento where id = current_setting('t.designada')::uuid),
          'responsable_actividad', 'I5: correo válido crea la membresía de responsable en la actividad');
select is((select count(*)::int from public.notificaciones
           where perfil_id = '91000000-0000-4000-a000-000000000005' and tipo = 'responsable_designado'),
          1, 'D50: un aviso responsable_designado (no se repite al designar de nuevo)');
select is((select count(*)::int from public.auditoria
           where accion = 'colaborador_asignado' and entidad_id = current_setting('t.designada')::uuid),
          1, 'RN-101: la designación se audita una vez');

-- equipo_evento e invitaciones_evento (P17) ---------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.equipo_evento('91000000-0000-4000-c000-00000000000a')),
          5, 'P17: equipo del raíz y sus actividades (ORG, 2 apoyo, 2 responsables)');
select is((select correo::text from public.equipo_evento('91000000-0000-4000-c000-00000000000a')
           where membresia_id = current_setting('t.designada')::uuid),
          'designada@equipo.test', 'P17: el ORG ve nombre y correo de su equipo');
select is((select usos from public.invitaciones_evento('91000000-0000-4000-c000-00000000000a')
           where codigo = current_setting('t.codigo')),
          2, 'P17: usos contados por membresías (RN-22)');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select * from public.equipo_evento('91000000-0000-4000-c000-00000000000a') $$,
  'P0001', 'SIN_PERMISO', 'STAFF no lista el equipo');
select throws_ok($$ select * from public.invitaciones_evento('91000000-0000-4000-c000-00000000000a') $$,
  'P0001', 'SIN_PERMISO', 'STAFF no lista las invitaciones');

-- retirar_miembro (RN-27, I6, I7) -------------------------------------------------------
reset role;
insert into public.asistencias (evento_id, perfil_id, credencial_id, registrado_por, tipo_registro, motivo_excepcion,
                                escaneado_en, origen, id_cliente)
select '91000000-0000-4000-c000-00000000000a', c.perfil_id, c.id, '91000000-0000-4000-a000-000000000002',
       'excepcional', 'Prueba I6', now(), 'en_linea', gen_random_uuid()
from public.credenciales c where c.perfil_id = '91000000-0000-4000-a000-000000000005';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok(format($$ select public.retirar_miembro(%L) $$, current_setting('t.designada')),
  'P0001', 'SIN_PERMISO', 'Quien no es ORG no retira');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.retirar_miembro((select id from public.membresias_evento
                   where usuario_id = '91000000-0000-4000-a000-000000000002')) $$, 'RN-27: el ORG retira a un colaborador');
select throws_ok($$ select public.retirar_miembro((select id from public.membresias_evento
                    where evento_id = '91000000-0000-4000-c000-00000000000a' and rol = 'organizador_principal')) $$,
  'P0001', 'ULTIMO_ORGANIZADOR', 'I7: no se retira al único organizador');
select throws_ok($$ select public.retirar_miembro('91000000-0000-4000-d000-000000000005') $$,
  'P0001', 'EVENTO_SUSPENDIDO', 'RN-94: el equipo de un evento suspendido no cambia');
select throws_ok($$ select public.retirar_miembro(gen_random_uuid()) $$, 'P0001', 'SIN_PERMISO', 'Membresía inexistente');

select set_config('request.jwt.claims', '{"sub":"91000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select ok(not public.es_miembro('91000000-0000-4000-c000-00000000000a'), 'I6: el retirado pierde el acceso de inmediato');

reset role;
select is((select count(*)::int from public.asistencias where registrado_por = '91000000-0000-4000-a000-000000000002'),
          1, 'I6: las asistencias que registró se conservan');
select is((select count(*)::int from public.auditoria
           where accion = 'colaborador_retirado' and detalle ->> 'usuario_id' = '91000000-0000-4000-a000-000000000002'),
          1, 'RN-101: el retiro se audita');

-- Sin sesión ----------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.canjear_invitacion('ZZZZZZZZZZ') $$, '42501', null, 'ANON no canjea');

select * from finish();
rollback;
