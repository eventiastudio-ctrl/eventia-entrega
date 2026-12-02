-- Paso 5: gestión de eventos (RF04, RF05, RF19, RF27). E3–E10 de 08, RLS de escritura de
-- eventos (02), cambiar_estado_evento (RN-04, 06, 16, 18; D8; D45), configurar_evento (RN-54,
-- RN-62), evento_modificado (D46), vista eventos_publicos (RN-05, RN-94) y bucket portadas (11 §8).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(51);

select set_config('storage.allow_delete_query', 'true', true);

-- Datos -------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('90000000-0000-4000-a000-000000000001', 'org@prueba.test'),
  ('90000000-0000-4000-a000-000000000002', 'otro@prueba.test'),
  ('90000000-0000-4000-a000-000000000003', 'inscrito@prueba.test');

insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('90000000-0000-4000-b000-000000000001', 'Org prueba eventos', 'universidad', 'o@prueba.test',
        '90000000-0000-4000-a000-000000000001');

-- R: agrupador con lugar · B: autónomo sin lugar · D: agrupador vacío · P: cerrado y terminado hace 20 días
-- F: agrupador publicado con F1 publicada · S: publicado y suspendido
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en,
                            es_agrupador, aforo_maximo, estado, suspendido_en, motivo_suspension)
values
  ('90000000-0000-4000-c000-00000000000a', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'feria', 'R', 'Aula', now() + interval '10 days', now() + interval '20 days', true, 100, 'borrador', null, null),
  ('90000000-0000-4000-c000-00000000000b', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'taller', 'B', null, now() + interval '5 days', now() + interval '6 days', false, null, 'borrador', null, null),
  ('90000000-0000-4000-c000-00000000000d', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'feria', 'D', 'Patio', now() + interval '5 days', now() + interval '6 days', true, null, 'borrador', null, null),
  ('90000000-0000-4000-c000-000000000001', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'taller', 'P', 'Aula', now() - interval '21 days', now() - interval '20 days', false, null, 'cerrado', null, null),  -- terminó hace > 15 días (D48)
  ('90000000-0000-4000-c000-00000000000f', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'feria', 'F', 'Patio', now() + interval '5 days', now() + interval '8 days', true, null, 'publicado', null, null),
  ('90000000-0000-4000-c000-000000000005', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-a000-000000000001',
   'taller', 'S', 'Aula', now() + interval '5 days', now() + interval '6 days', false, null, 'publicado', now(), 'Prueba');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values ('90000000-0000-4000-c000-0000000000f1', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-c000-00000000000f',
        '90000000-0000-4000-a000-000000000001', 'taller', 'F1', 'Patio', now() + interval '6 days', now() + interval '7 days', 'publicado');

insert into public.membresias_evento (evento_id, usuario_id, rol)
select id, '90000000-0000-4000-a000-000000000001', 'organizador_principal'
from public.eventos where evento_padre_id is null and organizacion_id = '90000000-0000-4000-b000-000000000001';

select is((select porcentaje_minimo_constancia::int from public.eventos where id = '90000000-0000-4000-c000-00000000000a'),
          80, 'E10: porcentaje_minimo_constancia vale 80 por defecto');

-- RN-17 (E7) ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.eventos (organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en, aforo_maximo)
     values ('90000000-0000-4000-b000-000000000001', '90000000-0000-4000-c000-00000000000a',
             '90000000-0000-4000-a000-000000000001', 'taller', 'X', now() + interval '11 days',
             now() + interval '12 days', 200) $$,
  'P0001', 'AFORO_EXCEDE_PADRE', 'E7: actividad con aforo mayor al del padre');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo)
values ('90000000-0000-4000-c000-0000000000a1', '90000000-0000-4000-b000-000000000001', '90000000-0000-4000-c000-00000000000a',
        '90000000-0000-4000-a000-000000000001', 'taller', 'A1', 'Aula 1', now() + interval '11 days', now() + interval '12 days', 50);
