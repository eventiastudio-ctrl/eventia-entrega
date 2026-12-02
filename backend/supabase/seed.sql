-- =============================================================================
-- seed.sql — datos de ejemplo SOLO para desarrollo local (`supabase db reset`).
-- Contraseña de todos los usuarios: Eventia123!
--
--   admin@eventia.test        Ana Administradora   rol_plataforma = administrador
--   organizador@eventia.test  Olga Organizadora    organizador_principal de "Semana Cultural"
--   staff@eventia.test        Saúl Staff           personal_apoyo de "Semana Cultural"
--   participante@eventia.test Pablo Participante   sin membresías; inscrito en varios eventos
--
-- Más cuentas y datos de trabajo en la segunda parte del archivo (ver su encabezado).
-- Cuentas del equipo, sin datos propios: dracula@, freddy@, pennywise@ (administradores) y
-- jason@, samara@, michael@ (participantes), todas @eventia.test.

-- Las fechas son relativas a now() para que los eventos siempre estén vigentes.
-- =============================================================================

-- Usuarios (los triggers crean perfiles y credenciales)
with usuarios (id, email, nombre) as (
  values
    ('00000000-0000-4000-a000-000000000001'::uuid, 'admin@eventia.test',        'Ana Administradora'),
    ('00000000-0000-4000-a000-000000000002'::uuid, 'organizador@eventia.test',  'Olga Organizadora'),
    ('00000000-0000-4000-a000-000000000003'::uuid, 'staff@eventia.test',        'Saúl Staff'),
    ('00000000-0000-4000-a000-000000000004'::uuid, 'participante@eventia.test', 'Pablo Participante')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Eventia123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('nombre_completo', u.nombre), now(), now(),
  '', '', '', ''
from usuarios u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@eventia.test';

update public.perfiles set rol_plataforma = 'administrador'
where id = '00000000-0000-4000-a000-000000000001';

-- Organización
insert into public.organizaciones (id, nombre, tipo, correo_contacto, sitio_web, creado_por)
values ('00000000-0000-4000-b000-000000000001', 'Facultad de Matemáticas', 'universidad',
        'eventos@matematicas.test', 'https://matematicas.example.org',
        '00000000-0000-4000-a000-000000000002');

-- Evento raíz agrupador (publicado) y sus actividades
-- Permite entrada excepcional (RF27): se configura en el raíz y sus actividades la heredan.
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, descripcion, lugar,
                            inicia_en, termina_en, es_agrupador, aforo_maximo, permite_entrada_excepcional, estado)
values ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-b000-000000000001',
        '00000000-0000-4000-a000-000000000002', 'semana_cultural', 'Semana Cultural 2026',
        'Una semana de talleres, concursos y presentaciones.', 'Campus de Ciencias Exactas',
        date_trunc('day', now()) - interval '1 day', date_trunc('day', now()) + interval '6 days',
        true, 200, true, 'publicado');

insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, descripcion,
                            lugar, inicia_en, termina_en, aforo_maximo, permite_entrada_excepcional, estado)
values
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-b000-000000000001',
   '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002',
   'taller', 'Taller de fotografía', 'Fotografía con celular para principiantes.', 'Aula 3',
   date_trunc('day', now()) + interval '16 hours', date_trunc('day', now()) + interval '18 hours',
   20, true, 'publicado'),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-b000-000000000001',
   '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002',
   'concurso', 'Concurso de baile', 'Inscripción por pareja.', 'Explanada',
   date_trunc('day', now()) + interval '2 days 17 hours', date_trunc('day', now()) + interval '2 days 20 hours',
   null, false, 'publicado'),
  ('00000000-0000-4000-c000-000000000004', '00000000-0000-4000-b000-000000000001',
   '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002',
   'conferencia', 'Conferencia de clausura', 'Por confirmar ponente.', 'Auditorio',
   date_trunc('day', now()) + interval '5 days 18 hours', date_trunc('day', now()) + interval '5 days 20 hours',
   150, false, 'borrador'),
  -- Siempre en curso tras el reset (empezó hace 30 min, termina en 3 h): para probar el escáner (paso 8)
  ('00000000-0000-4000-c000-000000000017', '00000000-0000-4000-b000-000000000001',
   '00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002',
   'otro', 'Muestra de cortometrajes', 'Proyección de cortos hechos por estudiantes.', 'Sala audiovisual',
   date_trunc('minute', now()) - interval '30 minutes', date_trunc('minute', now()) + interval '3 hours',
   30, false, 'publicado');

