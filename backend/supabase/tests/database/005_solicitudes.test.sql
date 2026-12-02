-- Paso 4: solicitudes y aprobación. S1–S8 (08), RN-10…15, RF02, RF24, RF26, RF03,
-- RLS de organizaciones / solicitudes_evento / revisiones_solicitud (02).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(61);

-- Estructura y privilegios -------------------------------------------------------------
select has_table('public', 'revisiones_solicitud', 'RN-15: existe revisiones_solicitud');
select has_column('public', 'solicitudes_evento', 'justificacion', 'RF02: la solicitud tiene justificación');
select ok(
  not exists (
    select 1
    from unnest(array['solicitudes_evento','revisiones_solicitud']) t,
         unnest(array['anon','authenticated']) r,
         unnest(array['INSERT','UPDATE','DELETE']) p
    where has_table_privilege(r, 'public.' || t, p)
  ), '⚙️: solicitudes y revisiones solo por RPC');
select ok(
  not has_table_privilege('authenticated', 'public.organizaciones', 'INSERT')
  and not has_table_privilege('authenticated', 'public.organizaciones', 'DELETE'),
  '⚙️: organizaciones se crean solo por crear_solicitud');
select ok(
  has_column_privilege('authenticated', 'public.organizaciones', 'sitio_web', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.organizaciones', 'nombre', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.organizaciones', 'creado_por', 'UPDATE'),
  'D-org: se editan tipo, correo y sitio web; nunca el nombre');
select ok(
  has_function_privilege('authenticated', 'public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.resolver_solicitud(uuid, text, text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.resolver_solicitud(uuid, text, text)', 'EXECUTE'),
  'RPC de solicitudes: authenticated sí, anon no');
select ok(not has_table_privilege('anon', 'public.organizaciones_disponibles', 'SELECT'),
  'anon no ve la lista de organizaciones');

-- Datos ---------------------------------------------------------------------------------
-- 01 ADM1 · 02 ADM2 · 03 PART solicitante · 04 PART otro (creó «Org Existente») · 05 suspendido
insert into auth.users (id, email) values
  ('50000000-0000-4000-a000-000000000001', 'adm1@prueba.test'),
  ('50000000-0000-4000-a000-000000000002', 'adm2@prueba.test'),
  ('50000000-0000-4000-a000-000000000003', 'sol@prueba.test'),
  ('50000000-0000-4000-a000-000000000004', 'otro@prueba.test'),
  ('50000000-0000-4000-a000-000000000005', 'susp@prueba.test');
update public.perfiles set rol_plataforma = 'administrador'
 where id in ('50000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000002');
update public.perfiles set suspendido_en = now(), motivo_suspension = 'Prueba'
 where id = '50000000-0000-4000-a000-000000000005';
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por) values
  ('50000000-0000-4000-b000-000000000001', 'Org Existente', 'universidad', 'e@prueba.test', '50000000-0000-4000-a000-000000000004');
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por, suspendido_en, motivo_suspension) values
  ('50000000-0000-4000-b000-000000000002', 'Org Suspendida', 'empresa', 's@prueba.test', '50000000-0000-4000-a000-000000000004', now(), 'Prueba');

create temp table ids (clave text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

-- Solicitante (PART) ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000003","role":"authenticated"}', true);

select is((select count(*)::int from public.organizaciones_disponibles where nombre like 'Org %'), 1,
          'Buscador: lista organizaciones activas, sin las suspendidas');

-- RF24: organización nueva en el mismo paso
insert into ids select 'sol1', public.crear_solicitud(
  p_nombre_evento => 'Congreso 1', p_tipo_evento => 'congreso', p_descripcion => 'Desc 1',
  p_justificacion => 'Just 1', p_fecha_inicio_estimada => '2026-12-10', p_fecha_fin_estimada => '2026-12-12',
  p_org_nombre => 'Org Nueva', p_org_tipo => 'institucion', p_org_correo => 'n@prueba.test',
  p_org_sitio_web => 'https://nueva.test');
select isnt((select id from ids where clave = 'sol1'), null, 'RN-13: crear_solicitud devuelve el id');

-- S8: fechas iguales funcionan; fin < inicio falla
insert into ids select 'sol2', public.crear_solicitud(
  p_nombre_evento => 'Taller 2', p_tipo_evento => 'taller', p_descripcion => 'Desc 2',
  p_justificacion => 'Just 2', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
  p_organizacion_id => '50000000-0000-4000-b000-000000000001');
select isnt((select id from ids where clave = 'sol2'), null, 'S8: fechas iguales funcionan (y con organización existente)');
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-19',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  '23514', null, 'S8: fin antes que inicio falla');
insert into ids select 'sol3', public.crear_solicitud(
  p_nombre_evento => 'Feria 3', p_tipo_evento => 'feria', p_descripcion => 'Desc 3',
  p_justificacion => 'Just 3', p_fecha_inicio_estimada => '2027-01-10', p_fecha_fin_estimada => '2027-01-11',
  p_organizacion_id => '50000000-0000-4000-b000-000000000001');

select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => '  ', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  '23514', null, 'RF02: la justificación es obligatoria');
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_org_nombre => '  org EXISTENTE ', p_org_tipo => 'empresa', p_org_correo => 'x@prueba.test') $$,
  'P0001', 'ORGANIZACION_EXISTE', 'BD-03: nombre de organización repetido → ORGANIZACION_EXISTE');
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000002') $$,
  'P0001', 'ORGANIZACION_SUSPENDIDA', 'RN-13: no se solicita a nombre de una organización suspendida');
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-13: falta la organización → DATOS_INCOMPLETOS');
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001', p_org_nombre => 'Otra') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-13: organización existente y nueva a la vez → DATOS_INCOMPLETOS');

