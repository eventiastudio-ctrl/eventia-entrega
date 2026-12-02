-- Pruebas A1–A3 (RF-01) y RN-40/41. Ver docs/08-plan-pruebas.md §Auth y perfil.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- A1: registro crea perfil y credencial activa ---------------------------------
insert into auth.users (id, email, raw_user_meta_data)
values ('10000000-0000-4000-a000-000000000001', 'a1@prueba.test',
        '{"nombre_completo":"Prueba Uno","telefono":"9991234567"}');

select is(
  (select nombre_completo::text from public.perfiles where id = '10000000-0000-4000-a000-000000000001'),
  'Prueba Uno', 'A1: se crea el perfil con el nombre de los metadatos');
select is(
  (select rol_plataforma::text from public.perfiles where id = '10000000-0000-4000-a000-000000000001'),
  'usuario', 'A1: rol_plataforma por defecto = usuario');
select is(
  (select count(*)::int from public.credenciales
    where perfil_id = '10000000-0000-4000-a000-000000000001' and estado = 'activa'),
  1, 'A1/RN-40: se crea exactamente una credencial activa');
select ok(
  (select length(codigo) >= 43 and codigo !~ '[^A-Za-z0-9_-]'
     from public.credenciales where perfil_id = '10000000-0000-4000-a000-000000000001'),
  'RN-41: código base64url de al menos 43 caracteres');
select ok(
  (select position(replace(perfil_id::text, '-', '') in codigo) = 0 and codigo <> id::text
     from public.credenciales where perfil_id = '10000000-0000-4000-a000-000000000001'),
  'C1/RN-41: el código no contiene IDs internos');

-- Sin nombre en metadatos: se usa la parte local del correo
insert into auth.users (id, email) values ('10000000-0000-4000-a000-000000000002', 'sin.nombre@prueba.test');
select is(
  (select nombre_completo::text from public.perfiles where id = '10000000-0000-4000-a000-000000000002'),
  'sin.nombre', 'A1: nombre por defecto = parte local del correo');

-- A2: correo duplicado no crea nada -------------------------------------------
select throws_ok(
  $$ insert into auth.users (id, email) values ('10000000-0000-4000-a000-000000000003', 'a1@prueba.test') $$,
  '23505', null, 'A2: correo duplicado falla');
select is(
  (select count(*)::int from public.perfiles where id = '10000000-0000-4000-a000-000000000003'),
  0, 'A2: no se crea perfil');

-- RN-92: cambio de correo en Auth se refleja en perfiles
update auth.users set email = 'nuevo@prueba.test' where id = '10000000-0000-4000-a000-000000000002';
select is(
  (select correo::text from public.perfiles where id = '10000000-0000-4000-a000-000000000002'),
  'nuevo@prueba.test', 'RN-92: perfiles.correo sigue a auth.users.email');

-- A3: un PART no puede hacerse administrador ----------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-a000-000000000001","role":"authenticated"}', true);

select throws_ok(
  $$ update public.perfiles set rol_plataforma = 'administrador' where id = '10000000-0000-4000-a000-000000000001' $$,
  '42501', null, 'A3: UPDATE de rol_plataforma denegado');
select lives_ok(
  $$ update public.perfiles set nombre_completo = 'Prueba Uno Editado' where id = '10000000-0000-4000-a000-000000000001' $$,
  'RF-01: el usuario edita su propio nombre');

reset role;
select is(
  (select rol_plataforma::text from public.perfiles where id = '10000000-0000-4000-a000-000000000001'),
  'usuario', 'A3: rol_plataforma sigue siendo usuario');

select * from finish();
rollback;
