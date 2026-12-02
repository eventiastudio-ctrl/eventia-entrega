-- RN-110a: un visitante (anon) lee las sesiones de los eventos del catálogo y de ningún otro.
-- Regresión: sesiones_evento llama a es_miembro(), revocada a anon, y fallaba para visitantes.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email) values ('97000000-0000-4000-a000-000000000001', 'org@pub.test');
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('97000000-0000-4000-b000-000000000001', 'Org sesiones públicas', 'universidad', 'o@pub.test', '97000000-0000-4000-a000-000000000001');
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, requiere_inscripcion, estado)
values
  ('97000000-0000-4000-c000-000000000001', '97000000-0000-4000-b000-000000000001', '97000000-0000-4000-a000-000000000001',
   'taller', 'Publicado', 'Aula', now() + interval '5 days', now() + interval '8 days', true, 'publicado'),
  ('97000000-0000-4000-c000-000000000002', '97000000-0000-4000-b000-000000000001', '97000000-0000-4000-a000-000000000001',
   'taller', 'Borrador', 'Aula', now() + interval '5 days', now() + interval '8 days', true, 'borrador');
insert into public.sesiones (evento_id, inicia_en, termina_en) values
  ('97000000-0000-4000-c000-000000000001', now() + interval '5 days', now() + interval '5 days 2 hours'),
  ('97000000-0000-4000-c000-000000000002', now() + interval '5 days', now() + interval '5 days 2 hours');

set local role anon;
select lives_ok($$ select * from public.sesiones_publicas $$, 'anon puede consultar sesiones_publicas');
select is((select count(*)::int from public.sesiones_publicas where evento_id = '97000000-0000-4000-c000-000000000001'), 1,
  'anon ve la sesión de un evento publicado');
select is((select count(*)::int from public.sesiones_publicas where evento_id = '97000000-0000-4000-c000-000000000002'), 0,
  'anon no ve la sesión de un borrador');
select throws_ok($$ insert into public.sesiones_publicas (evento_id) values (null) $$, '42501', null, 'anon no escribe en la vista');

select throws_ok($$ select * from public.sesiones_evento $$, '42501', null, 'anon ya no tiene permiso sobre sesiones_evento (fallaba por es_miembro)');

select * from finish();
rollback;