-- Solicitud aprobada que originó el evento (RN-08)
insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento, descripcion,
                                       justificacion, fecha_inicio_estimada, fecha_fin_estimada, estado,
                                       revisado_por, revisado_en, observaciones, evento_id)
values ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-b000-000000000001',
        'Semana Cultural 2026', 'semana_cultural', 'Evento anual de la facultad.',
        'Difusión cultural para la comunidad estudiantil.',
        current_date - 1, current_date + 6, 'aprobada',
        '00000000-0000-4000-a000-000000000001', now(), 'Aprobada para pruebas.',
        '00000000-0000-4000-c000-000000000001');

-- Solicitud pendiente para la bandeja del administrador (P28)
insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento, descripcion,
                                       justificacion, fecha_inicio_estimada, fecha_fin_estimada)
values ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-b000-000000000001',
        'Feria de Ciencias', 'feria', 'Exposición de proyectos estudiantiles.',
        'Mostrar los proyectos del semestre a la comunidad.',
        current_date + 30, current_date + 31);

-- Membresías
insert into public.membresias_evento (evento_id, usuario_id, rol)
values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000003', 'personal_apoyo');


-- =============================================================================
-- Segunda parte · datos de trabajo para probar las pantallas (contraseña: Eventia123!)
--
--   organizador2@eventia.test  Omar Organizador     ORG de «Congreso de Ingeniería de Software»,
--                                                   «Feria de Empleo» y «Torneo de Ajedrez» (suspendido)
--   responsable@eventia.test   Rosa Responsable     responsable de «Taller de fotografía»
--   solicitante@eventia.test   Sofía Solicitante    ORG de «Festival de Muralismo» (borrador recién aprobado);
--                                                   «Hackathon Mérida» rechazada una vez y reenviada (pendiente)
--   lucia@eventia.test         Lucía Estudiante     inscrita; «Concierto en el campus» rechazada
--   diego@eventia.test         Diego Estudiante     inscrito; aviso de evento cancelado
--   maria@eventia.test         María Fernanda López inscrita (llena el «Taller de Git»)
--   suspendido@eventia.test    Sergio Suspendido    cuenta suspendida (RN-95)
--
-- Estados que cubren los eventos: publicado (en curso y futuros), cerrado, borrador sin
-- lugar (no se puede publicar, RN-18), cancelado, terminado hace 3 días («Finalizado», D48)
-- y hace más de 15 (ya no sale en el catálogo),
-- organización suspendida, actividad llena, entrada libre (sin inscripción).
-- «Taller de contenedores con Docker» se traslapa con la conferencia magistral (D53, paso 7).
-- Invitaciones de «Semana Cultural» (paso 6): APYSEMANA2 activa (apoyo, 5 usos, 0 usados) y
-- REVCDA2345 revocada. «Muestra de cortometrajes» (Semana Cultural) siempre está en curso
-- tras el reset, con 3 inscritos y Lucía ya registrada (paso 8). Constancias: ver el final (paso 10).
-- Horas: «día + N horas» en UTC; Mérida es UTC−6 (p. ej. 15 h UTC = 9:00 en Mérida).
-- =============================================================================

