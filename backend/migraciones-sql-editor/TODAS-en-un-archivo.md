
-- EVENTIA · TODAS las migraciones en orden (29). Pegar completo en el SQL Editor de Supabase y Run.
-- Generado desde backend/supabase/migrations/. NO incluye seed.sql.
-- Si falla una parte, NO la reejecutes entera: anota el número de la migración (línea '-- ==== N/29') y avísame.

-- ==== 1/29 · 20261119000001_utilidades.sql
-- =============================================================================
-- 20261119000001_utilidades.sql
-- Extensiones y funciones utilitarias sin dependencia de tablas.
-- Ref: docs/11-base-de-datos.md §3, RN-41 (entropía del QR), RN-22 / RN-61 (códigos legibles).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- Código de credencial (RN-41): 32 bytes aleatorios en base64url sin relleno (43 caracteres).
-- No deriva de ningún ID interno. Es lo único que va dentro del QR.
create or replace function public.generar_codigo_credencial()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
$$;

-- Código legible para invitaciones (RN-22) y folios (RN-61).
-- Alfabeto de 32 símbolos sin ambiguos (sin I, O, 0, 1): 256 % 32 = 0, sin sesgo.
create or replace function public.generar_codigo_legible(p_longitud integer)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  resultado text := '';
  i integer;
begin
  if p_longitud is null or p_longitud < 1 or p_longitud > 64 then
    raise exception 'longitud inválida: %', p_longitud;
  end if;
  bytes := extensions.gen_random_bytes(p_longitud);
  for i in 0 .. p_longitud - 1 loop
    resultado := resultado || substr(alfabeto, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return resultado;
end;
$$;

-- Trigger genérico para columnas actualizado_en.
create or replace function public.fijar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- Las funciones de este archivo son internas: el cliente no las llama.
revoke execute on function public.generar_codigo_credencial() from public, anon, authenticated;
revoke execute on function public.generar_codigo_legible(integer) from public, anon, authenticated;
revoke execute on function public.fijar_actualizado_en() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.fijar_actualizado_en();
--   drop function if exists public.generar_codigo_legible(integer);
--   drop function if exists public.generar_codigo_credencial();
-- -----------------------------------------------------------------------------


-- ==== 2/29 · 20261119000002_esquema.sql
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


-- ==== 3/29 · 20261119000003_perfiles_credenciales.sql
-- =============================================================================
-- 20261119000003_perfiles_credenciales.sql
-- Alta automática de perfil y credencial al registrarse.
-- Ref: RF-01, RN-40, RN-41, RN-92, secuencia §1, pruebas A1–A2.
--
-- Metadatos esperados en signUp (options.data): { nombre_completo, telefono? }.
-- =============================================================================

-- auth.users INSERT → perfiles
create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre   text := nullif(btrim(new.raw_user_meta_data ->> 'nombre_completo'), '');
  v_telefono text := nullif(btrim(new.raw_user_meta_data ->> 'telefono'), '');
begin
  insert into public.perfiles (id, nombre_completo, correo, telefono)
  values (new.id, coalesce(v_nombre, split_part(new.email, '@', 1)), new.email, v_telefono);
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_de_usuario();

-- auth.users UPDATE email → perfiles.correo (RN-92 [PROPUESTA]: Auth es la fuente del correo)
create or replace function public.sincronizar_correo_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles set correo = new.email where id = new.id;
  return new;
end;
$$;

create trigger al_cambiar_correo_usuario
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sincronizar_correo_perfil();

-- perfiles INSERT → credenciales activa (RN-40)
create or replace function public.crear_credencial_de_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.credenciales (perfil_id, codigo)
  values (new.id, public.generar_codigo_credencial());
  return new;
end;
$$;

create trigger al_crear_perfil
  after insert on public.perfiles
  for each row execute function public.crear_credencial_de_perfil();

revoke execute on function public.crear_perfil_de_usuario() from public, anon, authenticated;
revoke execute on function public.sincronizar_correo_perfil() from public, anon, authenticated;
revoke execute on function public.crear_credencial_de_perfil() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop trigger if exists al_crear_perfil on public.perfiles;
--   drop trigger if exists al_cambiar_correo_usuario on auth.users;
--   drop trigger if exists al_crear_usuario on auth.users;
--   drop function if exists public.crear_credencial_de_perfil();
--   drop function if exists public.sincronizar_correo_perfil();
--   drop function if exists public.crear_perfil_de_usuario();
-- -----------------------------------------------------------------------------


-- ==== 4/29 · 20261119000004_eventos_jerarquia.sql
-- =============================================================================
-- 20261119000004_eventos_jerarquia.sql
-- Integridad de la jerarquía evento raíz → actividades (1 nivel).
-- Ref: RF-05, RN-01, RN-02, RN-07 [PROPUESTA], RN-09 [PROPUESTA], pruebas E1–E2.
-- Errores: PADRE_NO_AGRUPADOR, FECHAS_FUERA_DE_RANGO, TIENE_ACTIVIDADES (05-contratos-rpc.md).
-- =============================================================================

create or replace function public.validar_jerarquia_evento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_padre public.eventos%rowtype;
begin
  -- Como actividad: el padre debe ser un agrupador raíz (RN-02) y contener sus fechas (RN-07).
  if new.evento_padre_id is not null then
    select * into v_padre from public.eventos where id = new.evento_padre_id;
    if found then  -- si no existe, la FK lanza su propio error
      if not v_padre.es_agrupador or v_padre.evento_padre_id is not null then
        raise exception using errcode = 'P0001', message = 'PADRE_NO_AGRUPADOR';
      end if;
      if new.inicia_en < v_padre.inicia_en or new.termina_en > v_padre.termina_en then
        raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
      end if;
      -- RN-09: la actividad pertenece a la organización de su padre.
      new.organizacion_id := v_padre.organizacion_id;
    end if;
  end if;

  -- Como padre (solo en UPDATE): no romper a las actividades existentes.
  if tg_op = 'UPDATE' and exists (select 1 from public.eventos h where h.evento_padre_id = new.id) then
    if not new.es_agrupador or new.evento_padre_id is not null then
      raise exception using errcode = 'P0001', message = 'TIENE_ACTIVIDADES';
    end if;
    if exists (
      select 1 from public.eventos h
      where h.evento_padre_id = new.id
        and (h.inicia_en < new.inicia_en or h.termina_en > new.termina_en)
    ) then
      raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
    end if;
  end if;

  return new;
end;
$$;

create trigger eventos_validar_jerarquia
  before insert or update of evento_padre_id, es_agrupador, inicia_en, termina_en, organizacion_id
  on public.eventos
  for each row execute function public.validar_jerarquia_evento();

-- Si cambia la organización del raíz, se propaga a sus actividades (RN-09).
create or replace function public.propagar_organizacion_evento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.eventos
     set organizacion_id = new.organizacion_id
   where evento_padre_id = new.id
     and organizacion_id is distinct from new.organizacion_id;
  return null;
end;
$$;

create trigger eventos_propagar_organizacion
  after update of organizacion_id on public.eventos
  for each row
  when (old.organizacion_id is distinct from new.organizacion_id)
  execute function public.propagar_organizacion_evento();

revoke execute on function public.validar_jerarquia_evento() from public, anon, authenticated;
revoke execute on function public.propagar_organizacion_evento() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop trigger if exists eventos_propagar_organizacion on public.eventos;
--   drop trigger if exists eventos_validar_jerarquia on public.eventos;
--   drop function if exists public.propagar_organizacion_evento();
--   drop function if exists public.validar_jerarquia_evento();
-- -----------------------------------------------------------------------------


-- ==== 5/29 · 20261119000005_rls_base.sql
-- =============================================================================
-- 20261119000005_rls_base.sql
-- Funciones auxiliares de autorización y políticas base (perfil, credencial,
-- notificaciones, lectura de eventos y catálogo público).
-- Ref: 02-matriz-permisos.md (Reglas transversales 1–6), RN-05, RN-24 [PROPUESTA],
--      RN-72, RN-90, pruebas A3, E5, R3 (parcial).
-- El resto de tablas sigue denegado hasta su migración de funcionalidad.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Funciones auxiliares (SECURITY DEFINER para evitar recursión de RLS)
-- -----------------------------------------------------------------------------

-- ¿El usuario actual es administrador general?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and rol_plataforma = 'administrador'
  );
$$;

-- ¿El usuario actual tiene alguno de los roles en el evento? Con herencia RN-24:
-- una membresía en el raíz aplica a sus actividades; una en la actividad, solo a ella.
-- p_roles nulo = cualquier rol.
create or replace function public.es_miembro(p_evento_id uuid, p_roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.eventos e
    join public.membresias_evento m
      on m.evento_id = e.id or m.evento_id = e.evento_padre_id
    where e.id = p_evento_id
      and m.usuario_id = (select auth.uid())
      and (p_roles is null or m.rol = any (p_roles))
  );
$$;

-- ¿Puede el usuario actual ver un evento no publicado? Miembro del evento, de su raíz
-- o de alguna de sus actividades (un responsable necesita ver el raíz de su actividad).
create or replace function public.es_miembro_en_arbol(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.eventos e
    join public.membresias_evento m
      on m.evento_id = e.id
      or m.evento_id = e.evento_padre_id
      or m.evento_id in (select h.id from public.eventos h where h.evento_padre_id = e.id)
    where e.id = p_evento_id
      and m.usuario_id = (select auth.uid())
  );
$$;

revoke execute on function public.es_admin() from public, anon;
revoke execute on function public.es_miembro(uuid, text[]) from public, anon;
revoke execute on function public.es_miembro_en_arbol(uuid) from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.es_miembro(uuid, text[]) to authenticated;
grant execute on function public.es_miembro_en_arbol(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- perfiles: SELECT propio (ADM todos), UPDATE propio sin rol_plataforma ni correo.
-- La protección de rol_plataforma es por privilegio de columna (A3).
-- La lectura de inscritos por miembros irá en una vista dedicada (02 regla 4).
-- -----------------------------------------------------------------------------
grant select on public.perfiles to authenticated;
grant update (nombre_completo, telefono, avatar_url) on public.perfiles to authenticated;

create policy perfiles_select_propio_o_admin on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

create policy perfiles_update_propio on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- credenciales: SELECT propio. ADM no ve códigos (02). Regenerar irá por RPC.
-- -----------------------------------------------------------------------------
grant select on public.credenciales to authenticated;

create policy credenciales_select_propia on public.credenciales
  for select to authenticated
  using (perfil_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- notificaciones: SELECT propio, UPDATE solo de la columna leida (RN-72).
-- -----------------------------------------------------------------------------
grant select on public.notificaciones to authenticated;
grant update (leida) on public.notificaciones to authenticated;

create policy notificaciones_select_propias on public.notificaciones
  for select to authenticated
  using (perfil_id = (select auth.uid()));

create policy notificaciones_update_propias on public.notificaciones
  for update to authenticated
  using (perfil_id = (select auth.uid()))
  with check (perfil_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- eventos: lectura para usuarios autenticados (RN-05).
-- Escrituras (INSERT actividad, UPDATE, DELETE, cambio de estado) llegan en la
-- migración de la funcionalidad de eventos (paso 5 de 10-guia-desarrollo.md).
-- -----------------------------------------------------------------------------
grant select on public.eventos to authenticated;

create policy eventos_select on public.eventos
  for select to authenticated
  using (
    estado = 'publicado'
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
  );

-- -----------------------------------------------------------------------------
-- Catálogo público (ANON y autenticados): vista sin campos internos (02 regla 5).
-- Corre con los privilegios del dueño a propósito: anon no tiene acceso a la
-- tabla eventos ni a organizaciones; la vista filtra estado = 'publicado'.
-- -----------------------------------------------------------------------------
create view public.eventos_publicos
with (security_invoker = false, security_barrier = true)
as
select
  e.id,
  e.evento_padre_id,
  e.organizacion_id,
  o.nombre as organizacion_nombre,
  e.tipo,
  e.nombre,
  e.descripcion,
  e.lugar,
  e.inicia_en,
  e.termina_en,
  e.es_agrupador,
  e.aforo_maximo,
  e.requiere_inscripcion,
  e.portada_url
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
where e.estado = 'publicado';

comment on view public.eventos_publicos is
  'Catálogo público (RN-05, P5/P6). Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional.';

revoke all on public.eventos_publicos from anon, authenticated;
grant select on public.eventos_publicos to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop view if exists public.eventos_publicos;
--   drop policy if exists eventos_select on public.eventos;
--   drop policy if exists notificaciones_update_propias on public.notificaciones;
--   drop policy if exists notificaciones_select_propias on public.notificaciones;
--   drop policy if exists credenciales_select_propia on public.credenciales;
--   drop policy if exists perfiles_update_propio on public.perfiles;
--   drop policy if exists perfiles_select_propio_o_admin on public.perfiles;
--   revoke all on public.eventos, public.notificaciones, public.credenciales, public.perfiles
--     from authenticated;
--   drop function if exists public.es_miembro_en_arbol(uuid);
--   drop function if exists public.es_miembro(uuid, text[]);
--   drop function if exists public.es_admin();
-- -----------------------------------------------------------------------------


-- ==== 6/29 · 20261121000006_auditoria_suspensiones.sql
-- =============================================================================
-- 20261121000006_auditoria_suspensiones.sql
-- Paso 3 de docs/13: bitácora de auditoría de solo inserción y columnas de
-- suspensión, con las funciones internas que usarán todas las RPC siguientes.
-- Ref: D24, D25, RN-93…95, RN-100…102, 02 reglas 2 y 7, 11 §10, pruebas U1, U2 (base).
-- Las RPC suspender/reactivar llegan en el paso 12; la vista eventos_publicos
-- sin suspendidos, en el paso 5 (D17).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Suspensiones (RN-93): no es un estado del ciclo de vida, son columnas aparte.
-- Solo las escribe la RPC del ADM: authenticated no tiene privilegio sobre ellas.
-- -----------------------------------------------------------------------------
alter table public.organizaciones
  add column suspendido_en     timestamptz,
  add column suspendido_por    uuid references public.perfiles (id) on delete set null,
  add column motivo_suspension text,
  add constraint organizaciones_suspension_ck check (
    (suspendido_en is null) = (motivo_suspension is null)
    and (motivo_suspension is null or length(btrim(motivo_suspension)) > 0));

alter table public.eventos
  add column suspendido_en     timestamptz,
  add column suspendido_por    uuid references public.perfiles (id) on delete set null,
  add column motivo_suspension text,
  add constraint eventos_suspension_ck check (
    (suspendido_en is null) = (motivo_suspension is null)
    and (motivo_suspension is null or length(btrim(motivo_suspension)) > 0));

alter table public.perfiles
  add column suspendido_en     timestamptz,
  add column suspendido_por    uuid references public.perfiles (id) on delete set null,
  add column motivo_suspension text,
  add constraint perfiles_suspension_ck check (
    (suspendido_en is null) = (motivo_suspension is null)
    and (motivo_suspension is null or length(btrim(motivo_suspension)) > 0));

-- ¿Está suspendido el evento? Lo está si lo está él, su raíz (una actividad hereda
-- la suspensión de su raíz, aclaración de RN-94 del 2026-11-21) o su organización.
-- Evento inexistente → false (la RPC que la llame valida existencia por su cuenta).
create or replace function public.esta_suspendido_evento(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select e.suspendido_en is not null
        or p.suspendido_en is not null
        or o.suspendido_en is not null
    from public.eventos e
    left join public.eventos p on p.id = e.evento_padre_id
    join public.organizaciones o on o.id = e.organizacion_id
    where e.id = p_evento_id
  ), false);
$$;

-- ¿Está suspendido el usuario actual? Para políticas de escritura directa (02 regla 7).
-- SECURITY DEFINER para no recursar en la RLS de perfiles (igual que es_admin).
create or replace function public.esta_suspendido_usuario()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and suspendido_en is not null
  );
$$;

-- Primera línea de toda RPC de escritura (RN-95, 05 §RPC): devuelve auth.uid()
-- o rechaza con NO_AUTENTICADO / CUENTA_SUSPENDIDA.
create or replace function public.exigir_usuario_activo()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if exists (select 1 from public.perfiles where id = v_uid and suspendido_en is not null) then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  return v_uid;
end;
$$;

revoke execute on function public.esta_suspendido_evento(uuid) from public, anon, authenticated;
revoke execute on function public.exigir_usuario_activo() from public, anon, authenticated;
revoke execute on function public.esta_suspendido_usuario() from public, anon;
grant execute on function public.esta_suspendido_usuario() to authenticated;

-- 02 regla 7: las escrituras directas también rechazan al suspendido.
alter policy perfiles_update_propio on public.perfiles
  using (id = (select auth.uid()) and not (select public.esta_suspendido_usuario()))
  with check (id = (select auth.uid()) and not (select public.esta_suspendido_usuario()));

alter policy notificaciones_update_propias on public.notificaciones
  using (perfil_id = (select auth.uid()) and not (select public.esta_suspendido_usuario()))
  with check (perfil_id = (select auth.uid()) and not (select public.esta_suspendido_usuario()));

-- -----------------------------------------------------------------------------
-- Auditoría (D25, RN-100…102)
-- -----------------------------------------------------------------------------
create table public.auditoria (
  id          uuid primary key default gen_random_uuid(),
  actor_id    uuid references public.perfiles (id) on delete set null,
  accion      varchar(40) not null,
  entidad     varchar(30) not null,
  entidad_id  uuid,
  evento_id   uuid references public.eventos (id) on delete set null,  -- raíz o actividad (RLS del ORG)
  detalle     jsonb not null default '{}',
  creado_en   timestamptz not null default now(),
  -- Catálogo de RN-101 (11 §10). Agregar una acción = migración nueva.
  constraint auditoria_accion_ck check (accion in (
    'solicitud_aprobada', 'solicitud_rechazada', 'solicitud_reenviada',
    'evento_estado_cambiado',          -- incluye reabrir (detalle: de, a)
    'evento_configurado',              -- RF27
    'suspension', 'reactivacion',      -- entidad: organizacion | evento | usuario
    'invitacion_revocada',
    'credencial_regenerada', 'credencial_revocada',
    'colaborador_asignado', 'colaborador_retirado',
    'entrada_excepcional', 'registro_manual',
    'conflicto_resuelto',              -- detalle: aceptado | rechazado
    'constancias_emitidas')),
  constraint auditoria_entidad_ck check (length(btrim(entidad)) > 0),
  constraint auditoria_detalle_objeto_ck check (jsonb_typeof(detalle) = 'object')
);

comment on table public.auditoria is
  'Bitácora de solo inserción (RN-100). La escriben las RPC con registrar_auditoria en la misma transacción.';

create index auditoria_evento_creado_idx on public.auditoria (evento_id, creado_en desc);
create index auditoria_creado_idx on public.auditoria (creado_en desc);
create index auditoria_actor_idx on public.auditoria (actor_id);  -- FK ON DELETE SET NULL

alter table public.auditoria enable row level security;
revoke all on public.auditoria from public, anon, authenticated;
grant select on public.auditoria to authenticated;

-- RN-102: ADM todo; ORG las filas de su raíz y sus actividades (es_miembro hereda RN-24).
create policy auditoria_select on public.auditoria
  for select to authenticated
  using (
    (select public.es_admin())
    or (evento_id is not null and public.es_miembro(evento_id, array['organizador_principal']))
  );

-- Inmutabilidad (U2), también para el dueño y service_role. Única excepción:
-- las acciones ON DELETE SET NULL de las FK (BD-11), que solo anulan actor_id o evento_id.
create or replace function public.proteger_auditoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and (new.id, new.accion, new.entidad, new.entidad_id, new.detalle, new.creado_en)
         is not distinct from (old.id, old.accion, old.entidad, old.entidad_id, old.detalle, old.creado_en)
     and (new.actor_id is not distinct from old.actor_id or new.actor_id is null)
     and (new.evento_id is not distinct from old.evento_id or new.evento_id is null)
  then
    return new;
  end if;
  raise exception 'AUDITORIA_INMUTABLE';
end;
$$;

revoke execute on function public.proteger_auditoria() from public, anon, authenticated;

create trigger auditoria_inmutable
  before update or delete on public.auditoria
  for each row execute function public.proteger_auditoria();

create trigger auditoria_sin_truncate
  before truncate on public.auditoria
  for each statement execute function public.proteger_auditoria();

-- Escritura interna: la llaman las RPC SECURITY DEFINER (corren como dueño).
-- El actor es siempre auth.uid(): el cliente no puede atribuir acciones a otro.
create or replace function public.registrar_auditoria(
  p_accion     text,
  p_entidad    text,
  p_entidad_id uuid,
  p_evento_id  uuid,
  p_detalle    jsonb default '{}'
)
returns uuid
language sql
volatile
set search_path = ''
as $$
  insert into public.auditoria (actor_id, accion, entidad, entidad_id, evento_id, detalle)
  values ((select auth.uid()), p_accion, p_entidad, p_entidad_id, p_evento_id, coalesce(p_detalle, '{}'))
  returning id;
$$;

revoke execute on function public.registrar_auditoria(text, text, uuid, uuid, jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.registrar_auditoria(text, text, uuid, uuid, jsonb);
--   drop table if exists public.auditoria;
--   drop function if exists public.proteger_auditoria();
--   alter policy notificaciones_update_propias on public.notificaciones
--     using (perfil_id = (select auth.uid())) with check (perfil_id = (select auth.uid()));
--   alter policy perfiles_update_propio on public.perfiles
--     using (id = (select auth.uid())) with check (id = (select auth.uid()));
--   drop function if exists public.exigir_usuario_activo();
--   drop function if exists public.esta_suspendido_usuario();
--   drop function if exists public.esta_suspendido_evento(uuid);
--   alter table public.perfiles drop constraint perfiles_suspension_ck,
--     drop column motivo_suspension, drop column suspendido_por, drop column suspendido_en;
--   (igual para public.eventos y public.organizaciones)
-- -----------------------------------------------------------------------------


-- ==== 7/29 · 20261121000007_solicitudes.sql
-- =============================================================================
-- 20261121000007_solicitudes.sql
-- Paso 4 de docs/13: solicitudes de evento, aprobación y reenvío.
-- Ref: RF02, RF24, RF26, RF03 · RN-08, RN-10…15, RN-70, RN-101 · 03 §2 · 04 · 05 ·
--      02 (organizaciones, solicitudes_evento, revisiones_solicitud) · pruebas S1–S8.
-- Decisiones del 2026-11-21 (usuario): cualquier usuario elige organización existente
-- con buscador; justificación obligatoria; el evento nace con días completos en
-- America/Merida; los datos de la organización los edita quien la creó y el ADM.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RF02: justificación obligatoria. Las filas previas (si las hay) toman la descripción.
-- -----------------------------------------------------------------------------
alter table public.solicitudes_evento add column justificacion text;
update public.solicitudes_evento set justificacion = descripcion where justificacion is null;
alter table public.solicitudes_evento
  alter column justificacion set not null,
  add constraint solicitudes_justificacion_ck check (length(btrim(justificacion)) > 0);

-- -----------------------------------------------------------------------------
-- revisiones_solicitud (D15, RN-15): historial de revisiones antes de cada reenvío.
-- -----------------------------------------------------------------------------
create table public.revisiones_solicitud (
  id            uuid primary key default gen_random_uuid(),
  solicitud_id  uuid not null references public.solicitudes_evento (id) on delete cascade,
  numero        smallint not null,
  datos         jsonb not null,                 -- lo que se había enviado
  observaciones text not null,
  revisado_por  uuid references public.perfiles (id) on delete set null,
  revisado_en   timestamptz not null,
  constraint revisiones_solicitud_numero_uk unique (solicitud_id, numero),
  constraint revisiones_solicitud_numero_ck check (numero > 0)
);
alter table public.revisiones_solicitud enable row level security;
revoke all on public.revisiones_solicitud from public, anon, authenticated;
grant select on public.revisiones_solicitud to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura (02)
-- -----------------------------------------------------------------------------
grant select on public.solicitudes_evento to authenticated;

create policy solicitudes_select_propias_o_admin on public.solicitudes_evento
  for select to authenticated
  using (solicitante_id = (select auth.uid()) or (select public.es_admin()));

create policy revisiones_select_propias_o_admin on public.revisiones_solicitud
  for select to authenticated
  using (
    (select public.es_admin())
    or exists (select 1 from public.solicitudes_evento s
                where s.id = solicitud_id and s.solicitante_id = (select auth.uid()))
  );

-- ¿La organización está relacionada con el usuario actual? (02: «propias/relacionadas»
-- para PART, «la del evento» para STAFF/RESP/ORG.) SECURITY DEFINER: lee solicitudes y
-- membresías sin depender de su RLS.
create or replace function public.es_relacionado_organizacion(p_organizacion_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.organizaciones o
                  where o.id = p_organizacion_id and o.creado_por = (select auth.uid()))
      or exists (select 1 from public.solicitudes_evento s
                  where s.organizacion_id = p_organizacion_id and s.solicitante_id = (select auth.uid()))
      or exists (select 1 from public.membresias_evento m
                   join public.eventos e on e.id = m.evento_id
                  where e.organizacion_id = p_organizacion_id and m.usuario_id = (select auth.uid()));
$$;
revoke execute on function public.es_relacionado_organizacion(uuid) from public, anon;
grant execute on function public.es_relacionado_organizacion(uuid) to authenticated;

grant select on public.organizaciones to authenticated;
-- Edición (decisión del 2026-11-21): tipo, correo y sitio web; el nombre no cambia.
grant update (tipo, correo_contacto, sitio_web) on public.organizaciones to authenticated;

create policy organizaciones_select on public.organizaciones
  for select to authenticated
  using ((select public.es_admin()) or public.es_relacionado_organizacion(id));

create policy organizaciones_update_creador_o_admin on public.organizaciones
  for update to authenticated
  using (
    (creado_por = (select auth.uid()) or (select public.es_admin()))
    and not (select public.esta_suspendido_usuario()))
  with check (
    (creado_por = (select auth.uid()) or (select public.es_admin()))
    and not (select public.esta_suspendido_usuario()));

-- Buscador de P12 (decisión del 2026-11-21): cualquier usuario con sesión elige entre
-- las organizaciones activas. Solo id, nombre y tipo. Vista con privilegios del dueño,
-- igual que eventos_publicos (BD-13).
create view public.organizaciones_disponibles
with (security_invoker = false, security_barrier = true)
as
select o.id, o.nombre, o.tipo
from public.organizaciones o
where o.suspendido_en is null;

comment on view public.organizaciones_disponibles is
  'Buscador de organizaciones para solicitar (P12). Sin datos de contacto ni de suspensión. Privilegios del dueño, intencional.';

revoke all on public.organizaciones_disponibles from public, anon, authenticated;
grant select on public.organizaciones_disponibles to authenticated;

-- -----------------------------------------------------------------------------
-- Funciones internas
-- -----------------------------------------------------------------------------

-- Resuelve la organización de una solicitud (RN-13, RF24): una existente y activa,
-- o una nueva creada por el solicitante. Exactamente una de las dos.
create or replace function public.organizacion_para_solicitud(
  p_solicitante_id  uuid,
  p_organizacion_id uuid,
  p_org_nombre      text,
  p_org_tipo        text,
  p_org_correo      text,
  p_org_sitio_web   text
)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id uuid;
  v_suspendida boolean;
begin
  if (p_organizacion_id is null) = (p_org_nombre is null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_organizacion_id is not null then
    select suspendido_en is not null into v_suspendida
      from public.organizaciones where id = p_organizacion_id
      for share;
    if not found then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
    if v_suspendida then
      raise exception 'ORGANIZACION_SUSPENDIDA';
    end if;
    return p_organizacion_id;
  end if;

  begin
    insert into public.organizaciones (nombre, tipo, correo_contacto, sitio_web, creado_por)
    values (btrim(p_org_nombre), p_org_tipo, btrim(p_org_correo), nullif(btrim(p_org_sitio_web), ''),
            p_solicitante_id)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'ORGANIZACION_EXISTE';
  end;
  return v_id;
end;
$$;

-- Notifica solicitud_nueva a los administradores activos, salvo al solicitante (RN-70).
create or replace function public.notificar_solicitud_nueva(
  p_solicitante_id uuid,
  p_nombre_evento  text,
  p_reenvio        boolean
)
returns void
language sql
volatile
set search_path = ''
as $$
  insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
  select a.id, 'solicitud_nueva',
         case when p_reenvio then 'Solicitud reenviada' else 'Nueva solicitud de evento' end,
         format('%s %s «%s».', s.nombre_completo,
                case when p_reenvio then 'corrigió y reenvió' else 'solicitó' end, p_nombre_evento)
  from public.perfiles a
  cross join (select nombre_completo from public.perfiles where id = p_solicitante_id) s
  where a.rol_plataforma = 'administrador'
    and a.suspendido_en is null
    and a.id <> p_solicitante_id;
$$;

revoke execute on function public.organizacion_para_solicitud(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.notificar_solicitud_nueva(uuid, text, boolean) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- crear_solicitud (RF02, RF24, RN-13, RN-14) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.crear_solicitud(
  p_nombre_evento         text,
  p_tipo_evento           text,
  p_descripcion           text,
  p_justificacion         text,
  p_fecha_inicio_estimada date,
  p_fecha_fin_estimada    date,
  p_organizacion_id       uuid default null,
  p_org_nombre            text default null,
  p_org_tipo              text default null,
  p_org_correo            text default null,
  p_org_sitio_web         text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_org uuid;
  v_id  uuid;
begin
  v_org := public.organizacion_para_solicitud(v_uid, p_organizacion_id, p_org_nombre, p_org_tipo,
                                              p_org_correo, p_org_sitio_web);

  insert into public.solicitudes_evento (solicitante_id, organizacion_id, nombre_evento, tipo_evento,
                                         descripcion, justificacion, fecha_inicio_estimada, fecha_fin_estimada)
  values (v_uid, v_org, btrim(p_nombre_evento), p_tipo_evento, btrim(p_descripcion), btrim(p_justificacion),
          p_fecha_inicio_estimada, p_fecha_fin_estimada)
  returning id into v_id;

  perform public.notificar_solicitud_nueva(v_uid, btrim(p_nombre_evento), false);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- resolver_solicitud (RF03, RN-10…12) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.resolver_solicitud(
  p_solicitud_id  uuid,
  p_decision      text,
  p_observaciones text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_s      public.solicitudes_evento;
  v_obs    text := nullif(btrim(p_observaciones), '');
  v_evento uuid;
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;

  select * into v_s from public.solicitudes_evento where id = p_solicitud_id for update;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_s.solicitante_id = v_uid then
    raise exception 'SIN_PERMISO';                       -- RN-11: nunca la propia
  end if;
  if v_s.estado <> 'pendiente' then
    raise exception 'SOLICITUD_YA_RESUELTA';
  end if;

  if p_decision = 'aprobar' then
    -- RN-12 / RN-08: el raíz nace en borrador, del solicitante, en su organización.
    -- Días completos en America/Merida (decisión del 2026-11-21); el ORG ajusta en P15.
    insert into public.eventos (organizacion_id, creado_por, tipo, nombre, descripcion, inicia_en, termina_en)
    values (v_s.organizacion_id, v_s.solicitante_id, v_s.tipo_evento, v_s.nombre_evento, v_s.descripcion,
            v_s.fecha_inicio_estimada::timestamp at time zone 'America/Merida',
            (v_s.fecha_fin_estimada + 1)::timestamp at time zone 'America/Merida')
    returning id into v_evento;

    insert into public.membresias_evento (evento_id, usuario_id, rol)
    values (v_evento, v_s.solicitante_id, 'organizador_principal');

    update public.solicitudes_evento
       set estado = 'aprobada', evento_id = v_evento,
           revisado_por = v_uid, revisado_en = now(), observaciones = v_obs
     where id = v_s.id;

    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_s.solicitante_id, v_evento, 'solicitud_resuelta', 'Solicitud aprobada',
            format('Tu solicitud «%s» fue aprobada. Ya puedes configurar tu evento.', v_s.nombre_evento));

    perform public.registrar_auditoria('solicitud_aprobada', 'solicitud', v_s.id, v_evento,
                                       jsonb_build_object('observaciones', v_obs));
    return v_evento;

  elsif p_decision = 'rechazar' then
    if v_obs is null then
      raise exception 'OBSERVACIONES_REQUERIDAS';
    end if;

    update public.solicitudes_evento
       set estado = 'rechazada', revisado_por = v_uid, revisado_en = now(), observaciones = v_obs
     where id = v_s.id;

    insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
    values (v_s.solicitante_id, 'solicitud_resuelta', 'Solicitud rechazada',
            format('Tu solicitud «%s» fue rechazada. Revisa las observaciones; puedes corregirla y reenviarla.',
                   v_s.nombre_evento));

    perform public.registrar_auditoria('solicitud_rechazada', 'solicitud', v_s.id, null,
                                       jsonb_build_object('observaciones', v_obs));
    return null;

  else
    raise exception 'DATOS_INCOMPLETOS';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- reenviar_solicitud (RF26, RN-15, D15) · 03 §2
-- -----------------------------------------------------------------------------
create or replace function public.reenviar_solicitud(
  p_solicitud_id          uuid,
  p_nombre_evento         text,
  p_tipo_evento           text,
  p_descripcion           text,
  p_justificacion         text,
  p_fecha_inicio_estimada date,
  p_fecha_fin_estimada    date,
  p_organizacion_id       uuid default null,
  p_org_nombre            text default null,
  p_org_tipo              text default null,
  p_org_correo            text default null,
  p_org_sitio_web         text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_s      public.solicitudes_evento;
  v_org    uuid;
  v_numero smallint;
begin
  select * into v_s from public.solicitudes_evento where id = p_solicitud_id for update;
  if not found or v_s.solicitante_id <> v_uid then
    raise exception 'SIN_PERMISO';
  end if;
  if v_s.estado <> 'rechazada' then
    raise exception 'SOLICITUD_NO_REENVIABLE';
  end if;

  v_org := public.organizacion_para_solicitud(v_uid, p_organizacion_id, p_org_nombre, p_org_tipo,
                                              p_org_correo, p_org_sitio_web);

  select coalesce(max(numero), 0) + 1 into v_numero
    from public.revisiones_solicitud where solicitud_id = v_s.id;

  insert into public.revisiones_solicitud (solicitud_id, numero, datos, observaciones, revisado_por, revisado_en)
  values (v_s.id, v_numero,
          jsonb_build_object(
            'organizacion_id', v_s.organizacion_id, 'nombre_evento', v_s.nombre_evento,
            'tipo_evento', v_s.tipo_evento, 'descripcion', v_s.descripcion,
            'justificacion', v_s.justificacion, 'fecha_inicio_estimada', v_s.fecha_inicio_estimada,
            'fecha_fin_estimada', v_s.fecha_fin_estimada, 'decision', v_s.estado),
          v_s.observaciones, v_s.revisado_por, v_s.revisado_en);

  update public.solicitudes_evento
     set organizacion_id = v_org, nombre_evento = btrim(p_nombre_evento), tipo_evento = p_tipo_evento,
         descripcion = btrim(p_descripcion), justificacion = btrim(p_justificacion),
         fecha_inicio_estimada = p_fecha_inicio_estimada, fecha_fin_estimada = p_fecha_fin_estimada,
         estado = 'pendiente', revisado_por = null, revisado_en = null, observaciones = null
   where id = v_s.id;

  perform public.notificar_solicitud_nueva(v_uid, btrim(p_nombre_evento), true);
  perform public.registrar_auditoria('solicitud_reenviada', 'solicitud', v_s.id, null,
                                     jsonb_build_object('revision', v_numero));
end;
$$;

revoke execute on function public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text) from public, anon;
revoke execute on function public.resolver_solicitud(uuid, text, text) from public, anon;
revoke execute on function public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text) from public, anon;
grant execute on function public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text) to authenticated;
grant execute on function public.resolver_solicitud(uuid, text, text) to authenticated;
grant execute on function public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.reenviar_solicitud(uuid, text, text, text, text, date, date, uuid, text, text, text, text);
--   drop function if exists public.resolver_solicitud(uuid, text, text);
--   drop function if exists public.crear_solicitud(text, text, text, text, date, date, uuid, text, text, text, text);
--   drop function if exists public.notificar_solicitud_nueva(uuid, text, boolean);
--   drop function if exists public.organizacion_para_solicitud(uuid, uuid, text, text, text, text);
--   drop view if exists public.organizaciones_disponibles;
--   drop policy if exists organizaciones_update_creador_o_admin on public.organizaciones;
--   drop policy if exists organizaciones_select on public.organizaciones;
--   revoke all on public.organizaciones from authenticated;
--   drop function if exists public.es_relacionado_organizacion(uuid);
--   drop policy if exists revisiones_select_propias_o_admin on public.revisiones_solicitud;
--   drop policy if exists solicitudes_select_propias_o_admin on public.solicitudes_evento;
--   revoke all on public.solicitudes_evento from authenticated;
--   drop table if exists public.revisiones_solicitud;
--   alter table public.solicitudes_evento drop constraint solicitudes_justificacion_ck,
--     drop column justificacion;
-- -----------------------------------------------------------------------------


-- ==== 8/29 · 20261121000008_cuenta.sql
-- =============================================================================
-- 20261121000008_cuenta.sql
-- Paso 2 de docs/13: reglas de cuenta en BD (RF01, D41 del 2026-11-21).
-- El teléfono es opcional y, si existe, tiene 10 dígitos (México). El cliente lo
-- normaliza antes de enviarlo (src/lib/validacion.ts); aquí se vuelve a validar.
-- La contraseña (8+, letras y números) la aplica Supabase Auth: supabase/config.toml.
-- Ref: 03 §1, pruebas A1, A2 y 006_cuenta.
-- =============================================================================

-- Filas previas con otro formato: se guardan solo los dígitos, o nulo si no son 10.
update public.perfiles
   set telefono = case when regexp_replace(telefono, '[^0-9]', '', 'g') ~ '^[0-9]{10}$'
                       then regexp_replace(telefono, '[^0-9]', '', 'g') end
 where telefono is not null and telefono !~ '^[0-9]{10}$';

alter table public.perfiles
  add constraint perfiles_telefono_ck check (telefono is null or telefono ~ '^[0-9]{10}$');

-- -----------------------------------------------------------------------------
-- Reversión:
--   alter table public.perfiles drop constraint perfiles_telefono_ck;
-- -----------------------------------------------------------------------------


-- ==== 9/29 · 20261121000009_avatares.sql
-- =============================================================================
-- 20261121000009_avatares.sql
-- Paso 2 de docs/13: foto de perfil (RF20). Bucket privado `avatares` (BD-14, 11 §8).
-- Ruta: {perfil_id}/avatar.{jpg|png|webp}. Escribe y lee el dueño; los miembros que
-- ven inscritos la leerán con URL firmada cuando exista su vista (paso 7).
-- perfiles.avatar_url guarda la ruta dentro del bucket (no una URL).
-- Ref: RN-90, RN-95, 02 regla 7, D12, pruebas 007_avatares.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ¿Es `name` la ruta de la foto del usuario actual? {uid}/avatar.{ext}
create or replace function public.es_ruta_avatar_propia(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and p_name ~ ('^' || (select auth.uid())::text || '/avatar\.(jpg|png|webp)$');
$$;
revoke execute on function public.es_ruta_avatar_propia(text) from public, anon;
grant execute on function public.es_ruta_avatar_propia(text) to authenticated;

create policy avatares_select_propio on storage.objects
  for select to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name));

create policy avatares_insert_propio on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
              and not (select public.esta_suspendido_usuario()));

create policy avatares_update_propio on storage.objects
  for update to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
         and not (select public.esta_suspendido_usuario()))
  with check (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name));

