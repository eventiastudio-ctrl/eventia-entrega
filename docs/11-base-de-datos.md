# 11 · Base de datos (PostgreSQL / Supabase)

Diseño físico derivado del diccionario de datos de la propuesta (§2.3) y de los documentos `01`–`09`. Es el puente entre las reglas y las migraciones de `supabase/migrations/`.

**Estado: aprobado e implementado** (D35, 2026-11-21; al día el 2026-11-28). BD-01…BD-14 están aprobadas y los cambios de §10 tienen todos su migración (`001`–`023`). El **diccionario de datos completo** (cada columna, restricción, índice, política, privilegio, trigger y función, con el diagrama entidad-relación) se genera desde la base en `16-diccionario-de-datos.md` (`npm run db:docs`); este documento guarda el diseño y sus razones.

Ante conflicto, gana `01-reglas-de-negocio.md`; se corrige este documento y se crea una migración nueva (nunca se edita una migración ya aplicada).

---

## 1. Qué está implementado

| Migración | Contenido | Pruebas |
|---|---|---|
| `20261119000001_utilidades.sql` | `pgcrypto`, generadores de códigos, trigger `actualizado_en` | — |
| `20261119000002_esquema.sql` | 12 tablas, CHECK/UNIQUE/FK, índices, RLS activa, privilegios revocados | `003` |
| `20261119000003_perfiles_credenciales.sql` | `auth.users` → `perfiles` → `credenciales`; sincroniza correo | `001` (A1–A3) |
| `20261119000004_eventos_jerarquia.sql` | RN-01/02/07/09 por trigger | `002` (E1, E2) |
| `20261119000005_rls_base.sql` | `es_admin`, `es_miembro`, `es_miembro_en_arbol`; políticas de perfiles, credenciales, notificaciones, lectura de eventos; vista `eventos_publicos` | `003` (E5, R3, A3) |
| `20261121000006_auditoria_suspensiones.sql` | Columnas `suspendido_*` en `organizaciones`, `eventos`, `perfiles`; `esta_suspendido_evento`, `esta_suspendido_usuario`, `exigir_usuario_activo`; tabla `auditoria` inmutable (trigger `proteger_auditoria`), `registrar_auditoria`, RLS de lectura RN-102; políticas de `UPDATE` directo que rechazan al suspendido | `004` (U1 y U3 base, U2, RN-93…95) |
| `20261121000007_solicitudes.sql` | `solicitudes_evento.justificacion` (D37); tabla `revisiones_solicitud`; RLS de `solicitudes_evento`, `revisiones_solicitud` y `organizaciones` (`es_relacionado_organizacion`; UPDATE de creador o ADM, D39); vista `organizaciones_disponibles` (D36); `crear_solicitud`, `resolver_solicitud`, `reenviar_solicitud` y las internas `organizacion_para_solicitud`, `notificar_solicitud_nueva` | `005` (S1–S8) |
| `20261121000008_cuenta.sql` | CHECK `perfiles_telefono_ck`: teléfono nulo o de 10 dígitos (D41); normaliza filas previas | `006` (D41, A2) |
| `20261121000011_eventos_gestion.sql` | `porcentaje_minimo_constancia`, CHECK de `portada_url`, RN-17 en `validar_jerarquia_evento`, `eventos_publicos` nueva (RN-05, con `estado`, sin suspendidos), lectura para inscritos (E9), UPDATE por columnas, INSERT de actividades y DELETE para el ORG, `cambiar_estado_evento`, `configurar_evento`, aviso `evento_modificado`, bucket `portadas`; auxiliares `puede_gestionar_evento`, `esta_en_catalogo`, `tiene_inscripcion`, `evento_tiene_inscripciones`, `es_portada_gestionable` | `009` (E3–E10) |
| `20261121000012_eventos_select_actividades.sql` | La política SELECT de `eventos` también acepta a los miembros del padre usando `evento_padre_id` de la propia fila: un `INSERT … RETURNING` de actividad (lo que hace `.insert().select()`) no veía la fila nueva desde las funciones auxiliares | `009` (P16) |
| `20261121000013_catalogo_finalizados.sql` | D48: `en_ventana_catalogo` (15 días después de `termina_en`, o principal sin terminar); `esta_en_catalogo` y `eventos_publicos` la usan para `publicado` y `cerrado` | `010` |
| `20261121000010_membresias_propias.sql` | SELECT de `membresias_evento` solo de las propias (para la pestaña «Organizar», D44). El resto de la RLS de membresías llega en el paso 6 | `008` |
| `20261122000015_inscripciones.sql` | SELECT propio de `inscripciones` (y ADM); `contar_inscritos` (RN-32/33); `inscribirse` con bloqueo raíz → actividad (RN-35, D53) y `cancelar_inscripcion` (D54); vista `inscritos_evento` (RN-90); columna `inscritos` al final de `eventos_publicos` | `012` (N1–N11) y `tests/concurrencia/n1.sh` (N1 real) |
| `20261122000014_equipo.sql` | Tipo `responsable_designado` (D50); SELECT de `membresias_evento` para ORG y RESP del evento y ADM; SELECT de `invitaciones` para ORG y ADM; `crear_invitacion`, `revocar_invitacion`, `canjear_invitacion`, `asignar_responsable`, `retirar_miembro` (D51), lecturas `equipo_evento` e `invitaciones_evento` (P17) y la interna `exigir_organizador` | `011` (I1–I7) |
| `20261121000009_avatares.sql` | Bucket privado `avatares` (1 MB; JPG, PNG, WebP), políticas de `storage.objects` (solo `{uid}/avatar.{ext}` del dueño; el suspendido no escribe), `es_ruta_avatar_propia`, CHECK `perfiles_avatar_ck` | `007` (11 §8, RN-95) |
| `20261128000022_descripcion_actividad.sql` | `editar_descripcion_actividad` (D67): el RESP cambia solo la descripción de su actividad; sin aviso ni auditoría | `019` (E11) |
| `20261127000021_observabilidad.sql` | `errores_cliente` (RNF21), `limites_intentos` y `huella_cliente()` (internas) y `verificar_folio` con límite de 30/min por dirección (RN-65, RN-103) | `018` (O-E1, O-E3) |
| `20261127000020_administracion.sql` | `exigir_admin_suspension` (interna), `suspender` y `reactivar` (RN-93; idempotentes, auditadas, sin autosuspensión) y vista `bitacora` (RN-102; con nombres de actor, evento, raíz y persona afectada; el ADM oculto al ORG). Sin tablas nuevas | `017` (U2–U5) |
| `20261127000019_reportes_notificaciones.sql` | `reporte_evento` (RN-80, RN-81; una fila por actividad con por QR, manuales, excepcionales y porcentaje; ORG y RESP, no STAFF ni ADM) y `marcar_notificacion_leida` (RN-72; una o todas, rechaza al suspendido). Sin tablas ni índices nuevos | `016` (R1–R4) |
| `20261123000018_constancias.sql` | CHECK de ruta de plantilla y de folio; RLS de `plantillas` (CRUD del ORG, `activa` solo por RPC, gafete solo en raíz) y de `constancias` (dueño, ORG/RESP, ADM); `elegibilidad_constancia` (RN-62), `activar_plantilla`, `destinatarios_constancia`, `emitir_constancias`, `datos_constancias`, `mis_constancias`, `gafetes_disponibles`, `verificar_folio` (ANON); buckets `plantillas` y `constancias` con sus políticas | `015` (K1–K8), `k3.sh` |
| `20261122000016_asistencia.sql` | `metodo_registro` (D21), `motivo_revocacion` (D22), sin `asistencias_inscrito_con_inscripcion_ck` (D2); `limites_validacion` (RN-103); RLS de `asistencias`; `regenerar_credencial`, `revocar_credencial`, `capacidad_actividad`, `buscar_inscritos`, `registrar_asistencia` y las internas `evento_admite_acceso`, `capacidad_excepcional`, `permite_excepcional` | `013` (C1–C17) |
| `20261122000017_offline_conflictos.sql` | Tabla `conflictos_asistencia` (D20, RN-59) con `detalle`, vista `conflictos_evento`, `snapshot_actividad`, `sincronizar_asistencias` (idempotente por `id_cliente`), `resolver_conflicto_asistencia`, `en_ventana_acceso`, aviso `asistencias_en_revision` | `014` (O1–O13) y `tests/concurrencia/` |
| `20261128000023_privilegios_indices.sql` | Auditoría 2026-11-28: privilegios mínimos en `conflictos_asistencia` y en tres vistas (A-01, A-02); privilegios por omisión del esquema revocados para tablas futuras; 18 índices de llaves foráneas (A-05) | `020` (todo el esquema) |
| `20261201000029_service_role_constancias.sql` | Hallazgo de producción 2026-12-01: en la nube `service_role` no tiene privilegios de tabla (en local sí), así que la Edge Function `generar_constancias` no podía fijar `constancias.archivo_url` (ERROR_INTERNO). `grant select, update on public.constancias to service_role`; nada a anon ni authenticated | — |
| `seed.sql` | 11 cuentas, organizaciones, eventos en todos los estados, solicitudes, membresías, invitaciones (`APYSEMANA2` activa, `REVCDA2345` revocada); asistencias en eventos terminados de Olga para emitir constancias (paso 10) | — |