with usuarios (id, email, nombre) as (
  values
    ('00000000-0000-4000-a000-000000000005'::uuid, 'organizador2@eventia.test', 'Omar Organizador'),
    ('00000000-0000-4000-a000-000000000006'::uuid, 'responsable@eventia.test',  'Rosa Responsable'),
    ('00000000-0000-4000-a000-000000000007'::uuid, 'lucia@eventia.test',        'Lucía Estudiante'),
    ('00000000-0000-4000-a000-000000000008'::uuid, 'diego@eventia.test',        'Diego Estudiante'),
    ('00000000-0000-4000-a000-000000000009'::uuid, 'solicitante@eventia.test',  'Sofía Solicitante'),
    ('00000000-0000-4000-a000-000000000010'::uuid, 'maria@eventia.test',        'María Fernanda López'),
    ('00000000-0000-4000-a000-000000000011'::uuid, 'suspendido@eventia.test',   'Sergio Suspendido'),
    -- Cuentas del equipo (2026-11-30): 3 administradores y 3 participantes, personajes de terror.
    ('00000000-0000-4000-a000-0000000000a1'::uuid, 'dracula@eventia.test',      'Conde Drácula'),
    ('00000000-0000-4000-a000-0000000000a2'::uuid, 'freddy@eventia.test',       'Freddy Krueger'),
    ('00000000-0000-4000-a000-0000000000a3'::uuid, 'pennywise@eventia.test',    'Pennywise'),
    ('00000000-0000-4000-a000-0000000000b1'::uuid, 'jason@eventia.test',        'Jason Voorhees'),
    ('00000000-0000-4000-a000-0000000000b2'::uuid, 'samara@eventia.test',       'Samara Morgan'),
    ('00000000-0000-4000-a000-0000000000b3'::uuid, 'michael@eventia.test',      'Michael Myers')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('Eventia123!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('nombre_completo', u.nombre), now(), now(),
  '', '', '', ''
from usuarios u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@eventia.test'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

update public.perfiles set rol_plataforma = 'administrador'
 where id in ('00000000-0000-4000-a000-0000000000a1', '00000000-0000-4000-a000-0000000000a2', '00000000-0000-4000-a000-0000000000a3');
update public.perfiles set telefono = '9991234567' where id = '00000000-0000-4000-a000-000000000007';
update public.perfiles
   set suspendido_en = now() - interval '2 days', suspendido_por = '00000000-0000-4000-a000-000000000001',
       motivo_suspension = 'Cuenta de prueba suspendida.'
 where id = '00000000-0000-4000-a000-000000000011';

-- Organizaciones
insert into public.organizaciones (id, nombre, tipo, correo_contacto, sitio_web, creado_por,
                                   suspendido_en, suspendido_por, motivo_suspension)
values
  ('00000000-0000-4000-b000-000000000002', 'Facultad de Ingeniería', 'universidad',
   'eventos@ingenieria.test', 'https://ingenieria.example.org', '00000000-0000-4000-a000-000000000005',
   null, null, null),
  ('00000000-0000-4000-b000-000000000003', 'Colectivo Arte Urbano', 'independiente',
   'contacto@arteurbano.test', null, '00000000-0000-4000-a000-000000000009', null, null, null),
  ('00000000-0000-4000-b000-000000000004', 'Club de Ajedrez Mérida', 'institucion',
   'club@ajedrez.test', null, '00000000-0000-4000-a000-000000000005',
   now() - interval '1 day', '00000000-0000-4000-a000-000000000001', 'Datos de contacto falsos (prueba).');

-- Eventos raíz
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, descripcion, lugar, inicia_en, termina_en,
                            es_agrupador, aforo_maximo, requiere_inscripcion, permite_entrada_excepcional, estado)
values
  -- Agrupador publicado, futuro, con aforo general
  ('00000000-0000-4000-c000-000000000010', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000005',
   'congreso', 'Congreso de Ingeniería de Software 2026',
   'Tres días de conferencias, talleres y paneles sobre desarrollo de software.', 'Facultad de Ingeniería, Auditorio principal',
   date_trunc('day', now()) + interval '14 days 14 hours', date_trunc('day', now()) + interval '17 days',
   true, 300, true, false, 'publicado'),
  -- Independiente publicado, entrada libre
  ('00000000-0000-4000-c000-000000000020', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-000000000005',
   'feria', 'Feria de Empleo Mérida 2026', 'Empresas de la región reclutan estudiantes y egresados.',
   'Centro de Convenciones Siglo XXI',
   date_trunc('day', now()) + interval '21 days 16 hours', date_trunc('day', now()) + interval '21 days 22 hours',
   false, null, false, false, 'publicado'),
  -- Independiente cerrado (inscripciones cerradas, aún no ocurre)
  ('00000000-0000-4000-c000-000000000030', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
   'concurso', 'Concurso de Programación Peninsular', 'Equipos de tres resuelven problemas en cinco horas.', 'Centro de cómputo',
   date_trunc('day', now()) + interval '4 days 15 hours', date_trunc('day', now()) + interval '4 days 20 hours',
   false, 40, true, true, 'cerrado'),
  -- Borrador sin lugar: «Publicar» debe fallar (RN-18)
  ('00000000-0000-4000-c000-000000000040', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
   'taller', 'Taller de introducción a Python', 'Para quien nunca ha programado.', null,
   date_trunc('day', now()) + interval '10 days 22 hours', date_trunc('day', now()) + interval '11 days 1 hour',
   false, 30, true, false, 'borrador'),
  -- Agrupador terminado hace un mes y cerrado (fuera del catálogo; los inscritos lo siguen viendo)
  ('00000000-0000-4000-c000-000000000050', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
   'congreso', 'Congreso de Matemáticas 2026', 'Edición anual del congreso de la facultad.', 'Facultad de Matemáticas',
   date_trunc('day', now()) - interval '40 days' + interval '15 hours', date_trunc('day', now()) - interval '38 days',
   true, null, true, false, 'cerrado'),
  -- Cancelado, con inscritos avisados
  ('00000000-0000-4000-c000-000000000060', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
   'baile', 'Noche de Baile Regional', 'Jarana y música en vivo.', 'Explanada de la facultad',
   date_trunc('day', now()) + interval '9 days 2 hours', date_trunc('day', now()) + interval '9 days 5 hours',
   false, 100, true, false, 'cancelado'),
  -- Borrador recién aprobado de Sofía (agrupador sin actividades)
  ('00000000-0000-4000-c000-000000000070', '00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-000000000009',
   'otro', 'Festival de Muralismo', 'Artistas pintan murales en el centro durante tres días.', null,
   date_trunc('day', now()) + interval '30 days 15 hours', date_trunc('day', now()) + interval '33 days',
   true, null, true, false, 'borrador'),
  -- Terminó hace 3 días: sale en el catálogo como «Finalizado» (D48, 15 días)
  ('00000000-0000-4000-c000-000000000090', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-000000000002',
   'otro', 'Ciclo de Cine Mexicano', 'Proyección y charla con el director.', 'Auditorio de la facultad',
   date_trunc('day', now()) - interval '3 days' + interval '1 hour', date_trunc('day', now()) - interval '3 days' + interval '4 hours',
   false, 80, true, false, 'publicado'),
  -- Publicado, pero su organización está suspendida: no sale en el catálogo
  ('00000000-0000-4000-c000-000000000080', '00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-000000000005',
   'concurso', 'Torneo Abierto de Ajedrez', 'Sistema suizo, siete rondas.', 'Casa de la Cultura',
   date_trunc('day', now()) + interval '6 days 15 hours', date_trunc('day', now()) + interval '6 days 23 hours',
   false, 64, true, false, 'publicado');

-- Actividades
insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, descripcion, lugar,
                            inicia_en, termina_en, aforo_maximo, permite_entrada_excepcional, estado)
