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