Validado (2026-11-28) en Supabase local (Docker, Postgres 17): `npm run db:reset && npm run db:test` aplica `001`–`023` y el seed, con **615 aserciones pgTAP en verde (20 archivos)**, más las pruebas de concurrencia (`npm run db:test:concurrencia`). Al empezar (2026-11-21) eran 42 aserciones, probadas en PGlite con un stub de `auth`.

---

## 2. Convenciones

- **Nombres:** español, `snake_case`, sin acentos. Tablas en plural. Restricciones con nombre explícito `<tabla>_<qué>_{pk,uk,ck,idx}` para poder citarlas y modificarlas.
- **Tipos:** `uuid` (`gen_random_uuid()`), `timestamptz` en UTC (`now()`), `varchar(n)` con las longitudes del diccionario, `jsonb` para configuración.
- **Dominios cerrados:** `varchar` + `CHECK ... IN (...)`, no `ENUM` de Postgres (más fácil de ampliar con una migración). (BD-01)
- **Obligatoriedad:** `NOT NULL` salvo lo que el diccionario marca opcional. Textos obligatorios llevan además `CHECK (length(btrim(x)) > 0)`.
- **Funciones:** `set search_path = ''` y nombres totalmente calificados (`public.x`, `extensions.x`). Las de reglas de negocio son `SECURITY DEFINER` y validan `auth.uid()`.
- **Parámetros de RPC:** prefijo `p_` (evita choques con columnas en plpgsql). La primera línea de toda RPC de escritura es `v_uid uuid := public.exigir_usuario_activo();`.
- **Errores de negocio:** `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = '<CODIGO>'` con los códigos de `05-contratos-rpc.md`. El cliente los traduce con `src/lib/errores.ts`.
- **Reversibilidad:** cada migración termina con un bloque `-- Reversión:` con el SQL inverso. En Supabase las migraciones solo avanzan: para deshacer se crea una migración nueva con ese SQL.

---

## 3. Diagrama entidad-relación

Vista conceptual por áreas (sin columnas). El diagrama con **todas** las columnas y la cardinalidad exacta de cada llave foránea se genera desde la base en `16-diccionario-de-datos.md` §Diagrama entidad-relación.

```mermaid
erDiagram
    auth_users ||--|| perfiles : "id (trigger al registrarse)"
    perfiles ||--|| credenciales : "perfil_id (QR, RN-40)"
    perfiles ||--o{ organizaciones : "creado_por"
    perfiles ||--o{ solicitudes_evento : "solicitante_id"
    organizaciones ||--o{ solicitudes_evento : "organizacion_id"
    solicitudes_evento ||--o{ revisiones_solicitud : "solicitud_id (D15)"
    solicitudes_evento |o--o| eventos : "evento_id (al aprobar)"
    organizaciones ||--o{ eventos : "organizacion_id"
    eventos |o--o{ eventos : "evento_padre_id (un nivel, RN-01)"
    eventos ||--o{ membresias_evento : "evento_id"
    perfiles ||--o{ membresias_evento : "usuario_id (ORG, RESP, STAFF)"
    eventos ||--o{ invitaciones : "evento_id"
    invitaciones |o--o{ membresias_evento : "invitacion_id"
    eventos ||--o{ inscripciones : "evento_id (reserva)"
    perfiles ||--o{ inscripciones : "perfil_id"
    eventos ||--o{ asistencias : "evento_id (acceso)"
    perfiles ||--o{ asistencias : "perfil_id, registrado_por"
    credenciales ||--o{ asistencias : "credencial_id"
    inscripciones |o--o| asistencias : "inscripcion_id"
    eventos ||--o{ sesiones : "evento_id (D77)"
    sesiones |o--o{ asistencias : "sesion_id"
    eventos ||--o{ conflictos_asistencia : "evento_id (sin conexión, D20)"
    asistencias |o--o{ conflictos_asistencia : "asistencia_id (al aceptar)"
    eventos ||--o{ plantillas : "evento_id (gafete, constancia)"
    eventos ||--o{ constancias : "evento_id"
    perfiles ||--o{ constancias : "perfil_id"
    plantillas |o--o{ constancias : "plantilla_id"
    perfiles ||--o{ notificaciones : "perfil_id"
    eventos |o--o{ notificaciones : "evento_id"
    perfiles |o--o{ auditoria : "actor_id (RN-100)"
    eventos |o--o{ auditoria : "evento_id"
    perfiles ||--o{ limites_validacion : "perfil_id (RN-103)"
```

