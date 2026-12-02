-- Paso 9: modo sin conexión y conflictos (RF23, RF12, RF30; RN-57, RN-59; 06; D20, D56).
-- snapshot_actividad, sincronizar_asistencias, resolver_conflicto_asistencia, RLS y vista de
-- conflictos_asistencia. O3–O9 de 08 (O1, O2, O6, O10–O12 son del cliente).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(51);

-- a1 ORG de R · a2 STAFF de R · a4 ORG de Q (otro) · p1..p6 participantes
insert into auth.users (id, email) values
  ('95000000-0000-4000-a000-000000000001', 'org@off.test'),
  ('95000000-0000-4000-a000-000000000002', 'staff@off.test'),
  ('95000000-0000-4000-a000-000000000004', 'orgq@off.test'),
  ('95000000-0000-4000-a000-000000000011', 'p1@off.test'),
  ('95000000-0000-4000-a000-000000000012', 'p2@off.test'),
  ('95000000-0000-4000-a000-000000000013', 'p3@off.test'),
  ('95000000-0000-4000-a000-000000000014', 'p4@off.test'),
  ('95000000-0000-4000-a000-000000000015', 'p5@off.test'),
  ('95000000-0000-4000-a000-000000000016', 'p6@off.test');
update public.perfiles set nombre_completo = 'Pedro Uno', telefono = '9990001111' where id = '95000000-0000-4000-a000-000000000011';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('95000000-0000-4000-b000-000000000001', 'Org prueba offline', 'universidad', 'o@off.test',
        '95000000-0000-4000-a000-000000000001');

-- R agrupador (permite excepcional) · N entrada libre · C cancelado · Q de otro ORG
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Aula', now() - interval '1 day', now() + interval '1 day', true, true, true, 'publicado'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'feria', 'N', 'Patio', now() - interval '1 hour', now() + interval '3 hours', false, false, false, 'publicado'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'C', 'Aula', now() - interval '1 hour', now() + interval '3 hours', false, true, false, 'publicado'),
  ('95000000-0000-4000-c000-0000000000d0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000004',
   'taller', 'Q', 'Aula', now() - interval '1 hour', now() + interval '3 hours', false, true, false, 'publicado');
-- A1 en curso, aforo 3
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo, estado)
values ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-c000-0000000000a0',
        '95000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Aula 1', now() - interval '1 hour', now() + interval '2 hours', 3, 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('95000000-0000-4000-c000-0000000000d0', '95000000-0000-4000-a000-000000000004', 'organizador_principal');
insert into public.inscripciones (evento_id, perfil_id) values
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000012'),
  ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000013'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-a000-000000000011');

create function pg_temp.cod(p uuid) returns text language sql as $$ select codigo from public.credenciales where perfil_id = p $$;
-- Un elemento de la cola local (06)
create function pg_temp.item(p_id text, p_evento text, p_codigo text, p_en timestamptz default now(),
                             p_tipo text default 'inscrito', p_motivo text default null, p_perfil text default null,
                             p_metodo text default 'qr')
returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('id_cliente', p_id, 'evento_id', p_evento, 'codigo', p_codigo,
    'perfil_id', p_perfil, 'tipo', p_tipo, 'motivo', p_motivo, 'metodo', p_metodo, 'escaneado_en', p_en));
$$;
-- Resultado de un elemento: resultado o resultado:motivo
create function pg_temp.res(r jsonb, p_id text) returns text language sql as $$
  select x ->> 'resultado' || coalesce(':' || (x ->> 'motivo'), '') from jsonb_array_elements(r) x where x ->> 'id_cliente' = p_id;
$$;

select set_config('t.p1', pg_temp.cod('95000000-0000-4000-a000-000000000011'), true);
select set_config('t.p2', pg_temp.cod('95000000-0000-4000-a000-000000000012'), true);
select set_config('t.p3', pg_temp.cod('95000000-0000-4000-a000-000000000013'), true);
select set_config('t.p4', pg_temp.cod('95000000-0000-4000-a000-000000000014'), true);
select set_config('t.p5', pg_temp.cod('95000000-0000-4000-a000-000000000015'), true);
select set_config('t.p6', pg_temp.cod('95000000-0000-4000-a000-000000000016'), true);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000002","role":"authenticated"}', true);

-- Precarga (RF23, RNF16) ---------------------------------------------------------------
select set_config('t.snap', public.snapshot_actividad('95000000-0000-4000-c000-0000000000a1')::text, true);
select is(jsonb_array_length(current_setting('t.snap')::jsonb -> 'filas'), 3, 'Precarga: los 3 inscritos de A1');
select ok(exists (select 1 from jsonb_array_elements(current_setting('t.snap')::jsonb -> 'filas') f
                  where f ->> 'codigo' = current_setting('t.p1') and f ->> 'nombre' = 'Pedro Uno'
                    and f ->> 'correo' = 'p1@off.test' and (f ->> 'inscrito')::boolean and not (f ->> 'ya_asistio')::boolean),
          'Precarga: código, nombre, correo, inscrito y ya_asistio');
