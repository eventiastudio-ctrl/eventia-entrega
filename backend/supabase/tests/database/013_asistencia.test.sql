-- Paso 8: credencial y escáner en línea (RF09, RF28, RF10, RF11, RF29). C1–C17 de 08:
-- regenerar_credencial (RN-42), revocar_credencial (RN-44, D22), registrar_asistencia
-- (RN-50…58, RN-37/D2, RN-103/D27), capacidad_actividad (RN-55), buscar_inscritos (RN-58,
-- RN-90), RLS de asistencias. I6 (retirado → NO_AUTORIZADO) del paso 6.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(53);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG de R · a2 STAFF de R · a3 RESP de A2 · a4 STAFF de Q · a6 ADM
-- p1 inscrito en A1 y A2 · p2 sin inscripción · p3 inscrito en A1 (se le revoca) · p4 inscrito en A1
insert into auth.users (id, email) values
  ('94000000-0000-4000-a000-000000000001', 'org@asis.test'),
  ('94000000-0000-4000-a000-000000000002', 'staff@asis.test'),
  ('94000000-0000-4000-a000-000000000003', 'resp@asis.test'),
  ('94000000-0000-4000-a000-000000000004', 'staffq@asis.test'),
  ('94000000-0000-4000-a000-000000000006', 'adm@asis.test'),
  ('94000000-0000-4000-a000-000000000011', 'p1@asis.test'),
  ('94000000-0000-4000-a000-000000000012', 'p2@asis.test'),
  ('94000000-0000-4000-a000-000000000013', 'p3@asis.test'),
  ('94000000-0000-4000-a000-000000000014', 'p4@asis.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '94000000-0000-4000-a000-000000000006';
update public.perfiles set nombre_completo = 'Pedro Uno', telefono = '9990001111' where id = '94000000-0000-4000-a000-000000000011';
update public.perfiles set nombre_completo = 'Paula Dos' where id = '94000000-0000-4000-a000-000000000012';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('94000000-0000-4000-b000-000000000001', 'Org prueba asistencia', 'universidad', 'o@asis.test',
        '94000000-0000-4000-a000-000000000001');

-- R agrupador (permite excepcional) · N entrada libre · Q de otra gente
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  ('94000000-0000-4000-c000-0000000000a0', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Aula', now() - interval '1 day', now() + interval '1 day', true, true, true, 'publicado'),
  ('94000000-0000-4000-c000-0000000000b0', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-a000-000000000001',
   'feria', 'N', 'Patio', now() - interval '1 hour', now() + interval '3 hours', false, false, false, 'publicado'),
  ('94000000-0000-4000-c000-0000000000c0', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-a000-000000000004',
   'taller', 'Q', 'Aula', now() - interval '1 hour', now() + interval '3 hours', false, true, false, 'publicado');
-- A1 aforo 3, A2 aforo 2, A3 empieza en 5 h (fuera de la ventana de 2 h), A4 cerrado y activo
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo, estado)
values
  ('94000000-0000-4000-c000-0000000000a1', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-c000-0000000000a0',
   '94000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Aula 1', now() - interval '1 hour', now() + interval '2 hours', 3, 'publicado'),
  ('94000000-0000-4000-c000-0000000000a2', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-c000-0000000000a0',
   '94000000-0000-4000-a000-000000000001', 'taller', 'A2', 'Aula 2', now() + interval '3 hours', now() + interval '4 hours', 2, 'publicado'),
  ('94000000-0000-4000-c000-0000000000a3', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-c000-0000000000a0',
   '94000000-0000-4000-a000-000000000001', 'taller', 'A3', 'Aula 3', now() + interval '5 hours', now() + interval '6 hours', null, 'publicado'),
  ('94000000-0000-4000-c000-0000000000a4', '94000000-0000-4000-b000-000000000001', '94000000-0000-4000-c000-0000000000a0',
   '94000000-0000-4000-a000-000000000001', 'taller', 'A4', 'Aula 4', now() - interval '30 minutes', now() + interval '1 hour', null, 'cerrado');

insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('94000000-0000-4000-c000-0000000000a0', '94000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('94000000-0000-4000-c000-0000000000b0', '94000000-0000-4000-a000-000000000001', 'organizador_principal'),
  ('94000000-0000-4000-c000-0000000000a0', '94000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('94000000-0000-4000-c000-0000000000a2', '94000000-0000-4000-a000-000000000003', 'responsable_actividad'),
  ('94000000-0000-4000-c000-0000000000c0', '94000000-0000-4000-a000-000000000004', 'organizador_principal');
insert into public.inscripciones (evento_id, perfil_id) values
  ('94000000-0000-4000-c000-0000000000a1', '94000000-0000-4000-a000-000000000011'),
  ('94000000-0000-4000-c000-0000000000a2', '94000000-0000-4000-a000-000000000011'),
  ('94000000-0000-4000-c000-0000000000a1', '94000000-0000-4000-a000-000000000013'),
  ('94000000-0000-4000-c000-0000000000a1', '94000000-0000-4000-a000-000000000014'),
  ('94000000-0000-4000-c000-0000000000a4', '94000000-0000-4000-a000-000000000011');

-- Códigos actuales en ajustes de la sesión (el escáner los «lee»)
select set_config('t.p1', (select codigo from public.credenciales where perfil_id = '94000000-0000-4000-a000-000000000011'), true);
select set_config('t.p2', (select codigo from public.credenciales where perfil_id = '94000000-0000-4000-a000-000000000012'), true);
select set_config('t.p3', (select codigo from public.credenciales where perfil_id = '94000000-0000-4000-a000-000000000013'), true);
select set_config('t.p4', (select codigo from public.credenciales where perfil_id = '94000000-0000-4000-a000-000000000014'), true);

select matches(current_setting('t.p1'), '^[A-Za-z0-9_-]{43}$', 'C1: el código es base64url de 43 caracteres (RN-41)');
select ok(current_setting('t.p1') !~ '94000000', 'C1: el código no contiene el id del perfil');

-- Atajo para escanear: (evento, código) como el STAFF a2
create function pg_temp.escanear(p_evento uuid, p_codigo text, p_id uuid default gen_random_uuid())
returns jsonb language sql as $$
  select public.registrar_asistencia(p_evento, p_id, now(), p_codigo => p_codigo);
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);

-- C3, C4, C10 --------------------------------------------------------------------------
select set_config('t.id1', gen_random_uuid()::text, true);
select results_eq(
  format($$ select r ->> 'resultado', r ->> 'perfil_nombre' from pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', %L, %L) r $$,
         current_setting('t.p1'), current_setting('t.id1')),
  $$ values ('OK', 'Pedro Uno') $$, 'C3: inscrito → OK con su nombre');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', current_setting('t.p1'), current_setting('t.id1')::uuid)) ->> 'resultado',
          'OK', 'C10: mismo id_cliente → mismo resultado');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', current_setting('t.p1'))) ->> 'resultado',
          'YA_REGISTRADO', 'C4: segundo escaneo');