`errores_cliente` y `limites_intentos` no tienen llaves foráneas: no guardan datos personales (RNF21) ni ligan a una cuenta (la clave es un hash de la dirección, RN-65).

---

## 4. Tablas

Solo se listan restricciones y decisiones; tipos y propósito de cada columna están en el diccionario (propuesta §2.3) y en `20261119000002_esquema.sql`.

### `perfiles`
- PK/FK `id → auth.users(id) ON DELETE CASCADE`. `correo` UK. `rol_plataforma ∈ {usuario, administrador}`, por defecto `usuario`.
- Se crea por trigger al registrarse. `nombre_completo` y `telefono` salen de `raw_user_meta_data` (el cliente los manda en `signUp({ options: { data: { nombre_completo, telefono } } })`). Si falta el nombre, se usa la parte local del correo.
- `correo` lo controla Auth: se sincroniza por trigger y el cliente no puede editarlo. (BD-02 / RN-92)

### `organizaciones`
- `nombre` UK y además índice único sobre `lower(btrim(nombre))` para evitar "UADY" vs "uady ". (BD-03)
- `tipo ∈ {universidad, institucion, empresa, independiente}` (sin acento, ver BD-04).

### `eventos`
- Raíz independiente (`evento_padre_id` nulo, `es_agrupador=false`), raíz agrupador (`es_agrupador=true`) o actividad (`evento_padre_id` no nulo).
- CHECK: `termina_en > inicia_en`, `aforo_maximo` nulo o `> 0`, `evento_padre_id <> id` (RN-03); una actividad no es agrupador (RN-01); `estado ∈ {borrador, publicado, cerrado, cancelado}`.
- Trigger `validar_jerarquia_evento` (RN-02, RN-07): padre agrupador y raíz, fechas dentro del padre; un padre con actividades no deja de ser agrupador (`TIENE_ACTIVIDADES`) ni encoge su rango.
- `tipo` con catálogo cerrado `semana_cultural, feria, congreso, conferencia, taller, concurso, baile, otro`. (BD-04) (cierra el vacío 1 de `07`).
- `organizacion_id` de una actividad = la de su padre (se fuerza por trigger y se propaga). (BD-05 / RN-09)
- `lugar` admite nulo: el evento nace de una solicitud que no pide lugar. Se exigirá al publicar en `cambiar_estado_evento`. `descripcion` es `NOT NULL DEFAULT ''`. (BD-06)
- `estado` no se cambiará con `UPDATE` directo: la migración de eventos concederá `UPDATE` por columnas **sin** `estado`; los cambios pasan por `cambiar_estado_evento` (RN-04, RN-06). (BD-07)
- `ON DELETE` del padre: `CASCADE` a sus actividades (solo se borran eventos `borrador` sin inscripciones, ver `02`).

### `solicitudes_evento`
- CHECK: `fecha_fin_estimada >= fecha_inicio_estimada`; `estado ∈ {pendiente, aprobada, rechazada}`.
- Coherencia de resolución (BD-08): `pendiente ⇔ revisado_en IS NULL`; `rechazada ⇒ observaciones` no vacías (RN-12); `evento_id` no nulo solo si `aprobada`. `evento_id` UK (1 solicitud → 0..1 evento).
- `tipo_evento` usa el mismo catálogo que `eventos.tipo`.

### `invitaciones`
- `codigo` UK `varchar(20)`; se generará con `generar_codigo_legible(10)` (alfabeto sin `I O 0 1`). (BD-09)
- `rol_otorgado ∈ {responsable_actividad, personal_apoyo}`: nunca `organizador_principal` (RN-21).
- `usos_maximos` nulo o `> 0`; `revocada ⇔ revocada_en IS NOT NULL`.
- Vencida/agotada no es un estado: se calcula con `expira_en` y `COUNT(membresias_evento WHERE invitacion_id)` (RN-22).

### `membresias_evento`
- UK `(evento_id, usuario_id, rol)` (RN-21). `invitacion_id ON DELETE SET NULL` (RN-23).
- Herencia raíz → actividades en las funciones de RLS, no copiando filas (RN-24).

### `credenciales`
- UK `perfil_id` (1:1, RN-40) y UK `codigo`.
- `codigo` = 32 bytes aleatorios en base64url sin relleno (43 caracteres) — más corto que hex, QR menos denso. (BD-10) (RN-41 pide ≥ 32 bytes).
- Regenerar (RN-42) reemplaza `codigo` en la misma fila: el código anterior deja de existir y escanearlo da `QR_INVALIDO` (C2 lo admite).

### `inscripciones`
- UK `(evento_id, perfil_id)` (RN-30); `cancelada ⇔ cancelada_en IS NOT NULL`. Reinscribirse reactiva la fila (D7).
- El aforo **no** se puede expresar como CHECK: lo valida `inscribirse` con `SELECT … FOR UPDATE` (RN-35).

### `asistencias`
- `sesion_id` → `sesiones` (nulo si el evento no tiene sesiones, D77). Índice único `(evento_id, perfil_id, coalesce(sesion_id, 0))` (RN-50 por sesión; `025` sustituyó a `asistencias_evento_perfil_uk`), índice único `(inscripcion_id, coalesce(sesion_id, 0))` donde hay inscripción (sustituyó a `asistencias_inscripcion_uk`), UK `id_cliente` (RN-57).

