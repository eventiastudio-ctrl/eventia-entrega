-- =============================================================================
-- 20261119000002_esquema.sql
-- Tablas del diccionario de datos (Propuesta §2.3) con sus restricciones e índices.
-- Ref: docs/11-base-de-datos.md §4–§6, RN-01, RN-03, RN-10, RN-12, RN-21, RN-30,
--      RN-50, RN-56, RN-60, RN-61, RN-71, RNF-03, RNF-06.
--
-- Política de privilegios: RLS activa en TODAS las tablas y se revocan todos los
-- privilegios de anon/authenticated. Cada migración de funcionalidad concede
-- explícitamente lo que necesita (denegar por defecto, regla 4 de CONTRIBUTING.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- perfiles (1:1 con auth.users)
-- -----------------------------------------------------------------------------
create table public.perfiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  nombre_completo varchar(150) not null,
  correo          varchar(255) not null,
  telefono        varchar(20),
  rol_plataforma  varchar(20)  not null default 'usuario',
  avatar_url      text,
  creado_en       timestamptz  not null default now(),
  actualizado_en  timestamptz  not null default now(),
  constraint perfiles_correo_uk unique (correo),
  constraint perfiles_nombre_ck check (length(btrim(nombre_completo)) > 0),
  constraint perfiles_rol_plataforma_ck check (rol_plataforma in ('usuario', 'administrador'))
);
comment on table public.perfiles is 'Datos básicos de cada usuario, vinculados a Supabase Auth.';
comment on column public.perfiles.rol_plataforma is 'Solo cambia por SQL manual o service_role (02 §Reglas transversales 3).';

-- -----------------------------------------------------------------------------
-- organizaciones
-- -----------------------------------------------------------------------------
create table public.organizaciones (
  id              uuid primary key default gen_random_uuid(),
  nombre          varchar(150) not null,
  tipo            varchar(30)  not null,
  correo_contacto varchar(255) not null,
  sitio_web       text,
  creado_por      uuid not null references public.perfiles (id),
  creado_en       timestamptz not null default now(),
  constraint organizaciones_nombre_uk unique (nombre),
  constraint organizaciones_nombre_ck check (length(btrim(nombre)) > 0),
  constraint organizaciones_tipo_ck check (tipo in ('universidad', 'institucion', 'empresa', 'independiente'))
);
-- [PROPUESTA] unicidad sin distinguir mayúsculas ni espacios extremos.
create unique index organizaciones_nombre_normalizado_uk on public.organizaciones (lower(btrim(nombre)));

-- -----------------------------------------------------------------------------
-- eventos (raíz independiente, agrupador o actividad; 1 nivel — RN-01)
-- -----------------------------------------------------------------------------
create table public.eventos (
  id                          uuid primary key default gen_random_uuid(),
  organizacion_id             uuid not null references public.organizaciones (id),
  evento_padre_id             uuid references public.eventos (id) on delete cascade,
  creado_por                  uuid not null references public.perfiles (id),
  tipo                        varchar(30)  not null,
  nombre                      varchar(150) not null,
  descripcion                 text not null default '',
  lugar                       varchar(200),
  inicia_en                   timestamptz not null,
  termina_en                  timestamptz not null,
  es_agrupador                boolean not null default false,
  aforo_maximo                integer,
  requiere_inscripcion        boolean not null default true,
  permite_entrada_excepcional boolean not null default false,
  estado                      varchar(15) not null default 'borrador',
  portada_url                 text,
  creado_en                   timestamptz not null default now(),
  actualizado_en              timestamptz not null default now(),
  constraint eventos_nombre_ck check (length(btrim(nombre)) > 0),
  constraint eventos_tipo_ck check (tipo in (
    'semana_cultural', 'feria', 'congreso', 'conferencia', 'taller', 'concurso', 'baile', 'otro')),
  constraint eventos_fechas_ck check (termina_en > inicia_en),                                   -- RN-03
  constraint eventos_aforo_ck check (aforo_maximo is null or aforo_maximo > 0),                 -- RN-03
  constraint eventos_no_autopadre_ck check (evento_padre_id is null or evento_padre_id <> id),  -- RN-03
  constraint eventos_actividad_no_agrupador_ck check (evento_padre_id is null or not es_agrupador), -- RN-01
  constraint eventos_estado_ck check (estado in ('borrador', 'publicado', 'cerrado', 'cancelado'))  -- RN-04
);
comment on column public.eventos.lugar is '[PROPUESTA] Nulo permitido en borrador (el evento nace de una solicitud sin lugar); se exigirá al publicar.';