values
  ('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000010',
   '00000000-0000-4000-a000-000000000005', 'conferencia', 'Conferencia magistral: IA en el desarrollo de software',
   'Apertura del congreso.', 'Auditorio principal',
   date_trunc('day', now()) + interval '14 days 15 hours', date_trunc('day', now()) + interval '14 days 17 hours',
   300, false, 'publicado'),
  -- Se traslapa con la conferencia magistral: quien está inscrito en ella no puede inscribirse (D53)
  ('00000000-0000-4000-c000-000000000016', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000010',
   '00000000-0000-4000-a000-000000000005', 'taller', 'Taller de contenedores con Docker',
   'Imágenes, volúmenes y redes, con práctica en tu laptop.', 'Laboratorio 2',
   date_trunc('day', now()) + interval '14 days 16 hours', date_trunc('day', now()) + interval '14 days 18 hours',
   30, false, 'publicado'),
  -- Aforo 3 con 3 inscritas: llena
  ('00000000-0000-4000-c000-000000000012', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000010',
   '00000000-0000-4000-a000-000000000005', 'taller', 'Taller de Git y GitHub', 'Trae tu laptop.', 'Laboratorio 2',
   date_trunc('day', now()) + interval '14 days 18 hours', date_trunc('day', now()) + interval '14 days 20 hours',
   3, true, 'publicado'),
  ('00000000-0000-4000-c000-000000000013', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000010',
   '00000000-0000-4000-a000-000000000005', 'taller', 'Taller de pruebas automatizadas', 'Pruebas unitarias y de punta a punta.', 'Laboratorio 3',
   date_trunc('day', now()) + interval '15 days 16 hours', date_trunc('day', now()) + interval '15 days 19 hours',
   25, false, 'cerrado'),
  ('00000000-0000-4000-c000-000000000014', '00000000-0000-4000-b000-000000000002', '00000000-0000-4000-c000-000000000010',
   '00000000-0000-4000-a000-000000000005', 'conferencia', 'Panel: mujeres en la tecnología', 'Por confirmar panelistas.', null,
   date_trunc('day', now()) + interval '16 days 22 hours', date_trunc('day', now()) + interval '17 days',
   null, false, 'borrador'),
  ('00000000-0000-4000-c000-000000000051', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000050',
   '00000000-0000-4000-a000-000000000002', 'conferencia', 'Ponencia: teoría de grafos', 'Ponencia invitada.', 'Aula magna',
   date_trunc('day', now()) - interval '40 days' + interval '16 hours', date_trunc('day', now()) - interval '40 days' + interval '18 hours',
   null, false, 'cerrado'),
  ('00000000-0000-4000-c000-000000000052', '00000000-0000-4000-b000-000000000001', '00000000-0000-4000-c000-000000000050',
   '00000000-0000-4000-a000-000000000002', 'taller', 'Taller de LaTeX', 'Documentos y presentaciones.', 'Centro de cómputo',
   date_trunc('day', now()) - interval '39 days' + interval '16 hours', date_trunc('day', now()) - interval '39 days' + interval '19 hours',
   20, false, 'cerrado');