### `sesiones` (D77, `025`)
Día y horas de una sesión de un evento autónomo o una actividad: `id`, `evento_id` (cascada), `inicia_en`, `termina_en` (`> inicia_en`), `creado_en`. RLS activa sin políticas: nadie escribe ni lee la tabla directamente; se escribe con `guardar_sesiones` y se lee por la vista `sesiones_evento` (catálogo, miembros del evento y ADM). Un trigger (`eventos_validar_sesiones`) impide que el rango del evento deje fuera a una sesión.
- `excepcional ⇒ inscripcion_id IS NULL ∧ motivo_excepcion` no vacío (RN-56).
- ~~`inscrito ⇒ inscripcion_id IS NOT NULL`~~: `asistencias_inscrito_con_inscripcion_ck` se eliminó en `016` (D2, RN-37). Una `inscrito` sin inscripción solo nace en un evento de entrada libre; lo garantiza `registrar_asistencia`, única vía de alta.
- `metodo_registro ∈ {qr, manual}`, por defecto `qr` (`016`, D21).

### `plantillas`
- `tipo ∈ {gafete, constancia}`; `configuracion` debe ser objeto JSON (forma en RN-60a; la normaliza `normalizarConfiguracion`). CHECK `plantillas_archivo_ck`: `archivo_url = {evento_id}/{id}.png|jpg`. `activa` no tiene privilegio de UPDATE: solo cambia con `activar_plantilla`. La de `gafete` solo en un raíz (política INSERT, D59).
- Índice único parcial `(evento_id, tipo) WHERE activa` (RN-60).

### `constancias`
- UK `folio`, UK `(evento_id, perfil_id, concepto)` (RN-61, RN-63). `plantilla_id` opcional, `ON DELETE SET NULL`.
- `archivo_url` nulo hasta que se sube el PDF (secuencia §11).
- Folio `EVT-AAAA-XXXXXX` con `generar_codigo_legible(6)` (año de Mérida); CHECK `constancias_folio_ck`; reintento ante colisión dentro de `emitir_constancias`, que además bloquea la fila del evento (K3).

### `notificaciones`
- `tipo` con el catálogo de RN-71. `titulo` y `mensaje` no vacíos. `evento_id ON DELETE SET NULL`.

### Política de `ON DELETE` (BD-11)
| Referencia | Acción | Motivo |
|---|---|---|
| `perfiles.id → auth.users` | CASCADE | Borrar la cuenta borra el perfil y sus datos personales (D12) |
| `* .perfil_id / usuario_id / solicitante_id → perfiles` | CASCADE | Idem |
| `organizaciones.creado_por`, `eventos.creado_por`, `invitaciones.creada_por`, `asistencias.registrado_por`, `constancias.emitida_por` | NO ACTION | Impide borrar a quien gestionó eventos sin decidir antes qué hacer (D12) |
| `eventos.evento_padre_id`, `membresias/invitaciones/plantillas.evento_id` | CASCADE | Son parte del evento |
| `inscripciones/asistencias/constancias.evento_id` | NO ACTION | Protege el historial: un evento con inscripciones no se borra, se cancela |
| `membresias.invitacion_id`, `constancias.plantilla_id`, `notificaciones.evento_id`, `solicitudes.evento_id/revisado_por` | SET NULL | La referencia es informativa |

---

## 5. Índices

Además de los implícitos de PK/UK (`credenciales.codigo`, `asistencias(evento_id, perfil_id)`, `asistencias.id_cliente`, `inscripciones(evento_id, perfil_id)`…):

| Índice | Para |
|---|---|
| `eventos(evento_padre_id)`, `eventos(estado, inicia_en)`, `eventos(organizacion_id)` | Jerarquía, catálogo, P30 |
| `inscripciones(evento_id, estado)`, `inscripciones(perfil_id)` | Aforo (RN-32/33), P8/P9 |
| `asistencias(evento_id, tipo_registro)`, `asistencias(perfil_id)` | Capacidad excepcional (RN-55), reportes |
| `membresias_evento(usuario_id)`, `(evento_id, rol)`, `(invitacion_id)` parcial | RLS, conteo de usos (RN-22) |
| `solicitudes_evento(solicitante_id, creado_en desc)`, `(estado, creado_en desc)` | P13, P28 |
| `notificaciones(perfil_id, leida, creado_en desc)` | P4 |
| `invitaciones(evento_id)`, `constancias(perfil_id)` | P17, P11 |
| `plantillas(evento_id, tipo) WHERE activa` (único) | RN-60 |

---

## 6. Funciones y triggers

### Implementados
| Objeto | Tipo | Regla |
|---|---|---|
| `generar_codigo_credencial()` | función interna | RN-41 |
| `generar_codigo_legible(n)` | función interna | RN-22, RN-61 |
| `fijar_actualizado_en()` | trigger en `perfiles`, `eventos` | — |
| `crear_perfil_de_usuario()` | trigger `AFTER INSERT ON auth.users` | RF01 |
| `sincronizar_correo_perfil()` | trigger `AFTER UPDATE OF email ON auth.users` | RN-92 |
| `crear_credencial_de_perfil()` | trigger `AFTER INSERT ON perfiles` | RN-40 |
| `validar_jerarquia_evento()` | trigger `BEFORE INSERT/UPDATE ON eventos` | RN-01, 02, 07, 09 |
| `propagar_organizacion_evento()` | trigger `AFTER UPDATE OF organizacion_id` | RN-09 |
| `es_admin()` | auxiliar RLS | `02` regla 2 |
| `es_miembro(evento_id, roles[])` | auxiliar RLS, con herencia | `02` regla 1, RN-24 |
| `es_miembro_en_arbol(evento_id)` | auxiliar RLS: miembro del evento, de su raíz o de alguna actividad | RN-05 |

Las funciones internas tienen `EXECUTE` revocado para `anon`/`authenticated`.

Paso 8 (`016`): `regenerar_credencial`, `revocar_credencial`, `capacidad_actividad`, `buscar_inscritos`, `registrar_asistencia` (RPC); internas `evento_admite_acceso(evento_id)` (RN-53, RN-94), `capacidad_excepcional(evento_id, perfil_id?)` (RN-55 con RN-33; `null` = sin límite) y `permite_excepcional(evento_id)` (la del raíz, RN-54).

