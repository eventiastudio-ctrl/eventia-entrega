-- scripts/cuentas-terror.sql — SOLO BD LOCAL, antes del despliegue (2026-11-30).
-- Borra TODOS los datos de ejemplo (usuarios, eventos, inscripciones…) y deja 6 cuentas:
-- 3 administradores de plataforma y 3 participantes, con nombres de personajes de terror.
-- La bitácora (`auditoria`) se conserva: es inmutable. Se deshace con `npm run db:reset`
-- (vuelve el seed, que las pruebas E2E necesitan).
--
-- Uso (la contraseña se pasa como variable; no se guarda en el repositorio):
--   docker exec -i supabase_db_eventia psql -U postgres -v ON_ERROR_STOP=1 -v contrasena='<contraseña>' \
--     < scripts/cuentas-terror.sql
-- Los roles de organizador, responsable y personal de apoyo NO son cuentas: se dan por evento
-- (solicitud aprobada, designación o código de invitación).
-- Nunca se ejecuta contra producción: ahí no se carga seed y las cuentas se crean registrándose.
begin;

delete from public.conflictos_asistencia;
delete from public.asistencias;
delete from public.constancias;
delete from public.credenciales;
delete from public.inscripciones;
delete from public.notificaciones;
delete from public.invitaciones;
delete from public.membresias_evento;
delete from public.plantillas;
delete from public.sesiones;
delete from public.errores_cliente;
delete from public.limites_intentos;
delete from public.limites_validacion;
delete from public.eventos where evento_padre_id is not null;
delete from public.eventos;
delete from public.revisiones_solicitud;
delete from public.solicitudes_evento;
delete from public.organizaciones;
delete from auth.users;   -- los perfiles se borran en cascada

with usuarios (id, email, nombre) as (
  values
    ('00000000-0000-4000-a000-0000000000a1'::uuid, 'dracula@eventia.test',    'Conde Drácula'),
    ('00000000-0000-4000-a000-0000000000a2'::uuid, 'freddy@eventia.test',     'Freddy Krueger'),
    ('00000000-0000-4000-a000-0000000000a3'::uuid, 'pennywise@eventia.test',  'Pennywise'),
    ('00000000-0000-4000-a000-0000000000b1'::uuid, 'jason@eventia.test',      'Jason Voorhees'),
    ('00000000-0000-4000-a000-0000000000b2'::uuid, 'samara@eventia.test',     'Samara Morgan'),
    ('00000000-0000-4000-a000-0000000000b3'::uuid, 'michael@eventia.test',    'Michael Myers')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt(:'contrasena', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('nombre_completo', u.nombre), now(), now(),
  '', '', '', ''
from usuarios u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u;

update public.perfiles set rol_plataforma = 'administrador'
 where id in ('00000000-0000-4000-a000-0000000000a1', '00000000-0000-4000-a000-0000000000a2', '00000000-0000-4000-a000-0000000000a3');

select p.nombre_completo, u.email, p.rol_plataforma from public.perfiles p join auth.users u on u.id = p.id order by u.email;
commit;