select throws_ok(
  $$ update public.eventos set aforo_maximo = 40 where id = '90000000-0000-4000-c000-00000000000a' $$,
  'P0001', 'AFORO_EXCEDE_PADRE', 'E7: bajar el aforo del padre por debajo de una actividad');
select lives_ok(
  $$ insert into public.eventos (organizacion_id, evento_padre_id, creado_por, tipo, nombre, inicia_en, termina_en)
     values ('90000000-0000-4000-b000-000000000001', '90000000-0000-4000-c000-00000000000a',
             '90000000-0000-4000-a000-000000000001', 'taller', 'Sin aforo', now() + interval '11 days', now() + interval '12 days') $$,
  'RN-17: sin aforo propio se permite (el del padre se aplica al inscribir)');
delete from public.eventos where nombre = 'Sin aforo';

insert into public.inscripciones (evento_id, perfil_id) values
  ('90000000-0000-4000-c000-00000000000a', '90000000-0000-4000-a000-000000000003'),
  ('90000000-0000-4000-c000-0000000000a1', '90000000-0000-4000-a000-000000000003');

-- Escritura directa del ORG (02) -------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ update public.eventos set lugar = 'Aula Magna', descripcion = 'Feria anual'
     where id = '90000000-0000-4000-c000-00000000000a' $$,
  '02: el ORG edita los datos de su evento');
select throws_ok(
  $$ update public.eventos set estado = 'publicado' where id = '90000000-0000-4000-c000-00000000000a' $$,
  '42501', null, 'BD-07: el estado no se cambia con UPDATE directo');
select throws_ok(
  $$ update public.eventos set porcentaje_minimo_constancia = 10 where id = '90000000-0000-4000-c000-00000000000a' $$,
  '42501', null, 'RF27: la configuración solo por configurar_evento');
select lives_ok(
  $$ insert into public.eventos (id, evento_padre_id, tipo, nombre, inicia_en, termina_en)
     values ('90000000-0000-4000-c000-0000000000a2', '90000000-0000-4000-c000-00000000000a', 'taller', 'A2',
             now() + interval '13 days', now() + interval '14 days') $$,
  '02: el ORG crea actividades de su raíz');
select lives_ok(
  $$ with n as (
       insert into public.eventos (evento_padre_id, tipo, nombre, inicia_en, termina_en)
       values ('90000000-0000-4000-c000-00000000000a', 'taller', 'Con returning', now() + interval '13 days', now() + interval '14 days')
       returning id)
     delete from public.eventos where id in (select id from n) $$,
  'P16: el INSERT con RETURNING (lo que hace .select() del cliente) pasa la política SELECT');
select results_eq(
  $$ select organizacion_id, creado_por, estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000a2' $$,
  $$ values ('90000000-0000-4000-b000-000000000001'::uuid, '90000000-0000-4000-a000-000000000001'::uuid, 'borrador') $$,
  'La actividad toma la organización del padre (RN-09), creado_por del usuario y nace en borrador');
select throws_ok(
  $$ insert into public.eventos (tipo, nombre, inicia_en, termina_en)
     values ('taller', 'Raíz', now() + interval '1 day', now() + interval '2 days') $$,
  '42501', null, 'RN-08: el ORG no crea eventos raíz (nacen de una solicitud)');

select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
update public.eventos set nombre = 'Hackeado' where id = '90000000-0000-4000-c000-00000000000a';
reset role;
select is((select nombre::text from public.eventos where id = '90000000-0000-4000-c000-00000000000a'),
          'R', '02: un no miembro no edita el evento');
set local role authenticated;
select throws_ok(
  $$ insert into public.eventos (evento_padre_id, tipo, nombre, inicia_en, termina_en)
     values ('90000000-0000-4000-c000-00000000000a', 'taller', 'Intrusa', now() + interval '11 days', now() + interval '12 days') $$,
  '42501', null, '02: un no miembro no crea actividades');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'publicado') $$,
  'P0001', 'SIN_PERMISO', 'Un no miembro no cambia el estado');