select ok((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', current_setting('t.p1'))) ->> 'registrado_en' is not null,
          'RN-50: YA_REGISTRADO trae la hora del primero');

-- C5 y RN-54 ---------------------------------------------------------------------------
select results_eq(
  format($$ select r ->> 'resultado', (r ->> 'puede_excepcional')::boolean from pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', %L) r $$,
         current_setting('t.p2')),
  $$ values ('SIN_INSCRIPCION', true) $$, 'RN-54: sin inscripción, la actividad hereda «permite excepcional» de su raíz');
select results_eq(
  format($$ select r ->> 'resultado', (r ->> 'puede_excepcional')::boolean from pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', %L) r $$,
         current_setting('t.p2')),
  $$ values ('SIN_INSCRIPCION', false) $$, 'RN-54: A1 llena (3 de 3) → sin excepcional');

-- Otros resultados ---------------------------------------------------------------------
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', 'no-existe')) ->> 'resultado', 'QR_INVALIDO', 'Código inexistente');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a3', current_setting('t.p1'))) ->> 'resultado',
          'EVENTO_NO_ACTIVO', 'C11: fuera de la ventana de acceso (RN-53)');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a0', current_setting('t.p1'))) ->> 'resultado',
          'EVENTO_NO_ACTIVO', 'El agrupador no registra asistencia: es por actividad');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p1'))) ->> 'resultado',
          'OK', 'RN-53: un evento cerrado sí admite escaneo');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000c0', current_setting('t.p1'))) ->> 'resultado',
          'NO_AUTORIZADO', 'C9: STAFF del evento R no registra en Q');