-- Membresías
insert into public.membresias_evento (evento_id, usuario_id, rol)
values
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000006', 'responsable_actividad'),
  ('00000000-0000-4000-c000-000000000010', '00000000-0000-4000-a000-000000000005', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000020', '00000000-0000-4000-a000-000000000005', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000030', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000030', '00000000-0000-4000-a000-000000000003', 'personal_apoyo'),
  ('00000000-0000-4000-c000-000000000040', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000050', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000060', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000070', '00000000-0000-4000-a000-000000000009', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000090', '00000000-0000-4000-a000-000000000002', 'organizador_principal'),
  ('00000000-0000-4000-c000-000000000080', '00000000-0000-4000-a000-000000000005', 'organizador_principal');

-- Solicitudes aprobadas que originaron cada evento raíz (RN-08)
insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento, descripcion, justificacion,
                                       fecha_inicio_estimada, fecha_fin_estimada, estado, revisado_por, revisado_en,
                                       observaciones, evento_id, creado_en)
select e.creado_por, e.organizacion_id, e.nombre, e.tipo, coalesce(e.descripcion, e.nombre),
       'Solicitud de los datos de prueba.',
       (e.inicia_en at time zone 'America/Merida')::date, (e.termina_en at time zone 'America/Merida')::date,
       'aprobada', '00000000-0000-4000-a000-000000000001', least(now(), e.inicia_en) - interval '20 days', null,
       e.id, least(now(), e.inicia_en) - interval '25 days'
