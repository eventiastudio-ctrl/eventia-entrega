-- Paso 3: auditoría (RN-100…102, U1 base, U2, U3 base) y suspensiones (RN-93…95, 02 regla 7).
-- Las RPC que escriben en auditoria llegan en los pasos 4–12; aquí se prueba la infraestructura.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(37);

-- La bitácora es inmutable: en una BD local usada (pruebas manuales o E2E) ya puede tener
-- filas que nadie puede borrar. Se cuenta lo que había para no depender de una BD recién creada.
select set_config('prueba.auditoria_previa', (select count(*)::text from public.auditoria), true);

-- Estructura y privilegios ---------------------------------------------------------
select has_table('public', 'auditoria', 'RN-100: existe la tabla auditoria');
select ok(
  not exists (
    select 1
    from unnest(array['anon','authenticated']) r,
         unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p
    where has_table_privilege(r, 'public.auditoria', p)
  ), 'RN-100/U2: ningún cliente escribe en auditoria');
select ok(not has_table_privilege('anon', 'public.auditoria', 'SELECT'), 'RN-102: anon no lee auditoria');
select ok(
  not has_function_privilege('authenticated', 'public.registrar_auditoria(text, text, uuid, uuid, jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.registrar_auditoria(text, text, uuid, uuid, jsonb)', 'EXECUTE'),
  'RN-100: registrar_auditoria es interna (solo la llaman las RPC)');
select ok(
  not has_function_privilege('authenticated', 'public.exigir_usuario_activo()', 'EXECUTE'),
  'RN-95: exigir_usuario_activo es interna');
select ok(
  not exists (
    select 1
    from unnest(array['suspendido_en','suspendido_por','motivo_suspension']) c,
         unnest(array['public.perfiles','public.eventos','public.organizaciones']) t
    where has_column_privilege('authenticated', t, c, 'UPDATE')
       or has_column_privilege('authenticated', t, c, 'INSERT')
  ), '02: columnas de suspensión solo por RPC del ADM (⚙️)');