select is((select count(*)::int from public.solicitudes_evento), 3, 'S4: el solicitante ve sus 3 solicitudes');
select is((select creado_por from public.organizaciones where nombre = 'Org Nueva'),
          '50000000-0000-4000-a000-000000000003'::uuid, 'RN-13: la organización nueva la crea el solicitante');
select is((select count(*)::int from public.organizaciones where nombre like 'Org %'), 2,
          '02: ve las organizaciones relacionadas (la suya y la de sus solicitudes)');
select throws_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol1'), 'aprobar') $$,
  'P0001', 'SIN_PERMISO', 'S4: un no administrador no resuelve');
select is((select count(*)::int from public.notificaciones), 0, 'El solicitante no recibe solicitud_nueva');

-- Suspendido --------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
select throws_ok(
  $$ select public.crear_solicitud(p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D',
       p_justificacion => 'J', p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  'P0001', 'CUENTA_SUSPENDIDA', 'RN-13/RN-95: el suspendido no solicita');

-- Otro PART -----------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.solicitudes_evento), 0, 'S4: no ve solicitudes ajenas');
select is((select count(*)::int from public.organizaciones where nombre like 'Org %'), 2,
          '02: ve las que creó, no la nueva del otro');

-- ADM1 --------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.solicitudes_evento where solicitante_id::text like '50000000%'), 3,
          'ADM ve todas las solicitudes');
select is((select count(*)::int from public.notificaciones where tipo = 'solicitud_nueva'), 3,
          'RN-70: cada ADM recibe solicitud_nueva por cada solicitud');

-- S2
select throws_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol1'), 'rechazar', '   ') $$,
  'P0001', 'OBSERVACIONES_REQUERIDAS', 'S2: rechazar sin observaciones');
select is((select estado from public.solicitudes_evento where id = (select id from ids where clave = 'sol1')),
          'pendiente', 'S2: el estado no cambia');

-- S1
insert into ids select 'ev1', public.resolver_solicitud((select id from ids where clave = 'sol1'), 'aprobar');
reset role;
select isnt((select id from ids where clave = 'ev1'), null, 'S1: aprobar devuelve evento_id');
select results_eq(
  $$ select estado, creado_por, organizacion_id, nombre, tipo, es_agrupador, lugar is null, evento_padre_id is null
       from public.eventos where id = (select id from ids where clave = 'ev1') $$,
  $$ values ('borrador'::varchar, '50000000-0000-4000-a000-000000000003'::uuid,
             (select id from public.organizaciones where nombre = 'Org Nueva'),
             'Congreso 1'::varchar, 'congreso'::varchar, false, true, true) $$,
  'S1/RN-12: raíz borrador del solicitante, en su organización, sin lugar');
select results_eq(
  $$ select inicia_en, termina_en from public.eventos where id = (select id from ids where clave = 'ev1') $$,
  $$ values ('2026-12-10 06:00Z'::timestamptz, '2026-12-13 06:00Z'::timestamptz) $$,
  'D-fechas: días completos en America/Merida');
select is(
  (select count(*)::int from public.membresias_evento
    where evento_id = (select id from ids where clave = 'ev1')
      and usuario_id = '50000000-0000-4000-a000-000000000003' and rol = 'organizador_principal'),
  1, 'S1: membresía organizador_principal');
