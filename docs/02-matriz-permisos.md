# 02 · Matriz de permisos (base de las políticas RLS)

Roles: **ADM** administrador general (`perfiles.rol_plataforma='administrador'`) · **ORG** organizador_principal · **RESP** responsable_actividad · **STAFF** personal_apoyo · **PART** cualquier usuario autenticado (participante) · **ANON** sin sesión.

Herencia (RN-24): ORG/STAFF en el raíz aplican a todas sus actividades. RESP solo a sus actividades asignadas.
"Propio" = fila cuyo `perfil_id`/`usuario_id` = `auth.uid()`.

Convención: ✅ permitido · 🔒 solo propio · 🎯 solo si es miembro del evento con ese rol · ❌ denegado · ⚙️ solo vía RPC (nunca escritura directa).

## Por tabla
| Tabla | ANON | PART | STAFF | RESP | ORG | ADM |
|---|---|---|---|---|---|---|
| `perfiles` | ❌ | SELECT/UPDATE 🔒 (sin cambiar `rol_plataforma`) | SELECT mínimo de inscritos de su evento | igual | igual | SELECT todos |
| `organizaciones` | ❌ | SELECT las propias/relacionadas (las creó, tiene solicitudes con ella o es miembro de un evento suyo) + buscador `organizaciones_disponibles` (id, nombre, tipo; D36), INSERT ⚙️, UPDATE si la creó (D39) | SELECT la del evento | SELECT la del evento | SELECT la del evento; UPDATE si la creó (D39) | ✅ (UPDATE sin `nombre`) |
| `solicitudes_evento` | ❌ | INSERT ⚙️, SELECT 🔒, reenviar ⚙️ 🔒 | ❌ | ❌ | SELECT 🔒 | SELECT todas, UPDATE ⚙️ (resolver) |
| `revisiones_solicitud` | ❌ | SELECT 🔒 (de sus solicitudes) | ❌ | ❌ | SELECT 🔒 | SELECT |
| `eventos` (catálogo: publicado o cerrado hasta 15 días después de terminar, D48; no suspendido) | SELECT ✅ (vista) | SELECT ✅ | SELECT ✅ | SELECT ✅ | ✅ | ✅ |
| `eventos` (resto: borrador, cancelado, terminado, suspendido) | ❌ | SELECT si tiene inscripción en él | SELECT 🎯 | SELECT 🎯 (también las actividades del evento, `012`); descripción de su actividad con `editar_descripcion_actividad` ⚙️ (D67, `022`) | SELECT/UPDATE 🎯 | SELECT |
| `eventos` INSERT | ❌ | ❌ | ❌ | ❌ | actividades del raíz que administra 🎯 | ⚙️ (al aprobar) |
| `eventos` DELETE | ❌ | ❌ | ❌ | ❌ | solo actividades en `borrador` sin inscripciones; el raíz no (D47) | ❌ (D66: suspende, RN-93) |
| `membresias_evento` | ❌ | SELECT 🔒, canje ⚙️ | SELECT 🔒 | SELECT de su actividad 🎯 | SELECT 🎯 (raíz y actividades), designar y retirar ⚙️; nombre y correo del equipo por `equipo_evento` ⚙️ | SELECT |
| `invitaciones` | ❌ | ❌ (canje ⚙️) | ❌ | ❌ | SELECT 🎯; crear y revocar ⚙️ (el código lo genera la BD; revocar se audita); usos por `invitaciones_evento` ⚙️ | SELECT |
| `credenciales` | ❌ | SELECT/regenerar 🔒 ⚙️ | lectura por código ⚙️ | ⚙️ | ⚙️ | revocar ⚙️ (sin ver el código) |
| `inscripciones` | ❌ | SELECT 🔒, INSERT/UPDATE ⚙️ | vista `inscritos_evento` 🎯 | vista `inscritos_evento` 🎯 (sus actividades) | vista `inscritos_evento` 🎯 | SELECT (tabla y vista) |
| `sesiones` (D77; tabla sin acceso directo) y vistas `sesiones_publicas` (solo las del catálogo; la única que lee un visitante, `027`) y `sesiones_evento` (catálogo, miembros y ADM; requiere sesión) | SELECT (las del catálogo) | SELECT (las del catálogo) | SELECT 🎯 | SELECT 🎯 | SELECT 🎯, `guardar_sesiones` ⚙️ (`025`) | SELECT |
| `asistencias` | ❌ | SELECT 🔒 | INSERT ⚙️ SELECT 🎯 | INSERT ⚙️ SELECT 🎯 | SELECT 🎯, INSERT ⚙️ | SELECT |
| `errores_cliente` (RNF21, `021`) | ❌ (se guardan en el dispositivo hasta tener sesión) | INSERT de `ruta, mensaje, version_app, navegador, origen` | ídem | ídem | ídem | SELECT |
| `limites_intentos` (RN-103, `021`) | ⚙️ (lo escribe `verificar_folio`) | ⚙️ | ⚙️ | ⚙️ | ⚙️ | ❌ |
| `limites_validacion` (RN-103, `016`) | ❌ | ❌ | ⚙️ (lo escribe `registrar_asistencia`) | ⚙️ | ⚙️ | ❌ |
| `conflictos_asistencia` | ❌ | ❌ | SELECT los que generó 🎯 | ❌ | SELECT 🎯, resolver ⚙️ | SELECT |