from public.eventos e
where e.evento_padre_id is null
  and e.id <> '00000000-0000-4000-c000-000000000001';

-- Solicitud rechazada una vez y reenviada: queda pendiente con su revisión 1 (P13, P29)
insert into public.solicitudes_evento (id, solicitante_id, organizacion_id, nombre_evento, tipo_evento, descripcion,
                                       justificacion, fecha_inicio_estimada, fecha_fin_estimada, creado_en)
values ('00000000-0000-4000-d000-000000000001', '00000000-0000-4000-a000-000000000009',
        '00000000-0000-4000-b000-000000000002', 'Hackathon Mérida', 'concurso',
        'Competencia de 24 horas para crear soluciones a problemas de la ciudad. Equipos de hasta 4 personas.',
        'Fomentar la colaboración entre facultades. Contamos con patrocinio de dos empresas locales.',
        current_date + 45, current_date + 46, now() - interval '5 days');
insert into public.revisiones_solicitud (solicitud_id, numero, datos, observaciones, revisado_por, revisado_en)
values ('00000000-0000-4000-d000-000000000001', 1,
        jsonb_build_object('organizacion_id', '00000000-0000-4000-b000-000000000002', 'nombre_evento', 'Hackathon',
                           'tipo_evento', 'concurso', 'descripcion', 'Competencia de programación.',
                           'justificacion', 'Fomentar la colaboración.',
                           'fecha_inicio_estimada', current_date + 45, 'fecha_fin_estimada', current_date + 46,
                           'decision', 'rechazada'),
        'Falta detallar el formato (duración, equipos) y si hay patrocinio.',
        '00000000-0000-4000-a000-000000000001', now() - interval '3 days');

-- Solicitud rechazada (P13: «Corregir y reenviar»)
insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento, descripcion,
                                       justificacion, fecha_inicio_estimada, fecha_fin_estimada, estado,
                                       revisado_por, revisado_en, observaciones, creado_en)
values ('00000000-0000-4000-a000-000000000007', '00000000-0000-4000-b000-000000000001',
        'Concierto en el campus', 'otro', 'Bandas estudiantiles en la explanada.', 'Convivencia de fin de semestre.',
        current_date + 20, current_date + 20, 'rechazada', '00000000-0000-4000-a000-000000000001',
        now() - interval '1 day', 'Indica el horario y quién se encarga del equipo de sonido.', now() - interval '4 days');