select results_eq(
  $$ select estado, evento_id, revisado_por, revisado_en is not null
       from public.solicitudes_evento where id = (select id from ids where clave = 'sol1') $$,
  $$ values ('aprobada'::varchar, (select id from ids where clave = 'ev1'),
             '50000000-0000-4000-a000-000000000001'::uuid, true) $$,
  'S1/RN-11: solicitud aprobada, vinculada y con revisión');
select is(
  (select count(*)::int from public.notificaciones
    where perfil_id = '50000000-0000-4000-a000-000000000003' and tipo = 'solicitud_resuelta'
      and evento_id = (select id from ids where clave = 'ev1')),
  1, 'S1: notificación solicitud_resuelta al solicitante');
select is(
  (select count(*)::int from public.auditoria
    where accion = 'solicitud_aprobada' and entidad_id = (select id from ids where clave = 'sol1')
      and actor_id = '50000000-0000-4000-a000-000000000001'
      and evento_id = (select id from ids where clave = 'ev1')),
  1, 'U1/RN-101: aprobación auditada con actor y evento');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
-- S3
select throws_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol1'), 'rechazar', 'Tarde') $$,
  'P0001', 'SOLICITUD_YA_RESUELTA', 'S3: resolver dos veces');
select throws_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol3'), 'archivar') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'La decisión debe ser aprobar o rechazar');

-- Rechazo
select is(public.resolver_solicitud((select id from ids where clave = 'sol2'), 'rechazar', 'Falta detalle'),
          null, 'RN-12: rechazar devuelve evento_id nulo');
reset role;
select results_eq(
  $$ select estado, observaciones, evento_id is null from public.solicitudes_evento
      where id = (select id from ids where clave = 'sol2') $$,
  $$ values ('rechazada'::varchar, 'Falta detalle'::text, true) $$,
  'RN-12: rechazada con observaciones y sin evento');
select is(
  (select count(*)::int from public.auditoria where accion = 'solicitud_rechazada'
    and entidad_id = (select id from ids where clave = 'sol2')),
  1, 'RN-101: rechazo auditado');
select is(
  (select count(*)::int from public.notificaciones
    where perfil_id = '50000000-0000-4000-a000-000000000003' and tipo = 'solicitud_resuelta'),
  2, 'RN-70: el rechazo también notifica');

-- S5: ADM2 no resuelve su propia solicitud; ADM1 sí
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
insert into ids select 'sol4', public.crear_solicitud(
  p_nombre_evento => 'Propia', p_tipo_evento => 'otro', p_descripcion => 'D', p_justificacion => 'J',
  p_fecha_inicio_estimada => '2027-02-01', p_fecha_fin_estimada => '2027-02-01',
  p_organizacion_id => '50000000-0000-4000-b000-000000000001');
select throws_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol4'), 'aprobar') $$,
  'P0001', 'SIN_PERMISO', 'S5: un ADM no resuelve su propia solicitud');
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok($$ select public.resolver_solicitud((select id from ids where clave = 'sol4'), 'rechazar', 'No') $$,
  'S5: otro ADM sí la resuelve');
reset role;
select is(
  (select count(*)::int from public.notificaciones where tipo = 'solicitud_nueva'
    and perfil_id = '50000000-0000-4000-a000-000000000002'),
  3, 'RN-70: el ADM que solicita no se notifica a sí mismo');

