-- Paso 10: plantillas, constancias, gafete y verificación (RF13, RF25, RF31). K1–K8 de 08:
-- activar_plantilla (RN-60), RLS de plantillas (RN-60a, D59), destinatarios_constancia
-- (RN-62, D19), emitir_constancias (RN-61…63, RN-62a/D62), verificar_folio (RN-65, D23),
-- mis_constancias, gafetes_disponibles (RN-64, D59), datos_constancias (Edge Function)
-- y las funciones de las políticas de Storage.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(70);

-- Datos -------------------------------------------------------------------------------
-- a1 ORG de R, N, F, C, X, B y G · a2 STAFF de R · a3 RESP de A2 · a4 ORG de Q · a6 ADM
-- p1 inscrito en A1–A5 y asistió a 4 · p2 inscrito en A1–A5 y asistió a 3
-- p3 sin inscripción, entrada excepcional en A1 · p4 inscrito en N sin asistir
insert into auth.users (id, email) values
  ('95000000-0000-4000-a000-000000000001', 'org@cst.test'),
  ('95000000-0000-4000-a000-000000000002', 'staff@cst.test'),
  ('95000000-0000-4000-a000-000000000003', 'resp@cst.test'),
  ('95000000-0000-4000-a000-000000000004', 'orgq@cst.test'),
  ('95000000-0000-4000-a000-000000000006', 'adm@cst.test'),
  ('95000000-0000-4000-a000-000000000011', 'p1@cst.test'),
  ('95000000-0000-4000-a000-000000000012', 'p2@cst.test'),
  ('95000000-0000-4000-a000-000000000013', 'p3@cst.test'),
  ('95000000-0000-4000-a000-000000000014', 'p4@cst.test');
update public.perfiles set rol_plataforma = 'administrador' where id = '95000000-0000-4000-a000-000000000006';
update public.perfiles set nombre_completo = 'Pía Uno', telefono = '9990001111' where id = '95000000-0000-4000-a000-000000000011';
update public.perfiles set nombre_completo = 'Pablo Dos' where id = '95000000-0000-4000-a000-000000000012';
update public.perfiles set nombre_completo = 'Paz Tres' where id = '95000000-0000-4000-a000-000000000013';
update public.perfiles set nombre_completo = 'Pepe Cuatro' where id = '95000000-0000-4000-a000-000000000014';
update public.perfiles set nombre_completo = 'Rita Resp' where id = '95000000-0000-4000-a000-000000000003';

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('95000000-0000-4000-b000-000000000001', 'Org prueba constancias', 'universidad', 'o@cst.test',
        '95000000-0000-4000-a000-000000000001');