-- C17: entrada libre (RN-37, D2) -------------------------------------------------------
reset role;
insert into public.membresias_evento (evento_id, usuario_id, rol)
values ('94000000-0000-4000-c000-0000000000b0', '94000000-0000-4000-a000-000000000002', 'personal_apoyo');
set local role authenticated;
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000b0', current_setting('t.p2'))) ->> 'resultado',
          'OK', 'C17: entrada libre, cualquier credencial activa');

-- Excepcional (C6, C7, RN-55, RN-56) ---------------------------------------------------
select throws_ok(format($$ select public.registrar_asistencia('94000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
                           p_codigo => %L, p_tipo => 'excepcional', p_motivo => '  ') $$, current_setting('t.p2')),
  'P0001', 'MOTIVO_REQUERIDO', 'C6: excepcional sin motivo');
select is((public.capacidad_actividad('94000000-0000-4000-c000-0000000000a1')) ->> 'capacidad_disponible', '0',
          'RN-55: A1 aforo 3 con 3 inscritos confirmados → 0');
select is((public.registrar_asistencia('94000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(), p_codigo => current_setting('t.p2'),
           p_tipo => 'excepcional', p_motivo => 'Invitada')) ->> 'resultado', 'SIN_CAPACIDAD', 'C7: sin capacidad');
reset role;
update public.inscripciones set estado = 'cancelada', cancelada_en = now()
 where evento_id = '94000000-0000-4000-c000-0000000000a1' and perfil_id = '94000000-0000-4000-a000-000000000014';
set local role authenticated;
select is((public.registrar_asistencia('94000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(), p_codigo => current_setting('t.p2'),
           p_tipo => 'excepcional', p_motivo => 'Invitada')) ->> 'resultado', 'OK', 'Excepcional con capacidad');
select is((public.capacidad_actividad('94000000-0000-4000-c000-0000000000a1')) ->> 'capacidad_disponible', '0',
          'RN-55: la excepcional consume capacidad');
select results_eq(
  format($$ select r ->> 'resultado', (r ->> 'puede_excepcional')::boolean from pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', %L) r $$,
         current_setting('t.p4')),
  $$ values ('SIN_INSCRIPCION', false) $$, 'RN-54: inscripción cancelada y sin capacidad → sin excepcional');

-- C5: R sin «permite excepcional» ------------------------------------------------------
reset role;
update public.eventos set permite_entrada_excepcional = false where id = '94000000-0000-4000-c000-0000000000a0';
set local role authenticated;
select results_eq(
  format($$ select r ->> 'resultado', (r ->> 'puede_excepcional')::boolean from pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', %L) r $$,
         current_setting('t.p2')),
  $$ values ('SIN_INSCRIPCION', false) $$, 'C5: no permitido → sin excepcional');
select is((public.registrar_asistencia('94000000-0000-4000-c000-0000000000a4', gen_random_uuid(), now(), p_codigo => current_setting('t.p2'),
           p_tipo => 'excepcional', p_motivo => 'Invitada')) ->> 'resultado', 'SIN_INSCRIPCION',
          'RN-54: excepcional no permitida no se registra');
