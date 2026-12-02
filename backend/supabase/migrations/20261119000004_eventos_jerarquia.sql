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