### Catálogo completo
Las 82 funciones (RPC, auxiliares de RLS, internas y de trigger), con sus argumentos, si son `SECURITY DEFINER` y quién las ejecuta, están en `16-diccionario-de-datos.md` §Funciones. Los contratos de las RPC (entradas, salidas, errores) están en `05`. Las **auxiliares de RLS** (`es_admin`, `es_miembro`, `es_miembro_en_arbol`, `es_evento_raiz`, `puede_gestionar_evento`, `esta_en_catalogo`, `tiene_inscripcion`, `evento_tiene_inscripciones`, `es_relacionado_organizacion`, `es_portada_gestionable`, `es_plantilla_gestionable`, `es_plantilla_legible`, `es_constancia_legible`, `es_ruta_avatar_propia`, `esta_suspendido_usuario`, `contar_inscritos`, `en_ventana_catalogo`) son ejecutables por `authenticated` porque las políticas corren con sus permisos; solo responden sobre el propio usuario (auditoría A-11).

Patrón para cada RPC:
```sql
create or replace function public.<nombre>(...)
returns ...
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'NO_AUTENTICADO';
  end if;
  -- validar rol con public.es_admin() / public.es_miembro(...)
  -- bloquear filas con SELECT ... FOR UPDATE cuando haya cupo o estado en juego
  -- escribir + notificar en la misma transacción (RN-70)
end;
$$;
revoke execute on function public.<nombre>(...) from public, anon;
grant execute on function public.<nombre>(...) to authenticated;   -- verificar_folio: también anon
```

---

## 7. Seguridad: privilegios y RLS

**`service_role` y los GRANT (2026-12-01).** `service_role` salta RLS pero **no** los GRANT. En local tiene todos los privilegios por la imagen de Supabase; en la nube no. Todo lo que la service_role toque debe concederse en una migración con el privilegio mínimo. Hoy solo la usa la Edge Function `generar_constancias`: `select, update` sobre `constancias` (migración `029`). Antes de dar por bueno un cambio que use service_role, compruébalo contra la nube: `has_table_privilege('service_role', 'public.<tabla>', 'update')`.

### Modelo (BD-12)
1. RLS activa en las 19 tablas (las 12 de `002`, las 6 nuevas `auditoria`, `revisiones_solicitud`, `limites_validacion`, `conflictos_asistencia`, `limites_intentos`, `errores_cliente`, y `sesiones`, D77).
2. `REVOKE ALL` a `anon` y `authenticated` sobre todas las tablas (Supabase concede todo por defecto). Cada migración concede solo lo que su funcionalidad necesita. Desde `023` los **privilegios por omisión** del esquema también están revocados: una tabla nueva nace sin privilegios (auditoría A-01, que encontró `conflictos_asistencia` con todo concedido). `020_privilegios` vigila el esquema completo.
3. Las columnas protegidas se cuidan con **privilegios de columna**, no con triggers: p. ej. `GRANT UPDATE (nombre_completo, telefono, avatar_url) ON perfiles`. Intentar cambiar `rol_plataforma` da `42501` (A3).
4. Tablas ⚙️ (`inscripciones`, `asistencias`, `constancias`, `notificaciones`, `membresias_evento`, `solicitudes_evento`, `credenciales`): nunca `INSERT`/`DELETE` para el cliente. Solo RPC `SECURITY DEFINER`.

### Políticas implementadas
| Tabla | Privilegio | Política |
|---|---|---|
| `perfiles` | SELECT; UPDATE (`nombre_completo`, `telefono`, `avatar_url`) | propio o ADM / propio |
| `credenciales` | SELECT | propia (ADM no ve códigos) |
| `notificaciones` | SELECT; UPDATE (`leida`) | propias |
| `eventos` | SELECT (authenticated) | `esta_en_catalogo(id)` ∨ ADM ∨ `es_miembro_en_arbol(id)` ∨ (`evento_padre_id` no nulo ∧ `es_miembro(evento_padre_id)`) ∨ `tiene_inscripcion(id)` (`011`, `012`) |
| `eventos_publicos` (vista) | SELECT (anon, authenticated) | filtra `publicado`, sin `creado_por` ni banderas internas |
| `auditoria` | SELECT | ADM ∨ `es_miembro(evento_id, ['organizador_principal'])` (`006`) |
| `solicitudes_evento` | SELECT | propias ∨ ADM; escritura solo RPC (`007`) |
| `revisiones_solicitud` | SELECT | de sus solicitudes ∨ ADM (`007`) |
| `organizaciones` | SELECT; UPDATE (`tipo`, `correo_contacto`, `sitio_web`) | ADM ∨ `es_relacionado_organizacion(id)` / creador ∨ ADM, no suspendido (`007`) |
| `organizaciones_disponibles` (vista) | SELECT (authenticated) | activas; solo `id`, `nombre`, `tipo` (D36) |

`eventos_publicos` corre con privilegios del dueño (`security_invoker = false`) a propósito: `anon` no tiene acceso a `eventos` ni a `organizaciones`, y la vista solo expone columnas públicas. El linter de Supabase la marcará como *security definer view*; es intencional. (BD-13)

### Políticas de las demás tablas
Todas implementadas (pasos 5–13). Detalle por tabla, con la condición de cada política, en `16-diccionario-de-datos.md`.

| Tabla | Resumen |
|---|---|
| `eventos` | ✅ `011`, `012`: INSERT de actividades (ORG del raíz) e INSERT/UPDATE por columnas, sin `estado` (BD-07); DELETE de `borrador` sin inscripciones. El RESP cambia la descripción solo por `editar_descripcion_actividad` (D67, `022`) |
| `membresias_evento` | ✅ `010` y `014`: SELECT propias, RESP/ORG del evento, ADM. Sin escritura directa: canje, designación y retiro por RPC |
| `invitaciones` | ✅ `014`: SELECT ORG del evento y ADM. Crear y revocar por RPC |
| `inscripciones` | ✅ `015`: SELECT propias y ADM; miembros del evento por la vista `inscritos_evento` (solo nombre, correo, estado — RN-90) |
| `asistencias` | ✅ `016`: SELECT propias, miembros del evento (`es_miembro`, hereda del raíz) y ADM. Sin escritura directa: solo `registrar_asistencia` y `sincronizar_asistencias` |
| `conflictos_asistencia` | ✅ `017`, `023`: SELECT de quien registró, ORG y ADM; resolución por RPC |
| `limites_validacion` | ✅ `016`: RLS activa sin políticas ni privilegios; solo la escribe `registrar_asistencia` |
| `limites_intentos` | ✅ `021`: igual; clave `folio:` + sha256 de la dirección; solo la escribe `verificar_folio` |
| `errores_cliente` | ✅ `021`: inserta `authenticated` (solo columnas de contenido), lee ADM |
| `plantillas` | ✅ `018`: CRUD del ORG (sin `activa`, que solo cambia `activar_plantilla`); ADM SELECT |
| `constancias` | ✅ `018`: SELECT propias, ORG/RESP del evento, ADM; alta solo por `emitir_constancias` |

