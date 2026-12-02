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
