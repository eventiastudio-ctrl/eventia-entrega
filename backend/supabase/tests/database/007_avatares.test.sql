-- Paso 2: foto de perfil (RF20, 11 §8, BD-14, RN-95). Bucket privado `avatares`,
-- ruta {perfil_id}/avatar.{ext}; solo el dueño escribe y lee (los miembros, en el paso 7).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- La Storage API activa esto antes de borrar y luego aplica la RLS; aquí se imita
-- para probar la política (sin esto, storage.protect_delete rechaza todo DELETE directo).
select set_config('storage.allow_delete_query', 'true', true);

select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatares' $$,
  $$ values (false, 1048576::bigint, array['image/jpeg','image/png','image/webp']) $$,
  '11 §8: bucket avatares privado, 1 MB, JPG/PNG/WebP');

insert into auth.users (id, email) values
  ('70000000-0000-4000-a000-000000000001', 'dueno@prueba.test'),
  ('70000000-0000-4000-a000-000000000002', 'otro@prueba.test'),
  ('70000000-0000-4000-a000-000000000003', 'susp@prueba.test');
update public.perfiles set suspendido_en = now(), motivo_suspension = 'Prueba'
 where id = '70000000-0000-4000-a000-000000000003';

-- Dueño -------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"70000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatares', '70000000-0000-4000-a000-000000000001/avatar.jpg', '70000000-0000-4000-a000-000000000001') $$,
  'RF20: el dueño sube su foto a su carpeta');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatares', '70000000-0000-4000-a000-000000000002/avatar.jpg', '70000000-0000-4000-a000-000000000001') $$,
  '42501', null, 'BD-14: no sube a la carpeta de otro');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatares', '70000000-0000-4000-a000-000000000001/otra.jpg', '70000000-0000-4000-a000-000000000001') $$,
  '42501', null, 'BD-14: solo el nombre avatar.{ext}');
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 1, 'El dueño ve su foto');

update public.perfiles set avatar_url = '70000000-0000-4000-a000-000000000001/avatar.jpg'
 where id = '70000000-0000-4000-a000-000000000001';
select throws_ok(
  $$ update public.perfiles set avatar_url = '70000000-0000-4000-a000-000000000002/avatar.jpg'
      where id = '70000000-0000-4000-a000-000000000001' $$,
  '23514', null, 'BD-14: avatar_url solo apunta a la carpeta propia');

-- Otro usuario ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"70000000-0000-4000-a000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 0, 'RN-90: no ve fotos ajenas');
update storage.objects set name = '70000000-0000-4000-a000-000000000002/avatar.jpg'
 where bucket_id = 'avatares';
delete from storage.objects where bucket_id = 'avatares';

-- Suspendido ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"70000000-0000-4000-a000-000000000003","role":"authenticated"}', true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id)
     values ('avatares', '70000000-0000-4000-a000-000000000003/avatar.jpg', '70000000-0000-4000-a000-000000000003') $$,
  '42501', null, 'RN-95 / 02 regla 7: el suspendido no sube foto');

-- anon ----------------------------------------------------------------------------------
reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 0, 'anon no ve fotos');
reset role;

select is((select name from storage.objects where bucket_id = 'avatares'),
          '70000000-0000-4000-a000-000000000001/avatar.jpg', 'El otro no pudo mover ni borrar la foto');

-- El dueño puede reemplazarla y borrarla
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"70000000-0000-4000-a000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$ update storage.objects set metadata = '{"x":1}'
      where bucket_id = 'avatares' and name = '70000000-0000-4000-a000-000000000001/avatar.jpg' $$,
  'RF20: el dueño reemplaza su foto (upsert)');
delete from storage.objects where bucket_id = 'avatares';
reset role;
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 0, 'RF20: el dueño quita su foto');

select * from finish();
rollback;
