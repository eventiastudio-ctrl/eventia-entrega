-- Paso 2: reglas de cuenta en BD (RF01, D41). El teléfono se guarda con 10 dígitos o nulo.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('60000000-0000-4000-a000-000000000001', 'tel@prueba.test', '{"nombre_completo":"Con Tel","telefono":"9991234567"}'),
  ('60000000-0000-4000-a000-000000000002', 'sintel@prueba.test', '{"nombre_completo":"Sin Tel","telefono":"  "}');
select is((select telefono from public.perfiles where id = '60000000-0000-4000-a000-000000000001')::text,
          '9991234567', 'D41: teléfono de 10 dígitos se guarda');
select is((select telefono from public.perfiles where id = '60000000-0000-4000-a000-000000000002'),
          null, 'D41: teléfono vacío → nulo');

select throws_ok(
  $$ insert into auth.users (id, email, raw_user_meta_data) values
     ('60000000-0000-4000-a000-000000000003', 'malo@prueba.test', '{"nombre_completo":"Malo","telefono":"999-123"}') $$,
  '23514', null, 'D41: teléfono con formato inválido no crea la cuenta');
select is((select count(*)::int from public.perfiles where correo = 'malo@prueba.test'), 0,
          'A2: si falla, no se crea nada');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$ update public.perfiles set telefono = '12345' where id = '60000000-0000-4000-a000-000000000001' $$,
  '23514', null, 'D41: P3 no guarda un teléfono inválido');
reset role;

select * from finish();
rollback;