select throws_ok(
  $$ select public.configurar_evento('90000000-0000-4000-c000-00000000000a', true, 50) $$,
  'P0001', 'SIN_PERMISO', 'Un no miembro no configura');

-- cambiar_estado_evento ------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-0000000000a1', 'publicado') $$,
  'P0001', 'TRANSICION_INVALIDA', 'E3: publicar una actividad con el padre en borrador');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000b', 'publicado') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'E8: publicar sin lugar');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000d', 'publicado') $$,
  'P0001', 'DATOS_INCOMPLETOS', 'RN-18: publicar un agrupador sin actividades');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'inventado') $$,
  'P0001', 'TRANSICION_INVALIDA', 'Estado desconocido');
select is((select estado::text from public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'publicado')),
          'publicado', 'RN-04: borrador → publicado devuelve el evento');
select lives_ok($$ select public.cambiar_estado_evento('90000000-0000-4000-c000-0000000000a1', 'publicado') $$,
                'RN-06: con el padre publicado, la actividad se publica');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'borrador') $$,
  'P0001', 'TRANSICION_INVALIDA', 'RN-04: no se despublica con inscripciones');
select lives_ok($$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000f', 'borrador') $$,
                'D45: despublica un agrupador sin inscripciones');
select is((select estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000f1'),
          'borrador', 'D45: sus actividades publicadas vuelven a borrador');

-- D46: evento_modificado a inscritos al cambiar fecha, hora o lugar
update public.eventos set lugar = 'Auditorio' where id = '90000000-0000-4000-c000-00000000000a';
update public.eventos set nombre = 'R renombrado' where id = '90000000-0000-4000-c000-00000000000a';

select lives_ok($$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'cerrado') $$,
                'RN-04: publicado → cerrado');
select is((select estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000a1'),
          'cerrado', 'RN-06: cerrar el agrupador cierra sus actividades publicadas');
select is((select estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000a2'),
          'borrador', 'La actividad en borrador no cambia al cerrar');
select lives_ok($$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'publicado') $$,
                'E6: reabrir un cerrado que no ha terminado');
select is((select estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000a1'),
          'cerrado', 'RN-06: reabrir no reabre las actividades');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-000000000001', 'publicado') $$,
  'P0001', 'TRANSICION_INVALIDA', 'E6: no se reabre un evento que ya terminó');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-000000000005', 'cerrado') $$,
  'P0001', 'EVENTO_SUSPENDIDO', 'RN-94: un evento suspendido queda en solo lectura');

-- configurar_evento (E10) --------------------------------------------------------------
select throws_ok(
  $$ select public.configurar_evento('90000000-0000-4000-c000-00000000000a', true, 101) $$,
  'P0001', 'DATOS_INCOMPLETOS', 'E10: porcentaje fuera de 0–100');
select lives_ok($$ select public.configurar_evento('90000000-0000-4000-c000-00000000000a', true, 70) $$,
                'RF27: configurar_evento');

-- DELETE (02) ----------------------------------------------------------------------------
delete from public.eventos where id in ('90000000-0000-4000-c000-0000000000a2', '90000000-0000-4000-c000-00000000000b');
reset role;
select results_eq(
  $$ select nombre::text from public.eventos
      where id in ('90000000-0000-4000-c000-0000000000a2', '90000000-0000-4000-c000-00000000000b') $$,
  $$ values ('B') $$,
  '02 y D47: se elimina la actividad en borrador sin inscripciones; el raíz no (se cancela)');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

-- Cancelar (E4, D8) ----------------------------------------------------------------------
select lives_ok($$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'cancelado') $$,
                'E4: cancelar el agrupador');
select is((select estado::text from public.eventos where id = '90000000-0000-4000-c000-0000000000a1'),
          'cancelado', 'E4: la actividad se cancela en cascada');
select throws_ok(
  $$ select public.cambiar_estado_evento('90000000-0000-4000-c000-00000000000a', 'publicado') $$,
  'P0001', 'TRANSICION_INVALIDA', 'RN-04: cancelado es final');