-- Datos -----------------------------------------------------------------------------
-- a1 ORG del raíz 1 · a2 PART · a3 ADM · a4 ORG del raíz 2 · a5 PART suspendido
insert into auth.users (id, email) values
  ('40000000-0000-4000-a000-000000000001', 'org1@prueba.test'),
  ('40000000-0000-4000-a000-000000000002', 'part@prueba.test'),
  ('40000000-0000-4000-a000-000000000003', 'adm@prueba.test'),
  ('40000000-0000-4000-a000-000000000004', 'org2@prueba.test'),
  ('40000000-0000-4000-a000-000000000005', 'susp@prueba.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '40000000-0000-4000-a000-000000000003';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por) values
  ('40000000-0000-4000-b000-000000000001', 'Org 1', 'universidad', 'o1@prueba.test', '40000000-0000-4000-a000-000000000001'),
  ('40000000-0000-4000-b000-000000000002', 'Org 2', 'empresa',     'o2@prueba.test', '40000000-0000-4000-a000-000000000004');

-- c1 raíz agrupador (org 1) con actividad c2 · c3 raíz de org 2 · c4 raíz independiente (org 1)
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, inicia_en, termina_en, es_agrupador, estado) values
  ('40000000-0000-4000-c000-000000000001', '40000000-0000-4000-b000-000000000001', '40000000-0000-4000-a000-000000000001',
   'feria', 'Raíz 1', '2026-12-10 00:00Z', '2026-12-15 00:00Z', true, 'publicado'),
  ('40000000-0000-4000-c000-000000000003', '40000000-0000-4000-b000-000000000002', '40000000-0000-4000-a000-000000000004',
   'conferencia', 'Raíz 2', '2026-12-10 10:00Z', '2026-12-10 12:00Z', false, 'publicado'),
  ('40000000-0000-4000-c000-000000000004', '40000000-0000-4000-b000-000000000001', '40000000-0000-4000-a000-000000000001',
   'conferencia', 'Raíz 4', '2026-12-10 10:00Z', '2026-12-10 12:00Z', false, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en, estado) values
  ('40000000-0000-4000-c000-000000000002', '40000000-0000-4000-b000-000000000001', '40000000-0000-4000-c000-000000000001',
   '40000000-0000-4000-a000-000000000001', 'taller', 'Actividad 1', '2026-12-11 10:00Z', '2026-12-11 12:00Z', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('40000000-0000-4000-c000-000000000001', '40000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('40000000-0000-4000-c000-000000000003', '40000000-0000-4000-a000-000000000004', 'organizador_principal');

-- Suspensiones: coherencia de columnas (RN-93) ---------------------------------------------
select throws_ok(
  $$ update public.eventos set suspendido_en = now() where id = '40000000-0000-4000-c000-000000000004' $$,
  '23514', null, 'RN-93: suspender sin motivo viola el CHECK');
select throws_ok(
  $$ update public.eventos set suspendido_en = now(), motivo_suspension = '   '
     where id = '40000000-0000-4000-c000-000000000004' $$,
  '23514', null, 'RN-93: el motivo no puede ir en blanco');
select throws_ok(
  $$ update public.perfiles set motivo_suspension = 'x' where id = '40000000-0000-4000-a000-000000000002' $$,
  '23514', null, 'RN-93: motivo sin fecha de suspensión viola el CHECK');

-- esta_suspendido_evento (RN-94: evento, su raíz o su organización) -------------------------
select ok(not public.esta_suspendido_evento('40000000-0000-4000-c000-000000000002'), 'RN-94: actividad normal no está suspendida');

update public.eventos set suspendido_en = now(), suspendido_por = '40000000-0000-4000-a000-000000000003',
       motivo_suspension = 'Prueba' where id = '40000000-0000-4000-c000-000000000001';
select ok(public.esta_suspendido_evento('40000000-0000-4000-c000-000000000001'), 'RN-94: raíz suspendido');
select ok(public.esta_suspendido_evento('40000000-0000-4000-c000-000000000002'), 'RN-94: la actividad hereda la suspensión del raíz');
select ok(not public.esta_suspendido_evento('40000000-0000-4000-c000-000000000004'), 'RN-94: otro raíz de la misma org no se afecta');
select ok(public.esta_suspendido_evento('00000000-0000-4000-c000-00000000dead') is false, 'RN-94: evento inexistente → false');

update public.eventos set suspendido_en = null, suspendido_por = null, motivo_suspension = null
 where id = '40000000-0000-4000-c000-000000000001';
select is((select estado from public.eventos where id = '40000000-0000-4000-c000-000000000001'),
          'publicado', 'RN-93: suspender no toca el estado del ciclo de vida');
update public.organizaciones set suspendido_en = now(), motivo_suspension = 'Prueba'
 where id = '40000000-0000-4000-b000-000000000002';
select ok(public.esta_suspendido_evento('40000000-0000-4000-c000-000000000003'), 'RN-94: evento de organización suspendida');
select ok(not public.esta_suspendido_evento('40000000-0000-4000-c000-000000000001'), 'RN-93: reactivar quita la suspensión');

-- Usuario suspendido (RN-95) ---------------------------------------------------------------
update public.perfiles set suspendido_en = now(), suspendido_por = '40000000-0000-4000-a000-000000000003',
       motivo_suspension = 'Prueba' where id = '40000000-0000-4000-a000-000000000005';

select set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.exigir_usuario_activo() $$, 'P0001', 'NO_AUTENTICADO', 'RN-95: sin sesión → NO_AUTENTICADO');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
select throws_ok($$ select public.exigir_usuario_activo() $$, 'P0001', 'CUENTA_SUSPENDIDA', 'RN-95: usuario suspendido → CUENTA_SUSPENDIDA');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is(public.exigir_usuario_activo(), '40000000-0000-4000-a000-000000000002'::uuid, 'RN-95: usuario activo → su id');

-- 02 regla 7: el suspendido lee sus datos pero no escribe directo
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000005","role":"authenticated"}', true);
select is((select count(*)::int from public.perfiles), 1, 'RN-95: el suspendido ve su perfil');
update public.perfiles set nombre_completo = 'Cambiado' where id = '40000000-0000-4000-a000-000000000005';
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
update public.perfiles set nombre_completo = 'Activo cambiado' where id = '40000000-0000-4000-a000-000000000002';
reset role;
select isnt((select nombre_completo from public.perfiles where id = '40000000-0000-4000-a000-000000000005'),
            'Cambiado', '02 regla 7: el suspendido no edita su perfil');
select is((select nombre_completo from public.perfiles where id = '40000000-0000-4000-a000-000000000002'),
          'Activo cambiado', '02 regla 7: el activo sí edita su perfil');

-- registrar_auditoria (U1 base) ----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ select public.registrar_auditoria('evento_estado_cambiado', 'evento', '40000000-0000-4000-c000-000000000001',
                                       '40000000-0000-4000-c000-000000000001', '{"de":"borrador","a":"publicado"}') $$,
  'U1: registrar_auditoria inserta');
