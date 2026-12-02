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