create index eventos_padre_idx on public.eventos (evento_padre_id);
create index eventos_estado_inicio_idx on public.eventos (estado, inicia_en);
create index eventos_organizacion_idx on public.eventos (organizacion_id);

-- -----------------------------------------------------------------------------
-- solicitudes_evento
-- -----------------------------------------------------------------------------
create table public.solicitudes_evento (
  id                    uuid primary key default gen_random_uuid(),
  solicitante_id        uuid not null references public.perfiles (id) on delete cascade,
  organizacion_id       uuid not null references public.organizaciones (id),
  nombre_evento         varchar(150) not null,
  tipo_evento           varchar(30)  not null,
  descripcion           text not null,
  fecha_inicio_estimada date not null,
  fecha_fin_estimada    date not null,
  estado                varchar(15) not null default 'pendiente',
  revisado_por          uuid references public.perfiles (id) on delete set null,
  revisado_en           timestamptz,
  observaciones         text,
  evento_id             uuid references public.eventos (id) on delete set null,
  creado_en             timestamptz not null default now(),
  constraint solicitudes_evento_evento_uk unique (evento_id),
  constraint solicitudes_nombre_ck check (length(btrim(nombre_evento)) > 0),
  constraint solicitudes_descripcion_ck check (length(btrim(descripcion)) > 0),
  constraint solicitudes_tipo_ck check (tipo_evento in (
    'semana_cultural', 'feria', 'congreso', 'conferencia', 'taller', 'concurso', 'baile', 'otro')),
  constraint solicitudes_fechas_ck check (fecha_fin_estimada >= fecha_inicio_estimada),
  constraint solicitudes_estado_ck check (estado in ('pendiente', 'aprobada', 'rechazada')),          -- RN-10
  constraint solicitudes_resolucion_ck check ((estado = 'pendiente') = (revisado_en is null)),         -- RN-11
  constraint solicitudes_rechazo_observaciones_ck check (                                             -- RN-12 [PROPUESTA]
    estado <> 'rechazada' or length(btrim(coalesce(observaciones, ''))) > 0),
  constraint solicitudes_evento_solo_aprobada_ck check (evento_id is null or estado = 'aprobada')
);
create index solicitudes_solicitante_idx on public.solicitudes_evento (solicitante_id, creado_en desc);
create index solicitudes_estado_idx on public.solicitudes_evento (estado, creado_en desc);

-- -----------------------------------------------------------------------------
-- invitaciones
-- -----------------------------------------------------------------------------
create table public.invitaciones (
  id           uuid primary key default gen_random_uuid(),
  evento_id    uuid not null references public.eventos (id) on delete cascade,
  creada_por   uuid not null references public.perfiles (id),
  codigo       varchar(20) not null,
  rol_otorgado varchar(25) not null,
  estado       varchar(10) not null default 'activa',
  usos_maximos integer,
  expira_en    timestamptz,
  creado_en    timestamptz not null default now(),
  revocada_en  timestamptz,
  constraint invitaciones_codigo_uk unique (codigo),
  constraint invitaciones_rol_ck check (rol_otorgado in ('responsable_actividad', 'personal_apoyo')), -- RN-21
  constraint invitaciones_estado_ck check (estado in ('activa', 'revocada')),
  constraint invitaciones_usos_ck check (usos_maximos is null or usos_maximos > 0),
  constraint invitaciones_revocada_ck check ((estado = 'revocada') = (revocada_en is not null))
);
create index invitaciones_evento_idx on public.invitaciones (evento_id);