select is(
  (select count(*)::int from public.auditoria
    where actor_id = '40000000-0000-4000-a000-000000000001' and accion = 'evento_estado_cambiado'
      and creado_en is not null and detalle ->> 'a' = 'publicado'),
  1, 'U1: exactamente 1 fila con actor, fecha y detalle');
select public.registrar_auditoria('colaborador_asignado', 'membresia', null, '40000000-0000-4000-c000-000000000002');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select public.registrar_auditoria('evento_configurado', 'evento', '40000000-0000-4000-c000-000000000003',
                                  '40000000-0000-4000-c000-000000000003');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select public.registrar_auditoria('suspension', 'usuario', '40000000-0000-4000-a000-000000000005', null, '{"motivo":"Prueba"}');
select throws_ok(
  $$ select public.registrar_auditoria('accion_inventada', 'evento', null, null) $$,
  '23514', null, 'RN-101: la acción debe ser del catálogo');

-- Lectura (RN-102 / U3 base) ---------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.auditoria), current_setting('prueba.auditoria_previa')::int + 4,
  'RN-102: ADM ve toda la bitácora (lo previo + las 4 de esta prueba)');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.auditoria), 2, 'RN-102: ORG ve su raíz y sus actividades');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.auditoria), 1, 'RN-102: ORG de otro evento ve solo lo suyo');
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.auditoria), 0, 'RN-102: PART no ve la bitácora');

-- Inmutabilidad (U2) ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select throws_ok($$ update public.auditoria set detalle = '{}' $$, '42501', null, 'U2: ADM no puede UPDATE');
select throws_ok($$ delete from public.auditoria $$, '42501', null, 'U2: ADM no puede DELETE');
reset role;
-- Ni siquiera el dueño de la tabla (service_role/postgres) puede alterarla.
select throws_ok($$ update public.auditoria set detalle = '{}' $$, 'P0001', 'AUDITORIA_INMUTABLE', 'U2: el dueño no puede UPDATE');
select throws_ok($$ delete from public.auditoria $$, 'P0001', 'AUDITORIA_INMUTABLE', 'U2: el dueño no puede DELETE');
select throws_ok($$ truncate public.auditoria $$, 'P0001', 'AUDITORIA_INMUTABLE', 'U2: el dueño no puede TRUNCATE');

-- ON DELETE SET NULL (BD-11) sigue funcionando: la fila se conserva sin la referencia.
delete from public.eventos where id = '40000000-0000-4000-c000-000000000003';
select is((select count(*)::int from public.auditoria where accion = 'evento_configurado' and evento_id is null),
          1, 'BD-11: borrar el evento deja la fila con evento_id nulo');
delete from public.organizaciones where id = '40000000-0000-4000-b000-000000000002';
delete from auth.users where id = '40000000-0000-4000-a000-000000000004';
select is((select count(*)::int from public.auditoria where accion = 'evento_configurado' and actor_id is null),
          1, 'BD-11: borrar la cuenta deja la fila con actor_id nulo');

select * from finish();
rollback;
