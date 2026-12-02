-- Paso 4 (navegación, D44): cada usuario lee sus propias membresías para saber si
-- mostrar la pestaña «Organizar» (02: membresias_evento SELECT 🔒 propias). Desde el paso 6
-- (014) el ORG y el RESP también leen el equipo de su evento; el retiro va por RPC (011).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

set local role authenticated;

-- Organizadora del seed
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select ok(
  exists (select 1 from public.membresias_evento where usuario_id = '00000000-0000-4000-a000-000000000002'),
  'ORG ve su propia membresía (y, desde el paso 6, la de su equipo: 011)');
select throws_ok(
  $$ insert into public.membresias_evento (evento_id, usuario_id, rol)
     values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000004', 'personal_apoyo') $$,
  '42501', null, 'Regla 2: sin INSERT directo en membresias_evento');
select throws_ok(
  $$ delete from public.membresias_evento $$,
  '42501', null, 'Sin DELETE directo: el retiro va por retirar_miembro (011)');

-- Staff del seed
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select results_eq(
  $$ select distinct rol::text from public.membresias_evento $$,
  $$ values ('personal_apoyo') $$,
  'STAFF ve su propia membresía');

-- Participante del seed (sin membresías)
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.membresias_evento), 0, 'PART sin membresías no ve ninguna');

-- Anónimo
reset role;
set local role anon;
select throws_ok($$ select 1 from public.membresias_evento $$, '42501', null, 'ANON no lee membresías');

select * from finish();
rollback;