-- Inscripciones confirmadas (en actividades o eventos autónomos, nunca en un agrupador: RN-31)
insert into public.inscripciones (evento_id, perfil_id, estado, inscrita_en)
values
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '3 days'),
  ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '3 days'),
  ('00000000-0000-4000-c000-000000000002', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '2 days'),
  ('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '1 day'),
  ('00000000-0000-4000-c000-000000000011', '00000000-0000-4000-a000-000000000008', 'confirmada', now() - interval '1 day'),
  ('00000000-0000-4000-c000-000000000012', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '2 days'),
  ('00000000-0000-4000-c000-000000000012', '00000000-0000-4000-a000-000000000008', 'confirmada', now() - interval '2 days'),
  ('00000000-0000-4000-c000-000000000012', '00000000-0000-4000-a000-000000000010', 'confirmada', now() - interval '1 day'),
  ('00000000-0000-4000-c000-000000000013', '00000000-0000-4000-a000-000000000010', 'confirmada', now() - interval '1 day'),
  ('00000000-0000-4000-c000-000000000030', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '6 days'),
  ('00000000-0000-4000-c000-000000000030', '00000000-0000-4000-a000-000000000008', 'confirmada', now() - interval '6 days'),
  ('00000000-0000-4000-c000-000000000051', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '50 days'),
  ('00000000-0000-4000-c000-000000000052', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '50 days'),
  ('00000000-0000-4000-c000-000000000051', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '48 days'),
  ('00000000-0000-4000-c000-000000000060', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '7 days'),
  ('00000000-0000-4000-c000-000000000060', '00000000-0000-4000-a000-000000000008', 'confirmada', now() - interval '7 days'),
  ('00000000-0000-4000-c000-000000000090', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '10 days');
-- «Muestra de cortometrajes» (en curso): Pablo, Lucía y Diego inscritos
insert into public.inscripciones (evento_id, perfil_id, estado, inscrita_en)
values
  ('00000000-0000-4000-c000-000000000017', '00000000-0000-4000-a000-000000000004', 'confirmada', now() - interval '2 days'),
  ('00000000-0000-4000-c000-000000000017', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '2 days'),
  ('00000000-0000-4000-c000-000000000017', '00000000-0000-4000-a000-000000000008', 'confirmada', now() - interval '1 day');
-- Asistencia (paso 8): Lucía ya entró a la muestra (escanearla otra vez da «Ya registrado»)
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                tipo_registro, escaneado_en, origen, id_cliente)
select i.evento_id, i.perfil_id, c.id, i.id, '00000000-0000-4000-a000-000000000003',
       'inscrito', now() - interval '20 minutes', 'en_linea', '00000000-0000-4000-f000-000000000001'
  from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
 where i.evento_id = '00000000-0000-4000-c000-000000000017' and i.perfil_id = '00000000-0000-4000-a000-000000000007';
-- Una cancelada (RN-36), para ver el historial
insert into public.inscripciones (evento_id, perfil_id, estado, inscrita_en, cancelada_en)
values ('00000000-0000-4000-c000-000000000003', '00000000-0000-4000-a000-000000000010', 'cancelada',
        now() - interval '4 days', now() - interval '2 days');

-- Notificaciones (mismos textos que generan las RPC)
insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje, leida, creado_en)
values
  ('00000000-0000-4000-a000-000000000001', null, 'solicitud_nueva', 'Nueva solicitud de evento',
   'Pablo Participante solicitó «Feria de Ciencias».', false, now() - interval '2 hours'),
  ('00000000-0000-4000-a000-000000000001', null, 'solicitud_nueva', 'Solicitud reenviada',
   'Sofía Solicitante corrigió y reenvió «Hackathon Mérida».', false, now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000009', null, 'solicitud_resuelta', 'Solicitud rechazada',
   'Tu solicitud «Hackathon» fue rechazada. Revisa las observaciones; puedes corregirla y reenviarla.', true, now() - interval '3 days'),
  ('00000000-0000-4000-a000-000000000009', '00000000-0000-4000-c000-000000000070', 'solicitud_resuelta', 'Solicitud aprobada',
   'Tu solicitud «Festival de Muralismo» fue aprobada. Ya puedes configurar tu evento.', false, now() - interval '20 days'),
  ('00000000-0000-4000-a000-000000000007', null, 'solicitud_resuelta', 'Solicitud rechazada',
   'Tu solicitud «Concierto en el campus» fue rechazada. Revisa las observaciones; puedes corregirla y reenviarla.', false, now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-c000-000000000060', 'evento_cancelado', 'Evento cancelado',
   'Se canceló «Noche de Baile Regional». Tu inscripción queda en tu historial.', false, now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000008', '00000000-0000-4000-c000-000000000060', 'evento_cancelado', 'Evento cancelado',
   'Se canceló «Noche de Baile Regional». Tu inscripción queda en tu historial.', false, now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-c000-000000000002', 'evento_modificado', 'Cambió un evento',
   'Cambiaron la fecha, la hora o el lugar de «Taller de fotografía». Revisa los detalles.', true, now() - interval '12 hours');