---

## 8. Storage (BD-14)

| Bucket | Público | Ruta | Escribe | Lee |
|---|---|---|---|---|
| `avatares` | no | `{perfil_id}/avatar.{ext}` | dueño | dueño y miembros que lo ven en listas (URL firmada) |
| `portadas` | sí | `{evento_id}/portada.{ext}` | ORG del evento | cualquiera |
| `plantillas` | no (5 MB; PNG, JPG) | `{evento_id}/{plantilla_id}.{png,jpg}` | ORG del evento (`es_plantilla_gestionable`) | ORG, ADM y, si es la de gafete activa, quien tiene gafete de ese evento (`es_plantilla_legible`); la Edge Function con service_role |
| `constancias` | no (5 MB; PDF) | `{evento_id}/{folio}.pdf` | solo la Edge Function `generar_constancias` (service_role) | dueño con URL firmada de 60 s (K6), ORG/RESP del evento, ADM (`es_constancia_legible`) |

Las políticas de `storage.objects` se escriben en la migración de cada funcionalidad, usando `(storage.foldername(name))[1]` contra `es_miembro`/`auth.uid()`.

**`avatares` (✅ `009`):** límite de 1 MB y tipos `image/jpeg`, `image/png`, `image/webp`. El cliente reduce la foto a 512 px y siempre sube `{uid}/avatar.jpg` con `upsert` (acepta originales de hasta 10 MB porque los reduce). `perfiles.avatar_url` guarda la **ruta** dentro del bucket, no una URL, y un CHECK exige que apunte a la carpeta propia. La app la muestra con URL firmada de 1 h. La lectura por miembros (listas de inscritos) se agrega en el paso 7.

**`portadas` (✅ `011`):** público, 2 MB, `image/jpeg`, `image/png`, `image/webp` (límites elegidos al construir, como en `avatares`). `eventos.portada_url` guarda la ruta `{evento_id}/portada.{ext}` y un CHECK exige la carpeta del propio evento. Escribe el ORG si el evento no está cancelado ni suspendido (`es_portada_gestionable`).

**Políticas y funciones internas:** las políticas de `eventos` no llaman directo a `esta_suspendido_evento` (interna) ni consultan `eventos` (recursión): usan `puede_gestionar_evento` y `esta_en_catalogo` (SECURITY DEFINER, solo devuelven sí o no). En la vista `eventos_publicos` la suspensión se calcula en línea, porque una función dentro de una vista se ejecuta con los permisos de quien consulta.

**Pruebas con Storage:** Supabase bloquea el `DELETE` directo sobre `storage.objects` (trigger `storage.protect_delete`); la Storage API activa `storage.allow_delete_query` antes de borrar y luego aplica la RLS. Las pruebas pgTAP hacen lo mismo para probar la política.

---

## 9. Decisiones nuevas de este documento

| ID | Decisión | Estado |
|---|---|---|
| BD-01 | Dominios con `varchar + CHECK`, no `ENUM` | ✅ aprobada |
| BD-02 | `perfiles.correo` se sincroniza desde Auth y el cliente no lo edita (RN-92) | ✅ aprobada |
| BD-03 | Nombre de organización único sin distinguir mayúsculas | ✅ aprobada |
| BD-04 | Catálogo cerrado de `tipo` de evento y organización, en snake_case sin acentos | ✅ aprobada |
| BD-05 | La actividad hereda `organizacion_id` del padre (RN-09) | ✅ aprobada |
| BD-06 | `lugar` nulo en borrador; requerido al publicar. `descripcion` vacía por defecto | ✅ aprobada |
| BD-07 | `estado` del evento solo cambia por RPC (privilegio de columna) | ✅ aprobada |
| BD-08 | CHECKs de coherencia de resolución de solicitudes | ✅ aprobada |
| BD-09 | Código de invitación de 10 caracteres sin ambiguos | ✅ aprobada |
| BD-10 | Código de credencial base64url de 43 caracteres | ✅ aprobada |
| BD-11 | Política de `ON DELETE` (§4) | ✅ aprobada |
| BD-12 | Revocar todo y conceder por funcionalidad; columnas protegidas por privilegio | ✅ aprobada |
| BD-13 | Catálogo público como vista `eventos_publicos` | ✅ aprobada |
| BD-14 | Buckets y rutas de Storage | ✅ aprobada |
| — | Código de error nuevo `TIENE_ACTIVIDADES` (añadido a `05`) | ✅ aprobada |

## 10. Cambios de esquema decididos (historial; todos aplicados)

Nunca se edita una migración ya aplicada: cada cambio va en la migración del paso indicado en `13`.