update public.eventos set nombre = 'Otro' where id = '90000000-0000-4000-c000-00000000000a';
reset role;
select is((select nombre::text from public.eventos where id = '90000000-0000-4000-c000-00000000000a'),
          'R renombrado', 'Un evento cancelado ya no se edita');
set local role authenticated;

-- Lectura -------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select is((select count(*)::int from public.eventos where id = '90000000-0000-4000-c000-00000000000a'),
          1, 'E9: el inscrito ve el evento cancelado');
select is((select count(*)::int from public.eventos where id = '90000000-0000-4000-c000-00000000000b'),
          0, 'Un no miembro no ve un borrador');

reset role;
set local role anon;
select is(
  (select array_agg(nombre order by nombre) from public.eventos_publicos
    where organizacion_id = '90000000-0000-4000-b000-000000000001'),
  null::varchar[], 'E5: el catálogo no muestra borrador, cancelado, terminado ni suspendido');
reset role;
update public.eventos set estado = 'publicado' where id = '90000000-0000-4000-c000-00000000000f';
update public.eventos set estado = 'cerrado' where id = '90000000-0000-4000-c000-00000000000d';
set local role anon;
select results_eq(
  $$ select nombre::text, estado::text from public.eventos_publicos
      where organizacion_id = '90000000-0000-4000-b000-000000000001' order by nombre $$,
  $$ values ('D', 'cerrado'), ('F', 'publicado') $$,
  'E5: publicado y cerrado sin terminar (con su estado para la etiqueta); F1 en borrador no sale');

-- Notificaciones y auditoría ---------------------------------------------------------------
reset role;
select is((select count(*)::int from public.notificaciones
            where perfil_id = '90000000-0000-4000-a000-000000000003' and tipo = 'evento_modificado'),
          1, 'D46: un aviso por cambio de lugar; renombrar no avisa');
select is((select count(*)::int from public.notificaciones
            where perfil_id = '90000000-0000-4000-a000-000000000003' and tipo = 'evento_cancelado'),
          1, 'D8: un aviso de cancelación por persona aunque esté inscrita en el raíz y en la actividad');
select ok(exists (select 1 from public.auditoria where accion = 'evento_estado_cambiado'
                   and entidad_id = '90000000-0000-4000-c000-00000000000a'
                   and detalle @> '{"de":"cerrado","a":"publicado"}'), 'D16: reabrir se audita con de/a');
select ok(exists (select 1 from public.auditoria where accion = 'evento_configurado'
                   and entidad_id = '90000000-0000-4000-c000-00000000000a'), 'RF27: configurar se audita');
select results_eq(
  $$ select permite_entrada_excepcional, porcentaje_minimo_constancia::int from public.eventos
      where id = '90000000-0000-4000-c000-00000000000a' $$,
  $$ values (true, 70) $$, 'RF27: valores guardados');

-- Portadas (11 §8) -----------------------------------------------------------------------
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'portadas' $$,
  $$ values (true, 2097152::bigint, array['image/jpeg','image/png','image/webp']) $$,
  '11 §8: bucket portadas público, 2 MB, JPG/PNG/WebP');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('portadas', '90000000-0000-4000-c000-00000000000f/portada.jpg', '90000000-0000-4000-a000-000000000001') $$,
  'El ORG sube la portada de su evento');
select throws_ok(
  $$ update public.eventos set portada_url = '90000000-0000-4000-c000-00000000000d/portada.jpg'
      where id = '90000000-0000-4000-c000-00000000000f' $$,
  '23514', null, 'portada_url apunta a la carpeta del propio evento');
select set_config('request.jwt.claims', '{"sub":"90000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('portadas', '90000000-0000-4000-c000-00000000000d/portada.jpg', '90000000-0000-4000-a000-000000000002') $$,
  '42501', null, 'Un no miembro no sube portadas');

select * from finish();
rollback;
