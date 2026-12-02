# 23 · 20261128000023_privilegios_indices

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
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
```