-- Reenvío (S6, S7) ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select throws_ok(
  $$ select public.reenviar_solicitud(p_solicitud_id => (select id from ids where clave = 'sol2'),
       p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D', p_justificacion => 'J',
       p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  'P0001', 'SIN_PERMISO', 'S7: reenviar una ajena → SIN_PERMISO');
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ select public.reenviar_solicitud(p_solicitud_id => (select id from ids where clave = 'sol3'),
       p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D', p_justificacion => 'J',
       p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  'P0001', 'SOLICITUD_NO_REENVIABLE', 'S7: reenviar una pendiente');
select throws_ok(
  $$ select public.reenviar_solicitud(p_solicitud_id => (select id from ids where clave = 'sol1'),
       p_nombre_evento => 'X', p_tipo_evento => 'taller', p_descripcion => 'D', p_justificacion => 'J',
       p_fecha_inicio_estimada => '2026-12-20', p_fecha_fin_estimada => '2026-12-20',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  'P0001', 'SOLICITUD_NO_REENVIABLE', 'S7: reenviar una aprobada');
select lives_ok(
  $$ select public.reenviar_solicitud(p_solicitud_id => (select id from ids where clave = 'sol2'),
       p_nombre_evento => 'Taller 2 corregido', p_tipo_evento => 'taller', p_descripcion => 'Desc 2 con detalle',
       p_justificacion => 'Just 2b', p_fecha_inicio_estimada => '2026-12-21', p_fecha_fin_estimada => '2026-12-22',
       p_organizacion_id => '50000000-0000-4000-b000-000000000001') $$,
  'S6: reenviar una rechazada');
select results_eq(
  $$ select estado, nombre_evento, justificacion, fecha_inicio_estimada, revisado_por is null, revisado_en is null, observaciones is null
       from public.solicitudes_evento where id = (select id from ids where clave = 'sol2') $$,
  $$ values ('pendiente'::varchar, 'Taller 2 corregido'::varchar, 'Just 2b'::text, '2026-12-21'::date, true, true, true) $$,
  'S6/RN-15: vuelve a pendiente con los datos corregidos y la revisión limpia');
select results_eq(
  $$ select numero, observaciones, revisado_por, datos ->> 'nombre_evento', datos ->> 'justificacion'
       from public.revisiones_solicitud where solicitud_id = (select id from ids where clave = 'sol2') $$,
  $$ values (1::smallint, 'Falta detalle'::text, '50000000-0000-4000-a000-000000000001'::uuid, 'Taller 2'::text, 'Just 2'::text) $$,
  'S6/RN-15: 1 fila en revisiones_solicitud con lo enviado y la revisión');
select is((select count(*)::int from public.revisiones_solicitud), 1, '02: el solicitante ve sus revisiones');
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.revisiones_solicitud), 0, '02: nadie más ve revisiones ajenas');
reset role;
select is(
  (select count(*)::int from public.notificaciones where tipo = 'solicitud_nueva'
    and perfil_id = '50000000-0000-4000-a000-000000000001'),
  5, 'S6: el reenvío notifica a los ADM (4 solicitudes + 1 reenvío)');
select is(
  (select count(*)::int from public.auditoria where accion = 'solicitud_reenviada'
    and entidad_id = (select id from ids where clave = 'sol2')),
  1, 'RN-101: reenvío auditado');

-- Segundo rechazo y reenvío numera la revisión 2
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select public.resolver_solicitud((select id from ids where clave = 'sol2'), 'rechazar', 'Aún no');
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select public.reenviar_solicitud(p_solicitud_id => (select id from ids where clave = 'sol2'),
  p_nombre_evento => 'Taller 2 v3', p_tipo_evento => 'taller', p_descripcion => 'D3', p_justificacion => 'J3',
  p_fecha_inicio_estimada => '2026-12-21', p_fecha_fin_estimada => '2026-12-22',
  p_org_nombre => 'Org Tercera', p_org_tipo => 'independiente', p_org_correo => 't@prueba.test');
select is((select max(numero)::int from public.revisiones_solicitud), 2, 'RN-15: cada reenvío agrega una revisión numerada');
select is((select o.nombre from public.solicitudes_evento s join public.organizaciones o on o.id = s.organizacion_id
            where s.id = (select id from ids where clave = 'sol2')),
          'Org Tercera'::varchar, 'RN-15: el reenvío puede cambiar a una organización nueva');

-- El ORG nuevo ve su evento borrador y la auditoría de la aprobación (RN-102)
select is((select count(*)::int from public.eventos where id = (select id from ids where clave = 'ev1')), 1,
          'RN-12: el solicitante ve su evento borrador');
select is((select count(*)::int from public.auditoria where accion = 'solicitud_aprobada'), 1,
          'RN-102: el ORG ve la aprobación de su evento');

-- Edición de organizaciones: creador + ADM -------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
update public.organizaciones set sitio_web = 'https://intruso.test' where id = '50000000-0000-4000-b000-000000000001';
select throws_ok($$ update public.organizaciones set nombre = 'Renombrada' where nombre = 'Org Nueva' $$,
  '42501', null, 'D-org: el nombre no se edita');
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
update public.organizaciones set sitio_web = 'https://existente.test' where id = '50000000-0000-4000-b000-000000000001';
reset role;
select is((select sitio_web from public.organizaciones where id = '50000000-0000-4000-b000-000000000001'),
          'https://existente.test', 'D-org: solo quien la creó la edita');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"50000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
update public.organizaciones set correo_contacto = 'adm@prueba.test' where id = '50000000-0000-4000-b000-000000000001';
reset role;
select is((select correo_contacto from public.organizaciones where id = '50000000-0000-4000-b000-000000000001'),
          'adm@prueba.test', 'D-org: el ADM también la edita');

select * from finish();
rollback;
