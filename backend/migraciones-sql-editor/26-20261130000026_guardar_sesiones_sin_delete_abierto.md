# 26 · 20261130000026_guardar_sesiones_sin_delete_abierto

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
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
```