reset role;
update public.eventos set permite_entrada_excepcional = true where id = '94000000-0000-4000-c000-0000000000a0';
set local role authenticated;

-- Registro manual (C14) y buscar_inscritos (C15) ---------------------------------------
select is((select count(*)::int from public.buscar_inscritos('94000000-0000-4000-c000-0000000000a1', 'p')), 3,
          'C15: busca entre los inscritos de la actividad (incluida la cancelada, con su estado)');
select is((select nombre from public.buscar_inscritos('94000000-0000-4000-c000-0000000000a1', 'UNO')), 'Pedro Uno',
          'C15: por nombre, sin importar mayúsculas');
select ok((select registrado_en is not null from public.buscar_inscritos('94000000-0000-4000-c000-0000000000a1', 'p1@')),
          'buscar_inscritos dice si ya se registró');
select ok(not exists (select 1 from information_schema.parameters
                      where specific_schema = 'public' and specific_name like 'buscar_inscritos%' and parameter_name = 'telefono'),
          'C15: nunca el teléfono');
select is((public.registrar_asistencia('94000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(),
           p_perfil_id => '94000000-0000-4000-a000-000000000013', p_metodo => 'manual')) ->> 'resultado', 'OK', 'C14: registro manual');
reset role;
select results_eq(
  $$ select metodo_registro::text, registrado_por from public.asistencias
     where evento_id = '94000000-0000-4000-c000-0000000000a1' and perfil_id = '94000000-0000-4000-a000-000000000013' $$,
  $$ values ('manual', '94000000-0000-4000-a000-000000000002'::uuid) $$, 'C14: manual con quién lo registró');
select is((select count(*)::int from public.auditoria where accion = 'registro_manual'
           and entidad_id = (select id from public.asistencias where perfil_id = '94000000-0000-4000-a000-000000000013')), 1,
          'RN-101: el registro manual se audita');
select is((select count(*)::int from public.auditoria where accion = 'entrada_excepcional' and evento_id = '94000000-0000-4000-c000-0000000000a1'), 1,
          'RN-56: la excepcional se audita');
select is((select count(*)::int from public.asistencias where evento_id = '94000000-0000-4000-c000-0000000000a1'
           and perfil_id = '94000000-0000-4000-a000-000000000011'), 1, 'C4/C10: una sola fila');

-- RESP (RN-51) y C8 --------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', current_setting('t.p4'))) ->> 'resultado',
          'NO_AUTORIZADO', 'RN-51: el RESP de A2 no registra en A1');
select throws_ok($$ select * from public.buscar_inscritos('94000000-0000-4000-c000-0000000000a1', 'p') $$,
  'P0001', 'SIN_PERMISO', 'C15: no busca en una actividad que no gestiona');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000012","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a1', current_setting('t.p4'))) ->> 'resultado',
          'NO_AUTORIZADO', 'C8: participante sin membresía');

-- RLS de asistencias -------------------------------------------------------------------
select is((select count(*)::int from public.asistencias), 2, '02: el participante ve solo sus asistencias (excepcional y libre)');
select throws_ok($$ insert into public.asistencias (evento_id, perfil_id, credencial_id, registrado_por, tipo_registro, escaneado_en, origen, id_cliente)
                    select '94000000-0000-4000-c000-0000000000a1', perfil_id, id, perfil_id, 'inscrito', now(), 'en_linea', gen_random_uuid()
                    from public.credenciales $$, '42501', null, 'Regla 2: sin INSERT directo');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.asistencias where evento_id = '94000000-0000-4000-c000-0000000000a1'), 3,
          '02: el ORG ve las asistencias de sus actividades');

-- Credenciales: regenerar (C2) y revocar (C13) -----------------------------------------
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000014","role":"authenticated"}', true);
select set_config('t.p4n', public.regenerar_credencial(), true);
select isnt(current_setting('t.p4n'), current_setting('t.p4'), 'C2: regenerar cambia el código');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p4'))) ->> 'resultado',
          'QR_INVALIDO', 'C2: el código anterior ya no existe');