| Decisión / regla | Cambio | Paso |
|---|---|---|
| D25 / RN-100…102 | ✅ `006`. Tabla `auditoria` (ver abajo), función interna `registrar_auditoria(accion, entidad, entidad_id, evento_id, detalle)` | 3 |
| D24 / RN-93…95 | En `organizaciones`, `eventos` y `perfiles`: `suspendido_en timestamptz`, `suspendido_por uuid → perfiles`, `motivo_suspension text`; CHECK `suspendido_en IS NULL ⇔ motivo_suspension IS NULL` y motivo no vacío. Función `esta_suspendido_evento(evento_id)` (el evento, su raíz o su organización: RN-94). ✅ `006` | 3 |
| D15 / RN-15 | ✅ `007`. Tabla `revisiones_solicitud` (ver abajo). CHECK de estado admite volver a `pendiente` | 4 |
| D37 / RF02 | ✅ `007`. `solicitudes_evento.justificacion text not null` (no vacía); filas previas toman la descripción | 4 |
| D17 / RN-05 | ✅ `011`. Redefinir vista `eventos_publicos`: `publicado`, o `cerrado` con `termina_en > now()`, sin suspendidos. Política SELECT de `eventos` para inscritos | 5 |
| D19 / RN-62 | ✅ `011`. `eventos.porcentaje_minimo_constancia smallint not null default 80 check (between 0 and 100)` | 5 |
| D28 / RN-17 | ✅ `011`. Ampliar `validar_jerarquia_evento()` con `AFORO_EXCEDE_PADRE` | 5 |
| D2 / RN-37 | ✅ `016`. Se elimina `asistencias_inscrito_con_inscripcion_ck`: `inscripcion_id` nulo en eventos sin inscripción (validado en `registrar_asistencia`) | 8 |
| D21 / RN-58 | ✅ `016`. `asistencias.metodo_registro varchar(10) not null default 'qr' check (in ('qr','manual'))` | 8 |
| D22 / RN-44 | ✅ `016`. `credenciales.motivo_revocacion text` | 8 |
| D27 / RN-103 | ✅ `016`. Tabla `limites_validacion(perfil_id, minuto timestamptz, conteo int, pk(perfil_id, minuto))`; la purga la hace cada llamada con las filas de más de un día del mismo escáner | 8 |
| D20 / RN-59 | ✅ `017`. Tabla `conflictos_asistencia` (ver abajo) | 9 |
| D29, RN-44 / RN-71 | Ampliar `notificaciones_tipo_ck` con `asistencias_en_revision` (✅ `017`) y `credencial_revocada` (✅ `016`) | 8 y 9 |
| RNF21 | ✅ `021`. Tabla `errores_cliente(id, creado_en, ruta, mensaje, version_app, navegador, origen)`; `origen` en (`app`, `sincronizacion`); `INSERT` de columnas para `authenticated` (la fecha la pone la BD), `SELECT` para ADM; sin datos personales | 13 |
| D9 | **No** se agrega `sobrecupo` (reemplazada por D20) | — |
| D3 | Sin tabla de gafetes | — |
| D12 | Se mantiene BD-11; al eliminar cuenta se borran perfil, credencial y foto | — |

### Tablas nuevas
**`auditoria`** — `id uuid pk`, `actor_id uuid → perfiles ON DELETE SET NULL`, `accion varchar(40) not null` (catálogo de RN-101 con CHECK), `entidad varchar(30) not null`, `entidad_id uuid`, `evento_id uuid → eventos ON DELETE SET NULL` (raíz o actividad, para RLS del ORG), `detalle jsonb not null default '{}'`, `creado_en timestamptz not null default now()`. Solo `SELECT` para `authenticated` (RLS de RN-102); sin `INSERT/UPDATE/DELETE` para nadie salvo las funciones `SECURITY DEFINER`. Índices `(evento_id, creado_en desc)`, `(creado_en desc)`, `(actor_id)`.

Implementado en `006`, con estos detalles:
- **Catálogo de `accion`** (RN-101): `solicitud_aprobada`, `solicitud_rechazada`, `solicitud_reenviada`, `evento_estado_cambiado` (incluye reabrir; `detalle` lleva `de` y `a`), `evento_configurado`, `suspension`, `reactivacion` (la `entidad` dice si es `organizacion`, `evento` o `usuario`), `invitacion_revocada`, `credencial_regenerada`, `credencial_revocada`, `colaborador_asignado`, `colaborador_retirado`, `entrada_excepcional`, `registro_manual`, `conflicto_resuelto` (`detalle`: aceptado o rechazado), `constancias_emitidas`. Para agregar una acción se necesita una migración nueva.
- **Inmutabilidad (U2):** además de no conceder privilegios, el trigger `proteger_auditoria` rechaza `UPDATE`, `DELETE` y `TRUNCATE` con `AUDITORIA_INMUTABLE`, también para el dueño y `service_role`. La única excepción son las acciones `ON DELETE SET NULL` de las FK (BD-11), que solo vacían `actor_id` o `evento_id`. `AUDITORIA_INMUTABLE` es interno: no está en `05` porque ningún cliente puede provocarlo.
- **Actor:** `registrar_auditoria` usa siempre `auth.uid()`; no recibe el actor como parámetro. Solo la ejecuta el dueño (las RPC `SECURITY DEFINER`).
- **Lectura (RN-102):** política `auditoria_select` = `es_admin()` o `es_miembro(evento_id, ['organizador_principal'])`, que hereda del raíz a sus actividades (RN-24). Ya queda lista para P32 (paso 12).

**Funciones de suspensión (`006`)** — `esta_suspendido_evento(evento_id)` (interna); `esta_suspendido_usuario()` (para políticas, `authenticated`); `exigir_usuario_activo()` (interna, devuelve `auth.uid()` o lanza `NO_AUTENTICADO` / `CUENTA_SUSPENDIDA`; **es la primera línea de toda RPC de escritura**). Las políticas `perfiles_update_propio` y `notificaciones_update_propias` rechazan al suspendido (02 regla 7).

**`revisiones_solicitud`** — `id uuid pk`, `solicitud_id uuid → solicitudes_evento ON DELETE CASCADE`, `numero smallint not null` (UK con `solicitud_id`), `datos jsonb not null` (lo que se había enviado), `observaciones text not null`, `revisado_por uuid → perfiles ON DELETE SET NULL`, `revisado_en timestamptz not null`.

**`conflictos_asistencia`** — `id uuid pk`, `id_cliente uuid not null unique`, `evento_id uuid → eventos`, `perfil_id uuid → perfiles ON DELETE CASCADE`, `registrado_por uuid → perfiles`, `tipo_registro`, `metodo_registro`, `motivo_excepcion text`, `escaneado_en timestamptz not null`, `recibido_en timestamptz not null default now()`, `motivo varchar(30) not null check (in ('YA_REGISTRADO','INSCRIPCION_CANCELADA','CREDENCIAL_REVOCADA','SIN_CAPACIDAD','EVENTO_NO_ACTIVO'))`, `estado varchar(10) not null default 'pendiente' check (in ('pendiente','aceptado','rechazado'))`, `resuelto_por uuid`, `resuelto_en timestamptz`, `nota text`, `asistencia_id uuid → asistencias ON DELETE SET NULL`. CHECK `pendiente ⇔ resuelto_en IS NULL`. Índice `(evento_id, estado)`. *(paso 9)* Se agregó `detalle text` (por ejemplo, «hora del dispositivo: …») para que el ORG entienda el motivo.

---

## 11. Plan de migraciones