-- -----------------------------------------------------------------------------
-- membresias_evento
-- -----------------------------------------------------------------------------
create table public.membresias_evento (
  id            uuid primary key default gen_random_uuid(),
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  usuario_id    uuid not null references public.perfiles (id) on delete cascade,
  rol           varchar(25) not null,
  invitacion_id uuid references public.invitaciones (id) on delete set null,                  -- RN-23
  creado_en     timestamptz not null default now(),
  constraint membresias_evento_uk unique (evento_id, usuario_id, rol),                         -- RN-21
  constraint membresias_rol_ck check (rol in ('organizador_principal', 'responsable_actividad', 'personal_apoyo')) -- RN-20
);
create index membresias_usuario_idx on public.membresias_evento (usuario_id);
create index membresias_evento_rol_idx on public.membresias_evento (evento_id, rol);
create index membresias_invitacion_idx on public.membresias_evento (invitacion_id) where invitacion_id is not null;

-- -----------------------------------------------------------------------------
-- credenciales (1 por perfil — RN-40)
-- -----------------------------------------------------------------------------
create table public.credenciales (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references public.perfiles (id) on delete cascade,
  codigo      varchar(64) not null,
  estado      varchar(10) not null default 'activa',
  emitida_en  timestamptz not null default now(),
  revocada_en timestamptz,
  constraint credenciales_perfil_uk unique (perfil_id),
  constraint credenciales_codigo_uk unique (codigo),
  constraint credenciales_estado_ck check (estado in ('activa', 'revocada')),
  constraint credenciales_revocada_ck check (estado <> 'revocada' or revocada_en is not null)
);

-- -----------------------------------------------------------------------------
-- inscripciones (reserva; ocupa aforo)
-- -----------------------------------------------------------------------------
create table public.inscripciones (
  id           uuid primary key default gen_random_uuid(),
  evento_id    uuid not null references public.eventos (id),
  perfil_id    uuid not null references public.perfiles (id) on delete cascade,
  estado       varchar(12) not null default 'confirmada',
  inscrita_en  timestamptz not null default now(),
  cancelada_en timestamptz,
  constraint inscripciones_evento_perfil_uk unique (evento_id, perfil_id),                    -- RN-30
  constraint inscripciones_estado_ck check (estado in ('confirmada', 'cancelada')),
  constraint inscripciones_cancelada_ck check ((estado = 'cancelada') = (cancelada_en is not null))
);
create index inscripciones_evento_estado_idx on public.inscripciones (evento_id, estado);
create index inscripciones_perfil_idx on public.inscripciones (perfil_id);

-- -----------------------------------------------------------------------------
-- asistencias (acceso efectivo)
-- -----------------------------------------------------------------------------
create table public.asistencias (
  id               uuid primary key default gen_random_uuid(),
  evento_id        uuid not null references public.eventos (id),
  perfil_id        uuid not null references public.perfiles (id) on delete cascade,
  credencial_id    uuid not null references public.credenciales (id) on delete cascade,
  inscripcion_id   uuid references public.inscripciones (id),
  registrado_por   uuid not null references public.perfiles (id),
  tipo_registro    varchar(12) not null,
  motivo_excepcion text,
  escaneado_en     timestamptz not null,
  sincronizado_en  timestamptz not null default now(),
  origen           varchar(12) not null,
  id_cliente       uuid not null,
  constraint asistencias_evento_perfil_uk unique (evento_id, perfil_id),                       -- RN-50
  constraint asistencias_inscripcion_uk unique (inscripcion_id),
  constraint asistencias_id_cliente_uk unique (id_cliente),                                    -- RN-57
  constraint asistencias_tipo_ck check (tipo_registro in ('inscrito', 'excepcional')),
  constraint asistencias_origen_ck check (origen in ('en_linea', 'sin_conexion')),
  constraint asistencias_excepcional_ck check (                                                -- RN-56
    tipo_registro <> 'excepcional'
    or (inscripcion_id is null and length(btrim(coalesce(motivo_excepcion, ''))) > 0)),
  -- Diccionario: solo las excepcionales tienen inscripcion_id nulo. D2/RN-37 podría relajarlo.
  constraint asistencias_inscrito_con_inscripcion_ck check (
    tipo_registro <> 'inscrito' or inscripcion_id is not null)
);
create index asistencias_perfil_idx on public.asistencias (perfil_id);
create index asistencias_evento_tipo_idx on public.asistencias (evento_id, tipo_registro);