*(paso 9, `017`)* `conflictos_asistencia`: RLS `conflictos_select` (lo que registró el usuario, ORG del evento o de su raíz, ADM); sin escrituras directas: nace en `sincronizar_asistencias` y se resuelve con `resolver_conflicto_asistencia` (solo ORG; la BD lo exige). Vista `conflictos_evento` (P31) con nombre y correo, mismo filtro. Precarga `snapshot_actividad`: solo miembros del evento (RN-51), sin teléfono (RNF16).
| `auditoria` | ❌ | ❌ | ❌ | ❌ | SELECT 🎯 (su raíz y actividades); con nombres por la vista `bitacora` (`020`; un ADM aparece como «Administración de Eventia») | SELECT todo (tabla y vista) |
| `plantillas` | ❌ | gafete activa de su evento por `gafetes_disponibles` ⚙️ | ❌ | ❌ | CRUD 🎯 (`activa` solo por `activar_plantilla` ⚙️; gafete solo en el raíz) | SELECT |
| `constancias` | `verificar_folio` ⚙️ (datos mínimos) | SELECT 🔒, `mis_constancias` ⚙️ | ❌ | SELECT 🎯 | SELECT 🎯, emitir ⚙️ (`emitir_constancias`; el PDF lo sube la Edge Function) | SELECT |
| `notificaciones` | ❌ | SELECT 🔒, UPDATE `leida` 🔒, `marcar_notificacion_leida` ⚙️ (una o todas, `019`) | igual | igual | igual | igual |
| Reportes (`reporte_evento`, `019`; el reporte nominal `reporte_asistencia_detalle`, `024`, mismo alcance, sin teléfono) | ❌ | ❌ | ❌ | ⚙️ sus actividades | ⚙️ su raíz y actividades | ❌ |
| `buscar_perfil_por_nombre` (`028`, RN-58b, D78: ≥3 letras, máx. 8, correo enmascarado, eventos que permiten excepcional) | ❌ | ❌ | ⚙️ sus eventos | ⚙️ sus actividades | ⚙️ su raíz y actividades | ❌ |
| `buscar_perfil_por_correo` (`024`, RN-58a: correo completo, solo nombre y correo, eventos que permiten excepcional) | ❌ | ❌ | ⚙️ sus eventos | ⚙️ sus actividades | ⚙️ su raíz y actividades | ❌ |
| Suspensión (`suspendido_*` de `organizaciones`, `eventos`, `perfiles`) | ❌ | ❌ | ❌ | ❌ | ❌ | ⚙️ `suspender` / `reactivar` (`020`); sin privilegio de columna para nadie más |

