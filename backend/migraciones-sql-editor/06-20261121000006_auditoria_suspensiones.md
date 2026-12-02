# 06 · 20261121000006_auditoria_suspensiones

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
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
```