create policy avatares_delete_propio on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatares' and public.es_ruta_avatar_propia(name)
         and not (select public.esta_suspendido_usuario()));

-- avatar_url solo puede apuntar a la carpeta propia (evita «tomar prestada» otra foto).
alter table public.perfiles
  add constraint perfiles_avatar_ck check (
    avatar_url is null or avatar_url ~ ('^' || id::text || '/avatar\.(jpg|png|webp)$'));

-- -----------------------------------------------------------------------------
-- Reversión:
--   alter table public.perfiles drop constraint perfiles_avatar_ck;
--   drop policy if exists avatares_delete_propio on storage.objects;
--   drop policy if exists avatares_update_propio on storage.objects;
--   drop policy if exists avatares_insert_propio on storage.objects;
--   drop policy if exists avatares_select_propio on storage.objects;
--   drop function if exists public.es_ruta_avatar_propia(text);
--   delete from storage.buckets where id = 'avatares';  -- solo si está vacío
-- -----------------------------------------------------------------------------


-- ==== 10/29 · 20261121000010_membresias_propias.sql
-- Paso 4 · Navegación por rol (D44): cada usuario lee sus propias membresías para
-- saber si mostrar la pestaña «Organizar». Es la parte «SELECT 🔒 propias» de 02;
-- la lectura del equipo del evento (RESP/ORG) y el DELETE del ORG llegan en el paso 6.
-- Sin INSERT/UPDATE/DELETE: las membresías solo cambian por RPC (regla 2).

grant select on public.membresias_evento to authenticated;

create policy membresias_select_propias on public.membresias_evento
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Reversa:
--   drop policy if exists membresias_select_propias on public.membresias_evento;
--   revoke select on public.membresias_evento from authenticated;


-- ==== 11/29 · 20261121000011_eventos_gestion.sql
-- =============================================================================
-- Paso 5 · Gestión de eventos (RF04, RF05, RF19, RF27)
-- Ref: RN-04…07, RN-16…18, RN-54, RN-62, RN-94; D8, D16, D17, D19, D28, D45…D47;
--      02 (eventos), 03 §3 y §15, 11 §8 y BD-07; pruebas E3–E10 (009).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columnas
-- -----------------------------------------------------------------------------
alter table public.eventos
  add column porcentaje_minimo_constancia smallint not null default 80,                   -- D19, RN-62
  add constraint eventos_porcentaje_ck check (porcentaje_minimo_constancia between 0 and 100),
  -- La portada se guarda como ruta dentro del bucket público `portadas`, en la carpeta del evento.
  add constraint eventos_portada_ck check (
    portada_url is null or portada_url ~ ('^' || id::text || '/portada\.(jpg|png|webp)$'));

-- Las actividades que crea el ORG llevan su id sin que el cliente lo mande.
alter table public.eventos alter column creado_por set default auth.uid();

-- -----------------------------------------------------------------------------
-- RN-17 (D28): aforo de la actividad ≤ aforo del padre, si este lo tiene.
-- Se amplía validar_jerarquia_evento (004) y su trigger también vigila aforo_maximo.
-- Una actividad sin aforo propio se permite: el del padre se aplica al inscribir (RN-32).
-- -----------------------------------------------------------------------------
create or replace function public.validar_jerarquia_evento()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_padre public.eventos%rowtype;
begin
  -- Como actividad: el padre debe ser un agrupador raíz (RN-02) y contener sus fechas (RN-07).
  if new.evento_padre_id is not null then
    select * into v_padre from public.eventos where id = new.evento_padre_id;
    if found then  -- si no existe, la FK lanza su propio error
      if not v_padre.es_agrupador or v_padre.evento_padre_id is not null then
        raise exception using errcode = 'P0001', message = 'PADRE_NO_AGRUPADOR';
      end if;
      if new.inicia_en < v_padre.inicia_en or new.termina_en > v_padre.termina_en then
        raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
      end if;
      if v_padre.aforo_maximo is not null and new.aforo_maximo > v_padre.aforo_maximo then  -- RN-17
        raise exception using errcode = 'P0001', message = 'AFORO_EXCEDE_PADRE';
      end if;
      -- RN-09: la actividad pertenece a la organización de su padre.
      new.organizacion_id := v_padre.organizacion_id;
    end if;
  end if;

  -- Como padre (solo en UPDATE): no romper a las actividades existentes.
  if tg_op = 'UPDATE' and exists (select 1 from public.eventos h where h.evento_padre_id = new.id) then
    if not new.es_agrupador or new.evento_padre_id is not null then
      raise exception using errcode = 'P0001', message = 'TIENE_ACTIVIDADES';
    end if;
    if exists (
      select 1 from public.eventos h
      where h.evento_padre_id = new.id
        and (h.inicia_en < new.inicia_en or h.termina_en > new.termina_en)
    ) then
      raise exception using errcode = 'P0001', message = 'FECHAS_FUERA_DE_RANGO';
    end if;
    if new.aforo_maximo is not null and exists (                                               -- RN-17
      select 1 from public.eventos h
      where h.evento_padre_id = new.id and h.aforo_maximo > new.aforo_maximo
    ) then
      raise exception using errcode = 'P0001', message = 'AFORO_EXCEDE_PADRE';
    end if;
  end if;

  return new;
end;
$$;

drop trigger eventos_validar_jerarquia on public.eventos;
create trigger eventos_validar_jerarquia
  before insert or update of evento_padre_id, es_agrupador, inicia_en, termina_en, organizacion_id, aforo_maximo
  on public.eventos
  for each row execute function public.validar_jerarquia_evento();

-- -----------------------------------------------------------------------------
-- Funciones auxiliares
-- -----------------------------------------------------------------------------

-- ¿El usuario actual tiene (o tuvo) inscripción en el evento? E9: el inscrito sigue viendo
-- un evento cancelado o cerrado. SECURITY DEFINER para no depender de la RLS de inscripciones.
create or replace function public.tiene_inscripcion(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.inscripciones
    where evento_id = p_evento_id and perfil_id = (select auth.uid())
  );
$$;
revoke execute on function public.tiene_inscripcion(uuid) from public, anon;
grant execute on function public.tiene_inscripcion(uuid) to authenticated;

-- ¿Hay inscripciones (de cualquiera, en cualquier estado) en el evento? Para el DELETE (02).
create or replace function public.evento_tiene_inscripciones(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.inscripciones where evento_id = p_evento_id);
$$;
revoke execute on function public.evento_tiene_inscripciones(uuid) from public, anon;
grant execute on function public.evento_tiene_inscripciones(uuid) to authenticated;

-- ¿Puede el usuario actual gestionar el evento? ORG del evento (o de su raíz), evento no
-- cancelado ni suspendido (RN-94), usuario no suspendido (RN-95). Lo usan las políticas de
-- escritura: SECURITY DEFINER para no recursar en la RLS de eventos y porque
-- esta_suspendido_evento es interna.
create or replace function public.puede_gestionar_evento(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.eventos where id = p_evento_id and estado <> 'cancelado')
     and public.es_miembro(p_evento_id, array['organizador_principal'])
     and not public.esta_suspendido_evento(p_evento_id)
     and not public.esta_suspendido_usuario();
$$;
revoke execute on function public.puede_gestionar_evento(uuid) from public, anon;
grant execute on function public.puede_gestionar_evento(uuid) to authenticated;

-- ¿Está el evento en el catálogo para todos? (RN-05, RN-94). Para la política SELECT.
create or replace function public.esta_en_catalogo(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.eventos
    where id = p_evento_id
      and (estado = 'publicado' or (estado = 'cerrado' and termina_en > now()))
  ) and not public.esta_suspendido_evento(p_evento_id);
$$;
revoke execute on function public.esta_en_catalogo(uuid) from public, anon;
grant execute on function public.esta_en_catalogo(uuid) to authenticated;