Una migración por funcionalidad, en el orden de `10-guia-desarrollo.md`. Nombre: `supabase migration new <tema>` (genera `AAAAMMDDHHMMSS_<tema>.sql`).

| # | Migración | RPC / objetos | Pruebas |
|---|---|---|---|
| ✅ pasos 1 y 3 | utilidades, esquema, perfiles/credenciales, jerarquía, RLS base | §1 | A1–A3, E1, E2, E5 |
| ✅ 3 | `auditoria_suspensiones` (`006`) | tabla `auditoria`, `registrar_auditoria`, columnas de suspensión, `esta_suspendido_evento`, `exigir_usuario_activo`, RLS de lectura de `auditoria` | U1 y U3 base, U2 |
| ✅ 4 | `solicitudes` (`007`) | `crear_solicitud`, `reenviar_solicitud`, `resolver_solicitud`, `revisiones_solicitud`, RLS `organizaciones`/`solicitudes_evento`, vista `organizaciones_disponibles` | S1–S8 |
| ✅ 5 | `eventos_gestion` (`011`–`013`) | `cambiar_estado_evento`, `configurar_evento`, `porcentaje_minimo_constancia`, RN-17, vista `eventos_publicos` nueva, RLS escritura `eventos`, bucket `portadas` | E3–E10 |
| ✅ 6 | `equipo` (`014`) | `crear_/revocar_/canjear_invitacion`, `asignar_responsable`, `retirar_miembro`, `equipo_evento`, `invitaciones_evento`, RLS `membresias_evento`/`invitaciones`, tipo `responsable_designado` | I1–I7 |
| ✅ 7 | `inscripciones` (`015`) | `inscribirse`, `cancelar_inscripcion`, vista `inscritos_evento`, `eventos_publicos.inscritos` | N1–N11 |
| ✅ 8 | `asistencia` (`016`) | `regenerar_credencial`, `revocar_credencial`, `capacidad_actividad`, `buscar_inscritos`, `registrar_asistencia`, `metodo_registro`, D2, `limites_validacion`, `motivo_revocacion`, RLS `asistencias`, tipo `credencial_revocada` | C1–C17 |
| ✅ 9 | `offline_conflictos` (`017`) | `conflictos_asistencia` (+ `detalle`), RLS `conflictos_select`, vista `conflictos_evento`, `snapshot_actividad`, `sincronizar_asistencias`, `resolver_conflicto_asistencia`, `en_ventana_acceso`, tipo `asistencias_en_revision` | O1–O13 |
| ✅ 10 | `constancias` (`018`) | `activar_plantilla`, `destinatarios_constancia`, `emitir_constancias`, `datos_constancias`, `mis_constancias`, `gafetes_disponibles`, `verificar_folio`, RLS `plantillas`/`constancias`, buckets `plantillas` y `constancias`, Edge Function `generar_constancias` | K1–K8 |
| ✅ 11 | `reportes_notificaciones` (`019`) | `reporte_evento`, `marcar_notificacion_leida` | R1–R4 |
| ✅ 12 | `administracion` (`020`) | `suspender`, `reactivar`, vista `bitacora` (la RLS de `auditoria` ya está en `006`) | U1–U5 |

| ✅ 13 | `observabilidad` (`021`), `descripcion_actividad` (`022`, D67), `privilegios_indices` (`023`, auditoría) | `errores_cliente`, `limites_intentos`, `verificar_folio` con límite; `editar_descripcion_actividad`; privilegios mínimos e índices de FK | O-E1, O-E3, E11, `020` |
| ✅ 13 | `hallazgos_pruebas` (`024`, D72–D76) | `inscribirse` cierra al inicio; sin autorregistro en `registrar_asistencia` y `sincronizar_asistencias`; `YA_ES_ORGANIZADOR` en `canjear_invitacion` y `asignar_responsable`; nuevas `buscar_perfil_por_correo` y `reporte_asistencia_detalle`. Sin tablas ni columnas nuevas | `021_hallazgos`, N6, N12 |
| ✅ 13 | `sesiones_diarias` (`025`, D77) | tabla `sesiones` y vista `sesiones_evento`; `asistencias.sesion_id`; ventana, escaneo, sincronización, conflictos, precarga, constancias y reportes por sesión; `guardar_sesiones`; acción `sesiones_actualizadas` | `022_sesiones` |
| ✅ 13 | `guardar_sesiones_sin_delete_abierto` (`026`) | `guardar_sesiones` hacía `delete from pg_temp.ses_nuevas;` sin `WHERE`: PostgREST (`pg_safeupdate`) lo rechazaba y no se podían guardar sesiones desde la app. Ahora lleva `where true`. Sin tablas ni columnas nuevas | `023_sin_dml_sin_where`, `e2e/sesiones.spec.ts` |
| ✅ 13 | `sesiones_publicas` (`027`) | vista `sesiones_publicas` (sesiones de eventos del catálogo, sin `es_miembro`): `sesiones_evento` fallaba para `anon` con «permission denied for function es_miembro» (Postgres comprueba EXECUTE con quien consulta, no con el dueño de la vista) y el catálogo no mostraba los días de las sesiones a visitantes | `024_sesiones_publicas`, `e2e/catalogo.spec.ts` |
| ✅ 13 | `fallos_nuevos` (`028`, D78) | `notificaciones_tipo_ck` + `colaborador_retirado`; `retirar_miembro` avisa al retirado; `canjear_invitacion` rechaza traslapes con `COLABORACION_TRASLAPADA`; nueva `buscar_perfil_por_nombre`. Sin tablas ni columnas nuevas | `025_fallos_nuevos` |

El paso 3 (`auditoria_suspensiones`) va antes del 4 porque todas las RPC siguientes escriben en `auditoria` y validan suspensiones. El detalle por paso está en `13`.

## 12. Flujo de trabajo local

```bash
npm run db:start              # levanta Supabase local (Docker)
npm run db:reset              # aplica migraciones + seed.sql desde cero
npm run db:test               # pgTAP en supabase/tests/database/
npm run db:types              # regenera src/lib/database.types.ts
npm run db:docs               # regenera docs/16-diccionario-de-datos.md (tras db:reset)
npm run db:new -- <tema>      # crea una migración vacía
```

Reglas: nunca editar el esquema desde Studio sin migración; nunca editar una migración ya compartida; correr `db:reset` + `db:test` antes de cada PR; si hubo migración, también `db:types` y `db:docs`.
