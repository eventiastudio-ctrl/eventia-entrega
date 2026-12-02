-- Paso 12: administración (RF18, RF32, RF33). U2–U5 de 08:
-- suspender y reactivar (RN-93…95), vista bitacora (RN-100…102) y lecturas del ADM (RN-91).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(48);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG de R (agrupador con A1) · a2 STAFF de R · a4 ORG de Q (otra organización)
-- a6 ADM · a7 segundo ADM · p1 participante
insert into auth.users (id, email) values
  ('97000000-0000-4000-a000-000000000001', 'org@adm.test'),
  ('97000000-0000-4000-a000-000000000002', 'staff@adm.test'),
  ('97000000-0000-4000-a000-000000000004', 'orgq@adm.test'),
  ('97000000-0000-4000-a000-000000000006', 'adm@adm.test'),
  ('97000000-0000-4000-a000-000000000007', 'adm2@adm.test'),
  ('97000000-0000-4000-a000-000000000011', 'p1@adm.test');
update public.perfiles set rol_plataforma = 'administrador'
where id in ('97000000-0000-4000-a000-000000000006', '97000000-0000-4000-a000-000000000007');
update public.perfiles set nombre_completo = 'Olga Org' where id = '97000000-0000-4000-a000-000000000001';
update public.perfiles set nombre_completo = 'Pía Uno', telefono = '9990001111' where id = '97000000-0000-4000-a000-000000000011';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por) values
  ('97000000-0000-4000-b000-000000000001', 'Org adm uno', 'universidad', 'o1@adm.test', '97000000-0000-4000-a000-000000000001'),
  ('97000000-0000-4000-b000-000000000002', 'Org adm dos', 'universidad', 'o2@adm.test', '97000000-0000-4000-a000-000000000004');

insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, estado)
values
  ('97000000-0000-4000-c000-0000000000a0', '97000000-0000-4000-b000-000000000001', '97000000-0000-4000-a000-000000000001',
   'semana_cultural', 'Semana R', 'Campus', now() + interval '1 day', now() + interval '5 days', true, true, 'publicado'),
  ('97000000-0000-4000-c000-000000000070', '97000000-0000-4000-b000-000000000002', '97000000-0000-4000-a000-000000000004',
   'taller', 'Taller Q', 'Aula', now() + interval '1 day', now() + interval '2 days', false, true, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values ('97000000-0000-4000-c000-0000000000a1', '97000000-0000-4000-b000-000000000001', '97000000-0000-4000-c000-0000000000a0',
        '97000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Aula 1', now() + interval '2 days', now() + interval '2 days 2 hours', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('97000000-0000-4000-c000-0000000000a0', '97000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('97000000-0000-4000-c000-0000000000a0', '97000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('97000000-0000-4000-c000-000000000070', '97000000-0000-4000-a000-000000000004', 'organizador_principal');

-- Bitácora previa (como la dejan las RPC): una en R, una en A1 (registro manual de p1),
-- una en Q y una sin evento (credencial).
insert into public.auditoria (actor_id, accion, entidad, entidad_id, evento_id, detalle) values
  ('97000000-0000-4000-a000-000000000001', 'evento_configurado', 'evento', '97000000-0000-4000-c000-0000000000a0',
   '97000000-0000-4000-c000-0000000000a0', '{}'),
  ('97000000-0000-4000-a000-000000000002', 'registro_manual', 'asistencia', gen_random_uuid(),
   '97000000-0000-4000-c000-0000000000a1', '{"perfil_id": "97000000-0000-4000-a000-000000000011"}'),
  ('97000000-0000-4000-a000-000000000004', 'evento_configurado', 'evento', '97000000-0000-4000-c000-000000000070',
   '97000000-0000-4000-c000-000000000070', '{}'),
  ('97000000-0000-4000-a000-000000000011', 'credencial_regenerada', 'credencial', gen_random_uuid(), null, '{}');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_uid), true);
$$;
-- Filas de la bitácora de esta prueba (otras pruebas o el seed pueden dejar más).
create function pg_temp.mias() returns setof public.bitacora language sql as $$
  select * from public.bitacora where actor_id::text like '97000000-%' or entidad_id::text like '97000000-%';
$$;
set local role authenticated;

-- U4 · suspender y reactivar un evento --------------------------------------------------
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select throws_ok($$ select public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', '   ') $$,
  'P0001', 'MOTIVO_REQUERIDO', 'U4: suspender sin motivo');
select throws_ok($$ select public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', null) $$,
  'P0001', 'MOTIVO_REQUERIDO', 'U4: motivo nulo');
select is(public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', ' Queja de seguridad '), true,
  'RN-93: el ADM suspende un evento');
select results_eq(
  $$ select estado::text, motivo_suspension, suspendido_por::text, suspendido_en is not null
     from public.eventos where id = '97000000-0000-4000-c000-0000000000a0' $$,
  $$ values ('publicado', 'Queja de seguridad', '97000000-0000-4000-a000-000000000006', true) $$,
  'RN-93: columnas de suspensión con motivo recortado; el estado no cambia');
select pg_temp.como('97000000-0000-4000-a000-000000000011');
select throws_ok($$ select public.inscribirse('97000000-0000-4000-c000-0000000000a1') $$, 'P0001', 'EVENTO_SUSPENDIDO',
  'RN-94: la actividad hereda la suspensión (N9)');
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select is((select count(*)::int from public.eventos_publicos where id in
           ('97000000-0000-4000-c000-0000000000a0', '97000000-0000-4000-c000-0000000000a1')), 0,
  'RN-94: el evento y su actividad salen del catálogo');
select results_eq(
  $$ select accion::text, entidad::text, evento_id::text, detalle->>'motivo' from public.auditoria
     where entidad_id = '97000000-0000-4000-c000-0000000000a0' and accion = 'suspension' $$,
  $$ values ('suspension', 'evento', '97000000-0000-4000-c000-0000000000a0', 'Queja de seguridad') $$,
  'U1: suspender deja una fila con el motivo, visible para el ORG del evento');
select is(public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', 'Otra vez'), false,
  'Suspender lo ya suspendido no cambia nada');
select is((select motivo_suspension from public.eventos where id = '97000000-0000-4000-c000-0000000000a0'),
  'Queja de seguridad', 'y conserva el motivo original');
select is((select count(*)::int from public.auditoria where entidad_id = '97000000-0000-4000-c000-0000000000a0'
           and accion = 'suspension'), 1, 'ni repite la auditoría');
select is(public.reactivar('evento', '97000000-0000-4000-c000-0000000000a0'), true, 'RN-93: el ADM reactiva');
select results_eq(
  $$ select estado::text, motivo_suspension, suspendido_por, suspendido_en from public.eventos
     where id = '97000000-0000-4000-c000-0000000000a0' $$,
  $$ values ('publicado', null::text, null::uuid, null::timestamptz) $$,
  'U4: reactivar limpia la marca y el evento sigue en su estado');
select is((select count(*)::int from public.eventos_publicos where id = '97000000-0000-4000-c000-0000000000a0'), 1,
  'U4: vuelve al catálogo');
select is((select detalle->>'motivo_anterior' from public.auditoria
           where entidad_id = '97000000-0000-4000-c000-0000000000a0' and accion = 'reactivacion'),
  'Queja de seguridad', 'U1: reactivar se audita con el motivo que tenía');
select is(public.reactivar('evento', '97000000-0000-4000-c000-0000000000a0'), false,
  'Reactivar algo no suspendido no cambia nada');

-- U5 · organización -----------------------------------------------------------------------
select is(public.suspender('organizacion', '97000000-0000-4000-b000-000000000002', 'Documentación falsa'), true,
  'RN-93: el ADM suspende una organización');
select is((select count(*)::int from public.eventos_publicos where id = '97000000-0000-4000-c000-000000000070'), 0,
  'U5: un evento de una organización suspendida no aparece en el catálogo');
select ok((select evento_id is null from public.auditoria
           where entidad_id = '97000000-0000-4000-b000-000000000002' and accion = 'suspension'),
  'La suspensión de una organización no pertenece a un evento (solo la ve el ADM)');
select is(public.reactivar('organizacion', '97000000-0000-4000-b000-000000000002'), true, 'y se reactiva');

-- RN-95 · usuario -------------------------------------------------------------------------
select is(public.suspender('usuario', '97000000-0000-4000-a000-000000000011', 'Suplantación'), true,
  'RN-93: el ADM suspende un usuario');
select pg_temp.como('97000000-0000-4000-a000-000000000011');
select throws_ok($$ select public.marcar_notificacion_leida() $$, 'P0001', 'CUENTA_SUSPENDIDA',
  'RN-95: el usuario suspendido ya no escribe');
select is((select nombre_completo from public.perfiles where id = '97000000-0000-4000-a000-000000000011'), 'Pía Uno',
  'RN-95: pero ve sus datos');
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select is(public.reactivar('usuario', '97000000-0000-4000-a000-000000000011'), true, 'el ADM lo reactiva');
select pg_temp.como('97000000-0000-4000-a000-000000000011');
select lives_ok($$ select public.marcar_notificacion_leida() $$, 'y vuelve a escribir');

-- Validaciones y permisos -----------------------------------------------------------------
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select throws_ok($$ select public.suspender('usuario', '97000000-0000-4000-a000-000000000006', 'Prueba') $$,
  'P0001', 'SIN_PERMISO', 'Un ADM no se suspende a sí mismo');
select is(public.suspender('usuario', '97000000-0000-4000-a000-000000000007', 'Cuenta comprometida'), true,
  'pero sí puede suspender a otro ADM');
select throws_ok($$ select public.suspender('perfil', '97000000-0000-4000-a000-000000000011', 'X') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Entidad fuera del catálogo');
select throws_ok($$ select public.suspender('evento', '97000000-0000-4000-c000-000000000099', 'X') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Evento inexistente');
select throws_ok($$ select public.reactivar('organizacion', '97000000-0000-4000-b000-000000000099') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Reactivar algo inexistente');
select pg_temp.como('97000000-0000-4000-a000-000000000007');
select throws_ok($$ select public.reactivar('usuario', '97000000-0000-4000-a000-000000000007') $$,
  'P0001', 'CUENTA_SUSPENDIDA', 'Un ADM suspendido no administra');
select pg_temp.como('97000000-0000-4000-a000-000000000001');
select throws_ok($$ select public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', 'X') $$,
  'P0001', 'SIN_PERMISO', 'El ORG no suspende ni su propio evento');
select throws_ok($$ update public.eventos set suspendido_en = null, motivo_suspension = null
                   where id = '97000000-0000-4000-c000-0000000000a0' $$,
  '42501', null, 'RN-93: las columnas de suspensión no se escriben directo');

-- U3 · bitácora ---------------------------------------------------------------------------
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select is((select count(*)::int from pg_temp.mias()), 11, 'U3: el ADM ve toda la bitácora');
select is((select count(*)::int from pg_temp.mias() where evento_id is null), 6,
  'U3: incluidas las filas sin evento (credenciales, organizaciones, usuarios)');
select pg_temp.como('97000000-0000-4000-a000-000000000001');
select is((select count(*)::int from pg_temp.mias()), 4,
  'U3: el ORG ve su raíz y sus actividades (configuración, registro manual, suspensión y reactivación)');
select is((select count(*)::int from pg_temp.mias() where raiz_id <> '97000000-0000-4000-c000-0000000000a0'), 0,
  'U3: todas con su raíz');
select results_eq(
  $$ select actor_nombre::text, evento_nombre::text, raiz_nombre::text, afectado_nombre::text
     from pg_temp.mias() where accion = 'registro_manual' $$,
  $$ values ('staff', 'A1', 'Semana R', 'Pía Uno') $$,
  'U3: con nombre del actor, del evento, de su raíz y de la persona afectada');
select is((select count(*)::int from pg_temp.mias() where actor_correo is not null), 2,
  'U3: con correo del actor cuando es del equipo');
select results_eq(
  $$ select distinct actor_nombre::text, actor_correo::text from pg_temp.mias() where accion in ('suspension', 'reactivacion') $$,
  $$ values ('Administración de Eventia', null::text) $$,
  'U3: al ORG el administrador le aparece como «Administración de Eventia», sin nombre ni correo');
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select is((select actor_correo::text from pg_temp.mias() where accion = 'suspension' limit 1), 'adm@adm.test',
  'U3: el ADM sí ve quién fue');
select pg_temp.como('97000000-0000-4000-a000-000000000001');
select pg_temp.como('97000000-0000-4000-a000-000000000004');
select is((select count(*)::int from pg_temp.mias()), 1, 'U3: el ORG de otro evento solo ve el suyo');
select pg_temp.como('97000000-0000-4000-a000-000000000002');
select is((select count(*)::int from pg_temp.mias()), 0, 'U3: el STAFF no ve la bitácora');
select pg_temp.como('97000000-0000-4000-a000-000000000011');
select is((select count(*)::int from pg_temp.mias()), 0, 'U3: un participante tampoco');

-- U2 · inmutable --------------------------------------------------------------------------
select pg_temp.como('97000000-0000-4000-a000-000000000006');
select throws_ok($$ update public.auditoria set detalle = '{}' where actor_id = '97000000-0000-4000-a000-000000000001' $$,
  '42501', null, 'U2: ni el ADM edita la bitácora');
select throws_ok($$ delete from public.auditoria where actor_id = '97000000-0000-4000-a000-000000000001' $$,
  '42501', null, 'U2: ni la borra');

-- RN-91 · el ADM lee organizaciones, eventos y usuarios -------------------------------------
select is((select count(*)::int from public.organizaciones where id::text like '97000000-%'), 2,
  'RN-91: el ADM ve las organizaciones');
select is((select count(*)::int from public.eventos where id::text like '97000000-%'), 3, 'y los eventos');

reset role;
set local role anon;
select throws_ok($$ select public.suspender('evento', '97000000-0000-4000-c000-0000000000a0', 'X') $$, '42501', null,
  'Sin sesión no se suspende');

select * from finish();
rollback;