select ok(not (current_setting('t.snap') ~ '9990001111'), 'RNF16: nunca el teléfono');
select results_eq(
  $$ select (s -> 'evento' ->> 'aforo_maximo')::int, (s -> 'evento' ->> 'permite_excepcional')::boolean,
            (s -> 'evento' ->> 'inscritos_confirmados')::int, s -> 'evento' ->> 'expira_en' is not null
     from (select current_setting('t.snap')::jsonb s) x $$,
  $$ values (3, true, 3, true) $$, 'Precarga: aforo, permite excepcional (del raíz), confirmados y vencimiento');
select throws_ok($$ select public.snapshot_actividad('95000000-0000-4000-c000-0000000000d0') $$,
  'P0001', 'SIN_PERMISO', 'Precarga: solo del personal del evento (RN-51)');

-- O3: sincroniza con origen sin_conexion y la hora original ------------------------------
select set_config('t.r', public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000001', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p1'), now() - interval '20 minutes')
))::text, true);
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000001'), 'OK', 'O3: elemento válido → OK');
reset role;
select results_eq(
  $$ select origen::text, escaneado_en = now() - interval '20 minutes', tipo_registro::text from public.asistencias
     where id_cliente = '95000000-0000-4000-f000-000000000001' $$,
  $$ values ('sin_conexion', true, 'inscrito') $$, 'O3: origen sin_conexion y escaneado_en del dispositivo (RN-57)');
set local role authenticated;

-- Idempotencia (O6) --------------------------------------------------------------------
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000001', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p1'), now() - interval '20 minutes')
)), '95000000-0000-4000-f000-000000000001'), 'DUPLICADO', 'O6: reenviar el mismo id_cliente → DUPLICADO');

-- O4: otro dispositivo, misma persona ---------------------------------------------------
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000002', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p1'), now() - interval '25 minutes')
)), '95000000-0000-4000-f000-000000000002'), 'CONFLICTO:YA_REGISTRADO', 'O4: segundo dispositivo → CONFLICTO (YA_REGISTRADO)');
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000002', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p1'), now() - interval '25 minutes')
)), '95000000-0000-4000-f000-000000000002'), 'CONFLICTO:YA_REGISTRADO', 'Reenviar uno que quedó en revisión repite CONFLICTO (no se pierde «en revisión»)');

-- O5 y demás conflictos -----------------------------------------------------------------
reset role;
update public.credenciales set estado = 'revocada', revocada_en = now(), motivo_revocacion = 'x'
 where perfil_id = '95000000-0000-4000-a000-000000000013';
update public.inscripciones set estado = 'cancelada', cancelada_en = now()
 where perfil_id = '95000000-0000-4000-a000-000000000012' and evento_id = '95000000-0000-4000-c000-0000000000a1';
update public.eventos set estado = 'cancelado' where id = '95000000-0000-4000-c000-0000000000c0';
set local role authenticated;

select set_config('t.r', public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000003', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p3')),
  pg_temp.item('95000000-0000-4000-f000-000000000004', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p2')),
  pg_temp.item('95000000-0000-4000-f000-000000000005', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p6'), now() + interval '1 hour'),
  pg_temp.item('95000000-0000-4000-f000-000000000006', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p6'), now() - interval '5 hours'),
  pg_temp.item('95000000-0000-4000-f000-000000000007', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p4'), now(), 'excepcional', 'Ponente'),
  pg_temp.item('95000000-0000-4000-f000-000000000008', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p5'), now(), 'excepcional', 'Invitada'),
  pg_temp.item('95000000-0000-4000-f000-000000000009', '95000000-0000-4000-c000-0000000000a1', repeat('Z', 43)),
  pg_temp.item('95000000-0000-4000-f000-000000000010', '95000000-0000-4000-c000-0000000000c0', current_setting('t.p1')),
  pg_temp.item('95000000-0000-4000-f000-000000000011', '95000000-0000-4000-c000-0000000000d0', current_setting('t.p1'))
))::text, true);
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000003'), 'CONFLICTO:CREDENCIAL_REVOCADA', 'O5: credencial revocada después de la precarga');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000004'), 'CONFLICTO:INSCRIPCION_CANCELADA', 'Inscripción cancelada después de la precarga');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000005'), 'CONFLICTO:EVENTO_NO_ACTIVO', 'O7: reloj adelantado');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000006'), 'CONFLICTO:EVENTO_NO_ACTIVO', 'O7: escaneo fuera de la ventana');
select ok((select x ->> 'detalle' from jsonb_array_elements(current_setting('t.r')::jsonb) x
           where x ->> 'id_cliente' = '95000000-0000-4000-f000-000000000005') ~* 'hora del dispositivo', 'O7: con detalle');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000007'), 'OK', 'Excepcional sin conexión con capacidad → OK');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000008'), 'CONFLICTO:SIN_CAPACIDAD', 'O8: excepcional que supera el aforo');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000009'), 'RECHAZADO:QR_INVALIDO', 'Código que nunca existió → RECHAZADO');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000010'), 'RECHAZADO:EVENTO_NO_ACTIVO', 'Evento cancelado → RECHAZADO');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000011'), 'RECHAZADO:NO_AUTORIZADO', 'Evento ajeno → RECHAZADO (NO_AUTORIZADO)');