-- ¿Puede el usuario actual escribir la portada de esta ruta? `{evento_id}/portada.{ext}`,
-- ORG del evento, ni el evento ni el usuario suspendidos (11 §8, RN-94, RN-95).
create or replace function public.es_portada_gestionable(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_evento uuid;
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/portada\.(jpg|png|webp)$' then
    return false;
  end if;
  v_evento := split_part(p_name, '/', 1)::uuid;
  return public.puede_gestionar_evento(v_evento);
end;
$$;
revoke execute on function public.es_portada_gestionable(text) from public, anon;
grant execute on function public.es_portada_gestionable(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura de eventos (02 filas 17–18; RN-05, RN-94; E9)
-- -----------------------------------------------------------------------------
alter policy eventos_select on public.eventos
  using (
    public.esta_en_catalogo(id)
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
    or public.tiene_inscripcion(id)
  );

-- Catálogo público (D17, RN-05): publicado, o cerrado sin terminar (con su estado para la
-- etiqueta «Inscripciones cerradas»); nunca suspendidos (RN-94). Una actividad solo sale si
-- su padre también está en el catálogo. Se agrega `estado` al final (CREATE OR REPLACE solo
-- admite columnas nuevas al final).
create or replace view public.eventos_publicos
with (security_invoker = false, security_barrier = true)
as
select
  e.id,
  e.evento_padre_id,
  e.organizacion_id,
  o.nombre as organizacion_nombre,
  e.tipo,
  e.nombre,
  e.descripcion,
  e.lugar,
  e.inicia_en,
  e.termina_en,
  e.es_agrupador,
  e.aforo_maximo,
  e.requiere_inscripcion,
  e.portada_url,
  e.estado
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
left join public.eventos p on p.id = e.evento_padre_id
where (e.estado = 'publicado' or (e.estado = 'cerrado' and e.termina_en > now()))
  and (p.id is null or p.estado in ('publicado', 'cerrado'))
  -- RN-94 en línea (misma regla que esta_suspendido_evento): dentro de la vista, una función
  -- se ejecuta con los permisos de quien consulta (anon), y esa función es interna.
  and e.suspendido_en is null and p.suspendido_en is null and o.suspendido_en is null;

comment on view public.eventos_publicos is
  'Catálogo público (RN-05, P5/P6): publicado o cerrado sin terminar, sin suspendidos. Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional (BD-13).';

-- -----------------------------------------------------------------------------
-- Escritura directa del ORG (02 filas 18–20; BD-07)
-- UPDATE por columnas, sin estado (cambiar_estado_evento), sin configuración
-- (configurar_evento), sin organización ni padre ni suspensión.
-- -----------------------------------------------------------------------------
grant update (nombre, tipo, descripcion, lugar, inicia_en, termina_en, es_agrupador, aforo_maximo,
              requiere_inscripcion, portada_url)
  on public.eventos to authenticated;

create policy eventos_update_org on public.eventos
  for update to authenticated
  using (public.puede_gestionar_evento(id))
  with check (public.puede_gestionar_evento(id));

-- INSERT: solo actividades del raíz que administra (RN-08: el raíz nace al aprobar).
grant insert (id, evento_padre_id, tipo, nombre, descripcion, lugar, inicia_en, termina_en, aforo_maximo,
              requiere_inscripcion)
  on public.eventos to authenticated;

create policy eventos_insert_actividad on public.eventos
  for insert to authenticated
  with check (
    evento_padre_id is not null
    and creado_por = (select auth.uid())
    and estado = 'borrador'
    and public.puede_gestionar_evento(evento_padre_id)
  );

-- DELETE: actividades en borrador y sin inscripciones. El raíz no se elimina: viene de una
-- solicitud aprobada y se cancela (D47).
grant delete on public.eventos to authenticated;

create policy eventos_delete_actividad on public.eventos
  for delete to authenticated
  using (
    evento_padre_id is not null
    and estado = 'borrador'
    and public.puede_gestionar_evento(id)
    and not public.evento_tiene_inscripciones(id)
  );

-- -----------------------------------------------------------------------------
-- evento_modificado (D46): al cambiar inicio, término o lugar de un evento publicado o
-- cerrado, aviso a sus inscritos confirmados. La función inserta notificaciones, que el
-- cliente no puede escribir: SECURITY DEFINER.
-- -----------------------------------------------------------------------------
create or replace function public.notificar_evento_modificado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select i.perfil_id, new.id, 'evento_modificado', 'Cambió un evento',
         format('Cambiaron la fecha, la hora o el lugar de «%s». Revisa los detalles.', new.nombre)
  from public.inscripciones i
  where i.evento_id = new.id and i.estado = 'confirmada';
  return null;
end;
$$;
revoke execute on function public.notificar_evento_modificado() from public, anon, authenticated;

create trigger eventos_notificar_modificado
  after update of inicia_en, termina_en, lugar on public.eventos
  for each row
  when (new.estado in ('publicado', 'cerrado')
        and (old.inicia_en is distinct from new.inicia_en
             or old.termina_en is distinct from new.termina_en
             or old.lugar is distinct from new.lugar))
  execute function public.notificar_evento_modificado();

-- -----------------------------------------------------------------------------
-- cambiar_estado_evento (RF04; RN-04, 06, 16, 18; D8, D16, D45) · 03 §3, §15
-- -----------------------------------------------------------------------------
create or replace function public.cambiar_estado_evento(p_evento_id uuid, p_nuevo_estado text)
returns public.eventos
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.exigir_usuario_activo();
  v_e         public.eventos%rowtype;
  v_padre     text;
  v_cascada   int := 0;
  v_de        text;
begin
  select * into v_e from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';                                   -- RN-94: solo lectura
  end if;
  v_de := v_e.estado;
  if v_e.evento_padre_id is not null then
    select estado into v_padre from public.eventos where id = v_e.evento_padre_id;
  end if;

  if v_e.estado = 'borrador' and p_nuevo_estado = 'publicado' then
    -- RN-18: datos mínimos
    if v_e.lugar is null or btrim(v_e.lugar) = ''
       or (v_e.es_agrupador and not exists (
             select 1 from public.eventos h where h.evento_padre_id = v_e.id and h.estado <> 'cancelado')) then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
    if v_padre is not null and v_padre <> 'publicado' then
      raise exception 'TRANSICION_INVALIDA';                               -- RN-06 (E3)
    end if;

  elsif v_e.estado = 'publicado' and p_nuevo_estado = 'borrador' then
    -- RN-04: solo sin inscripciones confirmadas (en el evento ni en sus actividades)
    if exists (select 1 from public.inscripciones i
               join public.eventos x on x.id = i.evento_id
               where (x.id = v_e.id or x.evento_padre_id = v_e.id) and i.estado = 'confirmada') then
      raise exception 'TRANSICION_INVALIDA';
    end if;
    -- D45: las actividades publicadas vuelven a borrador (RN-06)
    update public.eventos set estado = 'borrador'
     where evento_padre_id = v_e.id and estado = 'publicado';
    get diagnostics v_cascada = row_count;

  elsif v_e.estado = 'publicado' and p_nuevo_estado = 'cerrado' then
    update public.eventos set estado = 'cerrado'                          -- RN-06: cascada
     where evento_padre_id = v_e.id and estado = 'publicado';
    get diagnostics v_cascada = row_count;

  elsif v_e.estado = 'cerrado' and p_nuevo_estado = 'publicado' then
    -- RN-16: reabrir solo si no ha terminado; no reabre actividades (RN-06)
    if v_e.termina_en <= now() or (v_padre is not null and v_padre <> 'publicado') then
      raise exception 'TRANSICION_INVALIDA';
    end if;

  elsif v_e.estado in ('borrador', 'publicado', 'cerrado') and p_nuevo_estado = 'cancelado' then
    update public.eventos set estado = 'cancelado'                        -- RN-06, D8: cascada
     where evento_padre_id = v_e.id and estado <> 'cancelado';
    get diagnostics v_cascada = row_count;
    -- D8: un aviso por persona inscrita (en el raíz o en alguna actividad)
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    select distinct i.perfil_id, v_e.id, 'evento_cancelado', 'Evento cancelado',
           format('Se canceló «%s». Tu inscripción queda en tu historial.', v_e.nombre)
    from public.inscripciones i
    join public.eventos x on x.id = i.evento_id
    where (x.id = v_e.id or x.evento_padre_id = v_e.id) and i.estado = 'confirmada';

  else
    raise exception 'TRANSICION_INVALIDA';                                 -- RN-04
  end if;

  update public.eventos set estado = p_nuevo_estado where id = v_e.id returning * into v_e;

  perform public.registrar_auditoria('evento_estado_cambiado', 'evento', v_e.id, v_e.id,
    jsonb_build_object('de', v_de, 'a', p_nuevo_estado, 'actividades_en_cascada', v_cascada));
  return v_e;
end;
$$;
revoke execute on function public.cambiar_estado_evento(uuid, text) from public, anon;
grant execute on function public.cambiar_estado_evento(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- configurar_evento (RF27; RN-54, RN-62) · P33
-- -----------------------------------------------------------------------------
create or replace function public.configurar_evento(
  p_evento_id                    uuid,
  p_permite_entrada_excepcional  boolean,
  p_porcentaje_minimo_constancia integer
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_antes jsonb;
begin
  select jsonb_build_object('permite_entrada_excepcional', permite_entrada_excepcional,
                            'porcentaje_minimo_constancia', porcentaje_minimo_constancia)
    into v_antes
    from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if p_permite_entrada_excepcional is null or p_porcentaje_minimo_constancia is null
     or p_porcentaje_minimo_constancia not between 0 and 100 then
    raise exception 'DATOS_INCOMPLETOS';                                   -- E10
  end if;

  update public.eventos
     set permite_entrada_excepcional = p_permite_entrada_excepcional,
         porcentaje_minimo_constancia = p_porcentaje_minimo_constancia
   where id = p_evento_id;

  perform public.registrar_auditoria('evento_configurado', 'evento', p_evento_id, p_evento_id,
    jsonb_build_object('antes', v_antes, 'despues', jsonb_build_object(
      'permite_entrada_excepcional', p_permite_entrada_excepcional,
      'porcentaje_minimo_constancia', p_porcentaje_minimo_constancia)));
end;
$$;
revoke execute on function public.configurar_evento(uuid, boolean, integer) from public, anon;
grant execute on function public.configurar_evento(uuid, boolean, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Bucket `portadas` (11 §8): público, 2 MB, JPG/PNG/WebP. Lo escribe el ORG del evento.
-- La lectura es por URL pública; la política SELECT es para que el ORG pueda reemplazar (upsert).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy portadas_select_org on storage.objects
  for select to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_insert_org on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_update_org on storage.objects
  for update to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name))
  with check (bucket_id = 'portadas' and public.es_portada_gestionable(name));
create policy portadas_delete_org on storage.objects
  for delete to authenticated
  using (bucket_id = 'portadas' and public.es_portada_gestionable(name));

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop policy if exists portadas_delete_org on storage.objects; (… y las otras tres)
--   delete from storage.buckets where id = 'portadas';
--   drop function if exists public.configurar_evento(uuid, boolean, integer);
--   drop function if exists public.cambiar_estado_evento(uuid, text);
--   drop trigger if exists eventos_notificar_modificado on public.eventos;
--   drop function if exists public.notificar_evento_modificado();
--   drop policy if exists eventos_delete_actividad / eventos_insert_actividad / eventos_update_org on public.eventos;
--   revoke insert, update, delete on public.eventos from authenticated;
--   vista eventos_publicos y política eventos_select: volver a las de 005
--   drop function if exists public.es_portada_gestionable(text), public.evento_tiene_inscripciones(uuid),
--                           public.puede_gestionar_evento(uuid), public.esta_en_catalogo(uuid),
--                           public.tiene_inscripcion(uuid);
--   validar_jerarquia_evento y su trigger: volver a 004
--   alter table public.eventos alter column creado_por drop default,
--     drop constraint eventos_portada_ck, drop constraint eventos_porcentaje_ck,
--     drop column porcentaje_minimo_constancia;
-- -----------------------------------------------------------------------------


-- ==== 12/29 · 20261121000012_eventos_select_actividades.sql
-- Paso 5 · Corrección de la política SELECT de eventos (encontrada en la prueba E2E de P16).
-- Un INSERT con RETURNING (lo que hace `.insert(...).select()` del cliente) exige que la fila
-- nueva pase la política SELECT. Las funciones de la política (es_miembro_en_arbol,
-- esta_en_catalogo) buscan el evento por id con la foto tomada al empezar la instrucción,
-- donde la fila nueva aún no existe: el ORG no podía crear actividades desde la app.
-- Se agrega una condición que usa la columna de la propia fila: un miembro del evento padre
-- ve sus actividades (misma herencia que RN-24).

alter policy eventos_select on public.eventos
  using (
    public.esta_en_catalogo(id)
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
    or (evento_padre_id is not null and public.es_miembro(evento_padre_id))
    or public.tiene_inscripcion(id)
  );

-- Reversa: volver a la política de 011 (sin la línea de evento_padre_id).


-- ==== 13/29 · 20261121000013_catalogo_finalizados.sql
-- D48 (RN-05): un evento terminado sigue en el catálogo, marcado «Finalizado» por el cliente,
-- durante 15 días después de termina_en, esté publicado o cerrado. Después sale solo (no se
-- borra: conserva inscripciones, asistencias y constancias). Una actividad sigue mientras su
-- evento principal no haya terminado. Antes: publicado sin límite y cerrado hasta termina_en.

-- Ventana del catálogo, en un solo lugar. No es SECURITY DEFINER y solo lee sus argumentos:
-- se puede usar dentro de la vista (que corre con los permisos de anon).
create or replace function public.en_ventana_catalogo(p_termina_en timestamptz, p_padre_termina_en timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_termina_en > now() - interval '15 days'
      or (p_padre_termina_en is not null and p_padre_termina_en > now());
$$;
grant execute on function public.en_ventana_catalogo(timestamptz, timestamptz) to anon, authenticated;

create or replace function public.esta_en_catalogo(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.eventos e
    left join public.eventos p on p.id = e.evento_padre_id
    where e.id = p_evento_id
      and e.estado in ('publicado', 'cerrado')
      and (p.id is null or p.estado in ('publicado', 'cerrado'))
      and public.en_ventana_catalogo(e.termina_en, p.termina_en)
  ) and not public.esta_suspendido_evento(p_evento_id);
$$;

create or replace view public.eventos_publicos
with (security_invoker = false, security_barrier = true)
as
select
  e.id,
  e.evento_padre_id,
  e.organizacion_id,
  o.nombre as organizacion_nombre,
  e.tipo,
  e.nombre,
  e.descripcion,
  e.lugar,
  e.inicia_en,
  e.termina_en,
  e.es_agrupador,
  e.aforo_maximo,
  e.requiere_inscripcion,
  e.portada_url,
  e.estado
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
left join public.eventos p on p.id = e.evento_padre_id
where e.estado in ('publicado', 'cerrado')
  and (p.id is null or p.estado in ('publicado', 'cerrado'))
  and public.en_ventana_catalogo(e.termina_en, p.termina_en)
  -- RN-94 en línea (misma regla que esta_suspendido_evento): ver 011.
  and e.suspendido_en is null and p.suspendido_en is null and o.suspendido_en is null;

comment on view public.eventos_publicos is
  'Catálogo público (RN-05, D48, P5/P6): publicado o cerrado hasta 15 días después de terminar (la actividad, mientras su principal no termine), sin suspendidos. Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional (BD-13).';

-- Reversa: restaurar esta_en_catalogo y eventos_publicos de 011 y
--   drop function public.en_ventana_catalogo(timestamptz, timestamptz);


-- ==== 14/29 · 20261122000014_equipo.sql
-- =============================================================================
-- Paso 6 · Equipo del evento (RF06, RF21, RF17)
-- Ref: RN-20…27, RN-71, RN-94, RN-101; D50 (aviso responsable_designado), D51 (evento
--      cancelado o suspendido no admite equipo nuevo); 02 (membresias_evento, invitaciones),
--      03 §4 y §17, 11 BD-09; pruebas I1–I7 (011).
-- Las membresías solo cambian por RPC (regla 2). Las invitaciones también: el código lo
-- genera la BD y la revocación se audita.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- RN-71 + D50: aviso a quien designan responsable.
-- -----------------------------------------------------------------------------
alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado'));

-- -----------------------------------------------------------------------------
-- Lectura directa (02): membresías del evento para ORG y RESP (es_miembro hereda RN-24:
-- el ORG del raíz ve las de sus actividades; el RESP, las de su actividad). ADM todas.
-- Invitaciones: ORG del evento (o de su raíz) y ADM. Sin INSERT/UPDATE/DELETE directos.
-- -----------------------------------------------------------------------------
create policy membresias_select_equipo on public.membresias_evento
  for select to authenticated
  using (
    (select public.es_admin())
    or public.es_miembro(evento_id, array['organizador_principal', 'responsable_actividad'])
  );

grant select on public.invitaciones to authenticated;

create policy invitaciones_select on public.invitaciones
  for select to authenticated
  using ((select public.es_admin()) or public.es_miembro(evento_id, array['organizador_principal']));

-- -----------------------------------------------------------------------------
-- Comprobación común de las RPC de escritura: ORG del evento (SIN_PERMISO), evento no
-- suspendido (EVENTO_SUSPENDIDO, RN-94) y, si se pide, no cancelado (EVENTO_NO_DISPONIBLE, D51).
-- Bloquea la fila del evento: serializa los cambios de equipo de un mismo evento.
-- -----------------------------------------------------------------------------
create or replace function public.exigir_organizador(p_evento_id uuid, p_admite_cancelado boolean default false)
returns public.eventos
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id for update;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' and not p_admite_cancelado then
    raise exception 'EVENTO_NO_DISPONIBLE';
  end if;
  return v_e;
end;
$$;
revoke execute on function public.exigir_organizador(uuid, boolean) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- crear_invitacion (RF06; RN-21, RN-25; BD-09) · 03 §4
-- Personal de apoyo: en el evento raíz (00 §Roles: alcance «Evento»; se hereda, RN-24).
-- Responsable: en una actividad o en un evento autónomo, nunca en un agrupador (RN-25).
-- -----------------------------------------------------------------------------
create or replace function public.crear_invitacion(
  p_evento_id    uuid,
  p_rol          text,
  p_usos_maximos integer default null,
  p_expira_en    timestamptz default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_e      public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_codigo text;
begin
  if p_rol is null or p_rol not in ('responsable_actividad', 'personal_apoyo')                 -- RN-21 (I4)
     or (p_rol = 'personal_apoyo' and v_e.evento_padre_id is not null)
     or (p_rol = 'responsable_actividad' and v_e.es_agrupador)                                  -- RN-25
     or (p_usos_maximos is not null and p_usos_maximos < 1)
     or (p_expira_en is not null and p_expira_en <= now()) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  loop
    v_codigo := public.generar_codigo_legible(10);
    begin
      insert into public.invitaciones (evento_id, creada_por, codigo, rol_otorgado, usos_maximos, expira_en)
      values (p_evento_id, v_uid, v_codigo, p_rol, p_usos_maximos, p_expira_en);
      exit;
    exception when unique_violation then
      -- 32^10 combinaciones: un choque es casi imposible, pero se reintenta.
    end;
  end loop;
  return v_codigo;
end;
$$;
revoke execute on function public.crear_invitacion(uuid, text, integer, timestamptz) from public, anon;
grant execute on function public.crear_invitacion(uuid, text, integer, timestamptz) to authenticated;

-- -----------------------------------------------------------------------------
-- revocar_invitacion (RN-23) · Las membresías canjeadas se conservan. Revocar de nuevo no
-- hace nada (ni se vuelve a auditar).
-- -----------------------------------------------------------------------------
create or replace function public.revocar_invitacion(p_invitacion_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_i   public.invitaciones%rowtype;
begin
  select * into v_i from public.invitaciones where id = p_invitacion_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_i.evento_id, true);
  select * into v_i from public.invitaciones where id = p_invitacion_id for update;
  if v_i.estado = 'revocada' then
    return;
  end if;
  update public.invitaciones set estado = 'revocada', revocada_en = now() where id = p_invitacion_id;
  perform public.registrar_auditoria('invitacion_revocada', 'invitacion', v_i.id, v_i.evento_id,
    jsonb_build_object('codigo', v_i.codigo, 'rol', v_i.rol_otorgado));
end;
$$;
revoke execute on function public.revocar_invitacion(uuid) from public, anon;
grant execute on function public.revocar_invitacion(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- canjear_invitacion (RN-22; I1–I3; D51) · 03 §4
-- El código se compara sin espacios y en mayúsculas. Quien ya tiene la membresía no
-- consume uso ni genera aviso. Devuelve {evento_id, evento_nombre, rol}.
-- -----------------------------------------------------------------------------
create or replace function public.canjear_invitacion(p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_i     public.invitaciones%rowtype;
  v_e     public.eventos%rowtype;
  v_usos  integer;
  v_nueva uuid;
  v_nombre text;
begin
  select * into v_i from public.invitaciones
   where codigo = upper(btrim(coalesce(p_codigo, ''))) for update;                               -- serializa los usos
  if not found then
    raise exception 'INVITACION_NO_EXISTE';
  end if;
  if v_i.estado = 'revocada' then
    raise exception 'INVITACION_REVOCADA';
  end if;
  select * into v_e from public.eventos where id = v_i.evento_id;
  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';                                                     -- D51
  end if;

  if not exists (select 1 from public.membresias_evento
                  where evento_id = v_e.id and usuario_id = v_uid and rol = v_i.rol_otorgado) then  -- RN-22 (I3)
    if v_i.expira_en is not null and v_i.expira_en <= now() then
      raise exception 'INVITACION_VENCIDA';
    end if;
    select count(*) into v_usos from public.membresias_evento where invitacion_id = v_i.id;
    if v_i.usos_maximos is not null and v_usos >= v_i.usos_maximos then
      raise exception 'INVITACION_AGOTADA';                                                     -- I1
    end if;

    insert into public.membresias_evento (evento_id, usuario_id, rol, invitacion_id)
    values (v_e.id, v_uid, v_i.rol_otorgado, v_i.id)
    on conflict (evento_id, usuario_id, rol) do nothing
    returning id into v_nueva;

    if v_nueva is not null then
      select nombre_completo into v_nombre from public.perfiles where id = v_uid;
      -- Aviso a los organizadores del evento y de su raíz (RN-24).
      insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
      select distinct m.usuario_id, v_e.id, 'colaborador_unido', 'Se unió un colaborador',
             format('%s se unió a «%s» como %s.', v_nombre, v_e.nombre,
                    case v_i.rol_otorgado when 'personal_apoyo' then 'personal de apoyo' else 'responsable' end)
      from public.membresias_evento m
      where m.rol = 'organizador_principal' and m.evento_id in (v_e.id, v_e.evento_padre_id);
    end if;
  end if;

  return jsonb_build_object('evento_id', v_e.id, 'evento_nombre', v_e.nombre, 'rol', v_i.rol_otorgado);
end;
$$;
revoke execute on function public.canjear_invitacion(text) from public, anon;
grant execute on function public.canjear_invitacion(text) to authenticated;

-- -----------------------------------------------------------------------------
-- asignar_responsable (RF21; RN-25, RN-26; D50) · 03 §17
-- Correo exacto sin importar mayúsculas. Si ya era responsable, devuelve la misma membresía
-- sin repetir aviso ni auditoría.
-- -----------------------------------------------------------------------------
create or replace function public.asignar_responsable(p_actividad_id uuid, p_correo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := public.exigir_usuario_activo();
  v_e       public.eventos%rowtype := public.exigir_organizador(p_actividad_id);
  v_usuario uuid;
  v_id      uuid;
begin
  if v_e.es_agrupador then
    raise exception 'DATOS_INCOMPLETOS';                                                        -- RN-25
  end if;
  select id into v_usuario from public.perfiles where lower(correo) = lower(btrim(coalesce(p_correo, '')));
  if not found then
    raise exception 'USUARIO_NO_EXISTE';                                                        -- RN-26 (I5)
  end if;

  insert into public.membresias_evento (evento_id, usuario_id, rol)
  values (v_e.id, v_usuario, 'responsable_actividad')
  on conflict (evento_id, usuario_id, rol) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.membresias_evento
     where evento_id = v_e.id and usuario_id = v_usuario and rol = 'responsable_actividad';
    return v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_usuario, v_e.id, 'responsable_designado', 'Te designaron responsable',
          format('Ahora eres responsable de «%s».', v_e.nombre));
  perform public.registrar_auditoria('colaborador_asignado', 'membresia', v_id, v_e.id,
    jsonb_build_object('usuario_id', v_usuario, 'rol', 'responsable_actividad'));
  return v_id;
end;
$$;
revoke execute on function public.asignar_responsable(uuid, text) from public, anon;
grant execute on function public.asignar_responsable(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- retirar_miembro (RF17; RN-27; I6, I7) · 03 §17
-- Se permite también en un evento cancelado (quitar acceso nunca estorba). Las asistencias
-- que registró se conservan: asistencias.registrado_por apunta al perfil, no a la membresía.
-- -----------------------------------------------------------------------------
create or replace function public.retirar_miembro(p_membresia_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_m   public.membresias_evento%rowtype;
begin
  select * into v_m from public.membresias_evento where id = p_membresia_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_m.evento_id, true);
  if v_m.rol = 'organizador_principal' and (
       select count(*) from public.membresias_evento
        where evento_id = v_m.evento_id and rol = 'organizador_principal') <= 1 then
    raise exception 'ULTIMO_ORGANIZADOR';                                                       -- I7
  end if;

  delete from public.membresias_evento where id = p_membresia_id;
  perform public.registrar_auditoria('colaborador_retirado', 'membresia', v_m.id, v_m.evento_id,
    jsonb_build_object('usuario_id', v_m.usuario_id, 'rol', v_m.rol));
end;
$$;
revoke execute on function public.retirar_miembro(uuid) from public, anon;
grant execute on function public.retirar_miembro(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Lectura para P17 (solo ORG del raíz): equipo con nombre y correo, e invitaciones con sus
-- usos. Funciones y no RLS de perfiles: el ORG ve los datos mínimos de su equipo y nada más.
-- Se permiten con el evento suspendido o cancelado (solo lectura).
-- -----------------------------------------------------------------------------
create or replace function public.equipo_evento(p_evento_id uuid)
returns table (
  membresia_id      uuid,
  evento_id         uuid,
  evento_nombre     text,
  usuario_id        uuid,
  nombre            text,
  correo            text,
  rol               text,
  codigo_invitacion text,
  creado_en         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select m.id, e.id, e.nombre::text, p.id, p.nombre_completo::text, p.correo::text, m.rol::text,
           i.codigo::text, m.creado_en
    from public.membresias_evento m
    join public.eventos e on e.id = m.evento_id
    join public.perfiles p on p.id = m.usuario_id
    left join public.invitaciones i on i.id = m.invitacion_id
    where e.id = p_evento_id or e.evento_padre_id = p_evento_id
    order by (m.rol = 'organizador_principal') desc, e.evento_padre_id nulls first, e.inicia_en, p.nombre_completo;
end;
$$;
revoke execute on function public.equipo_evento(uuid) from public, anon;
grant execute on function public.equipo_evento(uuid) to authenticated;

create or replace function public.invitaciones_evento(p_evento_id uuid)
returns table (
  id            uuid,
  evento_id     uuid,
  evento_nombre text,
  codigo        text,
  rol_otorgado  text,
  estado        text,
  usos_maximos  integer,
  usos          integer,
  expira_en     timestamptz,
  creado_en     timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select i.id, e.id, e.nombre::text, i.codigo::text, i.rol_otorgado::text, i.estado::text, i.usos_maximos,
           (select count(*)::int from public.membresias_evento m where m.invitacion_id = i.id), i.expira_en, i.creado_en
    from public.invitaciones i
    join public.eventos e on e.id = i.evento_id
    where e.id = p_evento_id or e.evento_padre_id = p_evento_id
    order by i.creado_en desc;
end;
$$;
revoke execute on function public.invitaciones_evento(uuid) from public, anon;
grant execute on function public.invitaciones_evento(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.invitaciones_evento(uuid), public.equipo_evento(uuid),
--     public.retirar_miembro(uuid), public.asignar_responsable(uuid, text),
--     public.canjear_invitacion(text), public.revocar_invitacion(uuid),
--     public.crear_invitacion(uuid, text, integer, timestamptz), public.exigir_organizador(uuid, boolean);
--   drop policy if exists invitaciones_select on public.invitaciones;
--   revoke select on public.invitaciones from authenticated;
--   drop policy if exists membresias_select_equipo on public.membresias_evento;
--   notificaciones_tipo_ck: volver a la de 002 (sin responsable_designado)
-- -----------------------------------------------------------------------------


-- ==== 15/29 · 20261122000015_inscripciones.sql
-- =============================================================================
-- Paso 7 · Inscripción, aforo y lista de inscritos (RF07, RF08, RF22)
-- Ref: RN-30…36, RN-90, RN-94; D1, D7, D53 (traslape bloqueado), D54 (cancelar solo antes de
--      empezar); 02 (inscripciones), 03 §5 y §6; pruebas N1–N9 (012 y concurrencia/n1.sh).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Lectura directa (02): cada quien las suyas; ADM todas. Los miembros del evento leen por la
-- vista inscritos_evento (solo nombre, correo y estado, RN-90). Sin escritura directa.
-- -----------------------------------------------------------------------------
grant select on public.inscripciones to authenticated;

create policy inscripciones_select on public.inscripciones
  for select to authenticated
  using (perfil_id = (select auth.uid()) or (select public.es_admin()));

-- -----------------------------------------------------------------------------
-- Conteo para el aforo: confirmadas de una actividad (RN-32) o participantes distintos con
-- alguna confirmada en las actividades de un raíz agrupador (RN-33, D1).
-- -----------------------------------------------------------------------------
create or replace function public.contar_inscritos(p_evento_id uuid, p_es_agrupador boolean)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_es_agrupador then
    (select count(distinct i.perfil_id)::int
       from public.inscripciones i join public.eventos h on h.id = i.evento_id
      where h.evento_padre_id = p_evento_id and i.estado = 'confirmada')
  else
    (select count(*)::int from public.inscripciones i
      where i.evento_id = p_evento_id and i.estado = 'confirmada')
  end;
$$;
-- La usa eventos_publicos, que anon consulta: dentro de una vista la función se ejecuta con los
-- permisos de quien consulta (ver 011). Solo devuelve un número.
revoke execute on function public.contar_inscritos(uuid, boolean) from public;
grant execute on function public.contar_inscritos(uuid, boolean) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- inscribirse (RF07, RF08; RN-30…35; D7, D53) · 03 §5
-- Bloqueo (RN-35): primero el raíz, luego la actividad. Dos inscripciones al mismo raíz se
-- serializan (aforo general) y siempre en el mismo orden (sin interbloqueos).
-- -----------------------------------------------------------------------------
create or replace function public.inscribirse(p_evento_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_e      public.eventos%rowtype;
  v_raiz   public.eventos%rowtype;
  v_previa public.inscripciones%rowtype;
  v_id     uuid;
  v_n      integer;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_e.evento_padre_id is not null then
    select * into v_raiz from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  select * into v_e from public.eventos where id = p_evento_id for update;

  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';                                                        -- N9
  end if;
  if v_e.estado <> 'publicado' or v_e.termina_en <= now() or v_e.es_agrupador
     or not v_e.requiere_inscripcion
     or (v_raiz.id is not null and v_raiz.estado <> 'publicado') then
    raise exception 'INSCRIPCION_CERRADA';                                                      -- RN-31 (N6)
  end if;

  select * into v_previa from public.inscripciones
   where evento_id = v_e.id and perfil_id = v_uid for update;
  if found and v_previa.estado = 'confirmada' then
    raise exception 'YA_INSCRITO';                                                              -- N4
  end if;

  -- D53: ningún traslape con otra inscripción confirmada en un evento no cancelado.
  if exists (
    select 1 from public.inscripciones i join public.eventos x on x.id = i.evento_id
     where i.perfil_id = v_uid and i.estado = 'confirmada' and x.estado <> 'cancelado'
       and x.id <> v_e.id and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
  ) then
    raise exception 'HORARIO_TRASLAPADO';
  end if;

  v_n := public.contar_inscritos(v_e.id, false);
  if v_e.aforo_maximo is not null and v_n >= v_e.aforo_maximo then
    raise exception 'ACTIVIDAD_LLENA';                                                          -- RN-32
  end if;
  if v_raiz.aforo_maximo is not null
     and not exists (select 1 from public.inscripciones i join public.eventos h on h.id = i.evento_id
                      where h.evento_padre_id = v_raiz.id and i.perfil_id = v_uid and i.estado = 'confirmada')
     and public.contar_inscritos(v_raiz.id, true) >= v_raiz.aforo_maximo then
    raise exception 'EVENTO_LLENO';                                                             -- RN-33 (N2, N3)
  end if;

  if v_previa.id is not null then                                                               -- D7 (N7)
    update public.inscripciones set estado = 'confirmada', cancelada_en = null, inscrita_en = now()
     where id = v_previa.id;
    v_id := v_previa.id;
  else
    insert into public.inscripciones (evento_id, perfil_id) values (v_e.id, v_uid) returning id into v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_uid, v_e.id, 'inscripcion_confirmada', 'Inscripción confirmada',
          format('Quedaste inscrito en «%s».', v_e.nombre));

  return jsonb_build_object(
    'inscripcion_id', v_id,
    'cupos_restantes', case when v_e.aforo_maximo is null then null else v_e.aforo_maximo - v_n - 1 end);
end;
$$;
revoke execute on function public.inscribirse(uuid) from public, anon;
grant execute on function public.inscribirse(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- cancelar_inscripcion (RF07; RN-36; D54) · 03 §6
-- Cancelar algo ya cancelado no hace nada (ni avisa).
-- -----------------------------------------------------------------------------
create or replace function public.cancelar_inscripcion(p_evento_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_i   public.inscripciones%rowtype;
  v_e   public.eventos%rowtype;
begin
  select * into v_i from public.inscripciones
   where evento_id = p_evento_id and perfil_id = v_uid for update;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_i.estado = 'cancelada' then
    return;
  end if;
  if exists (select 1 from public.asistencias a
              where a.inscripcion_id = v_i.id or (a.evento_id = v_i.evento_id and a.perfil_id = v_uid)) then
    raise exception 'YA_ASISTIO';                                                               -- RN-36 (N5)
  end if;
  select * into v_e from public.eventos where id = p_evento_id;
  if v_e.inicia_en <= now() then
    raise exception 'CANCELACION_CERRADA';                                                      -- D54
  end if;

  update public.inscripciones set estado = 'cancelada', cancelada_en = now() where id = v_i.id;
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_uid, v_e.id, 'inscripcion_cancelada', 'Inscripción cancelada',
          format('Cancelaste tu inscripción en «%s».', v_e.nombre));
end;
$$;
revoke execute on function public.cancelar_inscripcion(uuid) from public, anon;
grant execute on function public.cancelar_inscripcion(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- inscritos_evento (RF22; RN-90) · P18. Solo nombre, correo, estado y fechas; nunca
-- teléfono. Filas de los eventos donde quien consulta es miembro (es_miembro hereda del raíz,
-- RN-24: el RESP ve solo su actividad) y todas para el ADM.
-- Corre con privilegios del dueño (como eventos_publicos, BD-13): el filtro es la seguridad.
-- -----------------------------------------------------------------------------
create or replace view public.inscritos_evento
with (security_invoker = false, security_barrier = true)
as
select i.id as inscripcion_id, i.evento_id, e.evento_padre_id, e.nombre as evento_nombre,
       i.perfil_id, p.nombre_completo as nombre, p.correo, i.estado, i.inscrita_en, i.cancelada_en
from public.inscripciones i
join public.eventos e on e.id = i.evento_id
join public.perfiles p on p.id = i.perfil_id
where public.es_miembro(i.evento_id) or public.es_admin();

comment on view public.inscritos_evento is
  'Lista de inscritos para miembros del evento y ADM (RN-90, P18): nombre, correo, estado. Vista con privilegios del dueño, intencional (BD-13).';
revoke all on public.inscritos_evento from public, anon;
grant select on public.inscritos_evento to authenticated;

-- -----------------------------------------------------------------------------
-- Catálogo con conteo (P5, P6, P7): `inscritos` al final (CREATE OR REPLACE solo agrega
-- columnas al final). Cupos libres = aforo_maximo − inscritos. Es un número, no datos de
-- personas (RN-90).
-- -----------------------------------------------------------------------------
create or replace view public.eventos_publicos
with (security_invoker = false, security_barrier = true)
as
select
  e.id,
  e.evento_padre_id,
  e.organizacion_id,
  o.nombre as organizacion_nombre,
  e.tipo,
  e.nombre,
  e.descripcion,
  e.lugar,
  e.inicia_en,
  e.termina_en,
  e.es_agrupador,
  e.aforo_maximo,
  e.requiere_inscripcion,
  e.portada_url,
  e.estado,
  public.contar_inscritos(e.id, e.es_agrupador) as inscritos
from public.eventos e
join public.organizaciones o on o.id = e.organizacion_id
left join public.eventos p on p.id = e.evento_padre_id
where e.estado in ('publicado', 'cerrado')
  and (p.id is null or p.estado in ('publicado', 'cerrado'))
  and public.en_ventana_catalogo(e.termina_en, p.termina_en)
  and e.suspendido_en is null and p.suspendido_en is null and o.suspendido_en is null;

-- -----------------------------------------------------------------------------
-- Reversa:
--   restaurar eventos_publicos de 013 (sin inscritos; hay que borrarla y crearla de nuevo)
--   drop view if exists public.inscritos_evento;
--   drop function if exists public.cancelar_inscripcion(uuid), public.inscribirse(uuid),
--     public.contar_inscritos(uuid, boolean);
--   drop policy if exists inscripciones_select on public.inscripciones;
--   revoke select on public.inscripciones from authenticated;
-- -----------------------------------------------------------------------------


-- ==== 16/29 · 20261122000016_asistencia.sql
-- =============================================================================
-- Paso 8 · Credencial y escáner en línea (RF09, RF28, RF10, RF11, RF29)
-- Ref: RN-40…44, RN-50…58, RN-37 (D2), RN-90, RN-95, RN-103 (D27); D21, D22, D55;
--      02 (asistencias, credenciales), 03 §7, §8, §8b, §9; pruebas C1–C17 (013).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema (11 §10)
-- -----------------------------------------------------------------------------
-- D2 / RN-37: en un evento sin inscripción, una asistencia `inscrito` no tiene inscripción.
-- Que solo pase en esos eventos lo garantiza registrar_asistencia (única vía de alta).
alter table public.asistencias drop constraint asistencias_inscrito_con_inscripcion_ck;

-- D21 / RN-58
alter table public.asistencias
  add column metodo_registro varchar(10) not null default 'qr',
  add constraint asistencias_metodo_ck check (metodo_registro in ('qr', 'manual'));

-- D22 / RN-44
alter table public.credenciales add column motivo_revocacion text;

-- RN-44: aviso al usuario
alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada'));

-- D27 / RN-103: llamadas por escáner y minuto. Sin privilegios para clientes; solo la
-- escribe registrar_asistencia, que borra las filas de más de un día del mismo escáner
-- (purga diaria sin tareas programadas).
create table public.limites_validacion (
  perfil_id uuid not null references public.perfiles (id) on delete cascade,
  minuto    timestamptz not null,
  conteo    integer not null default 1,
  constraint limites_validacion_pk primary key (perfil_id, minuto)
);
alter table public.limites_validacion enable row level security;
revoke all on public.limites_validacion from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Lectura directa (02): el participante, sus asistencias; los miembros, las de sus eventos
-- (es_miembro hereda del raíz, RN-24); ADM todas. Sin escritura directa (regla 2).
-- -----------------------------------------------------------------------------
grant select on public.asistencias to authenticated;

create policy asistencias_select on public.asistencias
  for select to authenticated
  using (perfil_id = (select auth.uid()) or (select public.es_admin()) or public.es_miembro(evento_id));

-- -----------------------------------------------------------------------------
-- regenerar_credencial (RF28; RN-42) · P10. Mismo renglón, código nuevo, vuelve a activa.
-- -----------------------------------------------------------------------------
create or replace function public.regenerar_credencial()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_id     uuid;
  v_codigo text;
  v_antes  text;
begin
  select estado into v_antes from public.credenciales where perfil_id = v_uid for update;
  update public.credenciales
     set codigo = public.generar_codigo_credencial(), estado = 'activa', emitida_en = now(),
         revocada_en = null, motivo_revocacion = null
   where perfil_id = v_uid
  returning id, codigo into v_id, v_codigo;
  if v_id is null then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.registrar_auditoria('credencial_regenerada', 'credencial', v_id, null,
    jsonb_build_object('estado_anterior', v_antes));
  return v_codigo;
end;
$$;
revoke execute on function public.regenerar_credencial() from public, anon;
grant execute on function public.regenerar_credencial() to authenticated;

-- -----------------------------------------------------------------------------
-- revocar_credencial (RF28; RN-44, D22). Solo ADM, con motivo; se avisa al usuario.
-- -----------------------------------------------------------------------------
create or replace function public.revocar_credencial(p_perfil_id uuid, p_motivo text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_id  uuid;
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';
  end if;
  update public.credenciales
     set estado = 'revocada', revocada_en = now(), motivo_revocacion = btrim(p_motivo)
   where perfil_id = p_perfil_id
  returning id into v_id;
  if v_id is null then
    raise exception 'SIN_PERMISO';
  end if;
  insert into public.notificaciones (perfil_id, tipo, titulo, mensaje)
  values (p_perfil_id, 'credencial_revocada', 'Tu credencial fue revocada',
          format('Motivo: %s. Genera un código nuevo en «Mi gafete» para volver a entrar.', btrim(p_motivo)));
  perform public.registrar_auditoria('credencial_revocada', 'credencial', v_id, null,
    jsonb_build_object('perfil_id', p_perfil_id, 'motivo', btrim(p_motivo)));
end;
$$;
revoke execute on function public.revocar_credencial(uuid, text) from public, anon;
grant execute on function public.revocar_credencial(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Internas
-- -----------------------------------------------------------------------------
-- ¿Admite accesos ahora? (RN-53, RN-94). Actividad o evento autónomo, publicado o cerrado,
-- su raíz también, sin suspensión, dentro de [inicia_en − 2 h, termina_en].
create or replace function public.evento_admite_acceso(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select not e.es_agrupador
       and e.estado in ('publicado', 'cerrado')
       and (r.id is null or r.estado in ('publicado', 'cerrado'))
       and not public.esta_suspendido_evento(e.id)
       and now() >= e.inicia_en - interval '120 minutes'      -- VENTANA_ACCESO_MIN (D5)
       and now() <= e.termina_en
    from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
    where e.id = p_evento_id), false);
$$;

-- Lugares para una excepcional (RN-55): los de la actividad y los del aforo general del raíz
-- (RN-33). NULL = sin límite. p_perfil_id: si ya cuenta en el raíz, el raíz no limita.
create or replace function public.capacidad_excepcional(p_evento_id uuid, p_perfil_id uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with e as (select * from public.eventos where id = p_evento_id),
  r as (select * from public.eventos where id = (select evento_padre_id from e)),
  act as (
    select (select aforo_maximo from e)
           - (select count(*) from public.inscripciones where evento_id = p_evento_id and estado = 'confirmada')
           - (select count(*) from public.asistencias where evento_id = p_evento_id and tipo_registro = 'excepcional')
           as libres),
  personas_raiz as (
    select i.perfil_id from public.inscripciones i join public.eventos h on h.id = i.evento_id
     where h.evento_padre_id = (select id from r) and i.estado = 'confirmada'
    union
    select a.perfil_id from public.asistencias a join public.eventos h on h.id = a.evento_id
     where h.evento_padre_id = (select id from r) and a.tipo_registro = 'excepcional'),
  raiz as (
    select case
      when (select aforo_maximo from r) is null then null
      when p_perfil_id is not null and exists (select 1 from personas_raiz where perfil_id = p_perfil_id) then null
      else (select aforo_maximo from r) - (select count(*) from personas_raiz) end as libres)
  select case
    when (select libres from act) is null and (select libres from raiz) is null then null
    when (select libres from act) is null then greatest((select libres from raiz), 0)::int
    when (select libres from raiz) is null then greatest((select libres from act), 0)::int
    else greatest(least((select libres from act), (select libres from raiz)), 0)::int end;
$$;

-- «Permite entrada excepcional» (RF27) se configura en el raíz (P33): la actividad lo hereda.
create or replace function public.permite_excepcional(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(r.permite_entrada_excepcional, e.permite_entrada_excepcional)
  from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
  where e.id = p_evento_id;
$$;

revoke execute on function public.evento_admite_acceso(uuid), public.capacidad_excepcional(uuid, uuid),
  public.permite_excepcional(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- capacidad_actividad (RN-55) · 03 §9, P26
-- -----------------------------------------------------------------------------
create or replace function public.capacidad_actividad(p_evento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_cap integer;
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  v_cap := public.capacidad_excepcional(p_evento_id);
  return jsonb_build_object(
    'permite_excepcional', public.permite_excepcional(p_evento_id),
    'capacidad_disponible', v_cap);
end;
$$;
revoke execute on function public.capacidad_actividad(uuid) from public, anon;
grant execute on function public.capacidad_actividad(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- buscar_inscritos (RF29; RN-58, RN-90) · 03 §8b. Nombre, correo y estado (nunca teléfono),
-- de los inscritos de esa actividad, y si ya tiene asistencia. Máximo 20.
-- -----------------------------------------------------------------------------
create or replace function public.buscar_inscritos(p_evento_id uuid, p_texto text)
returns table (perfil_id uuid, nombre text, correo text, estado text, registrado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_t   text := '%' || lower(btrim(coalesce(p_texto, ''))) || '%';
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select p.id, p.nombre_completo::text, p.correo::text, i.estado::text, a.escaneado_en
      from public.inscripciones i
      join public.perfiles p on p.id = i.perfil_id
      left join public.asistencias a on a.evento_id = i.evento_id and a.perfil_id = i.perfil_id
     where i.evento_id = p_evento_id
       and (lower(p.nombre_completo) like v_t or lower(p.correo) like v_t)
     order by i.estado, p.nombre_completo
     limit 20;
end;
$$;
revoke execute on function public.buscar_inscritos(uuid, text) from public, anon;
grant execute on function public.buscar_inscritos(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- registrar_asistencia (RF10, RF11, RF29; RN-50…58, RN-37, RN-95, RN-103) · 03 §8, §8b, §9
-- Los resultados de escaneo se devuelven (no son excepciones) para que el contador de
-- RN-103 quede escrito. Solo los datos mal formados lanzan error.
-- -----------------------------------------------------------------------------
create or replace function public.registrar_asistencia(
  p_evento_id    uuid,
  p_id_cliente   uuid,
  p_escaneado_en timestamptz,
  p_codigo       text default null,
  p_perfil_id    uuid default null,
  p_tipo         text default 'inscrito',
  p_motivo       text default null,
  p_metodo       text default 'qr'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
  v_e      public.eventos%rowtype;
  v_c      public.credenciales%rowtype;
  v_p      public.perfiles%rowtype;
  v_prev   public.asistencias%rowtype;
  v_insc   uuid;
  v_puede  boolean;
  v_id     uuid;
begin
  if p_evento_id is null or p_id_cliente is null or p_escaneado_en is null
     or (p_codigo is null) = (p_perfil_id is null)
     or p_tipo not in ('inscrito', 'excepcional') or p_metodo not in ('qr', 'manual')
     or (p_metodo = 'manual') <> (p_perfil_id is not null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if p_tipo = 'excepcional' and length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';                                                         -- C6
  end if;

  -- RN-51: personal del evento (o de su raíz), no suspendido (exigir_usuario_activo).
  if not public.es_miembro(p_evento_id) then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO');                                    -- C8, C9
  end if;

  -- RN-103: 60 por minuto por escáner.
  delete from public.limites_validacion where perfil_id = v_uid and minuto < now() - interval '1 day';
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    return jsonb_build_object('resultado', 'DEMASIADOS_INTENTOS');                              -- C16
  end if;

  -- Idempotencia (RN-57, C10): el mismo id_cliente devuelve lo que ya se registró.
  select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
  if found then
    select * into v_p from public.perfiles where id = v_prev.perfil_id;
    return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                              'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en,
                              'tipo_registro', v_prev.tipo_registro);
  end if;

  -- Credencial (RN-41, RN-42, RN-44, RN-95)
  if p_codigo is not null then
    select * into v_c from public.credenciales where codigo = p_codigo;
  else
    select * into v_c from public.credenciales where perfil_id = p_perfil_id;
  end if;
  if not found then
    return jsonb_build_object('resultado', 'QR_INVALIDO');
  end if;
  select * into v_p from public.perfiles where id = v_c.perfil_id;
  if v_c.estado = 'revocada' or v_p.suspendido_en is not null then
    return jsonb_build_object('resultado', 'CREDENCIAL_REVOCADA');                              -- C13, RN-95
  end if;

  -- Evento (RN-53, RN-94). Se bloquea raíz → actividad, como inscribirse (RN-35), para que
  -- la capacidad de una excepcional no cambie entre la cuenta y el alta (RN-55).
  select * into v_e from public.eventos where id = p_evento_id;
  if v_e.evento_padre_id is not null then
    perform 1 from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  perform 1 from public.eventos where id = p_evento_id for update;
  if not public.evento_admite_acceso(p_evento_id) then
    return jsonb_build_object('resultado', 'EVENTO_NO_ACTIVO');                                 -- C11
  end if;

  -- RN-50: una por (evento, persona), con la hora del primer registro.
  select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
  if found then
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);                           -- C4
  end if;

  if v_e.requiere_inscripcion then
    select id into v_insc from public.inscripciones
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and estado = 'confirmada';
  end if;

  if v_insc is null and v_e.requiere_inscripcion then
    v_puede := public.permite_excepcional(p_evento_id)
               and coalesce(public.capacidad_excepcional(p_evento_id, v_c.perfil_id) > 0, true);
    if p_tipo = 'inscrito' or not public.permite_excepcional(p_evento_id) then
      return jsonb_build_object('resultado', 'SIN_INSCRIPCION', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'puede_excepcional', v_puede);   -- C5, RN-54
    end if;
    if not v_puede then
      return jsonb_build_object('resultado', 'SIN_CAPACIDAD', 'perfil_nombre', v_p.nombre_completo); -- C7
    end if;
  end if;

  begin
    insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                    tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente,
                                    metodo_registro)
    values (p_evento_id, v_c.perfil_id, v_c.id, v_insc, v_uid,
            case when v_insc is null and v_e.requiere_inscripcion then 'excepcional' else 'inscrito' end,
            case when v_insc is null and v_e.requiere_inscripcion then btrim(p_motivo) end,
            p_escaneado_en, 'en_linea', p_id_cliente, p_metodo)
    returning id into v_id;
  exception when unique_violation then
    -- Otro escáner (o un reintento) ganó la carrera: se responde como si llegara después.
    select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en);
    end if;
    select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);
  end;

  if v_insc is null and v_e.requiere_inscripcion then
    perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', btrim(p_motivo)));               -- RN-56
  end if;
  if p_metodo = 'manual' then
    perform public.registrar_auditoria('registro_manual', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id));                                          -- RN-58
  end if;

  return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo, 'perfil_correo', v_p.correo,
                            'registrado_en', p_escaneado_en,
                            'tipo_registro', case when v_insc is null and v_e.requiere_inscripcion
                                                  then 'excepcional' else 'inscrito' end);
end;
$$;
revoke execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) from public, anon;
grant execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text),
--     public.buscar_inscritos(uuid, text), public.capacidad_actividad(uuid), public.permite_excepcional(uuid),
--     public.capacidad_excepcional(uuid, uuid), public.evento_admite_acceso(uuid),
--     public.revocar_credencial(uuid, text), public.regenerar_credencial();
--   drop policy if exists asistencias_select on public.asistencias;
--   revoke select on public.asistencias from authenticated;
--   drop table if exists public.limites_validacion;
--   notificaciones_tipo_ck: volver a la de 014 (sin credencial_revocada)
--   alter table public.credenciales drop column motivo_revocacion;
--   alter table public.asistencias drop constraint asistencias_metodo_ck, drop column metodo_registro;
--   asistencias_inscrito_con_inscripcion_ck: solo si no hay filas inscrito sin inscripción
-- -----------------------------------------------------------------------------


-- ==== 17/29 · 20261122000017_offline_conflictos.sql
-- =============================================================================
-- Paso 9 · Modo sin conexión y conflictos (RF23, RF12, RF30)
-- Ref: RN-57, RN-59, RN-90, RN-101; D20, D56 (código fuera de la precarga: provisional);
--      06-offline.md; 02 (conflictos_asistencia); 03 §10, §16; pruebas O3–O9 (014).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema (11 §10)
-- -----------------------------------------------------------------------------
create table public.conflictos_asistencia (
  id               uuid primary key default gen_random_uuid(),
  id_cliente       uuid not null,
  evento_id        uuid not null references public.eventos (id),
  perfil_id        uuid not null references public.perfiles (id) on delete cascade,
  registrado_por   uuid references public.perfiles (id) on delete set null,
  tipo_registro    varchar(12) not null,
  metodo_registro  varchar(10) not null default 'qr',
  motivo_excepcion text,
  escaneado_en     timestamptz not null,
  recibido_en      timestamptz not null default now(),
  motivo           varchar(30) not null,
  detalle          text,
  estado           varchar(10) not null default 'pendiente',
  resuelto_por     uuid references public.perfiles (id) on delete set null,
  resuelto_en      timestamptz,
  nota             text,
  asistencia_id    uuid references public.asistencias (id) on delete set null,
  constraint conflictos_id_cliente_uk unique (id_cliente),
  constraint conflictos_tipo_ck check (tipo_registro in ('inscrito', 'excepcional')),
  constraint conflictos_metodo_ck check (metodo_registro in ('qr', 'manual')),
  constraint conflictos_motivo_ck check (motivo in
    ('YA_REGISTRADO', 'INSCRIPCION_CANCELADA', 'CREDENCIAL_REVOCADA', 'SIN_CAPACIDAD', 'EVENTO_NO_ACTIVO')),
  constraint conflictos_estado_ck check (estado in ('pendiente', 'aceptado', 'rechazado')),
  constraint conflictos_resuelto_ck check ((estado = 'pendiente') = (resuelto_en is null))
);
create index conflictos_evento_estado_idx on public.conflictos_asistencia (evento_id, estado);
comment on table public.conflictos_asistencia is
  'Asistencias sin conexión que el servidor no pudo aceptar al sincronizar (RN-59, D20). Las resuelve el ORG.';

alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada', 'asistencias_en_revision'));

-- -----------------------------------------------------------------------------
-- RLS (02): ORG del evento (hereda del raíz) y ADM; el personal ve los que generó. Sin
-- escritura directa: sincronizar_asistencias y resolver_conflicto_asistencia.
-- -----------------------------------------------------------------------------
alter table public.conflictos_asistencia enable row level security;
grant select on public.conflictos_asistencia to authenticated;

create policy conflictos_select on public.conflictos_asistencia
  for select to authenticated
  using (registrado_por = (select auth.uid()) or (select public.es_admin())
         or public.es_miembro(evento_id, array['organizador_principal']));

-- P31: con nombre y correo de la persona y nombre de quien escaneó (RN-90; perfiles no deja
-- leer a otros). Privilegios del dueño, filtro igual a la política (BD-13).
create or replace view public.conflictos_evento
with (security_invoker = false, security_barrier = true)
as
select c.id, c.id_cliente, c.evento_id, e.nombre as evento_nombre, e.evento_padre_id,
       c.perfil_id, p.nombre_completo as nombre, p.correo,
       c.registrado_por, r.nombre_completo as registrado_por_nombre,
       c.tipo_registro, c.metodo_registro, c.motivo_excepcion, c.escaneado_en, c.recibido_en,
       c.motivo, c.detalle, c.estado, c.resuelto_en, c.nota
from public.conflictos_asistencia c
join public.eventos e on e.id = c.evento_id
join public.perfiles p on p.id = c.perfil_id
left join public.perfiles r on r.id = c.registrado_por
where c.registrado_por = auth.uid() or public.es_admin()
   or public.es_miembro(c.evento_id, array['organizador_principal']);
revoke all on public.conflictos_evento from public, anon;
grant select on public.conflictos_evento to authenticated;

-- -----------------------------------------------------------------------------
-- Ventana de acceso a una hora dada (RN-53 con la hora del dispositivo, 06 §Reloj)
-- -----------------------------------------------------------------------------
create or replace function public.en_ventana_acceso(p_evento_id uuid, p_en timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p_en >= e.inicia_en - interval '120 minutes' and p_en <= e.termina_en
                     from public.eventos e where e.id = p_evento_id), false);
$$;
revoke execute on function public.en_ventana_acceso(uuid, timestamptz) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- snapshot_actividad (RF23; RN-51, RN-58; RNF16) · 03 §10. Inscritos de la actividad (también
-- los que cancelaron, para responder bien) y quienes ya asistieron: código, perfil, nombre,
-- correo. Nunca teléfono. expira_en = termina_en (06: se borra al vencer).
-- -----------------------------------------------------------------------------
create or replace function public.snapshot_actividad(p_evento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found or v_e.es_agrupador or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return jsonb_build_object(
    'descargado_en', now(),
    'evento', jsonb_build_object(
      'id', v_e.id, 'nombre', v_e.nombre, 'inicia_en', v_e.inicia_en, 'termina_en', v_e.termina_en,
      'expira_en', v_e.termina_en, 'aforo_maximo', v_e.aforo_maximo,
      'requiere_inscripcion', v_e.requiere_inscripcion,
      'permite_excepcional', public.permite_excepcional(v_e.id),
      'capacidad_disponible', public.capacidad_excepcional(v_e.id),
      'inscritos_confirmados', (select count(*) from public.inscripciones
                                 where evento_id = v_e.id and estado = 'confirmada'),
      'excepcionales', (select count(*) from public.asistencias
                         where evento_id = v_e.id and tipo_registro = 'excepcional')),
    'filas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'codigo', c.codigo, 'perfil_id', p.id, 'nombre', p.nombre_completo, 'correo', p.correo,
               'inscrito', coalesce(i.estado = 'confirmada', false),
               'revocada', c.estado = 'revocada' or p.suspendido_en is not null,
               'ya_asistio', a.id is not null) order by p.nombre_completo)
        from public.perfiles p
        join public.credenciales c on c.perfil_id = p.id
        left join public.inscripciones i on i.evento_id = v_e.id and i.perfil_id = p.id
        left join public.asistencias a on a.evento_id = v_e.id and a.perfil_id = p.id
       where i.id is not null or a.id is not null), '[]'::jsonb));
end;
$$;
revoke execute on function public.snapshot_actividad(uuid) from public, anon;
grant execute on function public.snapshot_actividad(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- sincronizar_asistencias (RF12, RF30; RN-57, RN-59; 06 §Sincronización y §Conflictos)
-- Lote de hasta 50 elementos de la cola local, procesados por escaneado_en ascendente. Cada
-- uno: {id_cliente, evento_id, codigo? | perfil_id?, tipo, metodo, motivo?, escaneado_en}.
-- Respuesta por elemento: OK · DUPLICADO · CONFLICTO (+motivo, queda en revisión) ·
-- RECHAZADO (+motivo). El servidor revalida con la hora original y el estado actual.
-- No cuenta para el límite de RN-103 (es un lote, no un escaneo).
-- -----------------------------------------------------------------------------
create or replace function public.sincronizar_asistencias(p_lote jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_activo   boolean;
  v_x        jsonb;
  v_id       uuid;
  v_ev       uuid;
  v_en       timestamptz;
  v_tipo     text;
  v_metodo   text;
  v_motivo   text;
  v_k_estado  text;
  v_k_motivo  text;
  v_k_detalle text;
  v_e        public.eventos%rowtype;
  v_r        public.eventos%rowtype;
  v_c        public.credenciales%rowtype;
  v_p        public.perfiles%rowtype;
  v_insc     public.inscripciones%rowtype;
  v_asis     uuid;
  v_conf     text;
  v_detalle  text;
  v_final    text;
  v_salida   jsonb := '[]'::jsonb;
  v_avisar   uuid[] := '{}';
  v_uuid     constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if v_uid is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if jsonb_typeof(p_lote) is distinct from 'array' or jsonb_array_length(p_lote) > 50 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- 06: cuenta suspendida → todo RECHAZADO (NO_AUTORIZADO), no un error: así se vacía la cola.
  v_activo := not public.esta_suspendido_usuario();

  for v_x in
    select x from jsonb_array_elements(p_lote) x
     order by case when x ->> 'escaneado_en' ~ '^\d{4}-' then (x ->> 'escaneado_en')::timestamptz end nulls last
  loop
    v_conf := null; v_detalle := null; v_final := null; v_asis := null;
    v_c := null; v_p := null; v_e := null; v_r := null; v_insc := null;

    -- Forma del elemento
    if coalesce(v_x ->> 'id_cliente', '') !~ v_uuid or coalesce(v_x ->> 'evento_id', '') !~ v_uuid
       or coalesce(v_x ->> 'escaneado_en', '') !~ '^\d{4}-'
       or (v_x ->> 'perfil_id' is not null and v_x ->> 'perfil_id' !~ v_uuid)
       or (v_x ->> 'codigo' is null and v_x ->> 'perfil_id' is null)
       or coalesce(v_x ->> 'tipo', 'inscrito') not in ('inscrito', 'excepcional')
       or coalesce(v_x ->> 'metodo', 'qr') not in ('qr', 'manual') then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_x ->> 'id_cliente', 'resultado', 'RECHAZADO',
                                                 'motivo', 'DATOS_INCOMPLETOS');
      continue;
    end if;
    v_id := (v_x ->> 'id_cliente')::uuid;
    v_ev := (v_x ->> 'evento_id')::uuid;
    v_en := (v_x ->> 'escaneado_en')::timestamptz;
    v_tipo := coalesce(v_x ->> 'tipo', 'inscrito');
    v_metodo := coalesce(v_x ->> 'metodo', 'qr');
    v_motivo := nullif(btrim(coalesce(v_x ->> 'motivo', '')), '');

    -- Idempotencia (RN-57): ya está como asistencia → DUPLICADO. Ya está como conflicto →
    -- se repite su respuesta (el cliente pudo cerrarse antes de recibirla): pendiente →
    -- CONFLICTO, rechazado → RECHAZADO, aceptado → DUPLICADO.
    if exists (select 1 from public.asistencias where id_cliente = v_id) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'DUPLICADO');
      continue;
    end if;
    select k.estado, k.motivo, k.detalle into v_k_estado, v_k_motivo, v_k_detalle
      from public.conflictos_asistencia k where k.id_cliente = v_id;
    if found then
      v_salida := v_salida || jsonb_strip_nulls(jsonb_build_object(
        'id_cliente', v_id,
        'resultado', case v_k_estado when 'pendiente' then 'CONFLICTO' when 'rechazado' then 'RECHAZADO' else 'DUPLICADO' end,
        'motivo', case when v_k_estado = 'aceptado' then null else v_k_motivo end,
        'detalle', case when v_k_estado = 'aceptado' then null else v_k_detalle end));
      continue;
    end if;

    -- Autorización vigente (RN-51): retirado o suspendido → RECHAZADO
    if not v_activo or not public.es_miembro(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO');
      continue;
    end if;
    if v_tipo = 'excepcional' and v_motivo is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'MOTIVO_REQUERIDO');
      continue;
    end if;

    -- Evento: cancelado, suspendido, borrador o agrupador → RECHAZADO (06)
    select * into v_e from public.eventos where id = v_ev;
    if v_e.evento_padre_id is not null then
      select * into v_r from public.eventos where id = v_e.evento_padre_id for update;
    end if;
    perform 1 from public.eventos where id = v_ev for update;
    if v_e.es_agrupador or v_e.estado not in ('publicado', 'cerrado')
       or (v_r.id is not null and v_r.estado not in ('publicado', 'cerrado'))
       or public.esta_suspendido_evento(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'EVENTO_NO_ACTIVO');
      continue;
    end if;

    -- Credencial: por código; si el código ya no existe pero viene el perfil de la precarga,
    -- fue reemplazado (RN-42) después de la precarga → revisión (06).
    if v_x ->> 'codigo' is not null then
      select * into v_c from public.credenciales where codigo = v_x ->> 'codigo';
      if not found and v_x ->> 'perfil_id' is not null then
        select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
        if found then
          v_conf := 'CREDENCIAL_REVOCADA';
          v_detalle := 'El código fue reemplazado por uno nuevo después de la precarga.';
        end if;
      end if;
    else
      select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
    end if;
    if v_c.id is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'QR_INVALIDO');
      continue;
    end if;
    select * into v_p from public.perfiles where id = v_c.perfil_id;

    -- Conflictos (RN-59), del más grave al más leve
    if v_conf is null and (v_en > now() + interval '5 minutes' or not public.en_ventana_acceso(v_ev, v_en)) then
      v_conf := 'EVENTO_NO_ACTIVO';
      v_detalle := case when v_en > now() + interval '5 minutes'
                        then 'Hora del dispositivo incorrecta: el escaneo dice ' || to_char(v_en at time zone 'America/Merida', 'DD/MM HH24:MI') || '.'
                        else 'Escaneado fuera del horario de acceso (hora del dispositivo).' end;
    end if;
    if v_conf is null and (v_c.estado = 'revocada' or v_p.suspendido_en is not null) then
      v_conf := 'CREDENCIAL_REVOCADA';
    end if;
    if v_conf is null and exists (select 1 from public.asistencias where evento_id = v_ev and perfil_id = v_c.perfil_id) then
      v_conf := 'YA_REGISTRADO';
      v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
    end if;
    if v_e.requiere_inscripcion then
      select * into v_insc from public.inscripciones where evento_id = v_ev and perfil_id = v_c.perfil_id;
    end if;
    if v_insc.estado = 'confirmada' then
      v_final := 'inscrito';
    elsif not v_e.requiere_inscripcion then
      v_final := 'inscrito';                                                                   -- RN-37, D56
    elsif v_tipo = 'excepcional' then
      v_final := 'excepcional';
      if v_conf is null and (not public.permite_excepcional(v_ev)
                             or coalesce(public.capacidad_excepcional(v_ev, v_c.perfil_id) <= 0, false)) then
        v_conf := 'SIN_CAPACIDAD';
        v_detalle := case when public.permite_excepcional(v_ev) then 'La entrada excepcional supera el aforo.'
                          else 'El evento ya no permite entradas excepcionales.' end;
      end if;
    elsif v_conf is null then
      v_conf := 'INSCRIPCION_CANCELADA';
      v_detalle := case when v_insc.id is null then 'No tiene inscripción en esta actividad.' end;
    end if;

    if v_conf is null then
      begin
        insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                        tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
        values (v_ev, v_c.perfil_id, v_c.id, case when v_final = 'inscrito' then v_insc.id end, v_uid,
                v_final, case when v_final = 'excepcional' then v_motivo end, v_en, 'sin_conexion', v_id, v_metodo)
        returning id into v_asis;
      exception when unique_violation then
        v_conf := 'YA_REGISTRADO';
        v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
      end;
    end if;

    if v_conf is not null then
      insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro,
                                                metodo_registro, motivo_excepcion, escaneado_en, motivo, detalle)
      values (v_id, v_ev, v_c.perfil_id, v_uid, coalesce(v_final, v_tipo), v_metodo, v_motivo, v_en, v_conf, v_detalle);
      if not v_ev = any (v_avisar) then
        v_avisar := v_avisar || v_ev;
      end if;
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'CONFLICTO', 'motivo', v_conf,
                                                 'detalle', v_detalle, 'perfil_nombre', v_p.nombre_completo);
      continue;
    end if;

    if v_final = 'excepcional' then
      perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', v_motivo, 'origen', 'sin_conexion'));
    end if;
    if v_metodo = 'manual' then
      perform public.registrar_auditoria('registro_manual', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'origen', 'sin_conexion'));
    end if;
    v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                               'tipo_registro', v_final);
  end loop;

  -- RN-59: un aviso por evento a sus ORG (también los del raíz)
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select distinct m.usuario_id, e.id, 'asistencias_en_revision', 'Asistencias en revisión',
         format('Hay asistencias sin conexión de «%s» que esperan tu revisión.', e.nombre)
    from unnest(v_avisar) a(evento_id)
    join public.eventos e on e.id = a.evento_id
    join public.membresias_evento m on (m.evento_id = e.id or m.evento_id = e.evento_padre_id)
   where m.rol = 'organizador_principal';

  return v_salida;
end;
$$;
revoke execute on function public.sincronizar_asistencias(jsonb) from public, anon;
grant execute on function public.sincronizar_asistencias(jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- resolver_conflicto_asistencia (RF30; RN-59, RN-101) · 03 §16, P31
-- Aceptar: inserta la asistencia (la excepcional puede superar el aforo: el acceso ya
-- ocurrió); si ya había una de otro dispositivo, solo cierra. Rechazar: no inserta.
-- -----------------------------------------------------------------------------
create or replace function public.resolver_conflicto_asistencia(p_conflicto_id uuid, p_decision text, p_nota text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.exigir_usuario_activo();
  v_k    public.conflictos_asistencia%rowtype;
  v_e    public.eventos%rowtype;
  v_insc uuid;
  v_asis uuid;
  v_tipo text;
begin
  select * into v_k from public.conflictos_asistencia where id = p_conflicto_id for update;
  if not found or not public.es_miembro(v_k.evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if v_k.estado <> 'pendiente' then
    raise exception 'CONFLICTO_YA_RESUELTO';
  end if;
  if p_decision is null or p_decision not in ('aceptar', 'rechazar') then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_decision = 'aceptar' then
    select id into v_asis from public.asistencias where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id;
    if v_asis is null then
      select * into v_e from public.eventos where id = v_k.evento_id;
      select id into v_insc from public.inscripciones
       where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and estado = 'confirmada';
      -- Con inscripción confirmada (o sin inscripción requerida) es «inscrito»; si no, el
      -- acceso aceptado es una excepcional con el motivo que dio el personal o la revisión.
      v_tipo := case when v_insc is not null or not v_e.requiere_inscripcion then 'inscrito' else 'excepcional' end;
      insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                      tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
      select v_k.evento_id, v_k.perfil_id, c.id, v_insc, coalesce(v_k.registrado_por, v_uid), v_tipo,
             case when v_tipo = 'excepcional' then coalesce(v_k.motivo_excepcion, nullif(btrim(p_nota), ''),
                                                            'Aceptada en revisión (' || v_k.motivo || ')') end,
             v_k.escaneado_en, 'sin_conexion', v_k.id_cliente, v_k.metodo_registro
        from public.credenciales c where c.perfil_id = v_k.perfil_id
      returning id into v_asis;
    end if;
  end if;

  update public.conflictos_asistencia
     set estado = case when p_decision = 'aceptar' then 'aceptado' else 'rechazado' end,
         resuelto_por = v_uid, resuelto_en = now(), nota = nullif(btrim(coalesce(p_nota, '')), ''),
         asistencia_id = v_asis
   where id = v_k.id;

  perform public.registrar_auditoria('conflicto_resuelto', 'conflicto_asistencia', v_k.id, v_k.evento_id,
    jsonb_build_object('decision', p_decision, 'motivo', v_k.motivo, 'perfil_id', v_k.perfil_id,
                       'asistencia_id', v_asis, 'nota', nullif(btrim(coalesce(p_nota, '')), '')));
end;
$$;
revoke execute on function public.resolver_conflicto_asistencia(uuid, text, text) from public, anon;
grant execute on function public.resolver_conflicto_asistencia(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.resolver_conflicto_asistencia(uuid, text, text),
--     public.sincronizar_asistencias(jsonb), public.snapshot_actividad(uuid),
--     public.en_ventana_acceso(uuid, timestamptz);
--   drop view if exists public.conflictos_evento;
--   drop table if exists public.conflictos_asistencia;
--   notificaciones_tipo_ck: volver a la de 016 (sin asistencias_en_revision)
-- -----------------------------------------------------------------------------


-- ==== 18/29 · 20261123000018_constancias.sql
-- =============================================================================
-- Paso 10 · Plantillas, constancias, gafete y verificación (RF13, RF25, RF31)
-- Ref: RN-60…65, RN-60a, RN-60b, RN-62a, RN-90; D3, D4, D19, D23, D59–D63;
--      02 (plantillas, constancias), 03 §7, §11, §12, 11 §8; pruebas K1–K8 (015).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema
-- -----------------------------------------------------------------------------
-- RN-60a: la imagen base vive en `plantillas/{evento_id}/{plantilla_id}.png|jpg`.
alter table public.plantillas
  add constraint plantillas_archivo_ck check (
    archivo_url ~ ('^' || evento_id::text || '/' || id::text || '\.(png|jpg)$')),
  add constraint plantillas_nombre_ck check (length(btrim(nombre)) > 0);

-- RN-61: el folio tiene forma fija.
alter table public.constancias
  add constraint constancias_folio_ck check (folio ~ '^EVT-[0-9]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$');
create index constancias_evento_idx on public.constancias (evento_id);

-- -----------------------------------------------------------------------------
-- Funciones auxiliares
-- -----------------------------------------------------------------------------

-- ¿Es el evento un raíz (sin padre)? Para la política de plantillas de gafete (D59).
create or replace function public.es_evento_raiz(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.eventos where id = p_evento_id and evento_padre_id is null);
$$;
revoke execute on function public.es_evento_raiz(uuid) from public, anon;
grant execute on function public.es_evento_raiz(uuid) to authenticated;

-- Elegibilidad (RN-62, D19). Sin comprobar permisos: la llaman las RPC después de hacerlo.
-- Participante: actividad o autónomo → asistió; agrupador → asistidas / base ≥ % mínimo,
-- con base = actividades con inscripción confirmada + actividades a las que asistió sin
-- inscripción (no cuentan las actividades en borrador ni las canceladas).
-- Responsable: miembros `responsable_actividad` del evento (en un agrupador, de sus actividades).
create or replace function public.elegibilidad_constancia(p_evento_id uuid, p_concepto text)
returns table (perfil_id uuid, elegible boolean, asistidas integer, base integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    return;
  end if;

  if p_concepto = 'responsable' then
    return query
      select distinct m.usuario_id, true, 0, 0
      from public.membresias_evento m
      join public.eventos e on e.id = m.evento_id
      where m.rol = 'responsable_actividad'
        and (e.id = p_evento_id or (v_e.es_agrupador and e.evento_padre_id = p_evento_id));
    return;
  end if;

  if not v_e.es_agrupador then
    return query
      with candidatos as (
        select i.perfil_id from public.inscripciones i
        where i.evento_id = p_evento_id and i.estado = 'confirmada'
        union
        select a.perfil_id from public.asistencias a where a.evento_id = p_evento_id
      )
      select c.perfil_id,
             exists (select 1 from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id),
             (select count(*)::int from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id),
             1
      from candidatos c;
    return;
  end if;

  return query
    with actividades as (
      select h.id from public.eventos h
      where h.evento_padre_id = p_evento_id and h.estado in ('publicado', 'cerrado')
    ),
    cuenta as (                                         -- una fila por (persona, actividad) en la base
      select i.perfil_id, i.evento_id from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select a.perfil_id, a.evento_id from public.asistencias a
      where a.evento_id in (select id from actividades)
    ),
    resumen as (
      select c.perfil_id,
             count(*)::int as base,
             count(*) filter (where exists (
               select 1 from public.asistencias a where a.evento_id = c.evento_id and a.perfil_id = c.perfil_id))::int as asistidas
      from cuenta c
      group by c.perfil_id
    ),
    candidatos as (                                     -- quien se inscribió al agrupador sin actividades: base 0
      select r.perfil_id from resumen r
      union
      select i.perfil_id from public.inscripciones i where i.evento_id = p_evento_id and i.estado = 'confirmada'
    )
    select c.perfil_id,
           coalesce(r.base, 0) > 0 and coalesce(r.asistidas, 0) * 100 >= v_e.porcentaje_minimo_constancia * r.base,
           coalesce(r.asistidas, 0),
           coalesce(r.base, 0)
    from candidatos c
    left join resumen r on r.perfil_id = c.perfil_id;
end;
$$;
revoke execute on function public.elegibilidad_constancia(uuid, text) from public, anon, authenticated;

-- Comprobación de lectura para el ORG (sin bloquear la fila, para las funciones STABLE).
create or replace function public.exigir_organizador_lectura(p_evento_id uuid)
returns public.eventos
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos where id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  return v_e;
end;
$$;
revoke execute on function public.exigir_organizador_lectura(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Plantillas: CRUD del ORG del evento (02). `activa` solo cambia con activar_plantilla
-- (RN-60): no se concede UPDATE de esa columna y el INSERT exige activa = false.
-- La de gafete solo en un raíz o autónomo (D59).
-- -----------------------------------------------------------------------------
grant select, delete on public.plantillas to authenticated;
grant insert (id, evento_id, tipo, nombre, archivo_url, configuracion) on public.plantillas to authenticated;
grant update (nombre, configuracion) on public.plantillas to authenticated;

create policy plantillas_select on public.plantillas
  for select to authenticated
  using ((select public.es_admin()) or public.es_miembro(evento_id, array['organizador_principal']));
create policy plantillas_insert on public.plantillas
  for insert to authenticated
  with check (public.puede_gestionar_evento(evento_id) and not activa
              and (tipo = 'constancia' or public.es_evento_raiz(evento_id)));
create policy plantillas_update on public.plantillas
  for update to authenticated
  using (public.puede_gestionar_evento(evento_id))
  with check (public.puede_gestionar_evento(evento_id));
create policy plantillas_delete on public.plantillas
  for delete to authenticated
  using (public.puede_gestionar_evento(evento_id));

-- activar_plantilla (RN-60) · P19. Con p_activa = false la desactiva (vuelve el diseño de
-- Eventia, RN-60b). Desactiva la anterior del mismo (evento, tipo) en la misma transacción.
create or replace function public.activar_plantilla(p_plantilla_id uuid, p_activa boolean default true)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_p public.plantillas%rowtype;
begin
  perform public.exigir_usuario_activo();
  select * into v_p from public.plantillas where id = p_plantilla_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_p.evento_id);   -- bloquea el evento: serializa activaciones
  if coalesce(p_activa, true) then
    update public.plantillas set activa = false
     where evento_id = v_p.evento_id and tipo = v_p.tipo and activa and id <> v_p.id;
    update public.plantillas set activa = true where id = v_p.id;
  else
    update public.plantillas set activa = false where id = v_p.id;
  end if;
end;
$$;
revoke execute on function public.activar_plantilla(uuid, boolean) from public, anon;
grant execute on function public.activar_plantilla(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Constancias: lectura (02). El dueño, el ORG del evento (o de su raíz), el RESP de la
-- actividad y el ADM. Sin escritura directa (regla 2): nacen en emitir_constancias y la
-- Edge Function (service_role) fija archivo_url.
-- -----------------------------------------------------------------------------
grant select on public.constancias to authenticated;

create policy constancias_select on public.constancias
  for select to authenticated
  using (perfil_id = (select auth.uid()) or (select public.es_admin())
         or public.es_miembro(evento_id, array['organizador_principal', 'responsable_actividad']));

-- destinatarios_constancia (RN-62) · P20. Filtro `todos` (inscritos y asistentes, o los
-- responsables) o `asistieron` (solo los elegibles). Trae nombre y correo (RN-90, sin
-- teléfono) y la constancia ya emitida, si existe.
create or replace function public.destinatarios_constancia(p_evento_id uuid, p_filtro text, p_concepto text)
returns table (perfil_id uuid, nombre text, correo text, elegible boolean, asistidas integer, base integer,
               constancia_id uuid, folio text, archivo_listo boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_organizador_lectura(p_evento_id);
  if p_filtro is null or p_filtro not in ('todos', 'asistieron')
     or p_concepto is null or p_concepto not in ('participante', 'responsable') then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  return query
    select e.perfil_id, p.nombre_completo::text, p.correo::text, e.elegible, e.asistidas, e.base,
           c.id, c.folio::text, c.archivo_url is not null
    from public.elegibilidad_constancia(p_evento_id, p_concepto) e
    join public.perfiles p on p.id = e.perfil_id
    left join public.constancias c
      on c.evento_id = p_evento_id and c.perfil_id = e.perfil_id and c.concepto = p_concepto
    where p_filtro = 'todos' or e.elegible
    order by p.nombre_completo, p.correo;
end;
$$;
revoke execute on function public.destinatarios_constancia(uuid, text, text) from public, anon;
grant execute on function public.destinatarios_constancia(uuid, text, text) to authenticated;

-- emitir_constancias (RN-61…63, RN-62a) · P20. Idempotente: la existente se devuelve con
-- su folio (EXISTENTE); quien no cumple RN-62 vuelve como NO_ELEGIBLE, sin fila. Plantilla:
-- la indicada (del evento o de su raíz), si no la activa del evento, si no la de su raíz,
-- si no el diseño de Eventia (nulo, D61). Bloquea el evento (exigir_organizador): dos
-- emisiones del mismo evento no se cruzan; el folio se reintenta si choca (K3).
create or replace function public.emitir_constancias(
  p_evento_id    uuid,
  p_plantilla_id uuid,
  p_perfil_ids   uuid[],
  p_concepto     text
)
returns table (perfil_id uuid, resultado text, constancia_id uuid, folio text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := public.exigir_usuario_activo();
  v_e         public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_plantilla uuid;
  v_anio      text := to_char(now() at time zone 'America/Merida', 'YYYY');
  v_perfil    uuid;
  v_elegibles uuid[];
  v_id        uuid;
  v_folio     text;
  v_nuevas    integer := 0;
  v_existentes integer := 0;
begin
  -- D62: solo al terminar o cerrado; cancelado ya lo rechazó exigir_organizador.
  if v_e.estado = 'borrador' or (v_e.estado = 'publicado' and v_e.termina_en > now()) then
    raise exception 'EVENTO_NO_TERMINADO';
  end if;
  if p_concepto is null or p_concepto not in ('participante', 'responsable')
     or p_perfil_ids is null or cardinality(p_perfil_ids) = 0 or cardinality(p_perfil_ids) > 1000 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_plantilla_id is not null then
    select pl.id into v_plantilla from public.plantillas pl
    where pl.id = p_plantilla_id and pl.tipo = 'constancia'
      and pl.evento_id in (v_e.id, v_e.evento_padre_id);
    if v_plantilla is null then
      raise exception 'DATOS_INCOMPLETOS';
    end if;
  else
    select pl.id into v_plantilla from public.plantillas pl
    where pl.tipo = 'constancia' and pl.activa and pl.evento_id in (v_e.id, v_e.evento_padre_id)
    order by (pl.evento_id = v_e.id) desc
    limit 1;
  end if;

  select coalesce(array_agg(el.perfil_id), '{}') into v_elegibles
  from public.elegibilidad_constancia(p_evento_id, p_concepto) el where el.elegible;

  for v_perfil in select distinct u from unnest(p_perfil_ids) u where u is not null order by 1 loop
    select c.id, c.folio into v_id, v_folio from public.constancias c
    where c.evento_id = p_evento_id and c.perfil_id = v_perfil and c.concepto = p_concepto;
    if v_id is not null then                                                                   -- RN-63
      v_existentes := v_existentes + 1;
      perfil_id := v_perfil; resultado := 'EXISTENTE'; constancia_id := v_id; folio := v_folio;
      return next;
      continue;
    end if;

    if not (v_perfil = any (v_elegibles)) then                                                     -- RN-62
      perfil_id := v_perfil; resultado := 'NO_ELEGIBLE'; constancia_id := null; folio := null;
      return next;
      continue;
    end if;

    loop
      v_folio := 'EVT-' || v_anio || '-' || public.generar_codigo_legible(6);
      begin
        insert into public.constancias (evento_id, perfil_id, plantilla_id, emitida_por, concepto, folio)
        values (p_evento_id, v_perfil, v_plantilla, v_uid, p_concepto, v_folio)
        returning id into v_id;
        exit;
      exception when unique_violation then
        -- 32^6 ≈ 10^9 folios por año: un choque es raro, pero se reintenta (K3).
      end;
    end loop;

    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_perfil, p_evento_id, 'constancia_emitida', 'Constancia disponible',
            format('Ya puedes descargar tu constancia de «%s» (folio %s).', v_e.nombre, v_folio));
    v_nuevas := v_nuevas + 1;
    perfil_id := v_perfil; resultado := 'EMITIDA'; constancia_id := v_id; folio := v_folio;
    return next;
  end loop;

  if v_nuevas > 0 then
    perform public.registrar_auditoria('constancias_emitidas', 'evento', p_evento_id, p_evento_id,
      jsonb_build_object('concepto', p_concepto, 'emitidas', v_nuevas, 'existentes', v_existentes,
                         'plantilla_id', v_plantilla));
  end if;
end;
$$;
revoke execute on function public.emitir_constancias(uuid, uuid, uuid[], text) from public, anon;
grant execute on function public.emitir_constancias(uuid, uuid, uuid[], text) to authenticated;

-- datos_constancias · Edge Function `generar_constancias`. La función llama con el JWT del
-- ORG: aquí se comprueba el permiso y se devuelven los datos del PDF (D63).
create or replace function public.datos_constancias(p_evento_id uuid, p_folios text[])
returns table (constancia_id uuid, folio text, nombre text, evento text, evento_principal text,
               concepto text, emitida_en timestamptz, termina_en timestamptz,
               plantilla_archivo text, plantilla_configuracion jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_organizador_lectura(p_evento_id);
  return query
    select c.id, c.folio::text, p.nombre_completo::text, e.nombre::text, r.nombre::text, c.concepto::text,
           c.emitida_en, e.termina_en, pl.archivo_url, pl.configuracion
    from public.constancias c
    join public.perfiles p on p.id = c.perfil_id
    join public.eventos e on e.id = c.evento_id
    left join public.eventos r on r.id = e.evento_padre_id
    left join public.plantillas pl on pl.id = c.plantilla_id
    where c.evento_id = p_evento_id and c.folio = any (p_folios);
end;
$$;
revoke execute on function public.datos_constancias(uuid, text[]) from public, anon;
grant execute on function public.datos_constancias(uuid, text[]) to authenticated;

-- mis_constancias · P11: las propias con el nombre del evento (que puede ya no estar en el
-- catálogo, y la RLS de eventos no dejaría leerlo).
create or replace function public.mis_constancias()
returns table (constancia_id uuid, folio text, concepto text, emitida_en timestamptz, archivo_url text,
               evento_id uuid, evento text, evento_principal text, termina_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.folio::text, c.concepto::text, c.emitida_en, c.archivo_url, e.id, e.nombre::text, r.nombre::text,
         e.termina_en
  from public.constancias c
  join public.eventos e on e.id = c.evento_id
  left join public.eventos r on r.id = e.evento_padre_id
  where c.perfil_id = (select auth.uid())
  order by c.emitida_en desc, c.folio;
$$;
revoke execute on function public.mis_constancias() from public, anon;
grant execute on function public.mis_constancias() to authenticated;

-- verificar_folio (RN-65, D23) · /verificar/:folio, también sin sesión. Una sola fila; si
-- el folio no existe, `valido = false` y lo demás nulo. Sin correo ni teléfono (K5).
create or replace function public.verificar_folio(p_folio text)
returns table (valido boolean, nombre text, evento text, evento_principal text, concepto text, fecha timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with buscado as (
    select c.* from public.constancias c
    where c.folio = upper(regexp_replace(coalesce(p_folio, ''), '\s', '', 'g'))
  )
  select true, p.nombre_completo::text, e.nombre::text, r.nombre::text, b.concepto::text, b.emitida_en
  from buscado b
  join public.perfiles p on p.id = b.perfil_id
  join public.eventos e on e.id = b.evento_id
  left join public.eventos r on r.id = e.evento_padre_id
  union all
  select false, null, null, null, null, null
  where not exists (select 1 from buscado);
$$;
revoke execute on function public.verificar_folio(text) from public;
grant execute on function public.verificar_folio(text) to anon, authenticated;

-- gafetes_disponibles (RN-64, D59) · P10. Un renglón por evento raíz o autónomo sin terminar,
-- publicado o cerrado y no suspendido, con inscripción confirmada del usuario en él o en una
-- de sus actividades (no canceladas). Trae la plantilla de gafete activa, si hay.
create or replace function public.gafetes_disponibles()
returns table (evento_id uuid, nombre text, lugar text, inicia_en timestamptz, termina_en timestamptz,
               plantilla_id uuid, plantilla_archivo text, plantilla_configuracion jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.nombre::text, r.lugar::text, r.inicia_en, r.termina_en, pl.id, pl.archivo_url, pl.configuracion
  from public.eventos r
  left join public.plantillas pl on pl.evento_id = r.id and pl.tipo = 'gafete' and pl.activa
  where r.evento_padre_id is null
    and r.estado in ('publicado', 'cerrado')
    and r.termina_en > now()
    and not public.esta_suspendido_evento(r.id)
    and exists (
      select 1 from public.inscripciones i
      join public.eventos e on e.id = i.evento_id
      where i.perfil_id = (select auth.uid()) and i.estado = 'confirmada'
        and e.estado <> 'cancelado' and (e.id = r.id or e.evento_padre_id = r.id))
  order by r.inicia_en, r.nombre;
$$;
revoke execute on function public.gafetes_disponibles() from public, anon;
grant execute on function public.gafetes_disponibles() to authenticated;

-- -----------------------------------------------------------------------------
-- Storage (11 §8). Ambos buckets privados.
--   plantillas: `{evento_id}/{plantilla_id}.png|jpg`, 5 MB. Escribe el ORG del evento; lee el
--     ORG y, si es la de gafete activa, quien tiene gafete de ese evento (P10).
--   constancias: `{evento_id}/{folio}.pdf`, 5 MB. Escribe solo la Edge Function (service_role);
--     lee el dueño (URL firmada de 60 s, K6), el ORG/RESP del evento y el ADM.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plantillas', 'plantillas', false, 5242880, array['image/png', 'image/jpeg']),
       ('constancias', 'constancias', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.es_plantilla_gestionable(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg)$' then
    return false;
  end if;
  return public.puede_gestionar_evento(split_part(p_name, '/', 1)::uuid);
end;
$$;
revoke execute on function public.es_plantilla_gestionable(text) from public, anon;
grant execute on function public.es_plantilla_gestionable(text) to authenticated;

create or replace function public.es_plantilla_legible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_admin()
      or exists (
        select 1 from public.plantillas pl
        where pl.archivo_url = p_name
          and (public.es_miembro(pl.evento_id, array['organizador_principal'])
               or (pl.tipo = 'gafete' and pl.activa
                   and exists (select 1 from public.gafetes_disponibles() g where g.evento_id = pl.evento_id))));
$$;
revoke execute on function public.es_plantilla_legible(text) from public, anon;
grant execute on function public.es_plantilla_legible(text) to authenticated;

create or replace function public.es_constancia_legible(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.constancias c
    where (c.archivo_url = p_name or (c.evento_id::text || '/' || c.folio || '.pdf') = p_name)
      and (c.perfil_id = (select auth.uid()) or public.es_admin()
           or public.es_miembro(c.evento_id, array['organizador_principal', 'responsable_actividad'])));
$$;
revoke execute on function public.es_constancia_legible(text) from public, anon;
grant execute on function public.es_constancia_legible(text) to authenticated;

create policy plantillas_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_legible(name));
create policy plantillas_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy plantillas_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name))
  with check (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy plantillas_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'plantillas' and public.es_plantilla_gestionable(name));
create policy constancias_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'constancias' and public.es_constancia_legible(name));

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop policy if exists constancias_storage_select on storage.objects;
--   drop policy if exists plantillas_storage_select on storage.objects; (… insert, update, delete)
--   delete from storage.buckets where id in ('plantillas', 'constancias');
--   drop function if exists public.es_constancia_legible(text), public.es_plantilla_legible(text),
--     public.es_plantilla_gestionable(text), public.gafetes_disponibles(), public.verificar_folio(text),
--     public.mis_constancias(), public.datos_constancias(uuid, text[]),
--     public.emitir_constancias(uuid, uuid, uuid[], text), public.destinatarios_constancia(uuid, text, text),
--     public.activar_plantilla(uuid, boolean), public.exigir_organizador_lectura(uuid),
--     public.elegibilidad_constancia(uuid, text), public.es_evento_raiz(uuid);
--   drop policy if exists constancias_select on public.constancias;
--   drop policy if exists plantillas_select on public.plantillas; (… insert, update, delete)
--   revoke all on public.plantillas, public.constancias from authenticated;
--   drop index if exists public.constancias_evento_idx;
--   alter table public.constancias drop constraint constancias_folio_ck;
--   alter table public.plantillas drop constraint plantillas_archivo_ck, drop constraint plantillas_nombre_ck;
-- -----------------------------------------------------------------------------


-- ==== 19/29 · 20261127000019_reportes_notificaciones.sql
-- =============================================================================
-- Paso 11 · Reportes y notificaciones (RF14, RF15)
-- Ref: RN-70…72, RN-80…82, RN-95; 02 (fila 21, notificaciones), 03 §13, §14, 05;
--      pruebas R1–R4 (016).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- reporte_evento (RF14; RN-80, RN-81) · P21, P22
-- Sin tabla propia (RN-80): se cuenta sobre inscripciones y asistencias.
-- Una fila por actividad: las de un agrupador (no recibe inscripciones, RN-31), o la del
-- propio evento si es autónomo o actividad. Los totales los suma el cliente (P21).
--   inscritos      inscripciones confirmadas
--   asistentes     asistencias de tipo inscrito (= normales + manuales)
--   normales       tipo inscrito registradas con el QR
--   manuales       tipo inscrito registradas por búsqueda de nombre (RN-58)
--   excepcionales  tipo excepcional, aparte y fuera del denominador (RN-81)
--   asistentes_inscritos  asistentes con inscripción confirmada (numerador de RN-81; en la
--                  entrada libre, D2, no hay inscripción y vale 0)
--   porcentaje     asistentes_inscritos / inscritos × 100, a un decimal; nulo sin inscritos
-- Alcance (02 fila 21): ORG del evento o de su raíz; RESP solo de sus actividades. Ni STAFF
-- ni ADM. Un evento inexistente responde igual que uno ajeno (SIN_PERMISO).
-- -----------------------------------------------------------------------------
create or replace function public.reporte_evento(p_evento_id uuid, p_actividad_id uuid default null)
returns table (evento_id uuid, nombre text, inicia_en timestamptz, termina_en timestamptz, estado text,
               requiere_inscripcion boolean, inscritos integer, asistentes integer, normales integer,
               manuales integer, excepcionales integer, asistentes_inscritos integer, porcentaje numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_roles constant text[] := array['organizador_principal', 'responsable_actividad'];
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos e where e.id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, v_roles) then
    raise exception 'SIN_PERMISO';
  end if;
  if p_actividad_id is not null and not (
       (v_e.es_agrupador and exists (select 1 from public.eventos h
                                     where h.id = p_actividad_id and h.evento_padre_id = p_evento_id))
       or (not v_e.es_agrupador and p_actividad_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  return query
    with actividades as (
      select a.*
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), ins as (
      select i.evento_id, count(*)::integer as n
      from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      group by i.evento_id
    ), asi as (
      select s.evento_id,
             count(*) filter (where s.tipo_registro = 'inscrito')::integer as asistentes,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'qr')::integer as normales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'manual')::integer as manuales,
             count(*) filter (where s.tipo_registro = 'excepcional')::integer as excepcionales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.inscripcion_id is not null)::integer as con_inscripcion
      from public.asistencias s
      where s.evento_id in (select id from actividades)
      group by s.evento_id
    )
    select a.id, a.nombre::text, a.inicia_en, a.termina_en, a.estado::text, a.requiere_inscripcion,
           coalesce(ins.n, 0), coalesce(asi.asistentes, 0), coalesce(asi.normales, 0),
           coalesce(asi.manuales, 0), coalesce(asi.excepcionales, 0), coalesce(asi.con_inscripcion, 0),
           case when coalesce(ins.n, 0) = 0 then null
                else round(coalesce(asi.con_inscripcion, 0) * 100.0 / ins.n, 1) end
    from actividades a
    left join ins on ins.evento_id = a.id
    left join asi on asi.evento_id = a.id
    order by a.inicia_en, a.nombre;
end;
$$;
revoke execute on function public.reporte_evento(uuid, uuid) from public, anon;
grant execute on function public.reporte_evento(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- marcar_notificacion_leida (RF15; RN-72) · P4
-- Con id marca esa, si es propia; sin id, todas las propias. Devuelve cuántas cambió: una
-- ajena o inexistente da 0 sin decir por qué (R3). Escritura: rechaza al suspendido (RN-95).
-- La lectura sigue por SELECT con RLS (005); el UPDATE directo de `leida` se conserva (02).
-- -----------------------------------------------------------------------------
create or replace function public.marcar_notificacion_leida(p_id uuid default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_n   integer;
begin
  update public.notificaciones n
  set leida = true
  where n.perfil_id = v_uid and not n.leida and (p_id is null or n.id = p_id);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke execute on function public.marcar_notificacion_leida(uuid) from public, anon;
grant execute on function public.marcar_notificacion_leida(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function if exists public.marcar_notificacion_leida(uuid), public.reporte_evento(uuid, uuid);
-- -----------------------------------------------------------------------------


-- ==== 20/29 · 20261127000020_administracion.sql
-- =============================================================================
-- Paso 12 · Administración: supervisión, suspensiones y bitácora (RF18, RF32, RF33)
-- Ref: RN-91, RN-93…95, RN-100…102; 02 (suspensión, auditoria), 03 §18, §19, 05;
--      pruebas U2–U5 (017).
-- Las columnas suspendido_* y la bitácora existen desde 006; aquí llegan las RPC del ADM
-- y la vista de lectura de la bitácora (P32).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Comprobaciones comunes de suspender y reactivar: ADM activo, entidad del catálogo.
-- -----------------------------------------------------------------------------
create or replace function public.exigir_admin_suspension(p_entidad text, p_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
begin
  if not public.es_admin() then
    raise exception 'SIN_PERMISO';
  end if;
  if p_entidad is null or p_entidad not in ('organizacion', 'evento', 'usuario') or p_id is null then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- Un ADM no se suspende a sí mismo (dejaría la plataforma sin quien la reactive).
  if p_entidad = 'usuario' and p_id = v_uid then
    raise exception 'SIN_PERMISO';
  end if;
  return v_uid;
end;
$$;
revoke execute on function public.exigir_admin_suspension(text, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- suspender (RF32; RN-93) · P30. Motivo obligatorio (MOTIVO_REQUERIDO). Devuelve true si
-- suspendió; false si ya estaba suspendido (no cambia el motivo ni repite la auditoría).
-- No toca `estado`: al reactivar el evento vuelve a lo que era (D24).
-- -----------------------------------------------------------------------------
create or replace function public.suspender(p_entidad text, p_id uuid, p_motivo text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_admin_suspension(p_entidad, p_id);
  v_motivo text := nullif(btrim(coalesce(p_motivo, '')), '');
  v_antes  timestamptz;
begin
  if v_motivo is null then
    raise exception 'MOTIVO_REQUERIDO';
  end if;

  if p_entidad = 'organizacion' then
    select suspendido_en into v_antes from public.organizaciones where id = p_id for update;
  elsif p_entidad = 'evento' then
    select suspendido_en into v_antes from public.eventos where id = p_id for update;
  else
    select suspendido_en into v_antes from public.perfiles where id = p_id for update;
  end if;
  if not found then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if v_antes is not null then
    return false;
  end if;

  if p_entidad = 'organizacion' then
    update public.organizaciones set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  elsif p_entidad = 'evento' then
    update public.eventos set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  else
    update public.perfiles set suspendido_en = now(), suspendido_por = v_uid, motivo_suspension = v_motivo where id = p_id;
  end if;

  perform public.registrar_auditoria('suspension', p_entidad, p_id,
    case when p_entidad = 'evento' then p_id end, jsonb_build_object('motivo', v_motivo));
  return true;
end;
$$;
revoke execute on function public.suspender(text, uuid, text) from public, anon;
grant execute on function public.suspender(text, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- reactivar (RF32; RN-93) · P30. Limpia la marca. Devuelve true si reactivó; false si no
-- estaba suspendido. La auditoría guarda el motivo que tenía y desde cuándo.
-- -----------------------------------------------------------------------------
create or replace function public.reactivar(p_entidad text, p_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_admin_suspension(p_entidad, p_id);
  v_antes  timestamptz;
  v_motivo text;
begin
  if p_entidad = 'organizacion' then
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.organizaciones where id = p_id for update;
  elsif p_entidad = 'evento' then
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.eventos where id = p_id for update;
  else
    select suspendido_en, motivo_suspension into v_antes, v_motivo from public.perfiles where id = p_id for update;
  end if;
  if not found then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if v_antes is null then
    return false;
  end if;

  if p_entidad = 'organizacion' then
    update public.organizaciones set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  elsif p_entidad = 'evento' then
    update public.eventos set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  else
    update public.perfiles set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = p_id;
  end if;

  perform public.registrar_auditoria('reactivacion', p_entidad, p_id,
    case when p_entidad = 'evento' then p_id end,
    jsonb_build_object('motivo_anterior', v_motivo, 'suspendido_desde', v_antes));
  return true;
end;
$$;
revoke execute on function public.reactivar(text, uuid) from public, anon;
grant execute on function public.reactivar(text, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- bitacora (RF33; RN-102) · P32. La tabla auditoria conserva su RLS (006); esta vista
-- agrega los nombres que la RLS de perfiles y eventos no deja leer al ORG: actor, evento,
-- raíz y la persona afectada (detalle.perfil_id o detalle.usuario_id; nombre y correo,
-- como en las listas de inscritos, RN-90). Al ORG, una acción del ADM le aparece como
-- «Administración de Eventia», sin nombre ni correo. Mismo filtro que la RLS:
-- ADM todo; ORG su raíz y sus actividades (es_miembro hereda, RN-24).
-- Corre con privilegios del dueño (como inscritos_evento, BD-13): el filtro es la seguridad.
-- -----------------------------------------------------------------------------
create or replace view public.bitacora
with (security_invoker = false, security_barrier = true)
as
with visor as (select public.es_admin() as es_admin)
select a.id, a.creado_en, a.accion, a.entidad, a.entidad_id, a.evento_id,
       e.nombre as evento_nombre,
       coalesce(e.evento_padre_id, e.id) as raiz_id,
       coalesce(r.nombre, e.nombre) as raiz_nombre,
       case when oculto.si then null else a.actor_id end as actor_id,
       case when oculto.si then 'Administración de Eventia' else p.nombre_completo end::text as actor_nombre,
       case when oculto.si then null else p.correo end::text as actor_correo,
       af.nombre_completo::text as afectado_nombre,
       af.correo::text as afectado_correo,
       a.detalle
from public.auditoria a
cross join visor v
left join public.eventos e on e.id = a.evento_id
left join public.eventos r on r.id = e.evento_padre_id
left join public.perfiles p on p.id = a.actor_id
left join public.perfiles af
  on af.id = case when coalesce(a.detalle ->> 'perfil_id', a.detalle ->> 'usuario_id')
                       ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then coalesce(a.detalle ->> 'perfil_id', a.detalle ->> 'usuario_id')::uuid end
cross join lateral (select not v.es_admin and coalesce(p.rol_plataforma = 'administrador', false) as si) oculto
where v.es_admin
   or (a.evento_id is not null and public.es_miembro(a.evento_id, array['organizador_principal']));

comment on view public.bitacora is
  'Bitácora con nombres para P32 (RN-102): ADM todo; ORG su raíz y actividades. Vista con privilegios del dueño, intencional (BD-13).';
revoke all on public.bitacora from public, anon;
grant select on public.bitacora to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop view if exists public.bitacora;
--   drop function if exists public.reactivar(text, uuid), public.suspender(text, uuid, text),
--     public.exigir_admin_suspension(text, uuid);
-- -----------------------------------------------------------------------------


-- ==== 21/29 · 20261127000021_observabilidad.sql
-- =============================================================================
-- Paso 13 · Observabilidad y límites (RNF21; RN-65, RN-103)
-- Ref: 10 §Observabilidad, 06 §Registro de errores, 11 (RNF21); pruebas 018.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- errores_cliente (RNF21). Errores de la app y de la sincronización, sin datos personales:
-- ruta (con los identificadores ya reemplazados por el cliente), mensaje, versión, navegador
-- y origen. No guarda quién. Escribe cualquier sesión (solo esas columnas; la fecha la pone
-- la BD); lee solo el ADM. Nadie edita ni borra desde el cliente.
-- -----------------------------------------------------------------------------
create table public.errores_cliente (
  id          uuid primary key default gen_random_uuid(),
  creado_en   timestamptz not null default now(),
  ruta        varchar(200) not null,
  mensaje     varchar(1000) not null,
  version_app varchar(40) not null,
  navegador   varchar(200) not null,
  origen      varchar(20) not null default 'app',
  constraint errores_cliente_origen_ck check (origen in ('app', 'sincronizacion')),
  constraint errores_cliente_mensaje_ck check (length(btrim(mensaje)) > 0)
);
create index errores_cliente_creado_idx on public.errores_cliente (creado_en desc);

alter table public.errores_cliente enable row level security;
revoke all on public.errores_cliente from public, anon, authenticated;
grant insert (ruta, mensaje, version_app, navegador, origen) on public.errores_cliente to authenticated;
grant select on public.errores_cliente to authenticated;

create policy errores_cliente_insert on public.errores_cliente
  for insert to authenticated
  with check (true);

create policy errores_cliente_select_admin on public.errores_cliente
  for select to authenticated
  using ((select public.es_admin()));

comment on table public.errores_cliente is
  'Errores del cliente (RNF21). Sin datos personales; los lee el ADM o el panel de Supabase.';

-- -----------------------------------------------------------------------------
-- limites_intentos: contador por clave y minuto para consultas sin sesión (RN-103).
-- La clave nunca lleva la dirección IP en claro: `folio:` + sha256 de la dirección.
-- Cada llamada borra las filas de más de un día de su clave (sin tareas programadas).
-- -----------------------------------------------------------------------------
create table public.limites_intentos (
  clave  text not null,
  minuto timestamptz not null,
  conteo integer not null default 1,
  constraint limites_intentos_pk primary key (clave, minuto)
);
alter table public.limites_intentos enable row level security;
revoke all on public.limites_intentos from public, anon, authenticated;

-- Primera dirección de x-forwarded-for (la del cliente detrás del proxy de Supabase).
create or replace function public.huella_cliente()
returns text
language sql
stable
set search_path = ''
as $$
  select encode(extensions.digest(coalesce(nullif(btrim(split_part(
    coalesce(current_setting('request.headers', true), '{}')::json ->> 'x-forwarded-for', ',', 1)), ''), 'sin-direccion'),
    'sha256'), 'hex');
$$;
revoke execute on function public.huella_cliente() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- verificar_folio (RN-65) con límite: 30 consultas por minuto por dirección. Un folio
-- inválido responde sin error (valido = false), así el contador queda escrito; pasado el
-- límite, DEMASIADOS_INTENTOS. Evita recorrer folios para sacar nombres (32^6 por año).
-- -----------------------------------------------------------------------------
create or replace function public.verificar_folio(p_folio text)
returns table (valido boolean, nombre text, evento text, evento_principal text, concepto text, fecha timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_clave  text := 'folio:' || public.huella_cliente();
  v_conteo integer;
begin
  delete from public.limites_intentos l where l.clave = v_clave and l.minuto < now() - interval '1 day';
  insert into public.limites_intentos as l (clave, minuto) values (v_clave, date_trunc('minute', now()))
  on conflict (clave, minuto) do update set conteo = l.conteo + 1
  returning l.conteo into v_conteo;
  if v_conteo > 30 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;

  return query
    with buscado as (
      select c.* from public.constancias c
      where c.folio = upper(regexp_replace(coalesce(p_folio, ''), '\s', '', 'g'))
    )
    select true, p.nombre_completo::text, e.nombre::text, r.nombre::text, b.concepto::text, b.emitida_en
    from buscado b
    join public.perfiles p on p.id = b.perfil_id
    join public.eventos e on e.id = b.evento_id
    left join public.eventos r on r.id = e.evento_padre_id
    union all
    select false, null, null, null, null, null
    where not exists (select 1 from buscado);
end;
$$;
revoke execute on function public.verificar_folio(text) from public;
grant execute on function public.verificar_folio(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversa:
--   verificar_folio: volver a la versión SQL de 018 (sin límite)
--   drop function if exists public.huella_cliente();
--   drop table if exists public.limites_intentos;
--   drop table if exists public.errores_cliente;
-- -----------------------------------------------------------------------------


-- ==== 22/29 · 20261128000022_descripcion_actividad.sql
-- =============================================================================
-- D67 · El responsable de una actividad edita solo su descripción (02 fila 15, P22)
-- Ref: RN-24 (el RESP solo en sus actividades), RN-94, RN-95, D51; prueba E11 (019).
-- El horario y el lugar los sigue cambiando el ORG: avisan a los inscritos (D46) y deben
-- caber en las fechas del evento. La descripción no tiene efectos secundarios: no avisa a
-- nadie ni se audita (tampoco se audita cuando la cambia el ORG por UPDATE directo).
-- El RESP no tiene UPDATE sobre eventos; por eso es una RPC SECURITY DEFINER.
-- =============================================================================
create or replace function public.editar_descripcion_actividad(p_evento_id uuid, p_descripcion text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e public.eventos%rowtype;
  v_texto text := btrim(coalesce(p_descripcion, ''));
begin
  -- Solo la membresía de responsable en ese mismo evento (no hereda del raíz: RN-24).
  -- Un evento inexistente responde igual que uno ajeno.
  select e.* into v_e
  from public.eventos e
  where e.id = p_evento_id
    and exists (select 1 from public.membresias_evento m
                where m.evento_id = e.id and m.usuario_id = v_uid and m.rol = 'responsable_actividad')
  for update;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if public.esta_suspendido_evento(p_evento_id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';
  end if;

  update public.eventos set descripcion = v_texto where id = p_evento_id;
  return v_texto;
end;
$$;
revoke execute on function public.editar_descripcion_actividad(uuid, text) from public, anon;
grant execute on function public.editar_descripcion_actividad(uuid, text) to authenticated;

comment on function public.editar_descripcion_actividad(uuid, text) is
  'D67: el RESP cambia la descripción de su actividad (P22). Errores: SIN_PERMISO, EVENTO_SUSPENDIDO, EVENTO_NO_DISPONIBLE, CUENTA_SUSPENDIDA.';

-- -----------------------------------------------------------------------------
-- Reversión:
--   drop function if exists public.editar_descripcion_actividad(uuid, text);
-- -----------------------------------------------------------------------------


-- ==== 23/29 · 20261128000023_privilegios_indices.sql
-- Auditoría 2026-11-28 (docs/revisiones/2026-11-28-auditoria.md). Prueba: 020_privilegios.
--
-- A-01 · `conflictos_asistencia` (017) se creó después de la revocación general de `002` y
-- recibió los privilegios por omisión de Supabase: todo para anon y authenticated, incluido
-- TRUNCATE, que no pasa por RLS. Queda como manda BD-12: solo SELECT para authenticated (su
-- política `conflictos_select` decide qué filas); las escrituras siguen siendo por RPC.
revoke all on public.conflictos_asistencia from public, anon, authenticated;
grant select on public.conflictos_asistencia to authenticated;

-- A-02 · Las vistas `bitacora`, `inscritos_evento` y `conflictos_evento` tenían todos los
-- privilegios para authenticated. No son actualizables, así que no se podía escribir, pero
-- solo se necesita SELECT.
revoke all on public.bitacora, public.inscritos_evento, public.conflictos_evento from public, anon, authenticated;
grant select on public.bitacora, public.inscritos_evento, public.conflictos_evento to authenticated;

-- Para que no se repita: las tablas, vistas y secuencias que cree una migración futura nacen
-- sin privilegios para anon ni authenticated; cada migración concede lo suyo (11 §7).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

-- A-05 · Índices de las llaves foráneas que no tenían. Las que apuntan a `perfiles` y `eventos`
-- se recorren al borrar una cuenta (D12, BD-11: SET NULL o CASCADE) o un evento; sin índice,
-- cada borrado lee la tabla completa.
create index if not exists asistencias_credencial_idx on public.asistencias (credencial_id);
create index if not exists asistencias_registrado_por_idx on public.asistencias (registrado_por);
create index if not exists conflictos_asistencia_asistencia_idx on public.conflictos_asistencia (asistencia_id);
create index if not exists conflictos_asistencia_perfil_idx on public.conflictos_asistencia (perfil_id);
create index if not exists conflictos_asistencia_registrado_por_idx on public.conflictos_asistencia (registrado_por);
create index if not exists conflictos_asistencia_resuelto_por_idx on public.conflictos_asistencia (resuelto_por);
create index if not exists constancias_plantilla_idx on public.constancias (plantilla_id);
create index if not exists constancias_emitida_por_idx on public.constancias (emitida_por);
create index if not exists eventos_creado_por_idx on public.eventos (creado_por);
create index if not exists eventos_suspendido_por_idx on public.eventos (suspendido_por);
create index if not exists invitaciones_creada_por_idx on public.invitaciones (creada_por);
create index if not exists notificaciones_evento_idx on public.notificaciones (evento_id);
create index if not exists organizaciones_creado_por_idx on public.organizaciones (creado_por);
create index if not exists organizaciones_suspendido_por_idx on public.organizaciones (suspendido_por);
create index if not exists perfiles_suspendido_por_idx on public.perfiles (suspendido_por);
create index if not exists revisiones_solicitud_revisado_por_idx on public.revisiones_solicitud (revisado_por);
create index if not exists solicitudes_evento_organizacion_idx on public.solicitudes_evento (organizacion_id);
create index if not exists solicitudes_evento_revisado_por_idx on public.solicitudes_evento (revisado_por);

-- A-04 · Comentario vencido: RN-18 ya exige el lugar al publicar (`cambiar_estado_evento`, `011`).
comment on column public.eventos.lugar is
  'Nulo permitido en borrador: el evento nace de una solicitud sin lugar (BD-06). Publicar lo exige (RN-18, DATOS_INCOMPLETOS).';

-- Reversión:
--   grant all on public.conflictos_asistencia to anon, authenticated;
--   grant all on public.bitacora, public.inscritos_evento, public.conflictos_evento to authenticated;
--   alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
--   alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated;
--   drop index public.asistencias_credencial_idx, … (los 18 de arriba);
--   comment on column public.eventos.lugar is '[PROPUESTA] Nulo permitido en borrador …';


-- ==== 24/29 · 20261129000024_hallazgos_pruebas.sql
-- =============================================================================
-- Hallazgos de las pruebas (informe 2026-11-29): D72, D73, D74, D75, D76
--  · inscribirse: la inscripción ordinaria cierra al empezar (RN-31, D75).
--  · registrar_asistencia y sincronizar_asistencias: sin autorregistro (RN-51a, D72).
--  · canjear_invitacion y asignar_responsable: un ORG no se asigna apoyo ni responsable en
--    su propio evento (RN-24a, D76; `YA_ES_ORGANIZADOR`).
--  · buscar_perfil_por_correo: entrada excepcional desde el registro manual (RN-58a, D73).
--  · reporte_asistencia_detalle: reporte nominal de asistencia (RN-83, D74).
-- Ref: docs/01, 05, 07; docs/revisiones/2026-11-29-hallazgos.md
-- =============================================================================

create or replace function public.inscribirse(p_evento_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_e      public.eventos%rowtype;
  v_raiz   public.eventos%rowtype;
  v_previa public.inscripciones%rowtype;
  v_id     uuid;
  v_n      integer;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  if v_e.evento_padre_id is not null then
    select * into v_raiz from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  select * into v_e from public.eventos where id = p_evento_id for update;

  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';                                                        -- N9
  end if;
  if v_e.estado <> 'publicado' or v_e.inicia_en <= now() or v_e.es_agrupador
     or not v_e.requiere_inscripcion
     or (v_raiz.id is not null and v_raiz.estado <> 'publicado') then
    raise exception 'INSCRIPCION_CERRADA';                                                      -- RN-31 (N6), D75: cierra al empezar
  end if;

  select * into v_previa from public.inscripciones
   where evento_id = v_e.id and perfil_id = v_uid for update;
  if found and v_previa.estado = 'confirmada' then
    raise exception 'YA_INSCRITO';                                                              -- N4
  end if;

  -- D53: ningún traslape con otra inscripción confirmada en un evento no cancelado.
  if exists (
    select 1 from public.inscripciones i join public.eventos x on x.id = i.evento_id
     where i.perfil_id = v_uid and i.estado = 'confirmada' and x.estado <> 'cancelado'
       and x.id <> v_e.id and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
  ) then
    raise exception 'HORARIO_TRASLAPADO';
  end if;

  v_n := public.contar_inscritos(v_e.id, false);
  if v_e.aforo_maximo is not null and v_n >= v_e.aforo_maximo then
    raise exception 'ACTIVIDAD_LLENA';                                                          -- RN-32
  end if;
  if v_raiz.aforo_maximo is not null
     and not exists (select 1 from public.inscripciones i join public.eventos h on h.id = i.evento_id
                      where h.evento_padre_id = v_raiz.id and i.perfil_id = v_uid and i.estado = 'confirmada')
     and public.contar_inscritos(v_raiz.id, true) >= v_raiz.aforo_maximo then
    raise exception 'EVENTO_LLENO';                                                             -- RN-33 (N2, N3)
  end if;

  if v_previa.id is not null then                                                               -- D7 (N7)
    update public.inscripciones set estado = 'confirmada', cancelada_en = null, inscrita_en = now()
     where id = v_previa.id;
    v_id := v_previa.id;
  else
    insert into public.inscripciones (evento_id, perfil_id) values (v_e.id, v_uid) returning id into v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_uid, v_e.id, 'inscripcion_confirmada', 'Inscripción confirmada',
          format('Quedaste inscrito en «%s».', v_e.nombre));

  return jsonb_build_object(
    'inscripcion_id', v_id,
    'cupos_restantes', case when v_e.aforo_maximo is null then null else v_e.aforo_maximo - v_n - 1 end);
end;
$$;
revoke execute on function public.inscribirse(uuid) from public, anon;
grant execute on function public.inscribirse(uuid) to authenticated;

create or replace function public.registrar_asistencia(
  p_evento_id    uuid,
  p_id_cliente   uuid,
  p_escaneado_en timestamptz,
  p_codigo       text default null,
  p_perfil_id    uuid default null,
  p_tipo         text default 'inscrito',
  p_motivo       text default null,
  p_metodo       text default 'qr'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
  v_e      public.eventos%rowtype;
  v_c      public.credenciales%rowtype;
  v_p      public.perfiles%rowtype;
  v_prev   public.asistencias%rowtype;
  v_insc   uuid;
  v_puede  boolean;
  v_id     uuid;
begin
  if p_evento_id is null or p_id_cliente is null or p_escaneado_en is null
     or (p_codigo is null) = (p_perfil_id is null)
     or p_tipo not in ('inscrito', 'excepcional') or p_metodo not in ('qr', 'manual')
     or (p_metodo = 'manual') <> (p_perfil_id is not null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if p_tipo = 'excepcional' and length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';                                                         -- C6
  end if;

  -- RN-51: personal del evento (o de su raíz), no suspendido (exigir_usuario_activo).
  if not public.es_miembro(p_evento_id) then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO');                                    -- C8, C9
  end if;

  -- RN-103: 60 por minuto por escáner.
  delete from public.limites_validacion where perfil_id = v_uid and minuto < now() - interval '1 day';
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    return jsonb_build_object('resultado', 'DEMASIADOS_INTENTOS');                              -- C16
  end if;

  -- Idempotencia (RN-57, C10): el mismo id_cliente devuelve lo que ya se registró.
  select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
  if found then
    select * into v_p from public.perfiles where id = v_prev.perfil_id;
    return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                              'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en,
                              'tipo_registro', v_prev.tipo_registro);
  end if;

  -- Credencial (RN-41, RN-42, RN-44, RN-95)
  if p_codigo is not null then
    select * into v_c from public.credenciales where codigo = p_codigo;
  else
    select * into v_c from public.credenciales where perfil_id = p_perfil_id;
  end if;
  if not found then
    return jsonb_build_object('resultado', 'QR_INVALIDO');
  end if;
  -- RN-51a (D72): nadie registra su propia asistencia; lo hace otra persona del equipo.
  if v_c.perfil_id = v_uid then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO', 'motivo', 'AUTORREGISTRO');
  end if;
  select * into v_p from public.perfiles where id = v_c.perfil_id;
  if v_c.estado = 'revocada' or v_p.suspendido_en is not null then
    return jsonb_build_object('resultado', 'CREDENCIAL_REVOCADA');                              -- C13, RN-95
  end if;

  -- Evento (RN-53, RN-94). Se bloquea raíz → actividad, como inscribirse (RN-35), para que
  -- la capacidad de una excepcional no cambie entre la cuenta y el alta (RN-55).
  select * into v_e from public.eventos where id = p_evento_id;
  if v_e.evento_padre_id is not null then
    perform 1 from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  perform 1 from public.eventos where id = p_evento_id for update;
  if not public.evento_admite_acceso(p_evento_id) then
    return jsonb_build_object('resultado', 'EVENTO_NO_ACTIVO');                                 -- C11
  end if;

  -- RN-50: una por (evento, persona), con la hora del primer registro.
  select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
  if found then
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);                           -- C4
  end if;

  if v_e.requiere_inscripcion then
    select id into v_insc from public.inscripciones
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and estado = 'confirmada';
  end if;

  if v_insc is null and v_e.requiere_inscripcion then
    v_puede := public.permite_excepcional(p_evento_id)
               and coalesce(public.capacidad_excepcional(p_evento_id, v_c.perfil_id) > 0, true);
    if p_tipo = 'inscrito' or not public.permite_excepcional(p_evento_id) then
      return jsonb_build_object('resultado', 'SIN_INSCRIPCION', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'puede_excepcional', v_puede);   -- C5, RN-54
    end if;
    if not v_puede then
      return jsonb_build_object('resultado', 'SIN_CAPACIDAD', 'perfil_nombre', v_p.nombre_completo); -- C7
    end if;
  end if;

  begin
    insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                    tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente,
                                    metodo_registro)
    values (p_evento_id, v_c.perfil_id, v_c.id, v_insc, v_uid,
            case when v_insc is null and v_e.requiere_inscripcion then 'excepcional' else 'inscrito' end,
            case when v_insc is null and v_e.requiere_inscripcion then btrim(p_motivo) end,
            p_escaneado_en, 'en_linea', p_id_cliente, p_metodo)
    returning id into v_id;
  exception when unique_violation then
    -- Otro escáner (o un reintento) ganó la carrera: se responde como si llegara después.
    select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en);
    end if;
    select * into v_prev from public.asistencias where evento_id = p_evento_id and perfil_id = v_c.perfil_id;
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);
  end;

  if v_insc is null and v_e.requiere_inscripcion then
    perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', btrim(p_motivo)));               -- RN-56
  end if;
  if p_metodo = 'manual' then
    perform public.registrar_auditoria('registro_manual', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id));                                          -- RN-58
  end if;

  return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo, 'perfil_correo', v_p.correo,
                            'registrado_en', p_escaneado_en,
                            'tipo_registro', case when v_insc is null and v_e.requiere_inscripcion
                                                  then 'excepcional' else 'inscrito' end);
end;
$$;
revoke execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) from public, anon;
grant execute on function public.registrar_asistencia(uuid, uuid, timestamptz, text, uuid, text, text, text) to authenticated;

create or replace function public.sincronizar_asistencias(p_lote jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_activo   boolean;
  v_x        jsonb;
  v_id       uuid;
  v_ev       uuid;
  v_en       timestamptz;
  v_tipo     text;
  v_metodo   text;
  v_motivo   text;
  v_k_estado  text;
  v_k_motivo  text;
  v_k_detalle text;
  v_e        public.eventos%rowtype;
  v_r        public.eventos%rowtype;
  v_c        public.credenciales%rowtype;
  v_p        public.perfiles%rowtype;
  v_insc     public.inscripciones%rowtype;
  v_asis     uuid;
  v_conf     text;
  v_detalle  text;
  v_final    text;
  v_salida   jsonb := '[]'::jsonb;
  v_avisar   uuid[] := '{}';
  v_uuid     constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if v_uid is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if jsonb_typeof(p_lote) is distinct from 'array' or jsonb_array_length(p_lote) > 50 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- 06: cuenta suspendida → todo RECHAZADO (NO_AUTORIZADO), no un error: así se vacía la cola.
  v_activo := not public.esta_suspendido_usuario();

  for v_x in
    select x from jsonb_array_elements(p_lote) x
     order by case when x ->> 'escaneado_en' ~ '^\d{4}-' then (x ->> 'escaneado_en')::timestamptz end nulls last
  loop
    v_conf := null; v_detalle := null; v_final := null; v_asis := null;
    v_c := null; v_p := null; v_e := null; v_r := null; v_insc := null;

    -- Forma del elemento
    if coalesce(v_x ->> 'id_cliente', '') !~ v_uuid or coalesce(v_x ->> 'evento_id', '') !~ v_uuid
       or coalesce(v_x ->> 'escaneado_en', '') !~ '^\d{4}-'
       or (v_x ->> 'perfil_id' is not null and v_x ->> 'perfil_id' !~ v_uuid)
       or (v_x ->> 'codigo' is null and v_x ->> 'perfil_id' is null)
       or coalesce(v_x ->> 'tipo', 'inscrito') not in ('inscrito', 'excepcional')
       or coalesce(v_x ->> 'metodo', 'qr') not in ('qr', 'manual') then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_x ->> 'id_cliente', 'resultado', 'RECHAZADO',
                                                 'motivo', 'DATOS_INCOMPLETOS');
      continue;
    end if;
    v_id := (v_x ->> 'id_cliente')::uuid;
    v_ev := (v_x ->> 'evento_id')::uuid;
    v_en := (v_x ->> 'escaneado_en')::timestamptz;
    v_tipo := coalesce(v_x ->> 'tipo', 'inscrito');
    v_metodo := coalesce(v_x ->> 'metodo', 'qr');
    v_motivo := nullif(btrim(coalesce(v_x ->> 'motivo', '')), '');

    -- Idempotencia (RN-57): ya está como asistencia → DUPLICADO. Ya está como conflicto →
    -- se repite su respuesta (el cliente pudo cerrarse antes de recibirla): pendiente →
    -- CONFLICTO, rechazado → RECHAZADO, aceptado → DUPLICADO.
    if exists (select 1 from public.asistencias where id_cliente = v_id) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'DUPLICADO');
      continue;
    end if;
    select k.estado, k.motivo, k.detalle into v_k_estado, v_k_motivo, v_k_detalle
      from public.conflictos_asistencia k where k.id_cliente = v_id;
    if found then
      v_salida := v_salida || jsonb_strip_nulls(jsonb_build_object(
        'id_cliente', v_id,
        'resultado', case v_k_estado when 'pendiente' then 'CONFLICTO' when 'rechazado' then 'RECHAZADO' else 'DUPLICADO' end,
        'motivo', case when v_k_estado = 'aceptado' then null else v_k_motivo end,
        'detalle', case when v_k_estado = 'aceptado' then null else v_k_detalle end));
      continue;
    end if;

    -- Autorización vigente (RN-51): retirado o suspendido → RECHAZADO
    if not v_activo or not public.es_miembro(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO');
      continue;
    end if;
    if v_tipo = 'excepcional' and v_motivo is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'MOTIVO_REQUERIDO');
      continue;
    end if;

    -- Evento: cancelado, suspendido, borrador o agrupador → RECHAZADO (06)
    select * into v_e from public.eventos where id = v_ev;
    if v_e.evento_padre_id is not null then
      select * into v_r from public.eventos where id = v_e.evento_padre_id for update;
    end if;
    perform 1 from public.eventos where id = v_ev for update;
    if v_e.es_agrupador or v_e.estado not in ('publicado', 'cerrado')
       or (v_r.id is not null and v_r.estado not in ('publicado', 'cerrado'))
       or public.esta_suspendido_evento(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'EVENTO_NO_ACTIVO');
      continue;
    end if;

    -- Credencial: por código; si el código ya no existe pero viene el perfil de la precarga,
    -- fue reemplazado (RN-42) después de la precarga → revisión (06).
    if v_x ->> 'codigo' is not null then
      select * into v_c from public.credenciales where codigo = v_x ->> 'codigo';
      if not found and v_x ->> 'perfil_id' is not null then
        select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
        if found then
          v_conf := 'CREDENCIAL_REVOCADA';
          v_detalle := 'El código fue reemplazado por uno nuevo después de la precarga.';
        end if;
      end if;
    else
      select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
    end if;
    if v_c.id is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'QR_INVALIDO');
      continue;
    end if;
    -- RN-51a (D72): sin autorregistro, tampoco al sincronizar.
    if v_c.perfil_id = v_uid then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO',
                    'detalle', 'Tu propia asistencia la registra otra persona del equipo.');
      continue;
    end if;
    select * into v_p from public.perfiles where id = v_c.perfil_id;

    -- Conflictos (RN-59), del más grave al más leve
    if v_conf is null and (v_en > now() + interval '5 minutes' or not public.en_ventana_acceso(v_ev, v_en)) then
      v_conf := 'EVENTO_NO_ACTIVO';
      v_detalle := case when v_en > now() + interval '5 minutes'
                        then 'Hora del dispositivo incorrecta: el escaneo dice ' || to_char(v_en at time zone 'America/Merida', 'DD/MM HH24:MI') || '.'
                        else 'Escaneado fuera del horario de acceso (hora del dispositivo).' end;
    end if;
    if v_conf is null and (v_c.estado = 'revocada' or v_p.suspendido_en is not null) then
      v_conf := 'CREDENCIAL_REVOCADA';
    end if;
    if v_conf is null and exists (select 1 from public.asistencias where evento_id = v_ev and perfil_id = v_c.perfil_id) then
      v_conf := 'YA_REGISTRADO';
      v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
    end if;
    if v_e.requiere_inscripcion then
      select * into v_insc from public.inscripciones where evento_id = v_ev and perfil_id = v_c.perfil_id;
    end if;
    if v_insc.estado = 'confirmada' then
      v_final := 'inscrito';
    elsif not v_e.requiere_inscripcion then
      v_final := 'inscrito';                                                                   -- RN-37, D56
    elsif v_tipo = 'excepcional' then
      v_final := 'excepcional';
      if v_conf is null and (not public.permite_excepcional(v_ev)
                             or coalesce(public.capacidad_excepcional(v_ev, v_c.perfil_id) <= 0, false)) then
        v_conf := 'SIN_CAPACIDAD';
        v_detalle := case when public.permite_excepcional(v_ev) then 'La entrada excepcional supera el aforo.'
                          else 'El evento ya no permite entradas excepcionales.' end;
      end if;
    elsif v_conf is null then
      v_conf := 'INSCRIPCION_CANCELADA';
      v_detalle := case when v_insc.id is null then 'No tiene inscripción en esta actividad.' end;
    end if;

    if v_conf is null then
      begin
        insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                        tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro)
        values (v_ev, v_c.perfil_id, v_c.id, case when v_final = 'inscrito' then v_insc.id end, v_uid,
                v_final, case when v_final = 'excepcional' then v_motivo end, v_en, 'sin_conexion', v_id, v_metodo)
        returning id into v_asis;
      exception when unique_violation then
        v_conf := 'YA_REGISTRADO';
        v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
      end;
    end if;

    if v_conf is not null then
      insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro,
                                                metodo_registro, motivo_excepcion, escaneado_en, motivo, detalle)
      values (v_id, v_ev, v_c.perfil_id, v_uid, coalesce(v_final, v_tipo), v_metodo, v_motivo, v_en, v_conf, v_detalle);
      if not v_ev = any (v_avisar) then
        v_avisar := v_avisar || v_ev;
      end if;
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'CONFLICTO', 'motivo', v_conf,
                                                 'detalle', v_detalle, 'perfil_nombre', v_p.nombre_completo);
      continue;
    end if;

    if v_final = 'excepcional' then
      perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', v_motivo, 'origen', 'sin_conexion'));
    end if;
    if v_metodo = 'manual' then
      perform public.registrar_auditoria('registro_manual', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'origen', 'sin_conexion'));
    end if;
    v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                               'tipo_registro', v_final);
  end loop;

  -- RN-59: un aviso por evento a sus ORG (también los del raíz)
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select distinct m.usuario_id, e.id, 'asistencias_en_revision', 'Asistencias en revisión',
         format('Hay asistencias sin conexión de «%s» que esperan tu revisión.', e.nombre)
    from unnest(v_avisar) a(evento_id)
    join public.eventos e on e.id = a.evento_id
    join public.membresias_evento m on (m.evento_id = e.id or m.evento_id = e.evento_padre_id)
   where m.rol = 'organizador_principal';

  return v_salida;
end;
$$;
revoke execute on function public.sincronizar_asistencias(jsonb) from public, anon;
grant execute on function public.sincronizar_asistencias(jsonb) to authenticated;

create or replace function public.canjear_invitacion(p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_i     public.invitaciones%rowtype;
  v_e     public.eventos%rowtype;
  v_usos  integer;
  v_nueva uuid;
  v_nombre text;
begin
  select * into v_i from public.invitaciones
   where codigo = upper(btrim(coalesce(p_codigo, ''))) for update;                               -- serializa los usos
  if not found then
    raise exception 'INVITACION_NO_EXISTE';
  end if;
  if v_i.estado = 'revocada' then
    raise exception 'INVITACION_REVOCADA';
  end if;
  select * into v_e from public.eventos where id = v_i.evento_id;
  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';                                                     -- D51
  end if;

  -- RN-24a (D76): quien ya organiza el evento (o su raíz) no necesita ser apoyo ni responsable.
  if exists (select 1 from public.membresias_evento
              where usuario_id = v_uid and rol = 'organizador_principal'
                and evento_id in (v_e.id, v_e.evento_padre_id)) then
    raise exception 'YA_ES_ORGANIZADOR';
  end if;

  if not exists (select 1 from public.membresias_evento
                  where evento_id = v_e.id and usuario_id = v_uid and rol = v_i.rol_otorgado) then  -- RN-22 (I3)
    if v_i.expira_en is not null and v_i.expira_en <= now() then
      raise exception 'INVITACION_VENCIDA';
    end if;
    select count(*) into v_usos from public.membresias_evento where invitacion_id = v_i.id;
    if v_i.usos_maximos is not null and v_usos >= v_i.usos_maximos then
      raise exception 'INVITACION_AGOTADA';                                                     -- I1
    end if;

    insert into public.membresias_evento (evento_id, usuario_id, rol, invitacion_id)
    values (v_e.id, v_uid, v_i.rol_otorgado, v_i.id)
    on conflict (evento_id, usuario_id, rol) do nothing
    returning id into v_nueva;

    if v_nueva is not null then
      select nombre_completo into v_nombre from public.perfiles where id = v_uid;
      -- Aviso a los organizadores del evento y de su raíz (RN-24).
      insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
      select distinct m.usuario_id, v_e.id, 'colaborador_unido', 'Se unió un colaborador',
             format('%s se unió a «%s» como %s.', v_nombre, v_e.nombre,
                    case v_i.rol_otorgado when 'personal_apoyo' then 'personal de apoyo' else 'responsable' end)
      from public.membresias_evento m
      where m.rol = 'organizador_principal' and m.evento_id in (v_e.id, v_e.evento_padre_id);
    end if;
  end if;

  return jsonb_build_object('evento_id', v_e.id, 'evento_nombre', v_e.nombre, 'rol', v_i.rol_otorgado);
end;
$$;
revoke execute on function public.canjear_invitacion(text) from public, anon;
grant execute on function public.canjear_invitacion(text) to authenticated;

create or replace function public.asignar_responsable(p_actividad_id uuid, p_correo text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := public.exigir_usuario_activo();
  v_e       public.eventos%rowtype := public.exigir_organizador(p_actividad_id);
  v_usuario uuid;
  v_id      uuid;
begin
  if v_e.es_agrupador then
    raise exception 'DATOS_INCOMPLETOS';                                                        -- RN-25
  end if;
  select id into v_usuario from public.perfiles where lower(correo) = lower(btrim(coalesce(p_correo, '')));
  if not found then
    raise exception 'USUARIO_NO_EXISTE';                                                        -- RN-26 (I5)
  end if;

  if exists (select 1 from public.membresias_evento
              where usuario_id = v_usuario and rol = 'organizador_principal'
                and evento_id in (v_e.id, v_e.evento_padre_id)) then
    raise exception 'YA_ES_ORGANIZADOR';                                                        -- RN-24a (D76)
  end if;

  insert into public.membresias_evento (evento_id, usuario_id, rol)
  values (v_e.id, v_usuario, 'responsable_actividad')
  on conflict (evento_id, usuario_id, rol) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.membresias_evento
     where evento_id = v_e.id and usuario_id = v_usuario and rol = 'responsable_actividad';
    return v_id;
  end if;

  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  values (v_usuario, v_e.id, 'responsable_designado', 'Te designaron responsable',
          format('Ahora eres responsable de «%s».', v_e.nombre));
  perform public.registrar_auditoria('colaborador_asignado', 'membresia', v_id, v_e.id,
    jsonb_build_object('usuario_id', v_usuario, 'rol', 'responsable_actividad'));
  return v_id;
end;
$$;
revoke execute on function public.asignar_responsable(uuid, text) from public, anon;
grant execute on function public.asignar_responsable(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- buscar_perfil_por_correo (RN-58a, D73) · registro manual de alguien sin inscripción
-- Correo COMPLETO (sin importar mayúsculas): devuelve nombre y correo de esa cuenta y nada
-- más (RN-90). No es un directorio: no hay búsqueda parcial. Solo en eventos que permiten
-- la entrada excepcional, para su personal, con el límite de 60 por minuto (RN-103).
-- -----------------------------------------------------------------------------
create or replace function public.buscar_perfil_por_correo(p_evento_id uuid, p_correo text)
returns table (perfil_id uuid, nombre text, correo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  if not public.permite_excepcional(p_evento_id) then
    return;
  end if;
  return query
    select p.id, p.nombre_completo::text, p.correo::text
      from public.perfiles p
     where lower(p.correo) = lower(btrim(coalesce(p_correo, '')))
       and p.suspendido_en is null;
end;
$$;
revoke execute on function public.buscar_perfil_por_correo(uuid, text) from public, anon;
grant execute on function public.buscar_perfil_por_correo(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- reporte_asistencia_detalle (RF14; RN-83, D74) · P21
-- Una fila por inscrito confirmado y por asistente sin inscripción (excepcional o entrada
-- libre): quién, si asistió, a qué hora, cómo y quién lo registró. Mismo alcance que
-- reporte_evento (ORG del evento o su raíz; RESP solo de sus actividades). Sin teléfono.
-- -----------------------------------------------------------------------------
create or replace function public.reporte_asistencia_detalle(p_evento_id uuid, p_actividad_id uuid default null)
returns table (actividad_id uuid, actividad text, inicia_en timestamptz, nombre text, correo text,
               inscrito boolean, asistio boolean, tipo_registro text, metodo_registro text,
               escaneado_en timestamptz, registrado_por text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_roles constant text[] := array['organizador_principal', 'responsable_actividad'];
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos e where e.id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, v_roles) then
    raise exception 'SIN_PERMISO';
  end if;
  if p_actividad_id is not null and not (
       (v_e.es_agrupador and exists (select 1 from public.eventos h
                                     where h.id = p_actividad_id and h.evento_padre_id = p_evento_id))
       or (not v_e.es_agrupador and p_actividad_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  return query
    with actividades as (
      select a.id, a.nombre, a.inicia_en
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), filas as (
      select i.evento_id, i.perfil_id, true as inscrito from public.inscripciones i
       where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select s.evento_id, s.perfil_id, false from public.asistencias s
       where s.evento_id in (select id from actividades)
         and not exists (select 1 from public.inscripciones i
                          where i.evento_id = s.evento_id and i.perfil_id = s.perfil_id and i.estado = 'confirmada')
    )
    select a.id, a.nombre::text, a.inicia_en, p.nombre_completo::text, p.correo::text,
           f.inscrito, s.id is not null, s.tipo_registro::text, s.metodo_registro::text, s.escaneado_en,
           rp.nombre_completo::text
    from filas f
    join actividades a on a.id = f.evento_id
    join public.perfiles p on p.id = f.perfil_id
    left join public.asistencias s on s.evento_id = f.evento_id and s.perfil_id = f.perfil_id
    left join public.perfiles rp on rp.id = s.registrado_por
    order by a.inicia_en, a.nombre, p.nombre_completo;
end;
$$;
revoke execute on function public.reporte_asistencia_detalle(uuid, uuid) from public, anon;
grant execute on function public.reporte_asistencia_detalle(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa: volver a crear inscribirse (015), registrar_asistencia (016),
--   sincronizar_asistencias (017), canjear_invitacion y asignar_responsable (014) con sus
--   textos originales; y
--   drop function if exists public.buscar_perfil_por_correo(uuid, text),
--     public.reporte_asistencia_detalle(uuid, uuid);
-- -----------------------------------------------------------------------------


-- ==== 25/29 · 20261129000025_sesiones_diarias.sql
-- =============================================================================
-- Sesiones diarias (D77, hallazgo 06): lista de asistencia por día en eventos de varios días
-- Ref: docs/01 RN-50, RN-53, RN-62, RN-111…114; docs/05; docs/06; D19 (porcentaje de constancia)
--  · tabla `sesiones` (día, hora de inicio y fin) de un evento autónomo o una actividad;
--  · `asistencias.sesion_id`: una asistencia por (evento, persona, sesión);
--  · la ventana de acceso, el escaneo y la sincronización se resuelven por sesión;
--  · la constancia usa el porcentaje de sesiones atendidas (RN-62);
--  · los reportes cuentan personas distintas y suman la columna `sesiones`.
-- Un evento sin sesiones se comporta como antes (una sola ventana, una asistencia).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabla y vista
-- -----------------------------------------------------------------------------
create table public.sesiones (
  id        uuid primary key default gen_random_uuid(),
  evento_id uuid not null references public.eventos (id) on delete cascade,
  inicia_en timestamptz not null,
  termina_en timestamptz not null,
  creado_en timestamptz not null default now(),
  constraint sesiones_fechas_ck check (termina_en > inicia_en)
);
create index sesiones_evento_idx on public.sesiones (evento_id, inicia_en);
alter table public.sesiones enable row level security;
revoke all on public.sesiones from public, anon, authenticated;
comment on table public.sesiones is
  'Sesiones diarias de un evento autónomo o una actividad (D77, RN-111). Se escriben solo con guardar_sesiones; se leen por la vista sesiones_evento.';

-- Públicas las del catálogo (como eventos_publicos), más las de los eventos del miembro y todas las del ADM.
create or replace view public.sesiones_evento
with (security_invoker = false, security_barrier = true)
as
select s.id, s.evento_id, s.inicia_en, s.termina_en
from public.sesiones s
where exists (select 1 from public.eventos_publicos p where p.id = s.evento_id)
   or public.es_miembro(s.evento_id) or public.es_admin();
comment on view public.sesiones_evento is
  'Sesiones visibles: las de eventos del catálogo, las de los eventos del miembro y todas para el ADM. Vista con privilegios del dueño, intencional (BD-13).';
revoke all on public.sesiones_evento from public;
grant select on public.sesiones_evento to anon, authenticated;

-- Auditoría: acción nueva
alter table public.auditoria drop constraint auditoria_accion_ck;
alter table public.auditoria add constraint auditoria_accion_ck check (accion in (
  'solicitud_aprobada', 'solicitud_rechazada', 'solicitud_reenviada',
  'evento_estado_cambiado', 'evento_configurado', 'suspension', 'reactivacion',
  'invitacion_revocada', 'credencial_regenerada', 'credencial_revocada',
  'colaborador_asignado', 'colaborador_retirado', 'entrada_excepcional', 'registro_manual',
  'conflicto_resuelto', 'constancias_emitidas', 'sesiones_actualizadas'));

-- -----------------------------------------------------------------------------
-- asistencias.sesion_id: una asistencia por (evento, persona, sesión)
-- -----------------------------------------------------------------------------
alter table public.asistencias add column sesion_id uuid references public.sesiones (id);
alter table public.asistencias drop constraint asistencias_evento_perfil_uk;     -- RN-50 pasa a ser por sesión
alter table public.asistencias drop constraint asistencias_inscripcion_uk;
create unique index asistencias_sesion_uk
  on public.asistencias (evento_id, perfil_id, coalesce(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid));
create unique index asistencias_inscripcion_sesion_uk
  on public.asistencias (inscripcion_id, coalesce(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where inscripcion_id is not null;
create index asistencias_sesion_idx on public.asistencias (sesion_id) where sesion_id is not null;

-- -----------------------------------------------------------------------------
-- Internas: qué sesión corresponde a una hora
--  sesion_de: la que admite accesos a esa hora (2 h antes de empezar hasta que termina); si
--    hay dos, la que ya empezó o la más cercana. Nula si el evento no tiene sesiones o ninguna admite.
--  sesion_cercana: la de inicio más próximo (para aceptar un conflicto fuera de horario).
-- -----------------------------------------------------------------------------
create or replace function public.sesion_de(p_evento_id uuid, p_en timestamptz)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.sesiones s
   where s.evento_id = p_evento_id
     and p_en >= s.inicia_en - interval '120 minutes' and p_en <= s.termina_en
   order by (p_en >= s.inicia_en) desc, abs(extract(epoch from (s.inicia_en - p_en)))
   limit 1;
$$;
create or replace function public.sesion_cercana(p_evento_id uuid, p_en timestamptz)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.sesiones s where s.evento_id = p_evento_id
   order by abs(extract(epoch from (s.inicia_en - p_en))) limit 1;
$$;
revoke execute on function public.sesion_de(uuid, timestamptz), public.sesion_cercana(uuid, timestamptz)
  from public, anon, authenticated;

-- Ventana de acceso (RN-53): con sesiones, la de alguna sesión.
create or replace function public.evento_admite_acceso(p_evento_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select not e.es_agrupador
       and e.estado in ('publicado', 'cerrado')
       and (r.id is null or r.estado in ('publicado', 'cerrado'))
       and not public.esta_suspendido_evento(e.id)
       and case when exists (select 1 from public.sesiones s where s.evento_id = e.id)
                then public.sesion_de(e.id, now()) is not null           -- D77: por sesión
                else now() >= e.inicia_en - interval '120 minutes'       -- VENTANA_ACCESO_MIN (D5)
                     and now() <= e.termina_en end
    from public.eventos e left join public.eventos r on r.id = e.evento_padre_id
    where e.id = p_evento_id), false);
$$;
create or replace function public.en_ventana_acceso(p_evento_id uuid, p_en timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select case when exists (select 1 from public.sesiones s where s.evento_id = e.id)
                               then public.sesion_de(e.id, p_en) is not null
                               else p_en >= e.inicia_en - interval '120 minutes' and p_en <= e.termina_en end
                     from public.eventos e where e.id = p_evento_id), false);
$$;
revoke execute on function public.en_ventana_acceso(uuid, timestamptz) from public, anon, authenticated;

-- Capacidad excepcional (RN-55): una persona cuenta una vez aunque tenga varias sesiones.
create or replace function public.capacidad_excepcional(p_evento_id uuid, p_perfil_id uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with e as (select * from public.eventos where id = p_evento_id),
  r as (select * from public.eventos where id = (select evento_padre_id from e)),
  act as (
    select (select aforo_maximo from e)
           - (select count(*) from public.inscripciones where evento_id = p_evento_id and estado = 'confirmada')
           - (select count(distinct perfil_id) from public.asistencias where evento_id = p_evento_id and tipo_registro = 'excepcional')
           as libres),
  personas_raiz as (
    select i.perfil_id from public.inscripciones i join public.eventos h on h.id = i.evento_id
     where h.evento_padre_id = (select id from r) and i.estado = 'confirmada'
    union
    select a.perfil_id from public.asistencias a join public.eventos h on h.id = a.evento_id
     where h.evento_padre_id = (select id from r) and a.tipo_registro = 'excepcional'),
  raiz as (
    select case
      when (select aforo_maximo from r) is null then null
      when p_perfil_id is not null and exists (select 1 from personas_raiz where perfil_id = p_perfil_id) then null
      else (select aforo_maximo from r) - (select count(*) from personas_raiz) end as libres)
  select case
    when (select libres from act) is null and (select libres from raiz) is null then null
    when (select libres from act) is null then greatest((select libres from raiz), 0)::int
    when (select libres from raiz) is null then greatest((select libres from act), 0)::int
    else greatest(least((select libres from act), (select libres from raiz)), 0)::int end;
$$;
-- buscar_inscritos: «ya entró» se mide en la sesión de ahora (D77).
create or replace function public.buscar_inscritos(p_evento_id uuid, p_texto text)
returns table (perfil_id uuid, nombre text, correo text, estado text, registrado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_t   text := '%' || lower(btrim(coalesce(p_texto, ''))) || '%';
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return query
    select p.id, p.nombre_completo::text, p.correo::text, i.estado::text, a.escaneado_en
      from public.inscripciones i
      join public.perfiles p on p.id = i.perfil_id
      left join public.asistencias a on a.evento_id = i.evento_id and a.perfil_id = i.perfil_id
                                      and a.sesion_id is not distinct from public.sesion_de(p_evento_id, now())
     where i.evento_id = p_evento_id
       and (lower(p.nombre_completo) like v_t or lower(p.correo) like v_t)
     order by i.estado, p.nombre_completo
     limit 20;
end;
$$;
create or replace function public.registrar_asistencia(
  p_evento_id    uuid,
  p_id_cliente   uuid,
  p_escaneado_en timestamptz,
  p_codigo       text default null,
  p_perfil_id    uuid default null,
  p_tipo         text default 'inscrito',
  p_motivo       text default null,
  p_metodo       text default 'qr'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
  v_e      public.eventos%rowtype;
  v_c      public.credenciales%rowtype;
  v_p      public.perfiles%rowtype;
  v_prev   public.asistencias%rowtype;
  v_insc   uuid;
  v_puede  boolean;
  v_id     uuid;
  v_ses    uuid;
begin
  if p_evento_id is null or p_id_cliente is null or p_escaneado_en is null
     or (p_codigo is null) = (p_perfil_id is null)
     or p_tipo not in ('inscrito', 'excepcional') or p_metodo not in ('qr', 'manual')
     or (p_metodo = 'manual') <> (p_perfil_id is not null) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if p_tipo = 'excepcional' and length(btrim(coalesce(p_motivo, ''))) = 0 then
    raise exception 'MOTIVO_REQUERIDO';                                                         -- C6
  end if;

  -- RN-51: personal del evento (o de su raíz), no suspendido (exigir_usuario_activo).
  if not public.es_miembro(p_evento_id) then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO');                                    -- C8, C9
  end if;

  -- RN-103: 60 por minuto por escáner.
  delete from public.limites_validacion where perfil_id = v_uid and minuto < now() - interval '1 day';
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    return jsonb_build_object('resultado', 'DEMASIADOS_INTENTOS');                              -- C16
  end if;

  -- Idempotencia (RN-57, C10): el mismo id_cliente devuelve lo que ya se registró.
  select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
  if found then
    select * into v_p from public.perfiles where id = v_prev.perfil_id;
    return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                              'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en,
                              'tipo_registro', v_prev.tipo_registro);
  end if;

  -- Credencial (RN-41, RN-42, RN-44, RN-95)
  if p_codigo is not null then
    select * into v_c from public.credenciales where codigo = p_codigo;
  else
    select * into v_c from public.credenciales where perfil_id = p_perfil_id;
  end if;
  if not found then
    return jsonb_build_object('resultado', 'QR_INVALIDO');
  end if;
  -- RN-51a (D72): nadie registra su propia asistencia; lo hace otra persona del equipo.
  if v_c.perfil_id = v_uid then
    return jsonb_build_object('resultado', 'NO_AUTORIZADO', 'motivo', 'AUTORREGISTRO');
  end if;
  select * into v_p from public.perfiles where id = v_c.perfil_id;
  if v_c.estado = 'revocada' or v_p.suspendido_en is not null then
    return jsonb_build_object('resultado', 'CREDENCIAL_REVOCADA');                              -- C13, RN-95
  end if;

  -- Evento (RN-53, RN-94). Se bloquea raíz → actividad, como inscribirse (RN-35), para que
  -- la capacidad de una excepcional no cambie entre la cuenta y el alta (RN-55).
  select * into v_e from public.eventos where id = p_evento_id;
  if v_e.evento_padre_id is not null then
    perform 1 from public.eventos where id = v_e.evento_padre_id for update;
  end if;
  perform 1 from public.eventos where id = p_evento_id for update;
  if not public.evento_admite_acceso(p_evento_id) then
    return jsonb_build_object('resultado', 'EVENTO_NO_ACTIVO');                                 -- C11
  end if;

  v_ses := public.sesion_de(p_evento_id, now());                                                -- D77: sesión de ahora
  -- RN-50: una por (evento, persona, sesión), con la hora del primer registro.
  select * into v_prev from public.asistencias
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses;
  if found then
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);                           -- C4
  end if;

  if v_e.requiere_inscripcion then
    select id into v_insc from public.inscripciones
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and estado = 'confirmada';
  end if;

  if v_insc is null and v_e.requiere_inscripcion then
    v_puede := public.permite_excepcional(p_evento_id)
               and coalesce(public.capacidad_excepcional(p_evento_id, v_c.perfil_id) > 0, true);
    if p_tipo = 'inscrito' or not public.permite_excepcional(p_evento_id) then
      return jsonb_build_object('resultado', 'SIN_INSCRIPCION', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'puede_excepcional', v_puede);   -- C5, RN-54
    end if;
    if not v_puede then
      return jsonb_build_object('resultado', 'SIN_CAPACIDAD', 'perfil_nombre', v_p.nombre_completo); -- C7
    end if;
  end if;

  begin
    insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                    tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente,
                                    metodo_registro, sesion_id)
    values (p_evento_id, v_c.perfil_id, v_c.id, v_insc, v_uid,
            case when v_insc is null and v_e.requiere_inscripcion then 'excepcional' else 'inscrito' end,
            case when v_insc is null and v_e.requiere_inscripcion then btrim(p_motivo) end,
            p_escaneado_en, 'en_linea', p_id_cliente, p_metodo, v_ses)
    returning id into v_id;
  exception when unique_violation then
    -- Otro escáner (o un reintento) ganó la carrera: se responde como si llegara después.
    select * into v_prev from public.asistencias where id_cliente = p_id_cliente;
    if found then
      return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                'perfil_correo', v_p.correo, 'registrado_en', v_prev.escaneado_en);
    end if;
    select * into v_prev from public.asistencias
     where evento_id = p_evento_id and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses;
    return jsonb_build_object('resultado', 'YA_REGISTRADO', 'perfil_nombre', v_p.nombre_completo,
                              'registrado_en', v_prev.escaneado_en);
  end;

  if v_insc is null and v_e.requiere_inscripcion then
    perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', btrim(p_motivo)));               -- RN-56
  end if;
  if p_metodo = 'manual' then
    perform public.registrar_auditoria('registro_manual', 'asistencia', v_id, p_evento_id,
      jsonb_build_object('perfil_id', v_c.perfil_id));                                          -- RN-58
  end if;

  return jsonb_build_object('resultado', 'OK', 'perfil_nombre', v_p.nombre_completo, 'perfil_correo', v_p.correo,
                            'registrado_en', p_escaneado_en,
                            'tipo_registro', case when v_insc is null and v_e.requiere_inscripcion
                                                  then 'excepcional' else 'inscrito' end);
end;
$$;
create or replace function public.sincronizar_asistencias(p_lote jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_activo   boolean;
  v_x        jsonb;
  v_id       uuid;
  v_ev       uuid;
  v_en       timestamptz;
  v_tipo     text;
  v_metodo   text;
  v_motivo   text;
  v_k_estado  text;
  v_k_motivo  text;
  v_k_detalle text;
  v_e        public.eventos%rowtype;
  v_r        public.eventos%rowtype;
  v_c        public.credenciales%rowtype;
  v_p        public.perfiles%rowtype;
  v_insc     public.inscripciones%rowtype;
  v_asis     uuid;
  v_ses      uuid;
  v_conf     text;
  v_detalle  text;
  v_final    text;
  v_salida   jsonb := '[]'::jsonb;
  v_avisar   uuid[] := '{}';
  v_uuid     constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
begin
  if v_uid is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if jsonb_typeof(p_lote) is distinct from 'array' or jsonb_array_length(p_lote) > 50 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  -- 06: cuenta suspendida → todo RECHAZADO (NO_AUTORIZADO), no un error: así se vacía la cola.
  v_activo := not public.esta_suspendido_usuario();

  for v_x in
    select x from jsonb_array_elements(p_lote) x
     order by case when x ->> 'escaneado_en' ~ '^\d{4}-' then (x ->> 'escaneado_en')::timestamptz end nulls last
  loop
    v_conf := null; v_detalle := null; v_final := null; v_asis := null; v_ses := null;
    v_c := null; v_p := null; v_e := null; v_r := null; v_insc := null;

    -- Forma del elemento
    if coalesce(v_x ->> 'id_cliente', '') !~ v_uuid or coalesce(v_x ->> 'evento_id', '') !~ v_uuid
       or coalesce(v_x ->> 'escaneado_en', '') !~ '^\d{4}-'
       or (v_x ->> 'perfil_id' is not null and v_x ->> 'perfil_id' !~ v_uuid)
       or (v_x ->> 'codigo' is null and v_x ->> 'perfil_id' is null)
       or coalesce(v_x ->> 'tipo', 'inscrito') not in ('inscrito', 'excepcional')
       or coalesce(v_x ->> 'metodo', 'qr') not in ('qr', 'manual') then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_x ->> 'id_cliente', 'resultado', 'RECHAZADO',
                                                 'motivo', 'DATOS_INCOMPLETOS');
      continue;
    end if;
    v_id := (v_x ->> 'id_cliente')::uuid;
    v_ev := (v_x ->> 'evento_id')::uuid;
    v_en := (v_x ->> 'escaneado_en')::timestamptz;
    v_tipo := coalesce(v_x ->> 'tipo', 'inscrito');
    v_metodo := coalesce(v_x ->> 'metodo', 'qr');
    v_motivo := nullif(btrim(coalesce(v_x ->> 'motivo', '')), '');

    -- Idempotencia (RN-57): ya está como asistencia → DUPLICADO. Ya está como conflicto →
    -- se repite su respuesta (el cliente pudo cerrarse antes de recibirla): pendiente →
    -- CONFLICTO, rechazado → RECHAZADO, aceptado → DUPLICADO.
    if exists (select 1 from public.asistencias where id_cliente = v_id) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'DUPLICADO');
      continue;
    end if;
    select k.estado, k.motivo, k.detalle into v_k_estado, v_k_motivo, v_k_detalle
      from public.conflictos_asistencia k where k.id_cliente = v_id;
    if found then
      v_salida := v_salida || jsonb_strip_nulls(jsonb_build_object(
        'id_cliente', v_id,
        'resultado', case v_k_estado when 'pendiente' then 'CONFLICTO' when 'rechazado' then 'RECHAZADO' else 'DUPLICADO' end,
        'motivo', case when v_k_estado = 'aceptado' then null else v_k_motivo end,
        'detalle', case when v_k_estado = 'aceptado' then null else v_k_detalle end));
      continue;
    end if;

    -- Autorización vigente (RN-51): retirado o suspendido → RECHAZADO
    if not v_activo or not public.es_miembro(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO');
      continue;
    end if;
    if v_tipo = 'excepcional' and v_motivo is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'MOTIVO_REQUERIDO');
      continue;
    end if;

    -- Evento: cancelado, suspendido, borrador o agrupador → RECHAZADO (06)
    select * into v_e from public.eventos where id = v_ev;
    if v_e.evento_padre_id is not null then
      select * into v_r from public.eventos where id = v_e.evento_padre_id for update;
    end if;
    perform 1 from public.eventos where id = v_ev for update;
    if v_e.es_agrupador or v_e.estado not in ('publicado', 'cerrado')
       or (v_r.id is not null and v_r.estado not in ('publicado', 'cerrado'))
       or public.esta_suspendido_evento(v_ev) then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'EVENTO_NO_ACTIVO');
      continue;
    end if;

    -- Credencial: por código; si el código ya no existe pero viene el perfil de la precarga,
    -- fue reemplazado (RN-42) después de la precarga → revisión (06).
    if v_x ->> 'codigo' is not null then
      select * into v_c from public.credenciales where codigo = v_x ->> 'codigo';
      if not found and v_x ->> 'perfil_id' is not null then
        select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
        if found then
          v_conf := 'CREDENCIAL_REVOCADA';
          v_detalle := 'El código fue reemplazado por uno nuevo después de la precarga.';
        end if;
      end if;
    else
      select * into v_c from public.credenciales where perfil_id = (v_x ->> 'perfil_id')::uuid;
    end if;
    if v_c.id is null then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'QR_INVALIDO');
      continue;
    end if;
    -- RN-51a (D72): sin autorregistro, tampoco al sincronizar.
    if v_c.perfil_id = v_uid then
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'RECHAZADO', 'motivo', 'NO_AUTORIZADO',
                    'detalle', 'Tu propia asistencia la registra otra persona del equipo.');
      continue;
    end if;
    select * into v_p from public.perfiles where id = v_c.perfil_id;

    v_ses := public.sesion_de(v_ev, v_en);                                                       -- D77: sesión de esa hora

    -- Conflictos (RN-59), del más grave al más leve
    if v_conf is null and (v_en > now() + interval '5 minutes' or not public.en_ventana_acceso(v_ev, v_en)) then
      v_conf := 'EVENTO_NO_ACTIVO';
      v_detalle := case when v_en > now() + interval '5 minutes'
                        then 'Hora del dispositivo incorrecta: el escaneo dice ' || to_char(v_en at time zone 'America/Merida', 'DD/MM HH24:MI') || '.'
                        else 'Escaneado fuera del horario de acceso (hora del dispositivo).' end;
    end if;
    if v_conf is null and (v_c.estado = 'revocada' or v_p.suspendido_en is not null) then
      v_conf := 'CREDENCIAL_REVOCADA';
    end if;
    if v_conf is null and exists (select 1 from public.asistencias
                                        where evento_id = v_ev and perfil_id = v_c.perfil_id and sesion_id is not distinct from v_ses) then
      v_conf := 'YA_REGISTRADO';
      v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
    end if;
    if v_e.requiere_inscripcion then
      select * into v_insc from public.inscripciones where evento_id = v_ev and perfil_id = v_c.perfil_id;
    end if;
    if v_insc.estado = 'confirmada' then
      v_final := 'inscrito';
    elsif not v_e.requiere_inscripcion then
      v_final := 'inscrito';                                                                   -- RN-37, D56
    elsif v_tipo = 'excepcional' then
      v_final := 'excepcional';
      if v_conf is null and (not public.permite_excepcional(v_ev)
                             or coalesce(public.capacidad_excepcional(v_ev, v_c.perfil_id) <= 0, false)) then
        v_conf := 'SIN_CAPACIDAD';
        v_detalle := case when public.permite_excepcional(v_ev) then 'La entrada excepcional supera el aforo.'
                          else 'El evento ya no permite entradas excepcionales.' end;
      end if;
    elsif v_conf is null then
      v_conf := 'INSCRIPCION_CANCELADA';
      v_detalle := case when v_insc.id is null then 'No tiene inscripción en esta actividad.' end;
    end if;

    if v_conf is null then
      begin
        insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                        tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro,
                                        sesion_id)
        values (v_ev, v_c.perfil_id, v_c.id, case when v_final = 'inscrito' then v_insc.id end, v_uid,
                v_final, case when v_final = 'excepcional' then v_motivo end, v_en, 'sin_conexion', v_id, v_metodo, v_ses)
        returning id into v_asis;
      exception when unique_violation then
        v_conf := 'YA_REGISTRADO';
        v_detalle := 'Ya había una asistencia de otro dispositivo; se conserva la primera que llegó.';
      end;
    end if;

    if v_conf is not null then
      insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro,
                                                metodo_registro, motivo_excepcion, escaneado_en, motivo, detalle)
      values (v_id, v_ev, v_c.perfil_id, v_uid, coalesce(v_final, v_tipo), v_metodo, v_motivo, v_en, v_conf, v_detalle);
      if not v_ev = any (v_avisar) then
        v_avisar := v_avisar || v_ev;
      end if;
      v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'CONFLICTO', 'motivo', v_conf,
                                                 'detalle', v_detalle, 'perfil_nombre', v_p.nombre_completo);
      continue;
    end if;

    if v_final = 'excepcional' then
      perform public.registrar_auditoria('entrada_excepcional', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'motivo', v_motivo, 'origen', 'sin_conexion'));
    end if;
    if v_metodo = 'manual' then
      perform public.registrar_auditoria('registro_manual', 'asistencia', v_asis, v_ev,
        jsonb_build_object('perfil_id', v_c.perfil_id, 'origen', 'sin_conexion'));
    end if;
    v_salida := v_salida || jsonb_build_object('id_cliente', v_id, 'resultado', 'OK', 'perfil_nombre', v_p.nombre_completo,
                                               'tipo_registro', v_final);
  end loop;

  -- RN-59: un aviso por evento a sus ORG (también los del raíz)
  insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
  select distinct m.usuario_id, e.id, 'asistencias_en_revision', 'Asistencias en revisión',
         format('Hay asistencias sin conexión de «%s» que esperan tu revisión.', e.nombre)
    from unnest(v_avisar) a(evento_id)
    join public.eventos e on e.id = a.evento_id
    join public.membresias_evento m on (m.evento_id = e.id or m.evento_id = e.evento_padre_id)
   where m.rol = 'organizador_principal';

  return v_salida;
end;
$$;
create or replace function public.resolver_conflicto_asistencia(p_conflicto_id uuid, p_decision text, p_nota text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := public.exigir_usuario_activo();
  v_k    public.conflictos_asistencia%rowtype;
  v_e    public.eventos%rowtype;
  v_insc uuid;
  v_asis uuid;
  v_tipo text;
  v_ses  uuid;
begin
  select * into v_k from public.conflictos_asistencia where id = p_conflicto_id for update;
  if not found or not public.es_miembro(v_k.evento_id, array['organizador_principal']) then
    raise exception 'SIN_PERMISO';
  end if;
  if v_k.estado <> 'pendiente' then
    raise exception 'CONFLICTO_YA_RESUELTO';
  end if;
  if p_decision is null or p_decision not in ('aceptar', 'rechazar') then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  if p_decision = 'aceptar' then
    v_ses := coalesce(public.sesion_de(v_k.evento_id, v_k.escaneado_en), public.sesion_cercana(v_k.evento_id, v_k.escaneado_en));  -- D77
    select id into v_asis from public.asistencias
     where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and sesion_id is not distinct from v_ses;
    if v_asis is null then
      select * into v_e from public.eventos where id = v_k.evento_id;
      select id into v_insc from public.inscripciones
       where evento_id = v_k.evento_id and perfil_id = v_k.perfil_id and estado = 'confirmada';
      -- Con inscripción confirmada (o sin inscripción requerida) es «inscrito»; si no, el
      -- acceso aceptado es una excepcional con el motivo que dio el personal o la revisión.
      v_tipo := case when v_insc is not null or not v_e.requiere_inscripcion then 'inscrito' else 'excepcional' end;
      insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                      tipo_registro, motivo_excepcion, escaneado_en, origen, id_cliente, metodo_registro, sesion_id)
      select v_k.evento_id, v_k.perfil_id, c.id, v_insc, coalesce(v_k.registrado_por, v_uid), v_tipo,
             case when v_tipo = 'excepcional' then coalesce(v_k.motivo_excepcion, nullif(btrim(p_nota), ''),
                                                            'Aceptada en revisión (' || v_k.motivo || ')') end,
             v_k.escaneado_en, 'sin_conexion', v_k.id_cliente, v_k.metodo_registro, v_ses
        from public.credenciales c where c.perfil_id = v_k.perfil_id
      returning id into v_asis;
    end if;
  end if;

  update public.conflictos_asistencia
     set estado = case when p_decision = 'aceptar' then 'aceptado' else 'rechazado' end,
         resuelto_por = v_uid, resuelto_en = now(), nota = nullif(btrim(coalesce(p_nota, '')), ''),
         asistencia_id = v_asis
   where id = v_k.id;

  perform public.registrar_auditoria('conflicto_resuelto', 'conflicto_asistencia', v_k.id, v_k.evento_id,
    jsonb_build_object('decision', p_decision, 'motivo', v_k.motivo, 'perfil_id', v_k.perfil_id,
                       'asistencia_id', v_asis, 'nota', nullif(btrim(coalesce(p_nota, '')), '')));
end;
$$;
-- snapshot_actividad: agrega `sesiones` y, por persona, `asistio_sesiones` (D77).
create or replace function public.snapshot_actividad(p_evento_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found or v_e.es_agrupador or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  return jsonb_build_object(
    'descargado_en', now(),
    'evento', jsonb_build_object(
      'id', v_e.id, 'nombre', v_e.nombre, 'inicia_en', v_e.inicia_en, 'termina_en', v_e.termina_en,
      'expira_en', v_e.termina_en, 'aforo_maximo', v_e.aforo_maximo,
      'requiere_inscripcion', v_e.requiere_inscripcion,
      'permite_excepcional', public.permite_excepcional(v_e.id),
      'capacidad_disponible', public.capacidad_excepcional(v_e.id),
      'inscritos_confirmados', (select count(*) from public.inscripciones
                                 where evento_id = v_e.id and estado = 'confirmada'),
      'excepcionales', (select count(distinct perfil_id) from public.asistencias
                         where evento_id = v_e.id and tipo_registro = 'excepcional'),
      'sesiones', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'inicia_en', s.inicia_en, 'termina_en', s.termina_en)
                                             order by s.inicia_en)
                              from public.sesiones s where s.evento_id = v_e.id), '[]'::jsonb)),
    'filas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'codigo', c.codigo, 'perfil_id', p.id, 'nombre', p.nombre_completo, 'correo', p.correo,
               'inscrito', coalesce(i.estado = 'confirmada', false),
               'revocada', c.estado = 'revocada' or p.suspendido_en is not null,
               'ya_asistio', exists (select 1 from public.asistencias a
                                      where a.evento_id = v_e.id and a.perfil_id = p.id and a.sesion_id is null),
               'asistio_sesiones', coalesce((select jsonb_agg(a.sesion_id) from public.asistencias a
                                              where a.evento_id = v_e.id and a.perfil_id = p.id
                                                and a.sesion_id is not null), '[]'::jsonb)) order by p.nombre_completo)
        from public.perfiles p
        join public.credenciales c on c.perfil_id = p.id
        left join public.inscripciones i on i.evento_id = v_e.id and i.perfil_id = p.id
       where i.id is not null
          or exists (select 1 from public.asistencias a where a.evento_id = v_e.id and a.perfil_id = p.id)), '[]'::jsonb));
end;
$$;
-- -----------------------------------------------------------------------------
-- elegibilidad_constancia (RN-62, D19, D77): con sesiones, el porcentaje es de sesiones
-- atendidas. base = sesiones de la actividad (1 si no tiene); asistidas = sesiones a las que
-- asistió (máximo la base). En un agrupador se suman las de cada actividad con inscripción o
-- asistencia. El porcentaje mínimo es el del raíz (se configura ahí, RF27).
-- -----------------------------------------------------------------------------
create or replace function public.elegibilidad_constancia(p_evento_id uuid, p_concepto text)
returns table (perfil_id uuid, elegible boolean, asistidas integer, base integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_e   public.eventos%rowtype;
  v_pct smallint;
begin
  select * into v_e from public.eventos where id = p_evento_id;
  if not found then
    return;
  end if;
  v_pct := coalesce((select r.porcentaje_minimo_constancia from public.eventos r where r.id = v_e.evento_padre_id),
                    v_e.porcentaje_minimo_constancia);

  if p_concepto = 'responsable' then
    return query
      select distinct m.usuario_id, true, 0, 0
      from public.membresias_evento m
      join public.eventos e on e.id = m.evento_id
      where m.rol = 'responsable_actividad'
        and (e.id = p_evento_id or (v_e.es_agrupador and e.evento_padre_id = p_evento_id));
    return;
  end if;

  if not v_e.es_agrupador then
    return query
      with ses as (select count(*)::int as n from public.sesiones s where s.evento_id = p_evento_id),
      candidatos as (
        select i.perfil_id from public.inscripciones i
        where i.evento_id = p_evento_id and i.estado = 'confirmada'
        union
        select a.perfil_id from public.asistencias a where a.evento_id = p_evento_id
      ),
      cuenta as (
        select c.perfil_id,
               (select count(*)::int from public.asistencias a where a.evento_id = p_evento_id and a.perfil_id = c.perfil_id) as n
        from candidatos c
      )
      select c.perfil_id,
             c.n > 0 and (ses.n = 0 or c.n * 100 >= v_pct * ses.n),
             least(c.n, greatest(ses.n, 1)),
             greatest(ses.n, 1)
      from cuenta c cross join ses;
    return;
  end if;

  return query
    with actividades as (
      select h.id from public.eventos h
      where h.evento_padre_id = p_evento_id and h.estado in ('publicado', 'cerrado')
    ),
    cuenta as (                                         -- una fila por (persona, actividad) en la base
      select i.perfil_id, i.evento_id from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select a.perfil_id, a.evento_id from public.asistencias a
      where a.evento_id in (select id from actividades)
    ),
    resumen as (
      select c.perfil_id,
             sum(greatest((select count(*) from public.sesiones s where s.evento_id = c.evento_id), 1))::int as base,
             sum(least((select count(*) from public.asistencias a where a.evento_id = c.evento_id and a.perfil_id = c.perfil_id),
                       greatest((select count(*) from public.sesiones s where s.evento_id = c.evento_id), 1)))::int as asistidas
      from cuenta c
      group by c.perfil_id
    ),
    candidatos as (                                     -- quien se inscribió al agrupador sin actividades: base 0
      select r.perfil_id from resumen r
      union
      select i.perfil_id from public.inscripciones i where i.evento_id = p_evento_id and i.estado = 'confirmada'
    )
    select c.perfil_id,
           coalesce(r.base, 0) > 0 and coalesce(r.asistidas, 0) * 100 >= v_pct * r.base,
           coalesce(r.asistidas, 0),
           coalesce(r.base, 0)
    from candidatos c
    left join resumen r on r.perfil_id = c.perfil_id;
end;
$$;
revoke execute on function public.elegibilidad_constancia(uuid, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- reporte_evento (RF14): con sesiones, `asistentes`, `excepcionales` y `asistentes_inscritos`
-- cuentan PERSONAS distintas (al menos una sesión); `normales` y `manuales` cuentan registros
-- (una persona con tres sesiones suma tres). Nueva columna `sesiones`. Cambia el tipo de
-- retorno: hay que recrearla.
-- -----------------------------------------------------------------------------
drop function public.reporte_evento(uuid, uuid);
create or replace function public.reporte_evento(p_evento_id uuid, p_actividad_id uuid default null)
returns table (evento_id uuid, nombre text, inicia_en timestamptz, termina_en timestamptz, estado text,
               requiere_inscripcion boolean, inscritos integer, asistentes integer, normales integer,
               manuales integer, excepcionales integer, asistentes_inscritos integer, porcentaje numeric,
               sesiones integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_roles constant text[] := array['organizador_principal', 'responsable_actividad'];
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos e where e.id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, v_roles) then
    raise exception 'SIN_PERMISO';
  end if;
  if p_actividad_id is not null and not (
       (v_e.es_agrupador and exists (select 1 from public.eventos h
                                     where h.id = p_actividad_id and h.evento_padre_id = p_evento_id))
       or (not v_e.es_agrupador and p_actividad_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  return query
    with actividades as (
      select a.*
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), ins as (
      select i.evento_id, count(*)::integer as n
      from public.inscripciones i
      where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      group by i.evento_id
    ), ses as (
      select x.evento_id, count(*)::integer as n
      from public.sesiones x
      where x.evento_id in (select id from actividades)
      group by x.evento_id
    ), asi as (
      select s.evento_id,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'inscrito')::integer as asistentes,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'qr')::integer as normales,
             count(*) filter (where s.tipo_registro = 'inscrito' and s.metodo_registro = 'manual')::integer as manuales,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'excepcional')::integer as excepcionales,
             count(distinct s.perfil_id) filter (where s.tipo_registro = 'inscrito' and s.inscripcion_id is not null)::integer as con_inscripcion
      from public.asistencias s
      where s.evento_id in (select id from actividades)
      group by s.evento_id
    )
    select a.id, a.nombre::text, a.inicia_en, a.termina_en, a.estado::text, a.requiere_inscripcion,
           coalesce(ins.n, 0), coalesce(asi.asistentes, 0), coalesce(asi.normales, 0),
           coalesce(asi.manuales, 0), coalesce(asi.excepcionales, 0), coalesce(asi.con_inscripcion, 0),
           case when coalesce(ins.n, 0) = 0 then null
                else round(coalesce(asi.con_inscripcion, 0) * 100.0 / ins.n, 1) end,
           coalesce(ses.n, 0)
    from actividades a
    left join ins on ins.evento_id = a.id
    left join asi on asi.evento_id = a.id
    left join ses on ses.evento_id = a.id
    order by a.inicia_en, a.nombre;
end;
$$;
revoke execute on function public.reporte_evento(uuid, uuid) from public, anon;
grant execute on function public.reporte_evento(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- reporte_asistencia_detalle (RN-83, D77): con sesiones, una fila por persona y sesión (la
-- lista de cada día). Sin sesiones, una por persona, como antes. Columnas nuevas al final.
-- -----------------------------------------------------------------------------
drop function public.reporte_asistencia_detalle(uuid, uuid);
create or replace function public.reporte_asistencia_detalle(p_evento_id uuid, p_actividad_id uuid default null)
returns table (actividad_id uuid, actividad text, inicia_en timestamptz, nombre text, correo text,
               inscrito boolean, asistio boolean, tipo_registro text, metodo_registro text,
               escaneado_en timestamptz, registrado_por text, sesion_id uuid, sesion_inicia_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_roles constant text[] := array['organizador_principal', 'responsable_actividad'];
  v_e public.eventos%rowtype;
begin
  if public.esta_suspendido_usuario() then
    raise exception 'CUENTA_SUSPENDIDA';
  end if;
  select * into v_e from public.eventos e where e.id = p_evento_id;
  if not found or not public.es_miembro(p_evento_id, v_roles) then
    raise exception 'SIN_PERMISO';
  end if;
  if p_actividad_id is not null and not (
       (v_e.es_agrupador and exists (select 1 from public.eventos h
                                     where h.id = p_actividad_id and h.evento_padre_id = p_evento_id))
       or (not v_e.es_agrupador and p_actividad_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  return query
    with actividades as (
      select a.id, a.nombre, a.inicia_en
      from public.eventos a
      where (case when v_e.es_agrupador then a.evento_padre_id = p_evento_id else a.id = p_evento_id end)
        and (p_actividad_id is null or a.id = p_actividad_id)
        and public.es_miembro(a.id, v_roles)
    ), filas as (
      select i.evento_id, i.perfil_id, true as inscrito from public.inscripciones i
       where i.evento_id in (select id from actividades) and i.estado = 'confirmada'
      union
      select s.evento_id, s.perfil_id, false from public.asistencias s
       where s.evento_id in (select id from actividades)
         and not exists (select 1 from public.inscripciones i
                          where i.evento_id = s.evento_id and i.perfil_id = s.perfil_id and i.estado = 'confirmada')
    )
    select a.id, a.nombre::text, a.inicia_en, p.nombre_completo::text, p.correo::text,
           f.inscrito, s.id is not null, s.tipo_registro::text, s.metodo_registro::text, s.escaneado_en,
           rp.nombre_completo::text, z.id, z.inicia_en
    from filas f
    join actividades a on a.id = f.evento_id
    join public.perfiles p on p.id = f.perfil_id
    cross join lateral (
      select x.id, x.inicia_en from public.sesiones x where x.evento_id = f.evento_id
      union all
      select null::uuid, null::timestamptz where not exists (select 1 from public.sesiones x where x.evento_id = f.evento_id)
    ) z
    left join public.asistencias s on s.evento_id = f.evento_id and s.perfil_id = f.perfil_id
                                  and s.sesion_id is not distinct from z.id
    left join public.perfiles rp on rp.id = s.registrado_por
    order by a.inicia_en, a.nombre, z.inicia_en nulls first, p.nombre_completo;
end;
$$;
revoke execute on function public.reporte_asistencia_detalle(uuid, uuid) from public, anon;
grant execute on function public.reporte_asistencia_detalle(uuid, uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- guardar_sesiones (RN-112) · P34 (pantalla «Sesiones»)
-- Reemplaza el conjunto de sesiones de un evento autónomo o actividad: cada elemento
-- {id?, inicia_en, termina_en}; sin id es nueva, con id actualiza, las que no vienen se borran.
-- Solo el ORG. Reglas: dentro del rango del evento, sin traslapes, máximo 31, no borrar una
-- sesión con asistencias, y no empezar a usar sesiones si el evento ya tiene asistencias.
-- Avisa a los inscritos de un evento publicado o cerrado (D46) y se audita.
-- -----------------------------------------------------------------------------
create or replace function public.guardar_sesiones(p_evento_id uuid, p_sesiones jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_n   integer;
begin
  if v_e.es_agrupador or jsonb_typeof(p_sesiones) is distinct from 'array'
     or jsonb_array_length(p_sesiones) > 31 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  create temporary table if not exists pg_temp.ses_nuevas (id uuid, inicia_en timestamptz, termina_en timestamptz) on commit drop;
  delete from pg_temp.ses_nuevas;
  begin
    insert into pg_temp.ses_nuevas
    select x.id, x.inicia_en, x.termina_en
      from jsonb_to_recordset(p_sesiones) as x(id uuid, inicia_en timestamptz, termina_en timestamptz);
  exception when others then
    raise exception 'DATOS_INCOMPLETOS';
  end;
  select count(*) into v_n from pg_temp.ses_nuevas;

  if exists (select 1 from pg_temp.ses_nuevas where inicia_en is null or termina_en is null or termina_en <= inicia_en)
     or exists (select 1 from pg_temp.ses_nuevas n
                 where n.id is not null and not exists (select 1 from public.sesiones s where s.id = n.id and s.evento_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas where inicia_en < v_e.inicia_en or termina_en > v_e.termina_en) then
    raise exception 'SESION_FUERA_DE_RANGO';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas a join pg_temp.ses_nuevas b
               on a.inicia_en < b.termina_en and b.inicia_en < a.termina_en
              and (a.inicia_en, a.termina_en) < (b.inicia_en, b.termina_en)) then
    raise exception 'SESIONES_TRASLAPADAS';
  end if;
  if not exists (select 1 from public.sesiones where evento_id = p_evento_id)
     and v_n > 0
     and exists (select 1 from public.asistencias where evento_id = p_evento_id) then
    raise exception 'EVENTO_CON_ASISTENCIAS';
  end if;
  if exists (select 1 from public.asistencias a join public.sesiones s on s.id = a.sesion_id
              where s.evento_id = p_evento_id
                and s.id not in (select id from pg_temp.ses_nuevas where id is not null)) then
    raise exception 'SESION_CON_ASISTENCIAS';
  end if;

  delete from public.sesiones
   where evento_id = p_evento_id and id not in (select id from pg_temp.ses_nuevas where id is not null);
  update public.sesiones s set inicia_en = n.inicia_en, termina_en = n.termina_en
    from pg_temp.ses_nuevas n where s.id = n.id and s.evento_id = p_evento_id;
  insert into public.sesiones (evento_id, inicia_en, termina_en)
    select p_evento_id, n.inicia_en, n.termina_en from pg_temp.ses_nuevas n where n.id is null;

  if v_e.estado in ('publicado', 'cerrado') then
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    select i.perfil_id, v_e.id, 'evento_modificado', 'Cambió un evento',
           format('Cambiaron las sesiones (fechas y horas) de «%s». Revisa los detalles.', v_e.nombre)
      from public.inscripciones i where i.evento_id = v_e.id and i.estado = 'confirmada';
  end if;
  perform public.registrar_auditoria('sesiones_actualizadas', 'evento', v_e.id, v_e.id,
    jsonb_build_object('sesiones', v_n));
  return v_n;
end;
$$;
revoke execute on function public.guardar_sesiones(uuid, jsonb) from public, anon;
grant execute on function public.guardar_sesiones(uuid, jsonb) to authenticated;

-- El rango de un evento no puede dejar fuera a sus sesiones (RN-112).
create or replace function public.validar_rango_sesiones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.sesiones s
              where s.evento_id = new.id and (s.inicia_en < new.inicia_en or s.termina_en > new.termina_en)) then
    raise exception 'SESION_FUERA_DE_RANGO';
  end if;
  return new;
end;
$$;
revoke execute on function public.validar_rango_sesiones() from public, anon, authenticated;
create trigger eventos_validar_sesiones
  before update of inicia_en, termina_en on public.eventos
  for each row
  when (old.inicia_en is distinct from new.inicia_en or old.termina_en is distinct from new.termina_en)
  execute function public.validar_rango_sesiones();

-- -----------------------------------------------------------------------------
-- Reversa:
--   restaurar con sus textos anteriores: evento_admite_acceso, capacidad_excepcional, buscar_inscritos (016),
--   en_ventana_acceso, snapshot_actividad, resolver_conflicto_asistencia (017), elegibilidad_constancia (018),
--   registrar_asistencia y sincronizar_asistencias y reporte_asistencia_detalle (024), reporte_evento (019);
--   drop trigger eventos_validar_sesiones on public.eventos;
--   drop function public.validar_rango_sesiones(), public.guardar_sesiones(uuid, jsonb),
--     public.sesion_de(uuid, timestamptz), public.sesion_cercana(uuid, timestamptz);
--   solo si no hay filas con sesion_id: drop index asistencias_sesion_uk, asistencias_inscripcion_sesion_uk,
--     asistencias_sesion_idx; alter table asistencias drop column sesion_id, add constraint asistencias_evento_perfil_uk
--     unique (evento_id, perfil_id), add constraint asistencias_inscripcion_uk unique (inscripcion_id);
--   alter table auditoria: volver a auditoria_accion_ck sin 'sesiones_actualizadas';
--   drop view public.sesiones_evento; drop table public.sesiones;
-- -----------------------------------------------------------------------------


-- ==== 26/29 · 20261130000026_guardar_sesiones_sin_delete_abierto.sql
-- guardar_sesiones: «DELETE requires a WHERE clause» (2026-11-30).
-- PostgREST corre con la extensión pg_safeupdate, que rechaza todo DELETE/UPDATE sin WHERE, incluso
-- sobre una tabla temporal. `delete from pg_temp.ses_nuevas;` (migración 025) hacía fallar el guardado
-- de sesiones desde la app con «Ocurrió un error»; en psql y pgTAP no se notaba porque no la cargan.
-- Único cambio: ese DELETE lleva `where true`. El resto de la función es idéntico al de 025.
create or replace function public.guardar_sesiones(p_evento_id uuid, p_sesiones jsonb)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_e   public.eventos%rowtype := public.exigir_organizador(p_evento_id);
  v_n   integer;
begin
  if v_e.es_agrupador or jsonb_typeof(p_sesiones) is distinct from 'array'
     or jsonb_array_length(p_sesiones) > 31 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;

  create temporary table if not exists pg_temp.ses_nuevas (id uuid, inicia_en timestamptz, termina_en timestamptz) on commit drop;
  delete from pg_temp.ses_nuevas where true;     -- pg_safeupdate exige WHERE
  begin
    insert into pg_temp.ses_nuevas
    select x.id, x.inicia_en, x.termina_en
      from jsonb_to_recordset(p_sesiones) as x(id uuid, inicia_en timestamptz, termina_en timestamptz);
  exception when others then
    raise exception 'DATOS_INCOMPLETOS';
  end;
  select count(*) into v_n from pg_temp.ses_nuevas;

  if exists (select 1 from pg_temp.ses_nuevas where inicia_en is null or termina_en is null or termina_en <= inicia_en)
     or exists (select 1 from pg_temp.ses_nuevas n
                 where n.id is not null and not exists (select 1 from public.sesiones s where s.id = n.id and s.evento_id = p_evento_id)) then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas where inicia_en < v_e.inicia_en or termina_en > v_e.termina_en) then
    raise exception 'SESION_FUERA_DE_RANGO';
  end if;
  if exists (select 1 from pg_temp.ses_nuevas a join pg_temp.ses_nuevas b
               on a.inicia_en < b.termina_en and b.inicia_en < a.termina_en
              and (a.inicia_en, a.termina_en) < (b.inicia_en, b.termina_en)) then
    raise exception 'SESIONES_TRASLAPADAS';
  end if;
  if not exists (select 1 from public.sesiones where evento_id = p_evento_id)
     and v_n > 0
     and exists (select 1 from public.asistencias where evento_id = p_evento_id) then
    raise exception 'EVENTO_CON_ASISTENCIAS';
  end if;
  if exists (select 1 from public.asistencias a join public.sesiones s on s.id = a.sesion_id
              where s.evento_id = p_evento_id
                and s.id not in (select id from pg_temp.ses_nuevas where id is not null)) then
    raise exception 'SESION_CON_ASISTENCIAS';
  end if;

  delete from public.sesiones
   where evento_id = p_evento_id and id not in (select id from pg_temp.ses_nuevas where id is not null);
  update public.sesiones s set inicia_en = n.inicia_en, termina_en = n.termina_en
    from pg_temp.ses_nuevas n where s.id = n.id and s.evento_id = p_evento_id;
  insert into public.sesiones (evento_id, inicia_en, termina_en)
    select p_evento_id, n.inicia_en, n.termina_en from pg_temp.ses_nuevas n where n.id is null;

  if v_e.estado in ('publicado', 'cerrado') then
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    select i.perfil_id, v_e.id, 'evento_modificado', 'Cambió un evento',
           format('Cambiaron las sesiones (fechas y horas) de «%s». Revisa los detalles.', v_e.nombre)
      from public.inscripciones i where i.evento_id = v_e.id and i.estado = 'confirmada';
  end if;
  perform public.registrar_auditoria('sesiones_actualizadas', 'evento', v_e.id, v_e.id,
    jsonb_build_object('sesiones', v_n));
  return v_n;
end;
$$;
revoke execute on function public.guardar_sesiones(uuid, jsonb) from public, anon;
grant execute on function public.guardar_sesiones(uuid, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Reversa: volver a crear guardar_sesiones con el texto de la migración 025 (falla desde PostgREST).
-- -----------------------------------------------------------------------------


-- ==== 27/29 · 20261130000027_sesiones_publicas.sql
-- Sesiones visibles para quien no ha iniciado sesión (catálogo y detalle, RN-110a).
-- `sesiones_evento` (025) llama a es_miembro()/es_admin(), que se revocaron a `anon` (005): para un
-- visitante la consulta fallaba con «permission denied for function es_miembro» y el catálogo y el
-- detalle nunca mostraban los días de las sesiones. Postgres comprueba EXECUTE con el usuario que
-- consulta, no con el dueño de la vista. Esta vista trae solo las sesiones de eventos del catálogo
-- (mismo criterio que eventos_publicos) y no usa esas funciones; `sesiones_evento` queda para P34.
create or replace view public.sesiones_publicas
with (security_invoker = false, security_barrier = true)
as
select s.id, s.evento_id, s.inicia_en, s.termina_en
from public.sesiones s
where exists (select 1 from public.eventos_publicos p where p.id = s.evento_id);
comment on view public.sesiones_publicas is
  'Sesiones de los eventos del catálogo, legibles sin sesión (anon). Vista con privilegios del dueño, intencional (BD-13); sin es_miembro porque anon no puede ejecutarla.';
revoke all on public.sesiones_publicas from public;
grant select on public.sesiones_publicas to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reversa: drop view public.sesiones_publicas;
-- -----------------------------------------------------------------------------


-- ==== 28/29 · 20261130000028_fallos_nuevos.sql
-- Fallos nuevos (checar/Fallos_nuevos.docx, 2026-11-30)
--  1. retirar_miembro avisa al colaborador retirado: tipo `colaborador_retirado` (RN-71).
--  2. canjear_invitacion rechaza el canje si la persona tiene una inscripción confirmada o una
--     colaboración (apoyo o responsable) en otro evento cuyo horario se traslapa: `COLABORACION_TRASLAPADA` (RN-27a).
--  3. buscar_perfil_por_nombre: búsqueda por nombre para la entrada excepcional sin QR (RN-58b, D78),
--     con las salvaguardas de RN-58a/RN-90 (ver el comentario de la función).

alter table public.notificaciones drop constraint notificaciones_tipo_ck;
alter table public.notificaciones add constraint notificaciones_tipo_ck check (tipo in (
  'solicitud_nueva', 'solicitud_resuelta', 'inscripcion_confirmada', 'inscripcion_cancelada',
  'evento_cancelado', 'evento_modificado', 'constancia_emitida', 'colaborador_unido',
  'responsable_designado', 'credencial_revocada', 'asistencias_en_revision', 'colaborador_retirado'));

-- -----------------------------------------------------------------------------
-- retirar_miembro (RF17; RN-27, RN-71)
-- Igual que en 014, más el aviso al retirado (no si se retira a sí mismo).
-- -----------------------------------------------------------------------------
create or replace function public.retirar_miembro(p_membresia_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.exigir_usuario_activo();
  v_m   public.membresias_evento%rowtype;
  v_nombre text;
begin
  select * into v_m from public.membresias_evento where id = p_membresia_id;
  if not found then
    raise exception 'SIN_PERMISO';
  end if;
  perform public.exigir_organizador(v_m.evento_id, true);
  if v_m.rol = 'organizador_principal' and (
       select count(*) from public.membresias_evento
        where evento_id = v_m.evento_id and rol = 'organizador_principal') <= 1 then
    raise exception 'ULTIMO_ORGANIZADOR';                                                       -- I7
  end if;

  delete from public.membresias_evento where id = p_membresia_id;
  perform public.registrar_auditoria('colaborador_retirado', 'membresia', v_m.id, v_m.evento_id,
    jsonb_build_object('usuario_id', v_m.usuario_id, 'rol', v_m.rol));

  if v_m.usuario_id <> v_uid then
    select nombre into v_nombre from public.eventos where id = v_m.evento_id;
    insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
    values (v_m.usuario_id, v_m.evento_id, 'colaborador_retirado', 'Te retiraron del equipo',
            format('Fuiste retirado del equipo de «%s». Ya no tienes acceso a las funciones de colaboración de este evento.', v_nombre));
  end if;
end;
$$;
revoke execute on function public.retirar_miembro(uuid) from public, anon;
grant execute on function public.retirar_miembro(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- canjear_invitacion (RN-22…24a, RN-27a). Igual que en 024, más el control de horario antes de
-- crear la membresía. «Otro evento» excluye al propio evento y a su familia directa (sus
-- actividades y su agrupador): ahí no hay conflicto. Un evento cancelado no cuenta.
-- -----------------------------------------------------------------------------
create or replace function public.canjear_invitacion(p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := public.exigir_usuario_activo();
  v_i     public.invitaciones%rowtype;
  v_e     public.eventos%rowtype;
  v_usos  integer;
  v_nueva uuid;
  v_nombre text;
begin
  select * into v_i from public.invitaciones
   where codigo = upper(btrim(coalesce(p_codigo, ''))) for update;                               -- serializa los usos
  if not found then
    raise exception 'INVITACION_NO_EXISTE';
  end if;
  if v_i.estado = 'revocada' then
    raise exception 'INVITACION_REVOCADA';
  end if;
  select * into v_e from public.eventos where id = v_i.evento_id;
  if public.esta_suspendido_evento(v_e.id) then
    raise exception 'EVENTO_SUSPENDIDO';
  end if;
  if v_e.estado = 'cancelado' then
    raise exception 'EVENTO_NO_DISPONIBLE';                                                     -- D51
  end if;

  -- RN-24a (D76): quien ya organiza el evento (o su raíz) no necesita ser apoyo ni responsable.
  if exists (select 1 from public.membresias_evento
              where usuario_id = v_uid and rol = 'organizador_principal'
                and evento_id in (v_e.id, v_e.evento_padre_id)) then
    raise exception 'YA_ES_ORGANIZADOR';
  end if;

  if not exists (select 1 from public.membresias_evento
                  where evento_id = v_e.id and usuario_id = v_uid and rol = v_i.rol_otorgado) then  -- RN-22 (I3)
    if v_i.expira_en is not null and v_i.expira_en <= now() then
      raise exception 'INVITACION_VENCIDA';
    end if;
    select count(*) into v_usos from public.membresias_evento where invitacion_id = v_i.id;
    if v_i.usos_maximos is not null and v_usos >= v_i.usos_maximos then
      raise exception 'INVITACION_AGOTADA';                                                     -- I1
    end if;

    -- RN-27a: sin traslape con una inscripción confirmada ni con otra colaboración.
    if exists (
      select 1 from public.inscripciones i join public.eventos x on x.id = i.evento_id
       where i.perfil_id = v_uid and i.estado = 'confirmada' and x.estado <> 'cancelado'
         and x.id <> v_e.id and x.id is distinct from v_e.evento_padre_id and x.evento_padre_id is distinct from v_e.id
         and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
    ) or exists (
      select 1 from public.membresias_evento m join public.eventos x on x.id = m.evento_id
       where m.usuario_id = v_uid and m.rol in ('personal_apoyo', 'responsable_actividad') and x.estado <> 'cancelado'
         and x.id <> v_e.id and x.id is distinct from v_e.evento_padre_id and x.evento_padre_id is distinct from v_e.id
         and x.inicia_en < v_e.termina_en and v_e.inicia_en < x.termina_en
    ) then
      raise exception 'COLABORACION_TRASLAPADA';
    end if;

    insert into public.membresias_evento (evento_id, usuario_id, rol, invitacion_id)
    values (v_e.id, v_uid, v_i.rol_otorgado, v_i.id)
    on conflict (evento_id, usuario_id, rol) do nothing
    returning id into v_nueva;

    if v_nueva is not null then
      select nombre_completo into v_nombre from public.perfiles where id = v_uid;
      -- Aviso a los organizadores del evento y de su raíz (RN-24).
      insert into public.notificaciones (perfil_id, evento_id, tipo, titulo, mensaje)
      select distinct m.usuario_id, v_e.id, 'colaborador_unido', 'Se unió un colaborador',
             format('%s se unió a «%s» como %s.', v_nombre, v_e.nombre,
                    case v_i.rol_otorgado when 'personal_apoyo' then 'personal de apoyo' else 'responsable' end)
      from public.membresias_evento m
      where m.rol = 'organizador_principal' and m.evento_id in (v_e.id, v_e.evento_padre_id);
    end if;
  end if;

  return jsonb_build_object('evento_id', v_e.id, 'evento_nombre', v_e.nombre, 'rol', v_i.rol_otorgado);
end;
$$;
revoke execute on function public.canjear_invitacion(text) from public, anon;
grant execute on function public.canjear_invitacion(text) to authenticated;

-- -----------------------------------------------------------------------------
-- buscar_perfil_por_nombre (RN-58b, D78) · entrada excepcional sin QR
-- El personal busca por NOMBRE a quien no está inscrito. Salvaguardas para no ser un directorio
-- (RN-90): al menos 3 letras, máximo 8 resultados, solo para el equipo de un evento que permite
-- entradas excepcionales, límite de 60 por minuto (RN-103, compartido con la búsqueda por correo),
-- sin cuentas suspendidas, sin quien ya está inscrito (ese va por «Registro manual») ni la propia
-- (RN-51a), y el correo sale enmascarado (`ab***@dominio`): solo distingue homónimos.
-- -----------------------------------------------------------------------------
create or replace function public.buscar_perfil_por_nombre(p_evento_id uuid, p_texto text)
returns table (perfil_id uuid, nombre text, correo text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid    uuid := public.exigir_usuario_activo();
  v_conteo integer;
  v_t      text := lower(btrim(coalesce(p_texto, '')));
begin
  if not exists (select 1 from public.eventos where id = p_evento_id) or not public.es_miembro(p_evento_id) then
    raise exception 'SIN_PERMISO';
  end if;
  insert into public.limites_validacion as l (perfil_id, minuto) values (v_uid, date_trunc('minute', now()))
  on conflict (perfil_id, minuto) do update set conteo = l.conteo + 1
  returning conteo into v_conteo;
  if v_conteo > 60 then
    raise exception 'DEMASIADOS_INTENTOS';
  end if;
  if char_length(v_t) < 3 then
    raise exception 'DATOS_INCOMPLETOS';
  end if;
  if not public.permite_excepcional(p_evento_id) then
    return;
  end if;
  return query
    select p.id, p.nombre_completo::text,
           (left(p.correo, 2) || '***' || substring(p.correo from position('@' in p.correo)))::text
      from public.perfiles p
     where strpos(lower(p.nombre_completo), v_t) > 0                        -- sin LIKE: «%» y «_» se buscan tal cual
       and p.suspendido_en is null
       and p.id <> v_uid
       and not exists (select 1 from public.inscripciones i
                        where i.evento_id = p_evento_id and i.perfil_id = p.id and i.estado = 'confirmada')
     order by p.nombre_completo
     limit 8;
end;
$$;
revoke execute on function public.buscar_perfil_por_nombre(uuid, text) from public, anon;
grant execute on function public.buscar_perfil_por_nombre(uuid, text) to authenticated;

-- sesiones_evento (025) está concedida a `anon` pero falla para ellos (es_miembro está revocada a anon).
-- Los visitantes usan sesiones_publicas (027): se retira el permiso engañoso.
revoke select on public.sesiones_evento from anon;

-- -----------------------------------------------------------------------------
-- Reversa:
--   drop function public.buscar_perfil_por_nombre(uuid, text);
--   restaurar retirar_miembro (014) y canjear_invitacion (024) con sus textos anteriores;
--   notificaciones_tipo_ck: volver a la de 017 (sin colaborador_retirado);
--   grant select on public.sesiones_evento to anon;
-- -----------------------------------------------------------------------------

-- ==== 29/29 · 20261201000029_service_role_constancias.sql
-- Hallazgo de producción 2026-12-01 (PDF de constancias: «error interno del servidor»).
--
-- La Edge Function `generar_constancias` sube el PDF a Storage y después fija
-- `constancias.archivo_url` con la service_role del servidor (regla 7, D4, RN-63). En la
-- nube la service_role NO tiene privilegios de tabla sobre `public` (en local sí, por los
-- privilegios por omisión de la imagen de Supabase), así que ese UPDATE falla con
-- «permission denied» y la función responde ERROR_INTERNO. Por eso en local la E2E pasaba.
--
-- Privilegio mínimo: solo lo que la función toca. `service_role` salta RLS, pero no los GRANT.
-- No se concede nada a anon ni authenticated: las escrituras siguen siendo solo por RPC (regla 2).
grant select, update on public.constancias to service_role;

-- -----------------------------------------------------------------------------
-- Reversa:
--   revoke select, update on public.constancias from service_role;
-- -----------------------------------------------------------------------------