select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.revocar_credencial('94000000-0000-4000-a000-000000000013', 'x') $$,
  'P0001', 'SIN_PERMISO', 'RN-44: solo el ADM revoca');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select public.revocar_credencial('94000000-0000-4000-a000-000000000013', ' ') $$,
  'P0001', 'MOTIVO_REQUERIDO', 'RN-44: con motivo');
select lives_ok($$ select public.revocar_credencial('94000000-0000-4000-a000-000000000013', 'Credencial compartida') $$, 'El ADM revoca');
select is((select count(*)::int from public.credenciales where perfil_id <> '94000000-0000-4000-a000-000000000006'), 0, 'RN-91: el ADM no lee códigos de credencial');

select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p3'))) ->> 'resultado',
          'CREDENCIAL_REVOCADA', 'C13: credencial revocada');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000013","role":"authenticated"}', true);
select set_config('t.p3n', public.regenerar_credencial(), true);
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p3n'))) ->> 'resultado',
          'SIN_INSCRIPCION', 'C13: tras regenerar, el nuevo código vuelve a validar');
reset role;
select is((select count(*)::int from public.notificaciones where perfil_id = '94000000-0000-4000-a000-000000000013'
           and tipo = 'credencial_revocada'), 1, 'RN-44: se avisa al usuario');
select is((select count(*)::int from public.auditoria where accion in ('credencial_regenerada', 'credencial_revocada')
           and entidad_id in (select id from public.credenciales where perfil_id in
             ('94000000-0000-4000-a000-000000000013', '94000000-0000-4000-a000-000000000014'))), 3,
          'RN-101: regenerar y revocar se auditan');

-- I6 (paso 6): el retirado recibe NO_AUTORIZADO ----------------------------------------
delete from public.membresias_evento where usuario_id = '94000000-0000-4000-a000-000000000002'
   and evento_id = '94000000-0000-4000-c000-0000000000a0';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p1'))) ->> 'resultado',
          'NO_AUTORIZADO', 'I6: el colaborador retirado ya no registra');

-- C16: 60 por minuto (RN-103) ----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from generate_series(1, 59) g
           where (pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p1'))) ->> 'resultado' = 'YA_REGISTRADO'),
          59, 'C16: hasta 60 llamadas en el minuto se atienden');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p1'))) ->> 'resultado',
          'YA_REGISTRADO', 'C16: la 60 todavía');
select is((pg_temp.escanear('94000000-0000-4000-c000-0000000000a4', current_setting('t.p1'))) ->> 'resultado',
          'DEMASIADOS_INTENTOS', 'C16: la 61 en el mismo minuto');

-- C12: rendimiento con 200 inscritos (RNF03) -------------------------------------------
reset role;
insert into auth.users (id, email)
select ('94000000-0000-4000-e000-' || lpad(g::text, 12, '0'))::uuid, 'm' || g || '@asis.test' from generate_series(1, 200) g;
insert into public.inscripciones (evento_id, perfil_id)
select '94000000-0000-4000-c000-0000000000b0', ('94000000-0000-4000-e000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, 200) g;
select set_config('t.m', (select codigo from public.credenciales where perfil_id = '94000000-0000-4000-e000-000000000150'), true);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select performs_ok(format($$ select pg_temp.escanear('94000000-0000-4000-c000-0000000000b0', %L) $$, current_setting('t.m')),
                   300, 'C12: un escaneo con 200 inscritos tarda menos de 300 ms en la BD (RNF03: < 3 s)');

-- Sin sesión ----------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select public.registrar_asistencia('94000000-0000-4000-c000-0000000000a1', gen_random_uuid(), now(), p_codigo => 'x') $$,
  '42501', null, 'ANON no registra');

select * from finish();
rollback;