-- Código reemplazado después de la precarga: se identifica por perfil_id (06)
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000012', '95000000-0000-4000-c000-0000000000a1', repeat('Y', 43),
               p_perfil => '95000000-0000-4000-a000-000000000016')
)), '95000000-0000-4000-f000-000000000012'), 'CONFLICTO:CREDENCIAL_REVOCADA', 'Código reemplazado con perfil de la precarga → revisión');

-- D56: en entrada libre, un código bueno que no estaba en la precarga se acepta
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000013', '95000000-0000-4000-c000-0000000000b0', current_setting('t.p4'))
)), '95000000-0000-4000-f000-000000000013'), 'OK', 'D56: entrada libre, código válido fuera de la precarga → OK');

-- Orden por escaneado_en dentro del lote (06): gana el primero aunque venga después
select set_config('t.r', public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000014', '95000000-0000-4000-c000-0000000000b0', current_setting('t.p5'), now() - interval '5 minutes'),
  pg_temp.item('95000000-0000-4000-f000-000000000015', '95000000-0000-4000-c000-0000000000b0', current_setting('t.p5'), now() - interval '30 minutes')
))::text, true);
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000015'), 'OK', 'Orden: el escaneo más antiguo entra');
select is(pg_temp.res(current_setting('t.r')::jsonb, '95000000-0000-4000-f000-000000000014'), 'CONFLICTO:YA_REGISTRADO', 'Orden: el posterior va a revisión');
select is(jsonb_array_length(current_setting('t.r')::jsonb), 2, 'Una respuesta por elemento');

-- Registro manual sin conexión (O12 del lado del servidor) -------------------------------
reset role;
update public.inscripciones set estado = 'confirmada', cancelada_en = null
 where perfil_id = '95000000-0000-4000-a000-000000000012' and evento_id = '95000000-0000-4000-c000-0000000000a1';
set local role authenticated;
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000016', '95000000-0000-4000-c000-0000000000a1', null,
               p_perfil => '95000000-0000-4000-a000-000000000012', p_metodo => 'manual')
)), '95000000-0000-4000-f000-000000000016'), 'OK', 'Manual sin conexión por perfil_id → OK');

-- Límites del lote ----------------------------------------------------------------------
select throws_ok($$ select public.sincronizar_asistencias(
                      (select jsonb_agg(pg_temp.item(gen_random_uuid()::text, '95000000-0000-4000-c000-0000000000b0', 'x')) from generate_series(1, 51))) $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Lote de más de 50 elementos');
select is(pg_temp.res(public.sincronizar_asistencias(jsonb_build_array(
  pg_temp.item('95000000-0000-4000-f000-000000000017', '95000000-0000-4000-c000-0000000000a1', current_setting('t.p6'), now(), 'excepcional', ' ')
)), '95000000-0000-4000-f000-000000000017'), 'RECHAZADO:MOTIVO_REQUERIDO', 'Excepcional sin motivo → RECHAZADO');

-- Conflictos guardados y avisos ---------------------------------------------------------
reset role;
select is((select count(*)::int from public.conflictos_asistencia where estado = 'pendiente'
           and evento_id in ('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-c000-0000000000b0')), 8,
          'RN-59: 8 conflictos pendientes');
select ok((select bool_and(registrado_por = '95000000-0000-4000-a000-000000000002') from public.conflictos_asistencia), 'Con quién escaneó');
select ok((select count(*) from public.notificaciones where perfil_id = '95000000-0000-4000-a000-000000000001'
           and tipo = 'asistencias_en_revision') >= 1, 'O5: aviso al ORG (asistencias_en_revision)');
select is((select count(*)::int from public.notificaciones where perfil_id = '95000000-0000-4000-a000-000000000002'
           and tipo = 'asistencias_en_revision'), 0, 'Al STAFF no se le avisa');

-- RLS y vista ---------------------------------------------------------------------------
set local role authenticated;
select is((select count(*)::int from public.conflictos_asistencia), 8, '02: el STAFF ve los que generó');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000011","role":"authenticated"}', true);
select is((select count(*)::int from public.conflictos_asistencia), 0, '02: el participante no ve conflictos');
select is((select count(*)::int from public.conflictos_evento), 0, 'Vista: el participante no ve nada');
select throws_ok($$ select public.sincronizar_asistencias('[]'::jsonb) || public.snapshot_actividad('95000000-0000-4000-c000-0000000000a1') $$,
  'P0001', 'SIN_PERMISO', 'Participante sin membresía no precarga');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select nombre from public.conflictos_evento where id_cliente = '95000000-0000-4000-f000-000000000002'), 'Pedro Uno',
          'Vista: el ORG ve nombre de la persona');