-- -----------------------------------------------------------------------------
-- plantillas (gafete / constancia)
-- -----------------------------------------------------------------------------
create table public.plantillas (
  id            uuid primary key default gen_random_uuid(),
  evento_id     uuid not null references public.eventos (id) on delete cascade,
  tipo          varchar(10)  not null,
  nombre        varchar(100) not null,
  archivo_url   text not null,
  configuracion jsonb not null default '{}'::jsonb,
  activa        boolean not null default false,
  creado_en     timestamptz not null default now(),
  constraint plantillas_tipo_ck check (tipo in ('gafete', 'constancia')),
  constraint plantillas_configuracion_ck check (jsonb_typeof(configuracion) = 'object')
);
create unique index plantillas_activa_uk on public.plantillas (evento_id, tipo) where activa;  -- RN-60

-- -----------------------------------------------------------------------------
-- constancias
-- -----------------------------------------------------------------------------
create table public.constancias (
  id           uuid primary key default gen_random_uuid(),
  evento_id    uuid not null references public.eventos (id),
  perfil_id    uuid not null references public.perfiles (id) on delete cascade,
  plantilla_id uuid references public.plantillas (id) on delete set null,
  emitida_por  uuid not null references public.perfiles (id),
  concepto     varchar(15) not null,
  folio        varchar(30) not null,
  archivo_url  text,
  emitida_en   timestamptz not null default now(),
  constraint constancias_folio_uk unique (folio),
  constraint constancias_evento_perfil_concepto_uk unique (evento_id, perfil_id, concepto),   -- RN-61
  constraint constancias_concepto_ck check (concepto in ('participante', 'responsable'))
);
create index constancias_perfil_idx on public.constancias (perfil_id);

-- -----------------------------------------------------------------------------
-- notificaciones (solo dentro de la app — RN-70)
-- -----------------------------------------------------------------------------
create table public.notificaciones (
  id        uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  evento_id uuid references public.eventos (id) on delete set null,
  tipo      varchar(30)  not null,
  titulo    varchar(150) not null,
  mensaje   text not null,
  leida     boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint notificaciones_tipo_ck check (tipo in (                                            -- RN-71 [PROPUESTA]
    'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
    'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido')),
  constraint notificaciones_titulo_ck check (length(btrim(titulo)) > 0),
  constraint notificaciones_mensaje_ck check (length(btrim(mensaje)) > 0)
);
create index notificaciones_perfil_idx on public.notificaciones (perfil_id, leida, creado_en desc);

-- -----------------------------------------------------------------------------
-- actualizado_en automático
-- -----------------------------------------------------------------------------
create trigger perfiles_actualizado_en before update on public.perfiles
  for each row execute function public.fijar_actualizado_en();
create trigger eventos_actualizado_en before update on public.eventos
  for each row execute function public.fijar_actualizado_en();

-- -----------------------------------------------------------------------------
-- RLS: activa y sin políticas = todo denegado. Privilegios revocados al cliente.
-- -----------------------------------------------------------------------------
alter table public.perfiles           enable row level security;
alter table public.organizaciones     enable row level security;
alter table public.eventos            enable row level security;
alter table public.solicitudes_evento enable row level security;
alter table public.invitaciones       enable row level security;
alter table public.membresias_evento  enable row level security;
alter table public.credenciales       enable row level security;
alter table public.inscripciones      enable row level security;
alter table public.asistencias        enable row level security;
alter table public.plantillas         enable row level security;
alter table public.constancias        enable row level security;
alter table public.notificaciones     enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión (orden inverso por dependencias):
--   drop table if exists public.notificaciones, public.constancias, public.plantillas,
--     public.asistencias, public.inscripciones, public.credenciales, public.membresias_evento,
--     public.invitaciones, public.solicitudes_evento, public.eventos, public.organizaciones,
--     public.perfiles cascade;
-- -----------------------------------------------------------------------------