-- R agrupador terminado · N autónomo terminado · F publicado sin terminar · C cerrado sin terminar
-- X cancelado (terminado) · B borrador (terminado) · G agrupador futuro · H autónomo futuro · Q de otra gente
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, requiere_inscripcion, estado)
values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'semana_cultural', 'Semana R', 'Campus', now() - interval '10 days', now() - interval '1 day', true, true, 'publicado'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'conferencia', 'Charla N', 'Aula', now() - interval '3 days', now() - interval '2 days', false, true, 'publicado'),
  ('95000000-0000-4000-c000-0000000000f0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'Taller F', 'Aula', now() - interval '1 hour', now() + interval '2 hours', false, true, 'publicado'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'Taller C', 'Aula', now() - interval '1 hour', now() + interval '2 hours', false, true, 'cerrado'),
  ('95000000-0000-4000-c000-0000000000e0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'Taller X', 'Aula', now() - interval '3 days', now() - interval '2 days', false, true, 'cancelado'),
  ('95000000-0000-4000-c000-0000000000d0', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'taller', 'Taller B', 'Aula', now() - interval '3 days', now() - interval '2 days', false, true, 'borrador'),
  ('95000000-0000-4000-c000-000000000090', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'feria', 'Feria G', 'Explanada', now() + interval '5 days', now() + interval '8 days', true, true, 'publicado'),
  ('95000000-0000-4000-c000-000000000080', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000001',
   'baile', 'Baile H', 'Salón', now() + interval '5 days', now() + interval '6 days', false, true, 'publicado'),
  ('95000000-0000-4000-c000-000000000070', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-a000-000000000004',
   'taller', 'Taller Q', 'Aula', now() - interval '3 days', now() - interval '2 days', false, true, 'publicado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
select ('95000000-0000-4000-c000-0000000000a' || n)::uuid, '95000000-0000-4000-b000-000000000001',
       '95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000001', 'taller', 'A' || n, 'Aula ' || n,
       now() - interval '9 days' + n * interval '1 day', now() - interval '9 days' + n * interval '1 day' + interval '2 hours',
       'publicado'
from generate_series(1, 5) n;
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values
  ('95000000-0000-4000-c000-000000000091', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-c000-000000000090',
   '95000000-0000-4000-a000-000000000001', 'taller', 'G1', 'Stand 1', now() + interval '5 days', now() + interval '6 days', 'publicado'),
  ('95000000-0000-4000-c000-000000000092', '95000000-0000-4000-b000-000000000001', '95000000-0000-4000-c000-000000000090',
   '95000000-0000-4000-a000-000000000001', 'taller', 'G2', 'Stand 2', now() + interval '6 days', now() + interval '7 days', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol)
select e, '95000000-0000-4000-a000-000000000001', 'organizador_principal'
from unnest(array['95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-c000-0000000000b0',
                  '95000000-0000-4000-c000-0000000000f0', '95000000-0000-4000-c000-0000000000c0',
                  '95000000-0000-4000-c000-0000000000e0', '95000000-0000-4000-c000-0000000000d0',
                  '95000000-0000-4000-c000-000000000090', '95000000-0000-4000-c000-000000000080']::uuid[]) e;
insert into public.membresias_evento (evento_id, usuario_id, rol) values
  ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000002', 'personal_apoyo'),
  ('95000000-0000-4000-c000-0000000000a2', '95000000-0000-4000-a000-000000000003', 'responsable_actividad'),
  ('95000000-0000-4000-c000-000000000070', '95000000-0000-4000-a000-000000000004', 'organizador_principal');

insert into public.inscripciones (evento_id, perfil_id)
select ('95000000-0000-4000-c000-0000000000a' || n)::uuid, p
from generate_series(1, 5) n,
     unnest(array['95000000-0000-4000-a000-000000000011', '95000000-0000-4000-a000-000000000012']::uuid[]) p;
insert into public.inscripciones (evento_id, perfil_id) values
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000014'),
  ('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-000000000091', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-000000000092', '95000000-0000-4000-a000-000000000011'),
  ('95000000-0000-4000-c000-000000000080', '95000000-0000-4000-a000-000000000011');
-- p2 canceló en H: no le toca gafete
insert into public.inscripciones (evento_id, perfil_id, estado, cancelada_en) values
  ('95000000-0000-4000-c000-000000000080', '95000000-0000-4000-a000-000000000012', 'cancelada', now());

-- Asistencias (como las deja registrar_asistencia)
create function pg_temp.asistir(p_evento uuid, p_perfil uuid, p_motivo text default null)
returns void language sql as $$
  insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                  tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente)
  select p_evento, p_perfil, c.id, i.id, '95000000-0000-4000-a000-000000000002',
         case when p_motivo is null then 'inscrito' else 'excepcional' end, p_motivo, now(), 'en_linea', gen_random_uuid()
  from public.credenciales c
  left join public.inscripciones i on i.evento_id = p_evento and i.perfil_id = p_perfil and p_motivo is null
  where c.perfil_id = p_perfil;
$$;
select pg_temp.asistir(('95000000-0000-4000-c000-0000000000a' || n)::uuid, '95000000-0000-4000-a000-000000000011')
from generate_series(1, 4) n;
select pg_temp.asistir(('95000000-0000-4000-c000-0000000000a' || n)::uuid, '95000000-0000-4000-a000-000000000012')
from generate_series(1, 3) n;
select pg_temp.asistir('95000000-0000-4000-c000-0000000000a1', '95000000-0000-4000-a000-000000000013', 'Invitada');
select pg_temp.asistir('95000000-0000-4000-c000-0000000000b0', '95000000-0000-4000-a000-000000000011');
select pg_temp.asistir('95000000-0000-4000-c000-0000000000c0', '95000000-0000-4000-a000-000000000011');

-- Plantillas (como dueño de la tabla; luego se prueba la RLS)
insert into public.plantillas (id, evento_id, tipo, nombre, archivo_url) values
  ('95000000-0000-4000-d000-000000000001', '95000000-0000-4000-c000-0000000000a0', 'constancia', 'Formato 1',
   '95000000-0000-4000-c000-0000000000a0/95000000-0000-4000-d000-000000000001.png'),
  ('95000000-0000-4000-d000-000000000002', '95000000-0000-4000-c000-0000000000a0', 'constancia', 'Formato 2',
   '95000000-0000-4000-c000-0000000000a0/95000000-0000-4000-d000-000000000002.jpg'),
  ('95000000-0000-4000-d000-000000000003', '95000000-0000-4000-c000-000000000090', 'gafete', 'Gafete feria',
   '95000000-0000-4000-c000-000000000090/95000000-0000-4000-d000-000000000003.png'),
  ('95000000-0000-4000-d000-000000000004', '95000000-0000-4000-c000-000000000070', 'constancia', 'De Q',
   '95000000-0000-4000-c000-000000000070/95000000-0000-4000-d000-000000000004.png');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub":"%s","role":"authenticated"}', p_uid), true);
$$;
set local role authenticated;

-- K1 · activar_plantilla (RN-60) -------------------------------------------------------
select pg_temp.como('95000000-0000-4000-a000-000000000001');
select lives_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000001') $$, 'K1: el ORG activa el formato 1');
select lives_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000002') $$, 'K1: el ORG activa el formato 2');
select results_eq($$ select id from public.plantillas where evento_id = '95000000-0000-4000-c000-0000000000a0' and activa $$,
  $$ values ('95000000-0000-4000-d000-000000000002'::uuid) $$, 'K1: activar desactiva la anterior del mismo tipo');
select lives_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000003') $$, 'K1: la de gafete se activa aparte');
select lives_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000002', false) $$, 'RN-60b: el ORG desactiva (vuelve el diseño de Eventia)');
select is((select count(*)::int from public.plantillas where evento_id = '95000000-0000-4000-c000-0000000000a0' and activa), 0,
  'Desactivada: ninguna de constancia activa en R');
select lives_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000002') $$, 'Se vuelve a activar el formato 2');
select throws_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000004') $$, 'P0001', 'SIN_PERMISO',
  'activar_plantilla de otro evento → SIN_PERMISO');
select pg_temp.como('95000000-0000-4000-a000-000000000002');
select throws_ok($$ select public.activar_plantilla('95000000-0000-4000-d000-000000000001') $$, 'P0001', 'SIN_PERMISO',
  'El STAFF no activa plantillas');

-- RLS de plantillas (02) ---------------------------------------------------------------
select is((select count(*)::int from public.plantillas), 0, 'El STAFF no ve plantillas');
select pg_temp.como('95000000-0000-4000-a000-000000000011');
select is((select count(*)::int from public.plantillas), 0, 'El participante no ve plantillas (las de gafete le llegan por RPC)');
select throws_ok($$ insert into public.plantillas (evento_id, tipo, nombre, archivo_url)
  values ('95000000-0000-4000-c000-0000000000a0', 'constancia', 'Intruso', 'x/y.png') $$, '42501', null,
  'El participante no crea plantillas');
select pg_temp.como('95000000-0000-4000-a000-000000000006');
select is((select count(*)::int from public.plantillas), 4, 'El ADM ve todas');
select pg_temp.como('95000000-0000-4000-a000-000000000001');
select is((select count(*)::int from public.plantillas), 3, 'El ORG ve las de sus eventos');
select lives_ok($$ insert into public.plantillas (id, evento_id, tipo, nombre, archivo_url)
  values ('95000000-0000-4000-d000-000000000005', '95000000-0000-4000-c000-0000000000a1', 'constancia', 'De A1',
          '95000000-0000-4000-c000-0000000000a1/95000000-0000-4000-d000-000000000005.png') $$,
  'El ORG crea una plantilla de constancia en una actividad');
select throws_ok($$ insert into public.plantillas (evento_id, tipo, nombre, archivo_url)
  values ('95000000-0000-4000-c000-0000000000a1', 'gafete', 'Gafete de actividad', 'x/y.png') $$, '42501', null,
  'D59: no hay plantilla de gafete en una actividad');
select throws_ok($$ insert into public.plantillas (evento_id, tipo, nombre, archivo_url, activa)
  values ('95000000-0000-4000-c000-0000000000a0', 'constancia', 'Activa directa', 'x/y.png', true) $$, '42501', null,
  'RN-60: no se crea ya activa (se activa con la RPC)');
select throws_ok($$ update public.plantillas set activa = false where id = '95000000-0000-4000-d000-000000000002' $$, '42501', null,
  'RN-60: `activa` no se cambia con UPDATE directo');
select lives_ok($$ update public.plantillas set configuracion = '{"orientacion":"horizontal"}' where id = '95000000-0000-4000-d000-000000000002' $$,
  'El ORG guarda la configuración');
select throws_ok($$ insert into public.plantillas (evento_id, tipo, nombre, archivo_url)
  values ('95000000-0000-4000-c000-0000000000a0', 'constancia', 'Ruta ajena', 'otro/y.png') $$, '23514', null,
  'RN-60a: la ruta del archivo es {evento_id}/{plantilla_id}.png|jpg');

-- K7, K4 · destinatarios_constancia (RN-62) ---------------------------------------------
select results_eq($$ select perfil_id, elegible, asistidas, base from public.destinatarios_constancia(
    '95000000-0000-4000-c000-0000000000a0', 'todos', 'participante') order by nombre $$,
  $$ values ('95000000-0000-4000-a000-000000000012'::uuid, false, 3, 5),
            ('95000000-0000-4000-a000-000000000013'::uuid, true, 1, 1),
            ('95000000-0000-4000-a000-000000000011'::uuid, true, 4, 5) $$,
  'K7: agrupador al 80 %: 4 de 5 elegible, 3 de 5 no; sin inscripción con asistencia cuenta en la base');
select results_eq($$ select perfil_id from public.destinatarios_constancia(
    '95000000-0000-4000-c000-0000000000a0', 'asistieron', 'participante') order by nombre $$,
  $$ values ('95000000-0000-4000-a000-000000000013'::uuid), ('95000000-0000-4000-a000-000000000011'::uuid) $$,
  'Filtro «asistieron»: solo quienes cumplen RN-62');
select results_eq($$ select perfil_id, elegible from public.destinatarios_constancia(
    '95000000-0000-4000-c000-0000000000b0', 'todos', 'participante') order by nombre $$,
  $$ values ('95000000-0000-4000-a000-000000000014'::uuid, false), ('95000000-0000-4000-a000-000000000011'::uuid, true) $$,
  'K4: en un autónomo solo es elegible quien asistió');
select results_eq($$ select perfil_id, elegible from public.destinatarios_constancia(
    '95000000-0000-4000-c000-0000000000a2', 'todos', 'responsable') $$,
  $$ values ('95000000-0000-4000-a000-000000000003'::uuid, true) $$,
  'RN-62: concepto responsable → los responsable_actividad');
select results_eq($$ select perfil_id from public.destinatarios_constancia(
    '95000000-0000-4000-c000-0000000000a0', 'todos', 'responsable') $$,
  $$ values ('95000000-0000-4000-a000-000000000003'::uuid) $$,
  'En el agrupador, los responsables de sus actividades');
select is((select correo from public.destinatarios_constancia('95000000-0000-4000-c000-0000000000b0', 'todos', 'participante')
           where perfil_id = '95000000-0000-4000-a000-000000000011'), 'p1@cst.test', 'RN-90: el ORG ve el correo');
reset role;
update public.eventos set porcentaje_minimo_constancia = 60 where id = '95000000-0000-4000-c000-0000000000a0';
set local role authenticated;
select is((select elegible from public.destinatarios_constancia('95000000-0000-4000-c000-0000000000a0', 'todos', 'participante')
           where perfil_id = '95000000-0000-4000-a000-000000000012'), true, 'RN-62: con 60 % mínimo, 3 de 5 sí es elegible');
reset role;
update public.eventos set porcentaje_minimo_constancia = 80 where id = '95000000-0000-4000-c000-0000000000a0';
set local role authenticated;
select throws_ok($$ select * from public.destinatarios_constancia('95000000-0000-4000-c000-0000000000a0', 'otro', 'participante') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Filtro inválido → DATOS_INCOMPLETOS');
select pg_temp.como('95000000-0000-4000-a000-000000000002');
select throws_ok($$ select * from public.destinatarios_constancia('95000000-0000-4000-c000-0000000000a0', 'todos', 'participante') $$,
  'P0001', 'SIN_PERMISO', 'El STAFF no ve destinatarios (solo el ORG emite)');

-- K2 · emitir_constancias (RN-61…63) ----------------------------------------------------
select pg_temp.como('95000000-0000-4000-a000-000000000001');
create temp table r1 as
  select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000a0', null,
    array['95000000-0000-4000-a000-000000000011', '95000000-0000-4000-a000-000000000012',
          '95000000-0000-4000-a000-000000000013']::uuid[], 'participante');
select results_eq($$ select perfil_id, resultado from r1 order by perfil_id $$,
  $$ values ('95000000-0000-4000-a000-000000000011'::uuid, 'EMITIDA'::text),
            ('95000000-0000-4000-a000-000000000012'::uuid, 'NO_ELEGIBLE'),
            ('95000000-0000-4000-a000-000000000013'::uuid, 'EMITIDA') $$,
  'RN-62: se emite a los elegibles; el resto vuelve como NO_ELEGIBLE');
select matches((select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000011'),
  '^EVT-[0-9]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$', 'RN-61: folio EVT-AAAA-XXXXXX sin caracteres ambiguos');
select ok((select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000012') is null, 'NO_ELEGIBLE no trae folio');
select is((select plantilla_id from public.constancias where perfil_id = '95000000-0000-4000-a000-000000000011'),
  '95000000-0000-4000-d000-000000000002'::uuid, 'Sin plantilla indicada se usa la activa del evento');
create temp table r2 as
  select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000a0', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante');
select is((select resultado from r2), 'EXISTENTE', 'K2: emitir otra vez devuelve EXISTENTE');
select is((select folio from r2), (select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000011'),
  'K2: mismo folio, sin duplicar');
select is((select count(*)::int from public.constancias where evento_id = '95000000-0000-4000-c000-0000000000a0'), 2,
  'K2: dos constancias en R');
select is((select count(*)::int from public.constancias), (select count(distinct folio)::int from public.constancias),
  'K3: folios únicos');
select results_eq($$ select resultado from public.emitir_constancias('95000000-0000-4000-c000-0000000000a2', null,
    array['95000000-0000-4000-a000-000000000003']::uuid[], 'responsable') $$,
  $$ values ('EMITIDA'::text) $$, 'Constancia de responsable en A2');
select is((select plantilla_id from public.constancias where evento_id = '95000000-0000-4000-c000-0000000000a2'),
  '95000000-0000-4000-d000-000000000002'::uuid, 'RN-60b: la actividad sin plantilla activa usa la de su raíz');
select results_eq($$ select resultado from public.emitir_constancias('95000000-0000-4000-c000-0000000000c0', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$,
  $$ values ('EMITIDA'::text) $$, 'D62: un evento cerrado sin terminar sí emite');
select ok((select plantilla_id is null from public.constancias where evento_id = '95000000-0000-4000-c000-0000000000c0'),
  'D61: sin plantilla activa queda el diseño de Eventia (plantilla_id nulo)');

-- RN-63: aviso y auditoría
reset role;
select is((select count(*)::int from public.notificaciones where tipo = 'constancia_emitida'
           and perfil_id = '95000000-0000-4000-a000-000000000011'), 2, 'RN-63: aviso constancia_emitida por constancia nueva');
select is((select (detalle ->> 'emitidas')::int from public.auditoria
           where accion = 'constancias_emitidas' and evento_id = '95000000-0000-4000-c000-0000000000a0'), 2,
  'RN-63: se audita la emisión con el número de emitidas (la repetición sin nuevas no audita)');
set local role authenticated;
select pg_temp.como('95000000-0000-4000-a000-000000000001');

-- RN-62a · momento de emisión (D62) ----------------------------------------------------
select throws_ok($$ select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000f0', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$, 'P0001', 'EVENTO_NO_TERMINADO',
  'D62: publicado sin terminar → EVENTO_NO_TERMINADO');
select throws_ok($$ select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000d0', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$, 'P0001', 'EVENTO_NO_TERMINADO',
  'D62: borrador → EVENTO_NO_TERMINADO');
select throws_ok($$ select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000e0', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$, 'P0001', 'EVENTO_NO_DISPONIBLE',
  'D62: cancelado → EVENTO_NO_DISPONIBLE');
select throws_ok($$ select * from public.emitir_constancias('95000000-0000-4000-c000-0000000000a0',
    '95000000-0000-4000-d000-000000000004', array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'Plantilla de otro evento → DATOS_INCOMPLETOS');
select throws_ok($$ select * from public.emitir_constancias('95000000-0000-4000-c000-000000000070', null,
    array['95000000-0000-4000-a000-000000000011']::uuid[], 'participante') $$, 'P0001', 'SIN_PERMISO',
  'Emitir en un evento ajeno → SIN_PERMISO');

-- Lectura de constancias (02) ----------------------------------------------------------
select pg_temp.como('95000000-0000-4000-a000-000000000011');
select is((select count(*)::int from public.constancias), 2, 'El participante ve solo las suyas');
select results_eq($$ select evento, evento_principal, concepto from public.mis_constancias() order by evento $$,
  $$ values ('Semana R'::text, null::text, 'participante'::text), ('Taller C', null, 'participante') $$,
  'mis_constancias trae el nombre del evento (P11)');
select pg_temp.como('95000000-0000-4000-a000-000000000012');
select is((select count(*)::int from public.constancias), 0, 'Quien no tiene constancias no ve las de otros');
select pg_temp.como('95000000-0000-4000-a000-000000000002');
select is((select count(*)::int from public.constancias), 0, 'El STAFF no ve constancias');
select pg_temp.como('95000000-0000-4000-a000-000000000003');
select is((select count(*)::int from public.constancias), 1, 'El RESP ve las de su actividad (la suya)');
select pg_temp.como('95000000-0000-4000-a000-000000000001');
select is((select count(*)::int from public.constancias), 4, 'El ORG ve las de sus eventos');
select throws_ok($$ insert into public.constancias (evento_id, perfil_id, emitida_por, concepto, folio)
  values ('95000000-0000-4000-c000-0000000000a0', '95000000-0000-4000-a000-000000000012',
          '95000000-0000-4000-a000-000000000001', 'participante', 'EVT-2026-AAAAAA') $$, '42501', null,
  'Regla 2: nadie inserta constancias directo');

-- datos_constancias (para la Edge Function) --------------------------------------------
select is((select count(*)::int from public.datos_constancias('95000000-0000-4000-c000-0000000000a0',
           array[(select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000011')])), 1,
  'datos_constancias: el ORG obtiene los datos para generar el PDF');
select is((select nombre from public.datos_constancias('95000000-0000-4000-c000-0000000000a0',
           array[(select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000011')])), 'Pía Uno',
  'datos_constancias trae el nombre del destinatario');
select pg_temp.como('95000000-0000-4000-a000-000000000004');
select throws_ok($$ select * from public.datos_constancias('95000000-0000-4000-c000-0000000000a0', array['x']) $$,
  'P0001', 'SIN_PERMISO', 'datos_constancias de un evento ajeno → SIN_PERMISO');

-- K8, K5 · verificar_folio (RN-65) -----------------------------------------------------
select set_config('t.folio', (select folio from r1 where perfil_id = '95000000-0000-4000-a000-000000000011'), true);
set local role anon;
select results_eq(format($$ select valido, nombre, evento, concepto from public.verificar_folio(%L) $$, current_setting('t.folio')),
  $$ values (true, 'Pía Uno'::text, 'Semana R'::text, 'participante'::text) $$, 'K8: verificar_folio funciona sin sesión');
select is((select valido from public.verificar_folio(lower(' ' || current_setting('t.folio') || ' '))), true,
  'RN-65: sin distinguir mayúsculas ni espacios');
select results_eq($$ select valido, nombre from public.verificar_folio('EVT-2000-ZZZZZZ') $$,
  $$ values (false, null::text) $$, 'Folio inexistente → no válido, sin datos');
reset role;
select ok(not exists (
    select 1 from pg_proc p, unnest(p.proargnames) a
    where p.proname = 'verificar_folio' and a ~ '(correo|telefono)'),
  'K5: verificar_folio no expone correo ni teléfono');

-- RN-64, D59 · gafetes_disponibles -----------------------------------------------------
set local role authenticated;
select pg_temp.como('95000000-0000-4000-a000-000000000011');
select results_eq($$ select evento_id, plantilla_id from public.gafetes_disponibles() order by nombre $$,
  $$ values ('95000000-0000-4000-c000-000000000080'::uuid, null::uuid),
            ('95000000-0000-4000-c000-000000000090'::uuid, '95000000-0000-4000-d000-000000000003'::uuid),
            ('95000000-0000-4000-c000-0000000000c0'::uuid, null::uuid) $$,
  'D59: un gafete por raíz (Feria G con dos actividades da uno) y por autónomo (también cerrado); solo eventos sin terminar');
select pg_temp.como('95000000-0000-4000-a000-000000000012');
select is((select count(*)::int from public.gafetes_disponibles()), 0, 'Inscripción cancelada → sin gafete');

-- Políticas de Storage -----------------------------------------------------------------
select pg_temp.como('95000000-0000-4000-a000-000000000011');
select ok(public.es_plantilla_legible('95000000-0000-4000-c000-000000000090/95000000-0000-4000-d000-000000000003.png'),
  'El inscrito lee la imagen de la plantilla de gafete activa de su evento');
select ok(not public.es_plantilla_legible('95000000-0000-4000-c000-0000000000a0/95000000-0000-4000-d000-000000000002.jpg'),
  'pero no las de constancia');
select ok(public.es_constancia_legible(format('95000000-0000-4000-c000-0000000000a0/%s.pdf', current_setting('t.folio'))),
  'El dueño lee el PDF de su constancia');
select pg_temp.como('95000000-0000-4000-a000-000000000012');
select ok(not public.es_constancia_legible(format('95000000-0000-4000-c000-0000000000a0/%s.pdf', current_setting('t.folio'))),
  'Otro participante no');
select pg_temp.como('95000000-0000-4000-a000-000000000001');
select ok(public.es_plantilla_gestionable('95000000-0000-4000-c000-0000000000a0/95000000-0000-4000-d000-000000000009.png'),
  'El ORG sube imágenes de plantilla a su evento');
select ok(not public.es_plantilla_gestionable('95000000-0000-4000-c000-000000000070/95000000-0000-4000-d000-000000000009.png'),
  'pero no a uno ajeno');

select * from finish();
rollback;