select ok((select registrado_por_nombre is not null from public.conflictos_evento where id_cliente = '95000000-0000-4000-f000-000000000002'),
          'Vista: y de quién escaneó');
select throws_ok($$ insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro, metodo_registro, escaneado_en, motivo)
                    values (gen_random_uuid(), '95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000011',
                            '95000000-0000-4000-a000-000000000001', 'inscrito', 'qr', now(), 'YA_REGISTRADO') $$,
  '42501', null, 'Sin INSERT directo');

-- Resolver (O8, O9) ---------------------------------------------------------------------
create function pg_temp.conflicto(p_id text) returns uuid language sql as $$
  select id from public.conflictos_asistencia where id_cliente = p_id::uuid $$;
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok(format($$ select public.resolver_conflicto_asistencia(%L, 'aceptar') $$, pg_temp.conflicto('95000000-0000-4000-f000-000000000008')),
  'P0001', 'SIN_PERMISO', 'Solo el ORG resuelve');
select set_config('request.jwt.claims', '{"sub":"95000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$ select public.resolver_conflicto_asistencia(%L, 'aceptar', 'Ya estaba dentro') $$,
                pg_temp.conflicto('95000000-0000-4000-f000-000000000008')), 'O8: aceptar la excepcional sobre el aforo');
reset role;
select results_eq(
  $$ select tipo_registro::text, origen::text, motivo_excepcion from public.asistencias where id_cliente = '95000000-0000-4000-f000-000000000008' $$,
  $$ values ('excepcional', 'sin_conexion', 'Invitada') $$, 'O8: se inserta aunque supere el aforo');
select is(public.capacidad_excepcional('95000000-0000-4000-c000-0000000000a1'), 0, 'O8: A1 queda sobre el aforo (capacidad 0)');
set local role authenticated;
select lives_ok(format($$ select public.resolver_conflicto_asistencia(%L, 'rechazar', 'No entró') $$,
                pg_temp.conflicto('95000000-0000-4000-f000-000000000004')), 'O9: rechazar');
select throws_ok(format($$ select public.resolver_conflicto_asistencia(%L, 'aceptar') $$, pg_temp.conflicto('95000000-0000-4000-f000-000000000004')),
  'P0001', 'CONFLICTO_YA_RESUELTO', 'O9: resolver dos veces');
select lives_ok(format($$ select public.resolver_conflicto_asistencia(%L, 'aceptar') $$,
                pg_temp.conflicto('95000000-0000-4000-f000-000000000002')), 'Aceptar YA_REGISTRADO solo cierra');
reset role;
select is((select count(*)::int from public.asistencias where id_cliente = '95000000-0000-4000-f000-000000000004'), 0, 'O9: rechazar no inserta');
select is((select count(*)::int from public.asistencias where evento_id = '95000000-0000-4000-c000-0000000000a1'
           and perfil_id = '95000000-0000-4000-a000-000000000011'), 1, 'RN-59: se conserva la primera');
select results_eq(
  $$ select estado::text, asistencia_id is not null, resuelto_por from public.conflictos_asistencia
     where id_cliente = '95000000-0000-4000-f000-000000000002' $$,
  $$ values ('aceptado', true, '95000000-0000-4000-a000-000000000001'::uuid) $$, 'Cerrado, apunta a la asistencia existente');
select is((select count(*)::int from public.auditoria where accion = 'conflicto_resuelto'
           and evento_id = '95000000-0000-4000-c000-0000000000a1'), 3, 'O9: cada resolución se audita');

-- Sin sesión ----------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.sincronizar_asistencias('[]'::jsonb) $$, '42501', null, 'ANON no sincroniza');

select * from finish();
rollback;