-- Bitácora (lo que habrían registrado las RPC y la suspensión)
insert into public.auditoria (actor_id, accion, entidad, entidad_id, evento_id, detalle, creado_en)
values
  ('00000000-0000-4000-a000-000000000001', 'solicitud_rechazada', 'solicitud', '00000000-0000-4000-d000-000000000001', null,
   '{"observaciones":"Falta detallar el formato (duración, equipos) y si hay patrocinio."}', now() - interval '3 days'),
  ('00000000-0000-4000-a000-000000000002', 'evento_estado_cambiado', 'evento', '00000000-0000-4000-c000-000000000060',
   '00000000-0000-4000-c000-000000000060', '{"de":"publicado","a":"cancelado","actividades_en_cascada":0}', now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000001', 'suspension', 'organizacion', '00000000-0000-4000-b000-000000000004', null,
   '{"motivo":"Datos de contacto falsos (prueba)."}', now() - interval '1 day'),
  ('00000000-0000-4000-a000-000000000001', 'suspension', 'perfil', '00000000-0000-4000-a000-000000000011', null,
   '{"motivo":"Cuenta de prueba suspendida."}', now() - interval '2 days');

-- Invitaciones (paso 6, RF06): para probar /unirse y P17 sin generar códigos
insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado, estado, usos_maximos, expira_en, revocada_en)
values
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', 'APYSEMANA2', 'personal_apoyo',
   'activa', 5, now() + interval '30 days', null),
  ('00000000-0000-4000-c000-000000000001', '00000000-0000-4000-a000-000000000002', 'REVCDA2345', 'personal_apoyo',
   'revocada', null, null, now() - interval '2 days');
insert into public.auditoria (actor_id, accion, entidad, entidad_id, evento_id, detalle, creado_en)
select '00000000-0000-4000-a000-000000000002', 'invitacion_revocada', 'invitacion', id, evento_id,
       '{"codigo":"REVCDA2345","rol":"personal_apoyo"}', now() - interval '2 days'
from public.invitaciones where codigo = 'REVCDA2345';

-- =============================================================================
-- Paso 10 · constancias (D62: solo eventos terminados). Olga emite desde P20:
--   «Congreso de Matemáticas 2026» (agrupador, 80 %): Pablo asistió a las 2 actividades
--     (elegible), Lucía a 1 de 1 (elegible). Rosa es responsable del «Taller de LaTeX».
--   «Ciclo de Cine Mexicano» (autónomo): Pablo asistió (elegible); Lucía inscrita sin asistir.
-- Sin constancias emitidas ni plantillas: se usa el diseño de Eventia (D61).
-- =============================================================================
insert into public.inscripciones (evento_id, perfil_id, estado, inscrita_en)
values ('00000000-0000-4000-c000-000000000090', '00000000-0000-4000-a000-000000000007', 'confirmada', now() - interval '9 days');
insert into public.membresias_evento (evento_id, usuario_id, rol)
values ('00000000-0000-4000-c000-000000000052', '00000000-0000-4000-a000-000000000006', 'responsable_actividad');
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                tipo_registro, escaneado_en, origen, id_cliente)
select i.evento_id, i.perfil_id, c.id, i.id, '00000000-0000-4000-a000-000000000002',
       'inscrito', e.inicia_en + interval '5 minutes', 'en_linea', gen_random_uuid()
  from public.inscripciones i
  join public.credenciales c on c.perfil_id = i.perfil_id
  join public.eventos e on e.id = i.evento_id
 where (i.evento_id, i.perfil_id) in (
   ('00000000-0000-4000-c000-000000000051'::uuid, '00000000-0000-4000-a000-000000000004'::uuid),
   ('00000000-0000-4000-c000-000000000052', '00000000-0000-4000-a000-000000000004'),
   ('00000000-0000-4000-c000-000000000051', '00000000-0000-4000-a000-000000000007'),
   ('00000000-0000-4000-c000-000000000090', '00000000-0000-4000-a000-000000000004'));