*(paso 10, `018`)* Storage: `plantillas` lo escribe el ORG del evento y lo leen el ORG, el ADM y quien tiene gafete de ese evento (solo la plantilla de gafete activa); `constancias` solo lo escribe la Edge Function y lo leen el dueño (URL firmada de 60 s), el ORG/RESP del evento y el ADM.

Regla general: **ningún cliente inserta directamente** en `inscripciones`, `asistencias`, `conflictos_asistencia`, `constancias`, `notificaciones`, `membresias_evento`, `solicitudes_evento` (resolución y reenvío), `revisiones_solicitud`, `auditoria` ni `credenciales`. Todo pasa por RPC `SECURITY DEFINER` que validan reglas (`05-contratos-rpc.md`).

## Por acción / pantalla
| # | Pantalla | ANON | PART | STAFF | RESP | ORG | ADM |
|---|---|---|---|---|---|---|---|
| 1-2, 34 | Login / Registro / Recuperar contraseña | ✅ | — | — | — | — | — |
| 3-4 | Perfil / Notificaciones | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 5-6 | Catálogo / Detalle evento | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 7-11 | Actividad, inscripciones, calendario, gafete, constancias | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 12-13 | Solicitar evento / Estado | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 14 | Mis eventos (panel) | ❌ | ❌ | solo si tiene membresía | ✅ 🎯 | ✅ 🎯 | ❌ |
| 15 | Crear/editar evento | ❌ | ❌ | ❌ | ❌ (solo la descripción de su actividad, desde P22: D67) | ✅ | ❌ |
| 16 | Gestión de actividades | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 17 | Colaboradores/invitaciones, designar y retirar | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 18 | Lista de inscritos | ❌ | ❌ | ✅ | ✅ (sus actividades) | ✅ | ❌ |
| 19-20 | Plantillas / Emisión | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 21 | Reportes | ❌ | ❌ | ❌ | ✅ (sus actividades) | ✅ | ❌ |
| 22 | Mis actividades asignadas (y editar su descripción, D67) | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ |
| 23-27 | Control de acceso (selección, escáner, resultado, excepcional, cola offline) | ❌ | ❌ | ✅ | ✅ | ✅ | ❌ |
| 28-30 | Solicitudes admin / Supervisión y suspensiones | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| 31 | Revisión de conflictos (nueva) | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| 32 | Bitácora (nueva) | ❌ | ❌ | ❌ | ❌ | ✅ (sus eventos) | ✅ (todo) |
| 33 | Configuración de operación (nueva) | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| — | `/verificar/:folio` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |

P31–P35 no están en el PDF de interfaces: hay que diseñarlas (`13`).

## Reglas transversales para RLS
1. Función auxiliar `es_miembro(evento_id, roles[])` que considera herencia raíz→actividad.
2. Función auxiliar `es_admin()` = `perfiles.rol_plataforma='administrador'` del `auth.uid()`.
3. Un usuario no puede auto-asignarse `rol_plataforma='administrador'` (columna protegida; solo cambia vía SQL manual/service role).
4. Las lecturas de inscritos/asistentes para miembros devuelven solo `nombre_completo`, `correo`, estado y fechas (RN-90). Usar vista dedicada, no `SELECT` sobre `perfiles`.
5. `anon` solo tiene `SELECT` sobre la vista `eventos_publicos` (catálogo de RN-05, sin campos internos como `creado_por` ni datos de suspensión).
6. Por defecto todas las tablas con `ENABLE ROW LEVEL SECURITY` y sin políticas = denegado.
7. Un usuario suspendido conserva sus permisos de lectura, pero toda RPC de escritura lo rechaza (`CUENTA_SUSPENDIDA`, RN-95). Las políticas de escritura directa (p. ej. `UPDATE perfiles`) también lo comprueban.
