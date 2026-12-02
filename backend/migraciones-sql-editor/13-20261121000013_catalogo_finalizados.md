# 13 · 20261121000013_catalogo_finalizados

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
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
```
