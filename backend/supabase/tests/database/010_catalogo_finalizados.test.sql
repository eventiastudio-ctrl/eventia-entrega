-- D48 (RN-05): un evento terminado sigue en el catálogo marcado «Finalizado» durante 15 días
-- después de termina_en, esté publicado o cerrado. Una actividad sigue mientras su evento
-- principal no haya terminado. Vista eventos_publicos (anon) y esta_en_catalogo (RLS).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(8);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-a000-000000000001', 'org@final.test'),
  ('a0000000-0000-4000-a000-000000000002', 'ajeno@final.test');
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('a0000000-0000-4000-b000-000000000001', 'Org finalizados', 'universidad', 'o@final.test',
        'a0000000-0000-4000-a000-000000000001');

-- A: publicado, terminó hace 3 días · B: cerrado, hace 14 · C: publicado, hace 16
-- G: agrupador en curso con G1 terminada hace 20 días · H: agrupador cerrado terminado hace 20 con H1
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, es_agrupador, estado)
values
  ('a0000000-0000-4000-c000-00000000000a', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-a000-000000000001',
   'taller', 'A', 'Aula', now() - interval '4 days', now() - interval '3 days', false, 'publicado'),
  ('a0000000-0000-4000-c000-00000000000b', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-a000-000000000001',
   'taller', 'B', 'Aula', now() - interval '15 days', now() - interval '14 days', false, 'cerrado'),
  ('a0000000-0000-4000-c000-00000000000c', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-a000-000000000001',
   'taller', 'C', 'Aula', now() - interval '17 days', now() - interval '16 days', false, 'publicado'),
  ('a0000000-0000-4000-c000-00000000000d', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-a000-000000000001',
   'feria', 'G', 'Patio', now() - interval '30 days', now() + interval '2 days', true, 'publicado'),
  ('a0000000-0000-4000-c000-00000000000e', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-a000-000000000001',
   'feria', 'H', 'Patio', now() - interval '30 days', now() - interval '20 days', true, 'cerrado');
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values
  ('a0000000-0000-4000-c000-0000000000d1', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-c000-00000000000d',
   'a0000000-0000-4000-a000-000000000001', 'taller', 'G1', 'Patio', now() - interval '21 days', now() - interval '20 days', 'publicado'),
  ('a0000000-0000-4000-c000-0000000000e1', 'a0000000-0000-4000-b000-000000000001', 'a0000000-0000-4000-c000-00000000000e',
   'a0000000-0000-4000-a000-000000000001', 'taller', 'H1', 'Patio', now() - interval '26 days', now() - interval '25 days', 'publicado');

set local role anon;
select results_eq(
  $$ select nombre::text from public.eventos_publicos
      where organizacion_id = 'a0000000-0000-4000-b000-000000000001' and evento_padre_id is null order by nombre $$,
  $$ values ('A'), ('B'), ('G') $$,
  'D48: terminados hace ≤ 15 días siguen (publicado o cerrado); hace más, no');
select is((select estado::text from public.eventos_publicos where nombre = 'A' and organizacion_id = 'a0000000-0000-4000-b000-000000000001'),
          'publicado', 'Conserva su estado; «Finalizado» lo deduce el cliente de termina_en');
select is((select count(*)::int from public.eventos_publicos where nombre = 'G1'), 1,
          'D48: la actividad terminada sigue mientras su evento principal no termina');
select is((select count(*)::int from public.eventos_publicos where nombre = 'H1'), 0,
          'D48: con el principal terminado hace > 15 días, la actividad sale');
select is((select count(*)::int from public.eventos_publicos where nombre = 'C'), 0,
          'D48: terminado hace 16 días ya no sale');
reset role;

-- La política de eventos usa la misma ventana
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select ok(public.esta_en_catalogo('a0000000-0000-4000-c000-00000000000a'), 'esta_en_catalogo: A sí');
select ok(not public.esta_en_catalogo('a0000000-0000-4000-c000-00000000000c'), 'esta_en_catalogo: C no');
select ok(public.esta_en_catalogo('a0000000-0000-4000-c000-0000000000d1'), 'esta_en_catalogo: G1 sí (principal en curso)');

select * from finish();
rollback;
