# 16 · Diccionario de datos

> **Generado** por `scripts/documentar-bd.mjs` (`npm run db:docs`) desde la base local el 2026-12-01. No se edita a mano: tras una migración, `npm run db:reset && npm run db:docs`. El diseño y sus razones están en `11-base-de-datos.md`; los contratos de las RPC, en `05-contratos-rpc.md`.

**Resumen:** 19 tablas y 7 vistas en `public`, 44 llaves foráneas, 77 índices, 27 políticas RLS, 9 triggers y 82 funciones; 4 buckets de Storage con 13 políticas.

## Contenido
1. [Diagrama entidad-relación](#diagrama-entidad-relación)
2. [Tablas](#tablas)
3. [Vistas](#vistas)
4. [Funciones](#funciones)
5. [Storage](#storage)

## Diagrama entidad-relación
Cardinalidad desde la llave foránea: `||` obligatoria, `|o` opcional (columna que admite nulo); `o|` a lo más una fila (la columna es única), `o{` muchas. Las vistas no aparecen.

```mermaid
erDiagram
  credenciales ||--o{ asistencias : "credencial_id"
  eventos ||--o{ asistencias : "evento_id"
  inscripciones |o--o{ asistencias : "inscripcion_id"
  perfiles ||--o{ asistencias : "perfil_id"
  perfiles ||--o{ asistencias : "registrado_por"
  sesiones |o--o{ asistencias : "sesion_id"
  perfiles |o--o{ auditoria : "actor_id"
  eventos |o--o{ auditoria : "evento_id"
  asistencias |o--o{ conflictos_asistencia : "asistencia_id"
  eventos ||--o{ conflictos_asistencia : "evento_id"
  perfiles ||--o{ conflictos_asistencia : "perfil_id"
  perfiles |o--o{ conflictos_asistencia : "registrado_por"
  perfiles |o--o{ conflictos_asistencia : "resuelto_por"
  perfiles ||--o{ constancias : "emitida_por"
  eventos ||--o{ constancias : "evento_id"
  perfiles ||--o{ constancias : "perfil_id"
  plantillas |o--o{ constancias : "plantilla_id"
  perfiles ||--o| credenciales : "perfil_id"
  perfiles ||--o{ eventos : "creado_por"
  eventos |o--o{ eventos : "evento_padre_id"
  organizaciones ||--o{ eventos : "organizacion_id"
  perfiles |o--o{ eventos : "suspendido_por"
  eventos ||--o{ inscripciones : "evento_id"
  perfiles ||--o{ inscripciones : "perfil_id"
  perfiles ||--o{ invitaciones : "creada_por"
  eventos ||--o{ invitaciones : "evento_id"
  perfiles ||--o{ limites_validacion : "perfil_id"
  eventos ||--o{ membresias_evento : "evento_id"
  invitaciones |o--o{ membresias_evento : "invitacion_id"
  perfiles ||--o{ membresias_evento : "usuario_id"
  eventos |o--o{ notificaciones : "evento_id"
  perfiles ||--o{ notificaciones : "perfil_id"
  perfiles ||--o{ organizaciones : "creado_por"
  perfiles |o--o{ organizaciones : "suspendido_por"
  auth_users ||--o| perfiles : "id"
  perfiles |o--o{ perfiles : "suspendido_por"
  eventos ||--o{ plantillas : "evento_id"
  perfiles |o--o{ revisiones_solicitud : "revisado_por"
  solicitudes_evento ||--o{ revisiones_solicitud : "solicitud_id"
  eventos ||--o{ sesiones : "evento_id"
  eventos |o--o| solicitudes_evento : "evento_id"
  organizaciones ||--o{ solicitudes_evento : "organizacion_id"
  perfiles |o--o{ solicitudes_evento : "revisado_por"
  perfiles ||--o{ solicitudes_evento : "solicitante_id"
  asistencias {
    uuid id PK
    uuid evento_id FK
    uuid perfil_id FK
    uuid credencial_id FK
    uuid inscripcion_id FK
    uuid registrado_por FK
    varchar tipo_registro
    text motivo_excepcion
    timestamptz escaneado_en
    timestamptz sincronizado_en
    varchar origen
    uuid id_cliente
    varchar metodo_registro
    uuid sesion_id FK
  }
  auditoria {
    uuid id PK
    uuid actor_id FK
    varchar accion
    varchar entidad
    uuid entidad_id
    uuid evento_id FK
    jsonb detalle
    timestamptz creado_en
  }
  conflictos_asistencia {
    uuid id PK
    uuid id_cliente
    uuid evento_id FK
    uuid perfil_id FK
    uuid registrado_por FK
    varchar tipo_registro
    varchar metodo_registro
    text motivo_excepcion
    timestamptz escaneado_en
    timestamptz recibido_en
    varchar motivo
    text detalle
    varchar estado
    uuid resuelto_por FK
    timestamptz resuelto_en
    text nota
    uuid asistencia_id FK
  }
  constancias {
    uuid id PK
    uuid evento_id FK
    uuid perfil_id FK
    uuid plantilla_id FK
    uuid emitida_por FK
    varchar concepto
    varchar folio
    text archivo_url
    timestamptz emitida_en
  }
  credenciales {
    uuid id PK
    uuid perfil_id FK
    varchar codigo
    varchar estado
    timestamptz emitida_en
    timestamptz revocada_en
    text motivo_revocacion
  }
  errores_cliente {
    uuid id PK
    timestamptz creado_en
    varchar ruta
    varchar mensaje
    varchar version_app
    varchar navegador
    varchar origen
  }
  eventos {
    uuid id PK
    uuid organizacion_id FK
    uuid evento_padre_id FK
    uuid creado_por FK
    varchar tipo
    varchar nombre
    text descripcion
    varchar lugar
    timestamptz inicia_en
    timestamptz termina_en
    boolean es_agrupador
    integer aforo_maximo
    boolean requiere_inscripcion
    boolean permite_entrada_excepcional
    varchar estado
    text portada_url
    timestamptz creado_en
    timestamptz actualizado_en
    timestamptz suspendido_en
    uuid suspendido_por FK
    text motivo_suspension
    smallint porcentaje_minimo_constancia
  }
  inscripciones {
    uuid id PK
    uuid evento_id FK
    uuid perfil_id FK
    varchar estado
    timestamptz inscrita_en
    timestamptz cancelada_en
  }
  invitaciones {
    uuid id PK
    uuid evento_id FK
    uuid creada_por FK
    varchar codigo
    varchar rol_otorgado
    varchar estado
    integer usos_maximos
    timestamptz expira_en
    timestamptz creado_en
    timestamptz revocada_en
  }
  limites_intentos {
    text clave PK
    timestamptz minuto PK
    integer conteo
  }
  limites_validacion {
    uuid perfil_id PK
    timestamptz minuto PK
    integer conteo
  }
  membresias_evento {
    uuid id PK
    uuid evento_id FK
    uuid usuario_id FK
    varchar rol
    uuid invitacion_id FK
    timestamptz creado_en
  }
  notificaciones {
    uuid id PK
    uuid perfil_id FK
    uuid evento_id FK
    varchar tipo
    varchar titulo
    text mensaje
    boolean leida
    timestamptz creado_en
  }
  organizaciones {
    uuid id PK
    varchar nombre
    varchar tipo
    varchar correo_contacto
    text sitio_web
    uuid creado_por FK
    timestamptz creado_en
    timestamptz suspendido_en
    uuid suspendido_por FK
    text motivo_suspension
  }
  perfiles {
    uuid id PK
    varchar nombre_completo
    varchar correo
    varchar telefono
    varchar rol_plataforma
    text avatar_url
    timestamptz creado_en
    timestamptz actualizado_en
    timestamptz suspendido_en
    uuid suspendido_por FK
    text motivo_suspension
  }
  plantillas {
    uuid id PK
    uuid evento_id FK
    varchar tipo
    varchar nombre
    text archivo_url
    jsonb configuracion
    boolean activa
    timestamptz creado_en
  }
  revisiones_solicitud {
    uuid id PK
    uuid solicitud_id FK
    smallint numero
    jsonb datos
    text observaciones
    uuid revisado_por FK
    timestamptz revisado_en
  }
  sesiones {
    uuid id PK
    uuid evento_id FK
    timestamptz inicia_en
    timestamptz termina_en
    timestamptz creado_en
  }
  solicitudes_evento {
    uuid id PK
    uuid solicitante_id FK
    uuid organizacion_id FK
    varchar nombre_evento
    varchar tipo_evento
    text descripcion
    date fecha_inicio_estimada
    date fecha_fin_estimada
    varchar estado
    uuid revisado_por FK
    timestamptz revisado_en
    text observaciones
    uuid evento_id FK
    timestamptz creado_en
    text justificacion
  }
```

## Tablas

### `asistencias`

Acceso registrado por QR o a mano (RN-50…58). Única por persona y evento.

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (NO ACTION) |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE) |
| `credencial_id` | uuid | no |  | → `credenciales` (CASCADE) |
| `inscripcion_id` | uuid | sí |  | → `inscripciones` (NO ACTION) |
| `registrado_por` | uuid | no |  | → `perfiles` (NO ACTION) |
| `tipo_registro` | character varying(12) | no |  |  |
| `motivo_excepcion` | text | sí |  |  |
| `escaneado_en` | timestamp with time zone | no |  |  |
| `sincronizado_en` | timestamp with time zone | no | `now()` |  |
| `origen` | character varying(12) | no |  |  |
| `id_cliente` | uuid | no |  | única |
| `metodo_registro` | character varying(10) | no | `'qr'::character varying` |  |
| `sesion_id` | uuid | sí |  | → `sesiones` (NO ACTION) |

**Restricciones CHECK:**
- `asistencias_excepcional_ck`: `((((tipo_registro)::text <> 'excepcional'::text) OR ((inscripcion_id IS NULL) AND (length(btrim(COALESCE(motivo_excepcion, ''::text))) > 0))))`
- `asistencias_metodo_ck`: `(((metodo_registro)::text = ANY ((ARRAY['qr'::character varying, 'manual'::character varying])::text[])))`
- `asistencias_origen_ck`: `(((origen)::text = ANY ((ARRAY['en_linea'::character varying, 'sin_conexion'::character varying])::text[])))`
- `asistencias_tipo_ck`: `(((tipo_registro)::text = ANY ((ARRAY['inscrito'::character varying, 'excepcional'::character varying])::text[])))`

**Índices:** `asistencias_credencial_idx` (credencial_id) · `asistencias_evento_tipo_idx` (evento_id, tipo_registro) · `asistencias_inscripcion_sesion_uk` (inscripcion_id, COALESCE(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE (inscripcion_id IS NOT NULL, parcial, único) · `asistencias_perfil_idx` (perfil_id) · `asistencias_registrado_por_idx` (registrado_por) · `asistencias_sesion_idx` (sesion_id) WHERE (sesion_id IS NOT NULL, parcial) · `asistencias_sesion_uk` (evento_id, perfil_id, COALESCE(sesion_id, '00000000-0000-0000-0000-000000000000'::uuid), único)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `asistencias_select` | SELECT | authenticated | `USING ((perfil_id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin) OR es_miembro(evento_id))` |

### `auditoria`

Bitácora inmutable de acciones sensibles (RN-100…102).

> Comentario en la BD: Bitácora de solo inserción (RN-100). La escriben las RPC con registrar_auditoria en la misma transacción.

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `actor_id` | uuid | sí |  | → `perfiles` (SET NULL) |
| `accion` | character varying(40) | no |  |  |
| `entidad` | character varying(30) | no |  |  |
| `entidad_id` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  | → `eventos` (SET NULL) |
| `detalle` | jsonb | no | `'{}'::jsonb` |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `auditoria_accion_ck`: `(((accion)::text = ANY ((ARRAY['solicitud_aprobada'::character varying, 'solicitud_rechazada'::character varying, 'solicitud_reenviada'::character varying, 'evento_estado_cambiado'::character varying, 'evento_configurado'::character varying, 'suspension'::character varying, 'reactivacion'::characte…`
- `auditoria_detalle_objeto_ck`: `((jsonb_typeof(detalle) = 'object'::text))`
- `auditoria_entidad_ck`: `((length(btrim((entidad)::text)) > 0))`

**Índices:** `auditoria_actor_idx` (actor_id) · `auditoria_creado_idx` (creado_en DESC) · `auditoria_evento_creado_idx` (evento_id, creado_en DESC)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `auditoria_select` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR ((evento_id IS NOT NULL) AND es_miembro(evento_id, ARRAY['organizador_principal'::text])))` |

**Triggers:** `auditoria_inmutable` → `proteger_auditoria` (BEFORE DELETE OR UPDATE FOR EACH ROW) · `auditoria_sin_truncate` → `proteger_auditoria` (BEFORE TRUNCATE FOR EACH STATEMENT)

### `conflictos_asistencia`

Registro sin conexión que el servidor no pudo aceptar; lo resuelve el ORG (RN-59, D20).

> Comentario en la BD: Asistencias sin conexión que el servidor no pudo aceptar al sincronizar (RN-59, D20). Las resuelve el ORG.

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `id_cliente` | uuid | no |  | única |
| `evento_id` | uuid | no |  | → `eventos` (NO ACTION) |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE) |
| `registrado_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `tipo_registro` | character varying(12) | no |  |  |
| `metodo_registro` | character varying(10) | no | `'qr'::character varying` |  |
| `motivo_excepcion` | text | sí |  |  |
| `escaneado_en` | timestamp with time zone | no |  |  |
| `recibido_en` | timestamp with time zone | no | `now()` |  |
| `motivo` | character varying(30) | no |  |  |
| `detalle` | text | sí |  |  |
| `estado` | character varying(10) | no | `'pendiente'::character varying` |  |
| `resuelto_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `resuelto_en` | timestamp with time zone | sí |  |  |
| `nota` | text | sí |  |  |
| `asistencia_id` | uuid | sí |  | → `asistencias` (SET NULL) |

**Restricciones CHECK:**
- `conflictos_estado_ck`: `(((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'aceptado'::character varying, 'rechazado'::character varying])::text[])))`
- `conflictos_metodo_ck`: `(((metodo_registro)::text = ANY ((ARRAY['qr'::character varying, 'manual'::character varying])::text[])))`
- `conflictos_motivo_ck`: `(((motivo)::text = ANY ((ARRAY['YA_REGISTRADO'::character varying, 'INSCRIPCION_CANCELADA'::character varying, 'CREDENCIAL_REVOCADA'::character varying, 'SIN_CAPACIDAD'::character varying, 'EVENTO_NO_ACTIVO'::character varying])::text[])))`
- `conflictos_resuelto_ck`: `((((estado)::text = 'pendiente'::text) = (resuelto_en IS NULL)))`
- `conflictos_tipo_ck`: `(((tipo_registro)::text = ANY ((ARRAY['inscrito'::character varying, 'excepcional'::character varying])::text[])))`

**Índices:** `conflictos_asistencia_asistencia_idx` (asistencia_id) · `conflictos_asistencia_perfil_idx` (perfil_id) · `conflictos_asistencia_registrado_por_idx` (registrado_por) · `conflictos_asistencia_resuelto_por_idx` (resuelto_por) · `conflictos_evento_estado_idx` (evento_id, estado)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `conflictos_select` | SELECT | authenticated | `USING ((registrado_por = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin) OR es_miembro(evento_id, ARRAY['organizador_principal'::text]))` |

### `constancias`

Constancia emitida con folio verificable (RN-61…65).

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (NO ACTION); única con perfil_id, concepto |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE); única con evento_id, concepto |
| `plantilla_id` | uuid | sí |  | → `plantillas` (SET NULL) |
| `emitida_por` | uuid | no |  | → `perfiles` (NO ACTION) |
| `concepto` | character varying(15) | no |  | única con evento_id, perfil_id |
| `folio` | character varying(30) | no |  | única |
| `archivo_url` | text | sí |  |  |
| `emitida_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `constancias_concepto_ck`: `(((concepto)::text = ANY ((ARRAY['participante'::character varying, 'responsable'::character varying])::text[])))`
- `constancias_folio_ck`: `(((folio)::text ~ '^EVT-[0-9]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$'::text))`

**Índices:** `constancias_emitida_por_idx` (emitida_por) · `constancias_evento_idx` (evento_id) · `constancias_perfil_idx` (perfil_id) · `constancias_plantilla_idx` (plantilla_id)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `constancias_select` | SELECT | authenticated | `USING ((perfil_id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin) OR es_miembro(evento_id, ARRAY['organizador_principal'::text, 'responsable_actividad'::text]))` |

### `credenciales`

Código aleatorio del QR personal (RN-40…44). Una vigente por persona.

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE); única |
| `codigo` | character varying(64) | no |  | única |
| `estado` | character varying(10) | no | `'activa'::character varying` |  |
| `emitida_en` | timestamp with time zone | no | `now()` |  |
| `revocada_en` | timestamp with time zone | sí |  |  |
| `motivo_revocacion` | text | sí |  |  |

**Restricciones CHECK:**
- `credenciales_estado_ck`: `(((estado)::text = ANY ((ARRAY['activa'::character varying, 'revocada'::character varying])::text[])))`
- `credenciales_revocada_ck`: `((((estado)::text <> 'revocada'::text) OR (revocada_en IS NOT NULL)))`

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `credenciales_select_propia` | SELECT | authenticated | `USING (perfil_id = ( SELECT auth.uid() AS uid))` |

### `errores_cliente`

Errores de la app enviados por el navegador, sin datos personales (RNF21).

> Comentario en la BD: Errores del cliente (RNF21). Sin datos personales; los lee el ADM o el panel de Supabase.

RLS activa, 2 política(s) · `anon`: nada · `authenticated`: SELECT · INSERT solo de `ruta`, `mensaje`, `version_app`, `navegador`, `origen`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `ruta` | character varying(200) | no |  |  |
| `mensaje` | character varying(1000) | no |  |  |
| `version_app` | character varying(40) | no |  |  |
| `navegador` | character varying(200) | no |  |  |
| `origen` | character varying(20) | no | `'app'::character varying` |  |

**Restricciones CHECK:**
- `errores_cliente_mensaje_ck`: `((length(btrim((mensaje)::text)) > 0))`
- `errores_cliente_origen_ck`: `(((origen)::text = ANY ((ARRAY['app'::character varying, 'sincronizacion'::character varying])::text[])))`

**Índices:** `errores_cliente_creado_idx` (creado_en DESC)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `errores_cliente_insert` | INSERT | authenticated | `CHECK true` |
| `errores_cliente_select_admin` | SELECT | authenticated | `USING ( SELECT es_admin() AS es_admin)` |

### `eventos`

Evento principal (raíz) o actividad (hija, un solo nivel: RN-01). Estado, aforo, ventana de inscripción.

RLS activa, 4 política(s) · `anon`: nada · `authenticated`: DELETE, SELECT · INSERT solo de `id`, `evento_padre_id`, `tipo`, `nombre`, `descripcion`, `lugar`, `inicia_en`, `termina_en`, `aforo_maximo`, `requiere_inscripcion` · UPDATE solo de `tipo`, `nombre`, `descripcion`, `lugar`, `inicia_en`, `termina_en`, `es_agrupador`, `aforo_maximo`, `requiere_inscripcion`, `portada_url`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `organizacion_id` | uuid | no |  | → `organizaciones` (NO ACTION) |
| `evento_padre_id` | uuid | sí |  | → `eventos` (CASCADE) |
| `creado_por` | uuid | no | `auth.uid()` | → `perfiles` (NO ACTION) |
| `tipo` | character varying(30) | no |  |  |
| `nombre` | character varying(150) | no |  |  |
| `descripcion` | text | no | `''::text` |  |
| `lugar` | character varying(200) | sí |  | Nulo permitido en borrador: el evento nace de una solicitud sin lugar (BD-06). Publicar lo exige (RN-18, DATOS_INCOMPLETOS). |
| `inicia_en` | timestamp with time zone | no |  |  |
| `termina_en` | timestamp with time zone | no |  |  |
| `es_agrupador` | boolean | no | `false` |  |
| `aforo_maximo` | integer | sí |  |  |
| `requiere_inscripcion` | boolean | no | `true` |  |
| `permite_entrada_excepcional` | boolean | no | `false` |  |
| `estado` | character varying(15) | no | `'borrador'::character varying` |  |
| `portada_url` | text | sí |  |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `actualizado_en` | timestamp with time zone | no | `now()` |  |
| `suspendido_en` | timestamp with time zone | sí |  |  |
| `suspendido_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `motivo_suspension` | text | sí |  |  |
| `porcentaje_minimo_constancia` | smallint | no | `80` |  |

**Restricciones CHECK:**
- `eventos_actividad_no_agrupador_ck`: `(((evento_padre_id IS NULL) OR (NOT es_agrupador)))`
- `eventos_aforo_ck`: `(((aforo_maximo IS NULL) OR (aforo_maximo > 0)))`
- `eventos_estado_ck`: `(((estado)::text = ANY ((ARRAY['borrador'::character varying, 'publicado'::character varying, 'cerrado'::character varying, 'cancelado'::character varying])::text[])))`
- `eventos_fechas_ck`: `((termina_en > inicia_en))`
- `eventos_no_autopadre_ck`: `(((evento_padre_id IS NULL) OR (evento_padre_id <> id)))`
- `eventos_nombre_ck`: `((length(btrim((nombre)::text)) > 0))`
- `eventos_porcentaje_ck`: `(((porcentaje_minimo_constancia >= 0) AND (porcentaje_minimo_constancia <= 100)))`
- `eventos_portada_ck`: `(((portada_url IS NULL) OR (portada_url ~ (('^'::text || (id)::text) || '/portada\.(jpg|png|webp)$'::text))))`
- `eventos_suspension_ck`: `((((suspendido_en IS NULL) = (motivo_suspension IS NULL)) AND ((motivo_suspension IS NULL) OR (length(btrim(motivo_suspension)) > 0))))`
- `eventos_tipo_ck`: `(((tipo)::text = ANY ((ARRAY['semana_cultural'::character varying, 'feria'::character varying, 'congreso'::character varying, 'conferencia'::character varying, 'taller'::character varying, 'concurso'::character varying, 'baile'::character varying, 'otro'::character varying])::text[])))`

**Índices:** `eventos_creado_por_idx` (creado_por) · `eventos_estado_inicio_idx` (estado, inicia_en) · `eventos_organizacion_idx` (organizacion_id) · `eventos_padre_idx` (evento_padre_id) · `eventos_suspendido_por_idx` (suspendido_por)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `eventos_delete_actividad` | DELETE | authenticated | `USING ((evento_padre_id IS NOT NULL) AND ((estado)::text = 'borrador'::text) AND puede_gestionar_evento(id) AND (NOT evento_tiene_inscripciones(id)))` |
| `eventos_insert_actividad` | INSERT | authenticated | `CHECK ((evento_padre_id IS NOT NULL) AND (creado_por = ( SELECT auth.uid() AS uid)) AND ((estado)::text = 'borrador'::text) AND puede_gestionar_evento(evento_padre_id))` |
| `eventos_select` | SELECT | authenticated | `USING (esta_en_catalogo(id) OR ( SELECT es_admin() AS es_admin) OR es_miembro_en_arbol(id) OR ((evento_padre_id IS NOT NULL) AND es_miembro(evento_padre_id)) OR tiene_inscripcion(id))` |
| `eventos_update_org` | UPDATE | authenticated | `USING puede_gestionar_evento(id) · CHECK puede_gestionar_evento(id)` |

**Triggers:** `eventos_actualizado_en` → `fijar_actualizado_en` (BEFORE UPDATE FOR EACH ROW) · `eventos_notificar_modificado` → `notificar_evento_modificado` (AFTER UPDATE OF inicia_en, termina_en, lugar FOR EACH ROW WHEN ((((new.estado)::text = ANY ((ARRAY['publicado'::character varying, 'cerrado'::character varying])::text[])) AND ((old.inicia_en IS DISTINCT FROM new.inicia_en) OR (old.termina_en IS DISTINCT FROM new.termina_en) OR ((old.lugar)::text IS DISTINCT FROM (new.lugar)::text))))) · `eventos_propagar_organizacion` → `propagar_organizacion_evento` (AFTER UPDATE OF organizacion_id FOR EACH ROW WHEN ((old.organizacion_id IS DISTINCT FROM new.organizacion_id))) · `eventos_validar_jerarquia` → `validar_jerarquia_evento` (BEFORE INSERT OR UPDATE OF evento_padre_id, es_agrupador, inicia_en, termina_en, organizacion_id, aforo_maximo FOR EACH ROW) · `eventos_validar_sesiones` → `validar_rango_sesiones` (BEFORE UPDATE OF inicia_en, termina_en FOR EACH ROW WHEN (((old.inicia_en IS DISTINCT FROM new.inicia_en) OR (old.termina_en IS DISTINCT FROM new.termina_en))))

### `inscripciones`

Reserva de lugar en un evento o actividad (RN-30…38). Nunca es asistencia.

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (NO ACTION); única con perfil_id |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE); única con evento_id |
| `estado` | character varying(12) | no | `'confirmada'::character varying` |  |
| `inscrita_en` | timestamp with time zone | no | `now()` |  |
| `cancelada_en` | timestamp with time zone | sí |  |  |

**Restricciones CHECK:**
- `inscripciones_cancelada_ck`: `((((estado)::text = 'cancelada'::text) = (cancelada_en IS NOT NULL)))`
- `inscripciones_estado_ck`: `(((estado)::text = ANY ((ARRAY['confirmada'::character varying, 'cancelada'::character varying])::text[])))`

**Índices:** `inscripciones_evento_estado_idx` (evento_id, estado) · `inscripciones_perfil_idx` (perfil_id)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `inscripciones_select` | SELECT | authenticated | `USING ((perfil_id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin))` |

### `invitaciones`

Código para unirse al equipo de un evento (RN-20…23).

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (CASCADE) |
| `creada_por` | uuid | no |  | → `perfiles` (NO ACTION) |
| `codigo` | character varying(20) | no |  | única |
| `rol_otorgado` | character varying(25) | no |  |  |
| `estado` | character varying(10) | no | `'activa'::character varying` |  |
| `usos_maximos` | integer | sí |  |  |
| `expira_en` | timestamp with time zone | sí |  |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `revocada_en` | timestamp with time zone | sí |  |  |

**Restricciones CHECK:**
- `invitaciones_estado_ck`: `(((estado)::text = ANY ((ARRAY['activa'::character varying, 'revocada'::character varying])::text[])))`
- `invitaciones_revocada_ck`: `((((estado)::text = 'revocada'::text) = (revocada_en IS NOT NULL)))`
- `invitaciones_rol_ck`: `(((rol_otorgado)::text = ANY ((ARRAY['responsable_actividad'::character varying, 'personal_apoyo'::character varying])::text[])))`
- `invitaciones_usos_ck`: `(((usos_maximos IS NULL) OR (usos_maximos > 0)))`

**Índices:** `invitaciones_creada_por_idx` (creada_por) · `invitaciones_evento_idx` (evento_id)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `invitaciones_select` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR es_miembro(evento_id, ARRAY['organizador_principal'::text]))` |

### `limites_intentos`

Contador por minuto de `verificar_folio` por dirección (RN-65, RN-103).

RLS activa, 0 política(s) · `anon`: nada · `authenticated`: nada.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `clave` | text | no |  | PK |
| `minuto` | timestamp with time zone | no |  | PK |
| `conteo` | integer | no | `1` |  |

### `limites_validacion`

Contador por minuto de `registrar_asistencia` por escáner (RN-103).

RLS activa, 0 política(s) · `anon`: nada · `authenticated`: nada.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `perfil_id` | uuid | no |  | PK; → `perfiles` (CASCADE) |
| `minuto` | timestamp with time zone | no |  | PK |
| `conteo` | integer | no | `1` |  |

### `membresias_evento`

Rol de una persona en un evento: ORG, RESP o STAFF (RN-24).

RLS activa, 2 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (CASCADE); única con usuario_id, rol |
| `usuario_id` | uuid | no |  | → `perfiles` (CASCADE); única con evento_id, rol |
| `rol` | character varying(25) | no |  | única con evento_id, usuario_id |
| `invitacion_id` | uuid | sí |  | → `invitaciones` (SET NULL) |
| `creado_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `membresias_rol_ck`: `(((rol)::text = ANY ((ARRAY['organizador_principal'::character varying, 'responsable_actividad'::character varying, 'personal_apoyo'::character varying])::text[])))`

**Índices:** `membresias_evento_rol_idx` (evento_id, rol) · `membresias_invitacion_idx` (invitacion_id) WHERE (invitacion_id IS NOT NULL, parcial) · `membresias_usuario_idx` (usuario_id)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `membresias_select_equipo` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR es_miembro(evento_id, ARRAY['organizador_principal'::text, 'responsable_actividad'::text]))` |
| `membresias_select_propias` | SELECT | authenticated | `USING (usuario_id = ( SELECT auth.uid() AS uid))` |

### `notificaciones`

Aviso dentro de la app (RN-70…72). Sin correo ni push.

RLS activa, 2 política(s) · `anon`: nada · `authenticated`: SELECT · UPDATE solo de `leida`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `perfil_id` | uuid | no |  | → `perfiles` (CASCADE) |
| `evento_id` | uuid | sí |  | → `eventos` (SET NULL) |
| `tipo` | character varying(30) | no |  |  |
| `titulo` | character varying(150) | no |  |  |
| `mensaje` | text | no |  |  |
| `leida` | boolean | no | `false` |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `notificaciones_mensaje_ck`: `((length(btrim(mensaje)) > 0))`
- `notificaciones_tipo_ck`: `(((tipo)::text = ANY ((ARRAY['solicitud_nueva'::character varying, 'solicitud_resuelta'::character varying, 'inscripcion_confirmada'::character varying, 'inscripcion_cancelada'::character varying, 'evento_cancelado'::character varying, 'evento_modificado'::character varying, 'constancia_emitida'::c…`
- `notificaciones_titulo_ck`: `((length(btrim((titulo)::text)) > 0))`

**Índices:** `notificaciones_evento_idx` (evento_id) · `notificaciones_perfil_idx` (perfil_id, leida, creado_en DESC)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `notificaciones_select_propias` | SELECT | authenticated | `USING (perfil_id = ( SELECT auth.uid() AS uid))` |
| `notificaciones_update_propias` | UPDATE | authenticated | `USING ((perfil_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT esta_suspendido_usuario() AS esta_suspendido_usuario))) · CHECK ((perfil_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT esta_suspendido_usuario() A…` |

### `organizaciones`

Facultad, dependencia o grupo que organiza eventos.

RLS activa, 2 política(s) · `anon`: nada · `authenticated`: SELECT · UPDATE solo de `tipo`, `correo_contacto`, `sitio_web`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `nombre` | character varying(150) | no |  | única |
| `tipo` | character varying(30) | no |  |  |
| `correo_contacto` | character varying(255) | no |  |  |
| `sitio_web` | text | sí |  |  |
| `creado_por` | uuid | no |  | → `perfiles` (NO ACTION) |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `suspendido_en` | timestamp with time zone | sí |  |  |
| `suspendido_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `motivo_suspension` | text | sí |  |  |

**Restricciones CHECK:**
- `organizaciones_nombre_ck`: `((length(btrim((nombre)::text)) > 0))`
- `organizaciones_suspension_ck`: `((((suspendido_en IS NULL) = (motivo_suspension IS NULL)) AND ((motivo_suspension IS NULL) OR (length(btrim(motivo_suspension)) > 0))))`
- `organizaciones_tipo_ck`: `(((tipo)::text = ANY ((ARRAY['universidad'::character varying, 'institucion'::character varying, 'empresa'::character varying, 'independiente'::character varying])::text[])))`

**Índices:** `organizaciones_creado_por_idx` (creado_por) · `organizaciones_nombre_normalizado_uk` (lower(btrim((nombre)::text)), único) · `organizaciones_suspendido_por_idx` (suspendido_por)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `organizaciones_select` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR es_relacionado_organizacion(id))` |
| `organizaciones_update_creador_o_admin` | UPDATE | authenticated | `USING (((creado_por = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin)) AND (NOT ( SELECT esta_suspendido_usuario() AS esta_suspendido_usuario))) · CHECK (((creado_por = ( SELECT auth.uid() AS uid)) OR (…` |

### `perfiles`

Persona usuaria (1:1 con `auth.users`); rol de plataforma y suspensión (RN-93).

> Comentario en la BD: Datos básicos de cada usuario, vinculados a Supabase Auth.

RLS activa, 2 política(s) · `anon`: nada · `authenticated`: SELECT · UPDATE solo de `nombre_completo`, `telefono`, `avatar_url`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no |  | PK; → `auth.users` (CASCADE) |
| `nombre_completo` | character varying(150) | no |  |  |
| `correo` | character varying(255) | no |  | única |
| `telefono` | character varying(20) | sí |  |  |
| `rol_plataforma` | character varying(20) | no | `'usuario'::character varying` | Solo cambia por SQL manual o service_role (02 §Reglas transversales 3). |
| `avatar_url` | text | sí |  |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `actualizado_en` | timestamp with time zone | no | `now()` |  |
| `suspendido_en` | timestamp with time zone | sí |  |  |
| `suspendido_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `motivo_suspension` | text | sí |  |  |

**Restricciones CHECK:**
- `perfiles_avatar_ck`: `(((avatar_url IS NULL) OR (avatar_url ~ (('^'::text || (id)::text) || '/avatar\.(jpg|png|webp)$'::text))))`
- `perfiles_nombre_ck`: `((length(btrim((nombre_completo)::text)) > 0))`
- `perfiles_rol_plataforma_ck`: `(((rol_plataforma)::text = ANY ((ARRAY['usuario'::character varying, 'administrador'::character varying])::text[])))`
- `perfiles_suspension_ck`: `((((suspendido_en IS NULL) = (motivo_suspension IS NULL)) AND ((motivo_suspension IS NULL) OR (length(btrim(motivo_suspension)) > 0))))`
- `perfiles_telefono_ck`: `(((telefono IS NULL) OR ((telefono)::text ~ '^[0-9]{10}$'::text)))`

**Índices:** `perfiles_suspendido_por_idx` (suspendido_por)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `perfiles_select_propio_o_admin` | SELECT | authenticated | `USING ((id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin))` |
| `perfiles_update_propio` | UPDATE | authenticated | `USING ((id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT esta_suspendido_usuario() AS esta_suspendido_usuario))) · CHECK ((id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT esta_suspendido_usuario() AS esta_suspend…` |

**Triggers:** `al_crear_perfil` → `crear_credencial_de_perfil` (AFTER INSERT FOR EACH ROW) · `perfiles_actualizado_en` → `fijar_actualizado_en` (BEFORE UPDATE FOR EACH ROW)

### `plantillas`

Fondo y posiciones de la constancia o del gafete (RN-60…64).

RLS activa, 4 política(s) · `anon`: nada · `authenticated`: DELETE, SELECT · INSERT solo de `id`, `evento_id`, `tipo`, `nombre`, `archivo_url`, `configuracion` · UPDATE solo de `nombre`, `configuracion`.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (CASCADE) |
| `tipo` | character varying(10) | no |  |  |
| `nombre` | character varying(100) | no |  |  |
| `archivo_url` | text | no |  |  |
| `configuracion` | jsonb | no | `'{}'::jsonb` |  |
| `activa` | boolean | no | `false` |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `plantillas_archivo_ck`: `((archivo_url ~ (((('^'::text || (evento_id)::text) || '/'::text) || (id)::text) || '\.(png|jpg)$'::text)))`
- `plantillas_configuracion_ck`: `((jsonb_typeof(configuracion) = 'object'::text))`
- `plantillas_nombre_ck`: `((length(btrim((nombre)::text)) > 0))`
- `plantillas_tipo_ck`: `(((tipo)::text = ANY ((ARRAY['gafete'::character varying, 'constancia'::character varying])::text[])))`

**Índices:** `plantillas_activa_uk` (evento_id, tipo, parcial, único)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `plantillas_delete` | DELETE | authenticated | `USING puede_gestionar_evento(evento_id)` |
| `plantillas_insert` | INSERT | authenticated | `CHECK (puede_gestionar_evento(evento_id) AND (NOT activa) AND (((tipo)::text = 'constancia'::text) OR es_evento_raiz(evento_id)))` |
| `plantillas_select` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR es_miembro(evento_id, ARRAY['organizador_principal'::text]))` |
| `plantillas_update` | UPDATE | authenticated | `USING puede_gestionar_evento(evento_id) · CHECK puede_gestionar_evento(evento_id)` |

### `revisiones_solicitud`

Historial de cada rechazo con observaciones (D15, RN-15).

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `solicitud_id` | uuid | no |  | → `solicitudes_evento` (CASCADE); única con numero |
| `numero` | smallint | no |  | única con solicitud_id |
| `datos` | jsonb | no |  |  |
| `observaciones` | text | no |  |  |
| `revisado_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `revisado_en` | timestamp with time zone | no |  |  |

**Restricciones CHECK:**
- `revisiones_solicitud_numero_ck`: `((numero > 0))`

**Índices:** `revisiones_solicitud_revisado_por_idx` (revisado_por)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `revisiones_select_propias_o_admin` | SELECT | authenticated | `USING (( SELECT es_admin() AS es_admin) OR (EXISTS ( SELECT 1 FROM solicitudes_evento s WHERE ((s.id = revisiones_solicitud.solicitud_id) AND (s.solicitante_id = ( SELECT auth.uid() AS uid))))))` |

### `sesiones`

> Comentario en la BD: Sesiones diarias de un evento autónomo o una actividad (D77, RN-111). Se escriben solo con guardar_sesiones; se leen por la vista sesiones_evento.

RLS activa, 0 política(s) · `anon`: nada · `authenticated`: nada.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `evento_id` | uuid | no |  | → `eventos` (CASCADE) |
| `inicia_en` | timestamp with time zone | no |  |  |
| `termina_en` | timestamp with time zone | no |  |  |
| `creado_en` | timestamp with time zone | no | `now()` |  |

**Restricciones CHECK:**
- `sesiones_fechas_ck`: `((termina_en > inicia_en))`

**Índices:** `sesiones_evento_idx` (evento_id, inicia_en)

### `solicitudes_evento`

Solicitud para crear un evento; la resuelve el ADM (RF02, RN-10…15).

RLS activa, 1 política(s) · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `solicitante_id` | uuid | no |  | → `perfiles` (CASCADE) |
| `organizacion_id` | uuid | no |  | → `organizaciones` (NO ACTION) |
| `nombre_evento` | character varying(150) | no |  |  |
| `tipo_evento` | character varying(30) | no |  |  |
| `descripcion` | text | no |  |  |
| `fecha_inicio_estimada` | date | no |  |  |
| `fecha_fin_estimada` | date | no |  |  |
| `estado` | character varying(15) | no | `'pendiente'::character varying` |  |
| `revisado_por` | uuid | sí |  | → `perfiles` (SET NULL) |
| `revisado_en` | timestamp with time zone | sí |  |  |
| `observaciones` | text | sí |  |  |
| `evento_id` | uuid | sí |  | → `eventos` (SET NULL); única |
| `creado_en` | timestamp with time zone | no | `now()` |  |
| `justificacion` | text | no |  |  |

**Restricciones CHECK:**
- `solicitudes_descripcion_ck`: `((length(btrim(descripcion)) > 0))`
- `solicitudes_estado_ck`: `(((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'aprobada'::character varying, 'rechazada'::character varying])::text[])))`
- `solicitudes_evento_solo_aprobada_ck`: `(((evento_id IS NULL) OR ((estado)::text = 'aprobada'::text)))`
- `solicitudes_fechas_ck`: `((fecha_fin_estimada >= fecha_inicio_estimada))`
- `solicitudes_justificacion_ck`: `((length(btrim(justificacion)) > 0))`
- `solicitudes_nombre_ck`: `((length(btrim((nombre_evento)::text)) > 0))`
- `solicitudes_rechazo_observaciones_ck`: `((((estado)::text <> 'rechazada'::text) OR (length(btrim(COALESCE(observaciones, ''::text))) > 0)))`
- `solicitudes_resolucion_ck`: `((((estado)::text = 'pendiente'::text) = (revisado_en IS NULL)))`
- `solicitudes_tipo_ck`: `(((tipo_evento)::text = ANY ((ARRAY['semana_cultural'::character varying, 'feria'::character varying, 'congreso'::character varying, 'conferencia'::character varying, 'taller'::character varying, 'concurso'::character varying, 'baile'::character varying, 'otro'::character varying])::text[])))`

**Índices:** `solicitudes_estado_idx` (estado, creado_en DESC) · `solicitudes_evento_organizacion_idx` (organizacion_id) · `solicitudes_evento_revisado_por_idx` (revisado_por) · `solicitudes_solicitante_idx` (solicitante_id, creado_en DESC)

**Políticas RLS:**

| Política | Orden | Roles | Condición |
|---|---|---|---|
| `solicitudes_select_propias_o_admin` | SELECT | authenticated | `USING ((solicitante_id = ( SELECT auth.uid() AS uid)) OR ( SELECT es_admin() AS es_admin))` |

## Vistas

### `bitacora` (vista)

Lectura de `auditoria` con nombres; oculta al ADM ante el ORG (RN-102, P32).

> Comentario en la BD: Bitácora con nombres para P32 (RN-102): ADM todo; ORG su raíz y actividades. Vista con privilegios del dueño, intencional (BD-13).

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `creado_en` | timestamp with time zone | sí |  |  |
| `accion` | character varying(40) | sí |  |  |
| `entidad` | character varying(30) | sí |  |  |
| `entidad_id` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  |  |
| `evento_nombre` | character varying(150) | sí |  |  |
| `raiz_id` | uuid | sí |  |  |
| `raiz_nombre` | character varying(150) | sí |  |  |
| `actor_id` | uuid | sí |  |  |
| `actor_nombre` | text | sí |  |  |
| `actor_correo` | text | sí |  |  |
| `afectado_nombre` | text | sí |  |  |
| `afectado_correo` | text | sí |  |  |
| `detalle` | jsonb | sí |  |  |

### `conflictos_evento` (vista)

Conflictos con nombres, para quien registró, el ORG y el ADM (P27).

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `id_cliente` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  |  |
| `evento_nombre` | character varying(150) | sí |  |  |
| `evento_padre_id` | uuid | sí |  |  |
| `perfil_id` | uuid | sí |  |  |
| `nombre` | character varying(150) | sí |  |  |
| `correo` | character varying(255) | sí |  |  |
| `registrado_por` | uuid | sí |  |  |
| `registrado_por_nombre` | character varying(150) | sí |  |  |
| `tipo_registro` | character varying(12) | sí |  |  |
| `metodo_registro` | character varying(10) | sí |  |  |
| `motivo_excepcion` | text | sí |  |  |
| `escaneado_en` | timestamp with time zone | sí |  |  |
| `recibido_en` | timestamp with time zone | sí |  |  |
| `motivo` | character varying(30) | sí |  |  |
| `detalle` | text | sí |  |  |
| `estado` | character varying(10) | sí |  |  |
| `resuelto_en` | timestamp with time zone | sí |  |  |
| `nota` | text | sí |  |  |

### `eventos_publicos` (vista)

Catálogo público (RN-05): eventos visibles sin sesión, con su número de inscritos.

> Comentario en la BD: Catálogo público (RN-05, D48, P5/P6): publicado o cerrado hasta 15 días después de terminar (la actividad, mientras su principal no termine), sin suspendidos. Sin creado_por ni banderas internas. Vista con privilegios del dueño, intencional (BD-13).

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: SELECT · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `evento_padre_id` | uuid | sí |  |  |
| `organizacion_id` | uuid | sí |  |  |
| `organizacion_nombre` | character varying(150) | sí |  |  |
| `tipo` | character varying(30) | sí |  |  |
| `nombre` | character varying(150) | sí |  |  |
| `descripcion` | text | sí |  |  |
| `lugar` | character varying(200) | sí |  |  |
| `inicia_en` | timestamp with time zone | sí |  |  |
| `termina_en` | timestamp with time zone | sí |  |  |
| `es_agrupador` | boolean | sí |  |  |
| `aforo_maximo` | integer | sí |  |  |
| `requiere_inscripcion` | boolean | sí |  |  |
| `portada_url` | text | sí |  |  |
| `estado` | character varying(15) | sí |  |  |
| `inscritos` | integer | sí |  |  |

### `inscritos_evento` (vista)

Lista de inscritos para el equipo del evento: solo nombre, correo y estado (RN-90).

> Comentario en la BD: Lista de inscritos para miembros del evento y ADM (RN-90, P18): nombre, correo, estado. Vista con privilegios del dueño, intencional (BD-13).

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `inscripcion_id` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  |  |
| `evento_padre_id` | uuid | sí |  |  |
| `evento_nombre` | character varying(150) | sí |  |  |
| `perfil_id` | uuid | sí |  |  |
| `nombre` | character varying(150) | sí |  |  |
| `correo` | character varying(255) | sí |  |  |
| `estado` | character varying(12) | sí |  |  |
| `inscrita_en` | timestamp with time zone | sí |  |  |
| `cancelada_en` | timestamp with time zone | sí |  |  |

### `organizaciones_disponibles` (vista)

Organizaciones no suspendidas, para elegir en la solicitud (D36).

> Comentario en la BD: Buscador de organizaciones para solicitar (P12). Sin datos de contacto ni de suspensión. Privilegios del dueño, intencional.

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: nada · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `nombre` | character varying(150) | sí |  |  |
| `tipo` | character varying(30) | sí |  |  |

### `sesiones_evento` (vista)

> Comentario en la BD: Sesiones visibles: las de eventos del catálogo, las de los eventos del miembro y todas para el ADM. Vista con privilegios del dueño, intencional (BD-13).

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: SELECT · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  |  |
| `inicia_en` | timestamp with time zone | sí |  |  |
| `termina_en` | timestamp with time zone | sí |  |  |

### `sesiones_publicas` (vista)

> Comentario en la BD: Sesiones de los eventos del catálogo, legibles sin sesión (anon). Vista con privilegios del dueño, intencional (BD-13); sin es_miembro porque anon no puede ejecutarla.

corre con los privilegios de su dueño y filtra por usuario en su definición · `anon`: SELECT · `authenticated`: SELECT.

| Columna | Tipo | Nulo | Por omisión | Notas |
|---|---|---|---|---|
| `id` | uuid | sí |  |  |
| `evento_id` | uuid | sí |  |  |
| `inicia_en` | timestamp with time zone | sí |  |  |
| `termina_en` | timestamp with time zone | sí |  |  |

## Funciones
Toda función `SECURITY DEFINER` fija `search_path` (lo vigila `020_privilegios` junto con la auditoría A-01). Las RPC de escritura empiezan con `exigir_usuario_activo()`.

### RPC para la app (`anon` y `authenticated`) (3)

| Función | Devuelve | Seguridad | Volatilidad |
|---|---|---|---|
| `contar_inscritos`(p_evento_id uuid, p_es_agrupador boolean) | `integer` | definer | stable |
| `en_ventana_catalogo`(p_termina_en timestamp with time zone, p_padre_termina_en timestamp with time zone) | `boolean` | invoker | stable |
| `verificar_folio`(p_folio text) | `TABLE(valido boolean, nombre text, evento text, evento_principal text, concepto text, fec…` | definer | volatile |

### RPC para la app (`authenticated`) (52)

| Función | Devuelve | Seguridad | Volatilidad |
|---|---|---|---|
| `activar_plantilla`(p_plantilla_id uuid, p_activa boolean) | `void` | definer | volatile |
| `asignar_responsable`(p_actividad_id uuid, p_correo text) | `uuid` | definer | volatile |
| `buscar_inscritos`(p_evento_id uuid, p_texto text) | `TABLE(perfil_id uuid, nombre text, correo text, estado text, registrado_en timestamp with…` | definer | stable |
| `buscar_perfil_por_correo`(p_evento_id uuid, p_correo text) | `TABLE(perfil_id uuid, nombre text, correo text)` | definer | volatile |
| `buscar_perfil_por_nombre`(p_evento_id uuid, p_texto text) | `TABLE(perfil_id uuid, nombre text, correo text)` | definer | volatile |
| `cambiar_estado_evento`(p_evento_id uuid, p_nuevo_estado text) | `eventos` | definer | volatile |
| `cancelar_inscripcion`(p_evento_id uuid) | `void` | definer | volatile |
| `canjear_invitacion`(p_codigo text) | `jsonb` | definer | volatile |
| `capacidad_actividad`(p_evento_id uuid) | `jsonb` | definer | stable |
| `configurar_evento`(p_evento_id uuid, p_permite_entrada_excepcional boolean, p_porcentaje_minimo_constancia integer) | `void` | definer | volatile |
| `crear_invitacion`(p_evento_id uuid, p_rol text, p_usos_maximos integer, p_expira_en timestamp with time zone) | `text` | definer | volatile |
| `crear_solicitud`(p_nombre_evento text, p_tipo_evento text, p_descripcion text, p_justificacion text, p_fecha_inicio_estimada date, p_fecha_fin_estimada date, p_organizacion_id uuid, p_org_nombre text, p_org_tipo text, p_org_correo text, p_org_sitio_web text) | `uuid` | definer | volatile |
| `datos_constancias`(p_evento_id uuid, p_folios text[]) | `TABLE(constancia_id uuid, folio text, nombre text, evento text, evento_principal text, co…` | definer | stable |
| `destinatarios_constancia`(p_evento_id uuid, p_filtro text, p_concepto text) | `TABLE(perfil_id uuid, nombre text, correo text, elegible boolean, asistidas integer, base…` | definer | stable |
| `editar_descripcion_actividad`(p_evento_id uuid, p_descripcion text) | `text` | definer | volatile |
| `emitir_constancias`(p_evento_id uuid, p_plantilla_id uuid, p_perfil_ids uuid[], p_concepto text) | `TABLE(perfil_id uuid, resultado text, constancia_id uuid, folio text)` | definer | volatile |
| `equipo_evento`(p_evento_id uuid) | `TABLE(membresia_id uuid, evento_id uuid, evento_nombre text, usuario_id uuid, nombre text…` | definer | stable |
| `es_admin`() | `boolean` | definer | stable |
| `es_constancia_legible`(p_name text) | `boolean` | definer | stable |
| `es_evento_raiz`(p_evento_id uuid) | `boolean` | definer | stable |
| `es_miembro`(p_evento_id uuid, p_roles text[]) | `boolean` | definer | stable |
| `es_miembro_en_arbol`(p_evento_id uuid) | `boolean` | definer | stable |
| `es_plantilla_gestionable`(p_name text) | `boolean` | definer | stable |
| `es_plantilla_legible`(p_name text) | `boolean` | definer | stable |
| `es_portada_gestionable`(p_name text) | `boolean` | definer | stable |
| `es_relacionado_organizacion`(p_organizacion_id uuid) | `boolean` | definer | stable |
| `es_ruta_avatar_propia`(p_name text) | `boolean` | invoker | stable |
| `esta_en_catalogo`(p_evento_id uuid) | `boolean` | definer | stable |
| `esta_suspendido_usuario`() | `boolean` | definer | stable |
| `evento_tiene_inscripciones`(p_evento_id uuid) | `boolean` | definer | stable |
| `gafetes_disponibles`() | `TABLE(evento_id uuid, nombre text, lugar text, inicia_en timestamp with time zone, termin…` | definer | stable |
| `guardar_sesiones`(p_evento_id uuid, p_sesiones jsonb) | `integer` | definer | volatile |
| `inscribirse`(p_evento_id uuid) | `jsonb` | definer | volatile |
| `invitaciones_evento`(p_evento_id uuid) | `TABLE(id uuid, evento_id uuid, evento_nombre text, codigo text, rol_otorgado text, estado…` | definer | stable |
| `marcar_notificacion_leida`(p_id uuid) | `integer` | definer | volatile |
| `mis_constancias`() | `TABLE(constancia_id uuid, folio text, concepto text, emitida_en timestamp with time zone,…` | definer | stable |
| `puede_gestionar_evento`(p_evento_id uuid) | `boolean` | definer | stable |
| `reactivar`(p_entidad text, p_id uuid) | `boolean` | definer | volatile |
| `reenviar_solicitud`(p_solicitud_id uuid, p_nombre_evento text, p_tipo_evento text, p_descripcion text, p_justificacion text, p_fecha_inicio_estimada date, p_fecha_fin_estimada date, p_organizacion_id uuid, p_org_nombre text, p_org_tipo text, p_org_correo text, p_org_sitio_web text) | `void` | definer | volatile |
| `regenerar_credencial`() | `text` | definer | volatile |
| `registrar_asistencia`(p_evento_id uuid, p_id_cliente uuid, p_escaneado_en timestamp with time zone, p_codigo text, p_perfil_id uuid, p_tipo text, p_motivo text, p_metodo text) | `jsonb` | definer | volatile |
| `reporte_asistencia_detalle`(p_evento_id uuid, p_actividad_id uuid) | `TABLE(actividad_id uuid, actividad text, inicia_en timestamp with time zone, nombre text,…` | definer | stable |
| `reporte_evento`(p_evento_id uuid, p_actividad_id uuid) | `TABLE(evento_id uuid, nombre text, inicia_en timestamp with time zone, termina_en timesta…` | definer | stable |
| `resolver_conflicto_asistencia`(p_conflicto_id uuid, p_decision text, p_nota text) | `void` | definer | volatile |
| `resolver_solicitud`(p_solicitud_id uuid, p_decision text, p_observaciones text) | `uuid` | definer | volatile |
| `retirar_miembro`(p_membresia_id uuid) | `void` | definer | volatile |
| `revocar_credencial`(p_perfil_id uuid, p_motivo text) | `void` | definer | volatile |
| `revocar_invitacion`(p_invitacion_id uuid) | `void` | definer | volatile |
| `sincronizar_asistencias`(p_lote jsonb) | `jsonb` | definer | volatile |
| `snapshot_actividad`(p_evento_id uuid) | `jsonb` | definer | stable |
| `suspender`(p_entidad text, p_id uuid, p_motivo text) | `boolean` | definer | volatile |
| `tiene_inscripcion`(p_evento_id uuid) | `boolean` | definer | stable |

### Internas (solo las llaman otras funciones) (18)

| Función | Devuelve | Seguridad | Volatilidad |
|---|---|---|---|
| `capacidad_excepcional`(p_evento_id uuid, p_perfil_id uuid) | `integer` | definer | stable |
| `elegibilidad_constancia`(p_evento_id uuid, p_concepto text) | `TABLE(perfil_id uuid, elegible boolean, asistidas integer, base integer)` | definer | stable |
| `en_ventana_acceso`(p_evento_id uuid, p_en timestamp with time zone) | `boolean` | definer | stable |
| `esta_suspendido_evento`(p_evento_id uuid) | `boolean` | definer | stable |
| `evento_admite_acceso`(p_evento_id uuid) | `boolean` | definer | stable |
| `exigir_admin_suspension`(p_entidad text, p_id uuid) | `uuid` | definer | stable |
| `exigir_organizador`(p_evento_id uuid, p_admite_cancelado boolean) | `eventos` | definer | volatile |
| `exigir_organizador_lectura`(p_evento_id uuid) | `eventos` | definer | stable |
| `exigir_usuario_activo`() | `uuid` | definer | stable |
| `generar_codigo_credencial`() | `text` | invoker | volatile |
| `generar_codigo_legible`(p_longitud integer) | `text` | invoker | volatile |
| `huella_cliente`() | `text` | invoker | stable |
| `notificar_solicitud_nueva`(p_solicitante_id uuid, p_nombre_evento text, p_reenvio boolean) | `void` | invoker | volatile |
| `organizacion_para_solicitud`(p_solicitante_id uuid, p_organizacion_id uuid, p_org_nombre text, p_org_tipo text, p_org_correo text, p_org_sitio_web text) | `uuid` | invoker | volatile |
| `permite_excepcional`(p_evento_id uuid) | `boolean` | definer | stable |
| `registrar_auditoria`(p_accion text, p_entidad text, p_entidad_id uuid, p_evento_id uuid, p_detalle jsonb) | `uuid` | invoker | volatile |
| `sesion_cercana`(p_evento_id uuid, p_en timestamp with time zone) | `uuid` | definer | stable |
| `sesion_de`(p_evento_id uuid, p_en timestamp with time zone) | `uuid` | definer | stable |

### Funciones de trigger (9)

| Función | Devuelve | Seguridad | Volatilidad |
|---|---|---|---|
| `crear_credencial_de_perfil`() | `trigger` | definer | volatile |
| `crear_perfil_de_usuario`() | `trigger` | definer | volatile |
| `fijar_actualizado_en`() | `trigger` | invoker | volatile |
| `notificar_evento_modificado`() | `trigger` | definer | volatile |
| `propagar_organizacion_evento`() | `trigger` | invoker | volatile |
| `proteger_auditoria`() | `trigger` | invoker | volatile |
| `sincronizar_correo_perfil`() | `trigger` | definer | volatile |
| `validar_jerarquia_evento`() | `trigger` | invoker | volatile |
| `validar_rango_sesiones`() | `trigger` | definer | volatile |

## Storage

| Bucket | Público | Límite | Tipos |
|---|---|---|---|
| `avatares` | no | 1024 KB | `image/jpeg`, `image/png`, `image/webp` |
| `constancias` | no | 5120 KB | `application/pdf` |
| `plantillas` | no | 5120 KB | `image/png`, `image/jpeg` |
| `portadas` | sí | 2048 KB | `image/jpeg`, `image/png`, `image/webp` |

**Políticas de `storage.objects`:** `avatares_delete_propio` (DELETE, authenticated) · `avatares_insert_propio` (INSERT, authenticated) · `avatares_select_propio` (SELECT, authenticated) · `avatares_update_propio` (UPDATE, authenticated) · `constancias_storage_select` (SELECT, authenticated) · `plantillas_storage_delete` (DELETE, authenticated) · `plantillas_storage_insert` (INSERT, authenticated) · `plantillas_storage_select` (SELECT, authenticated) · `plantillas_storage_update` (UPDATE, authenticated) · `portadas_delete_org` (DELETE, authenticated) · `portadas_insert_org` (INSERT, authenticated) · `portadas_select_org` (SELECT, authenticated) · `portadas_update_org` (UPDATE, authenticated).
