# 05 · Contratos de funciones RPC y rutas

Todas las funciones son `SECURITY DEFINER` en PostgreSQL (schema `public`), validan `auth.uid()` y lanzan errores con `RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='<CODIGO>'`. El cliente traduce `<CODIGO>` a texto en español (tabla de errores abajo).

Tipos de TypeScript se generan con `supabase gen types typescript`; no escribirlos a mano.

## Funciones

Parámetros con prefijo `p_` (en el cliente: `supabase.rpc('crear_solicitud', { p_nombre_evento, … })`). Las validaciones de formato (fechas, textos vacíos) las hace también el formulario; si llegan a la BD, fallan por CHECK y la UI muestra el mensaje genérico.

**Vista `conflictos_evento`** (paso 9; `id`, `id_cliente`, `evento_id`, `evento_nombre`, `evento_padre_id`, `perfil_id`, `nombre`, `correo`, `registrado_por`, `registrado_por_nombre`, `tipo_registro`, `metodo_registro`, `motivo_excepcion`, `escaneado_en`, `recibido_en`, `motivo`, `detalle`, `estado`, `resuelto_en`, `nota`): P31, para el ORG del evento o de su raíz, quien lo registró y ADM.

**Vista `inscritos_evento`** (`inscripcion_id`, `evento_id`, `evento_padre_id`, `evento_nombre`, `perfil_id`, `nombre`, `correo`, `estado`, `inscrita_en`, `cancelada_en`): P18, para miembros del evento (RESP solo su actividad) y ADM; nunca teléfono (RN-90). **`eventos_publicos.inscritos`**: confirmadas de la actividad, o participantes distintos del raíz agrupador (RN-33); cupos libres = `aforo_maximo − inscritos`.

**Vista `organizaciones_disponibles`** (`id`, `nombre`, `tipo`; solo activas): buscador de P12 para cualquier usuario con sesión (D36).

| RPC | Entradas | Salida | Valida (RN) | Rol |
|---|---|---|---|---|
| `crear_solicitud` | `p_nombre_evento`, `p_tipo_evento`, `p_descripcion`, `p_justificacion` (D37), `p_fecha_inicio_estimada`, `p_fecha_fin_estimada` y **una** de dos: `p_organizacion_id` (existente, de `organizaciones_disponibles`, D36) o `p_org_nombre`, `p_org_tipo`, `p_org_correo`, `p_org_sitio_web?` (nueva) | `solicitud_id` | RN-13, RN-14 | PART |
| `reenviar_solicitud` | `p_solicitud_id` + los mismos parámetros de `crear_solicitud` (puede cambiar de organización) | ok | RN-15 | PART (solicitante) |
| `resolver_solicitud` | `p_solicitud_id`, `p_decision` (`aprobar`/`rechazar`), `p_observaciones?` | `evento_id` (nulo al rechazar) | RN-10…12 | ADM |
| `cambiar_estado_evento` | `p_evento_id`, `p_nuevo_estado` | la fila de `eventos` ya cambiada | RN-04, 06, 16, 18; D8, D45. Errores: `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `DATOS_INCOMPLETOS`, `TRANSICION_INVALIDA` | ORG |
| `configurar_evento` | `p_evento_id`, `p_permite_entrada_excepcional`, `p_porcentaje_minimo_constancia` (0–100) | ok | RN-54, RN-62. Fuera de rango: `DATOS_INCOMPLETOS` | ORG |
| `crear_invitacion` | `p_evento_id`, `p_rol`, `p_usos_maximos?` (nulo = ilimitado), `p_expira_en?` | `codigo` (10 caracteres, BD-09) | RN-21, RN-25: apoyo solo en el raíz; responsable en una actividad o autónomo, nunca en un agrupador; organizador nunca (I4). Errores: `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `EVENTO_NO_DISPONIBLE` (cancelado, D51), `DATOS_INCOMPLETOS` (rol, usos o vencimiento no válidos) | ORG |
| `revocar_invitacion` | `p_invitacion_id` | ok (revocar de nuevo no hace nada) | RN-23; se audita | ORG |
| `canjear_invitacion` | `p_codigo` (sin importar mayúsculas ni espacios) | `{evento_id, evento_nombre, rol}` | RN-22 (si ya tenía la membresía, no consume uso ni avisa); aviso `colaborador_unido` a los ORG. Errores: `INVITACION_*`, `EVENTO_SUSPENDIDO`, `EVENTO_NO_DISPONIBLE` (D51), `YA_ES_ORGANIZADOR` (RN-24a, D76: ya organiza el evento o su raíz), `COLABORACION_TRASLAPADA` (RN-27a: inscripción confirmada o colaboración en otro evento a esa hora) | PART |
| `asignar_responsable` | `p_actividad_id`, `p_correo` (exacto, sin importar mayúsculas) | `membresia_id` (la existente si ya era responsable) | RN-25 (agrupador → `DATOS_INCOMPLETOS`), RN-26 (`USUARIO_NO_EXISTE`), RN-24a (`YA_ES_ORGANIZADOR` si esa persona ya es ORG del evento o de su raíz, D76); aviso `responsable_designado` (D50); se audita | ORG |
| `editar_descripcion_actividad` | `p_evento_id` (actividad o autónomo), `p_descripcion` (se quitan espacios a los lados; vacía se permite) | la descripción guardada | D67, RN-24: solo con membresía de responsable en ese mismo evento. Sin aviso ni auditoría. Errores: `SIN_PERMISO` (ajeno o inexistente), `EVENTO_SUSPENDIDO`, `EVENTO_NO_DISPONIBLE` (cancelado), `CUENTA_SUSPENDIDA` | RESP |
| `retirar_miembro` | `p_membresia_id` | ok | RN-27 (`ULTIMO_ORGANIZADOR`); avisa al retirado (`colaborador_retirado`, salvo que se retire a sí mismo); se permite en un evento cancelado, no en uno suspendido; se audita | ORG |
| `equipo_evento` | `p_evento_id` (raíz o autónomo) | `[{membresia_id, evento_id, evento_nombre, usuario_id, nombre, correo, rol, codigo_invitacion, creado_en}]` del evento y sus actividades | P17; solo lectura (también suspendido o cancelado) | ORG |
| `invitaciones_evento` | `p_evento_id` | `[{id, evento_id, evento_nombre, codigo, rol_otorgado, estado, usos_maximos, usos, expira_en, creado_en}]` del evento y sus actividades | P17; `usos` = membresías con esa invitación (RN-22) | ORG |
| `inscribirse` | `p_evento_id` (actividad o autónomo) | `{inscripcion_id, cupos_restantes}` (`cupos_restantes` nulo si la actividad no tiene aforo propio) | RN-30…35, D53, D75. Errores en este orden: `SIN_PERMISO` (no existe), `EVENTO_SUSPENDIDO`, `INSCRIPCION_CERRADA` (no publicado, **ya empezó** (D75), agrupador o sin inscripción), `YA_INSCRITO`, `HORARIO_TRASLAPADO`, `ACTIVIDAD_LLENA`, `EVENTO_LLENO`. Aviso `inscripcion_confirmada` | PART |
| `cancelar_inscripcion` | `p_evento_id` | ok (cancelar algo ya cancelado no hace nada) | RN-36, D54. Errores: `SIN_PERMISO` (sin inscripción), `YA_ASISTIO`, `CANCELACION_CERRADA`. Aviso `inscripcion_cancelada` | PART |
| `regenerar_credencial` | — | `codigo` (vuelve a `activa`; se audita) | RN-42 | PART |
| `revocar_credencial` | `p_perfil_id`, `p_motivo` | ok. Sin motivo: `MOTIVO_REQUERIDO`; no ADM: `SIN_PERMISO`. Avisa al usuario (`credencial_revocada`) y se audita. Su pantalla llega con P30 (paso 12) | RN-44 | ADM |
| `snapshot_actividad` | `p_evento_id` (actividad o autónomo) | `{descargado_en, evento:{id, nombre, inicia_en, termina_en, expira_en, aforo_maximo, requiere_inscripcion, permite_excepcional, capacidad_disponible, inscritos_confirmados, excepcionales}, filas:[{codigo, perfil_id, nombre, correo, inscrito, revocada, ya_asistio}]}`. Sin teléfono. Error: `SIN_PERMISO` (no es miembro, RN-51) | RN-51, RN-58, RNF16 | STAFF/RESP/ORG |
| `buscar_inscritos` | `p_evento_id`, `p_texto` | `[{perfil_id, nombre, correo, estado, registrado_en}]` (máx. 20; `registrado_en` = hora de su asistencia o nulo; incluye canceladas con su estado) | RN-58, RN-90 | STAFF/RESP/ORG |
| `capacidad_actividad` | `p_evento_id` | `{permite_excepcional, capacidad_disponible}` (`null` = sin límite; mínimo entre la actividad y el aforo general del raíz) | RN-55 | STAFF/RESP/ORG |
| `guardar_sesiones` | `p_evento_id` (autónomo o actividad), `p_sesiones` jsonb: `[{id?, inicia_en, termina_en}]` (sin `id` = nueva, con `id` = actualiza, las que no vienen se borran; máx. 31) | número de sesiones guardadas. Errores: `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `EVENTO_NO_DISPONIBLE`, `DATOS_INCOMPLETOS` (agrupador, fechas inválidas), `SESION_FUERA_DE_RANGO`, `SESIONES_TRASLAPADAS`, `SESION_CON_ASISTENCIAS`, `EVENTO_CON_ASISTENCIAS`. Avisa `evento_modificado` y se audita `sesiones_actualizadas`. Se leen por la vista `sesiones_evento` | RN-111…113, D77 | ORG |
| `buscar_perfil_por_nombre` | `p_evento_id`, `p_texto` (parte del nombre, ≥ 3 letras, sin importar mayúsculas) | `[{perfil_id, nombre, correo}]` (máx. 8, orden por nombre; `correo` **enmascarado** `ab***@dominio`). Vacío si el evento no permite entradas excepcionales. Excluye suspendidos, a quien llama y a los inscritos confirmados del evento. Errores: `SIN_PERMISO`, `DATOS_INCOMPLETOS` (menos de 3 letras), `DEMASIADOS_INTENTOS` (60 por minuto, compartido) | RN-58b, D78, RN-90 | STAFF/RESP/ORG |
| `buscar_perfil_por_correo` | `p_evento_id`, `p_correo` (completo, sin importar mayúsculas ni espacios) | `[{perfil_id, nombre, correo}]`: una fila o ninguna. Vacío si el evento no permite entradas excepcionales, no hay cuenta con ese correo o está suspendida. Errores: `SIN_PERMISO`, `DEMASIADOS_INTENTOS` (60 por minuto, compartido con el escaneo) | RN-58a, D73, RN-90 | STAFF/RESP/ORG |
| `registrar_asistencia` | `p_evento_id`, `p_id_cliente`, `p_escaneado_en`, `p_codigo` **o** `p_perfil_id`, `p_tipo` (`inscrito` por defecto / `excepcional`), `p_motivo?`, `p_metodo` (`qr` por defecto / `manual`, obligatorio con `p_perfil_id`) | `{resultado, perfil_nombre?, perfil_correo?, puede_excepcional?, registrado_en?, tipo_registro?, motivo?}`. `NO_AUTORIZADO` con `motivo = AUTORREGISTRO` si la credencial es la de quien registra (RN-51a, D72). Datos mal formados: `DATOS_INCOMPLETOS`; excepcional sin motivo: `MOTIVO_REQUERIDO` (estos sí son errores) | RN-50…58, RN-103 | STAFF/RESP/ORG |
| `sincronizar_asistencias` | `p_lote` jsonb: hasta 50 `{id_cliente, evento_id, codigo?, perfil_id?, tipo, metodo, motivo?, escaneado_en}` | `[{id_cliente, resultado, motivo?, detalle?, perfil_nombre?, tipo_registro?}]` con `resultado ∈ {OK, DUPLICADO, CONFLICTO, RECHAZADO}`. Se procesa en orden de `escaneado_en`. `CONFLICTO` con motivo `YA_REGISTRADO`, `INSCRIPCION_CANCELADA`, `CREDENCIAL_REVOCADA`, `SIN_CAPACIDAD` o `EVENTO_NO_ACTIVO` (reloj > 5 min adelantado o fuera de ventana: detalle «hora del dispositivo»). `RECHAZADO` con `QR_INVALIDO`, `NO_AUTORIZADO`, `EVENTO_NO_ACTIVO` (cancelado/suspendido), `MOTIVO_REQUERIDO`, `DATOS_INCOMPLETOS`. Reenviar un `id_cliente` en conflicto repite su respuesta. Más de 50: `DATOS_INCOMPLETOS`. Aviso `asistencias_en_revision` a los ORG, uno por evento | RN-57, RN-59, RN-59a, `06` | STAFF/RESP/ORG |
| `resolver_conflicto_asistencia` | `p_conflicto_id`, `p_decision` (`aceptar`/`rechazar`), `p_nota?` | ok. Aceptar inserta la asistencia (`inscrito` si hay inscripción confirmada o es entrada libre; si no, `excepcional`, aunque supere el aforo); si ya existe, solo cierra el conflicto. Errores: `SIN_PERMISO` (no es ORG), `CONFLICTO_YA_RESUELTO`, `DATOS_INCOMPLETOS`. Se audita (`conflicto_resuelto`) | RN-59 | ORG |
| `activar_plantilla` | `p_plantilla_id`, `p_activa` (`true` por defecto; `false` la deja sin usar y vuelve el diseño de Eventia) | ok. Desactiva la anterior del mismo `(evento, tipo)`. Errores: `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `EVENTO_NO_DISPONIBLE` | RN-60, RN-60b | ORG |
| `destinatarios_constancia` | `p_evento_id`, `p_filtro` (`todos`/`asistieron` = solo elegibles), `p_concepto` (`participante`/`responsable`) | `[{perfil_id, nombre, correo, elegible, asistidas, base, constancia_id?, folio?, archivo_listo}]` (sin teléfono, RN-90). Errores: `SIN_PERMISO`, `DATOS_INCOMPLETOS` | RN-62 | ORG |
| `emitir_constancias` | `p_evento_id`, `p_plantilla_id` (nulo = la activa del evento, si no la de su raíz, si no el diseño de Eventia), `p_perfil_ids[]` (1–1000), `p_concepto` | `[{perfil_id, resultado, constancia_id?, folio?}]` con `resultado ∈ {EMITIDA, EXISTENTE, NO_ELEGIBLE}`. Errores: `EVENTO_NO_TERMINADO` (D62), `EVENTO_NO_DISPONIBLE` (cancelado), `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `DATOS_INCOMPLETOS` (concepto, lista o plantilla ajena). Aviso `constancia_emitida` por cada nueva; auditoría `constancias_emitidas` si hubo nuevas | RN-61…63, RN-62a | ORG |
| `datos_constancias` | `p_evento_id`, `p_folios[]` | datos del PDF: folio, nombre, evento, principal, concepto, fecha, plantilla. Solo para la Edge Function, que la llama con el JWT de quien invoca. Error: `SIN_PERMISO` | D63 | ORG |
| `mis_constancias` | — | `[{constancia_id, folio, concepto, emitida_en, archivo_url?, evento_id, evento, evento_principal?, termina_en}]` (P11) | RN-90 | PART |
| `gafetes_disponibles` | — | `[{evento_id, nombre, lugar, inicia_en, termina_en, plantilla_id?, plantilla_archivo?, plantilla_configuracion?}]`: un renglón por raíz o autónomo sin terminar con inscripción confirmada propia (P10) | RN-64, D59 | PART |
| `verificar_folio` | `p_folio` (sin importar mayúsculas ni espacios) | una fila `{valido, nombre?, evento?, evento_principal?, concepto?, fecha?}`; sin correo ni teléfono. Más de 30 por minuto desde la misma dirección: `DEMASIADOS_INTENTOS` (paso 13) | RN-65, RN-103 | ANON |
| `reporte_evento` | `p_evento_id`, `p_actividad_id?` (una actividad del agrupador, o el propio evento) | `[{evento_id, nombre, inicia_en, termina_en, estado, requiere_inscripcion, inscritos, asistentes, normales, manuales, excepcionales, asistentes_inscritos, sesiones (D77, RN-114), porcentaje?}]`: una fila por actividad (las del agrupador, o la del propio autónomo o actividad); el RESP solo recibe las suyas. Los totales los suma el cliente con `asistentes_inscritos / inscritos` (RN-81). Errores: `SIN_PERMISO` (no es ORG ni RESP del evento, o no existe), `DATOS_INCOMPLETOS` (actividad ajena), `CUENTA_SUSPENDIDA` | RN-80…81 | ORG/RESP |
| `reporte_asistencia_detalle` | `p_evento_id`, `p_actividad_id?` (igual que `reporte_evento`) | `[{actividad_id, actividad, inicia_en, nombre, correo, inscrito, asistio, tipo_registro?, metodo_registro?, escaneado_en?, registrado_por?, sesion_id?, sesion_inicia_en?}]`: un renglón por inscrito confirmado y por asistente sin inscripción (y por sesión, D77); sin teléfono. Errores: `SIN_PERMISO`, `DATOS_INCOMPLETOS`, `CUENTA_SUSPENDIDA` | RN-83, D74 | RESP/ORG |
| `marcar_notificacion_leida` | `p_id?` (sin id: todas las propias) | número de avisos que cambiaron (0 si es ajena, inexistente o ya leída). Error: `CUENTA_SUSPENDIDA` | RN-72 | PART |
| `suspender` / `reactivar` | `p_entidad` (`organizacion`/`evento`/`usuario`), `p_id`, `p_motivo` (solo suspender) | `true` si cambió; `false` si ya estaba así (sin auditoría nueva). Errores: `MOTIVO_REQUERIDO`, `SIN_PERMISO` (no es ADM, o se suspendería a sí mismo), `DATOS_INCOMPLETOS` (entidad fuera del catálogo o inexistente), `CUENTA_SUSPENDIDA`. Audita `suspension` (`{motivo}`) o `reactivacion` (`{motivo_anterior, suspendido_desde}`); `evento_id` solo si la entidad es un evento | RN-93…95 | ADM |

La bitácora se lee con `SELECT` sobre la vista `bitacora` (paso 12: `id, creado_en, accion, entidad, entidad_id, evento_id, evento_nombre, raiz_id, raiz_nombre, actor_id?, actor_nombre, actor_correo?, afectado_nombre?, afectado_correo?, detalle`; mismo filtro que la RLS de `auditoria`, RN-102); no tiene RPC. Toda RPC de escritura valida además que el usuario no esté suspendido (`CUENTA_SUSPENDIDA`) y escribe en `auditoria` cuando RN-101 lo pide.

**Edge Function** `generar_constancias` (`POST {evento_id, folios[]}`, 1–50 folios, sesión obligatoria, comprobada dentro de la función con `auth.getUser()` porque `verify_jwt = false`, D79): llama a `datos_constancias` con el JWT de quien invoca (la BD decide el permiso), compone cada PDF con la plantilla con que se emitió (o el diseño de Eventia), lo sube a `constancias/{evento_id}/{folio}.pdf` y fija `archivo_url` con la service_role del servidor. Devuelve `{generadas: folio[], fallidas: [{folio, error}]}`; el cliente manda lotes de 25 y reintenta solo las fallidas (D4, RN-63). Errores de la llamada: `SIN_SESION` (401), `DATOS_INCOMPLETOS` (400), `SIN_PERMISO` (403). El cliente (`codigoDeFuncion`) añade `SESION_RECHAZADA` (401 del gateway), `FUNCION_NO_DESPLEGADA` (404), `HTTP_<n>` y `SIN_CONEXION`, y P20 muestra el motivo. El QR apunta a `SITIO_URL/verificar/{folio}` (variable de entorno; en local, el origen del navegador).

### Resultado de `registrar_asistencia`
```ts
type ResultadoEscaneo =
  | 'OK' | 'QR_INVALIDO' | 'CREDENCIAL_REVOCADA' | 'YA_REGISTRADO'
  | 'SIN_INSCRIPCION' | 'EVENTO_NO_ACTIVO' | 'SIN_CAPACIDAD' | 'NO_AUTORIZADO'
  | 'DEMASIADOS_INTENTOS';
```
UI (RF10, RNF10, `14`): `OK` verde «Acceso registrado» · `SIN_INSCRIPCION` amarillo (botón excepcional si `puede_excepcional`) · `YA_REGISTRADO` gris con la hora del primer registro · el resto rojo, cada uno con su texto (`src/lib/acceso.ts`). Siempre ícono + texto + color. Verde y gris se cierran solos a los 2 s; rojo y amarillo esperan «Siguiente escaneo» (D55). Si la llamada no llega al servidor, rojo «Sin conexión» con «Reintentar», que reusa el mismo `id_cliente` (RN-57).

## Códigos de error (`MESSAGE`)
| Código | Texto UI |
|---|---|
| `NO_AUTENTICADO` | Inicia sesión para continuar. |
| `SIN_PERMISO` | No tienes permiso para esta acción. |
| `ACTIVIDAD_LLENA` | La actividad ya no tiene cupo. |
| `EVENTO_LLENO` | El evento alcanzó su aforo general. |
| `YA_INSCRITO` | Ya estás inscrito. |
| `YA_ASISTIO` | No puedes cancelar: ya registraste asistencia. |
| `INSCRIPCION_CERRADA` | Las inscripciones están cerradas. |
| `TRANSICION_INVALIDA` | Ese cambio de estado no está permitido. |
| `PADRE_NO_AGRUPADOR` | El evento padre debe ser agrupador. |
| `FECHAS_FUERA_DE_RANGO` | Las fechas deben estar dentro del evento. |
| `TIENE_ACTIVIDADES` | El evento tiene actividades: ajústalas o elimínalas primero. (Un agrupador con hijas no deja de serlo.) |
| `INVITACION_NO_EXISTE` / `_REVOCADA` / `_VENCIDA` / `_AGOTADA` | Código de invitación no válido (con motivo). |
| `OBSERVACIONES_REQUERIDAS` | Escribe el motivo del rechazo. |
| `MOTIVO_REQUERIDO` | Escribe el motivo: es obligatorio. (Entrada excepcional RN-55 y suspensión RN-93.) |
| `SOLICITUD_YA_RESUELTA` | Esta solicitud ya fue resuelta. |
| `SOLICITUD_NO_REENVIABLE` | Solo puedes reenviar una solicitud rechazada. |
| `DATOS_INCOMPLETOS` | Faltan datos obligatorios o no son válidos. (Al publicar, RN-06; en solicitudes, falta la organización o la decisión no es válida.) |
| `ORGANIZACION_EXISTE` | Ya existe una organización con ese nombre: búscala en la lista. (BD-03, D36) |
| `ORGANIZACION_SUSPENDIDA` | Esta organización está suspendida. (RN-13) |
| `AFORO_EXCEDE_PADRE` | El aforo de la actividad no puede superar el del evento. |
| `EVENTO_SUSPENDIDO` | Este evento está suspendido. |
| `CUENTA_SUSPENDIDA` | Tu cuenta está suspendida. Contacta al administrador. |
| `USUARIO_NO_EXISTE` | No hay ninguna cuenta con ese correo. |
| `SESION_FUERA_DE_RANGO` | Cada sesión debe quedar dentro de las fechas del evento. |
| `SESIONES_TRASLAPADAS` | Dos sesiones se traslapan. Corrige las horas. |
| `SESION_CON_ASISTENCIAS` | No se puede quitar una sesión que ya tiene asistencias. |
| `EVENTO_CON_ASISTENCIAS` | Este evento ya tiene asistencias registradas sin sesiones; no se pueden agregar sesiones ahora. |
| `YA_ES_ORGANIZADOR` | Esa persona ya es organizadora principal de este evento: no necesita otro rol. |
| `ULTIMO_ORGANIZADOR` | No puedes retirar al único organizador del evento. |
| `HORARIO_TRASLAPADO` | Ya estás inscrito en otra actividad a esa hora. (D53) |
| `COLABORACION_TRASLAPADA` | No puedes unirte: tienes un conflicto de horario con otro evento en el que estás inscrito o colaboras. (RN-27a) |
| `CANCELACION_CERRADA` | La actividad ya empezó: ya no puedes cancelar. (D54) |
| `EVENTO_NO_DISPONIBLE` | Este evento fue cancelado: ya no admite cambios. (D51, D62) |
| `EVENTO_NO_TERMINADO` | Las constancias se emiten cuando el evento termina o se cierra. (D62) |
| `CONFLICTO_YA_RESUELTO` | Este conflicto ya fue resuelto. |
| `DEMASIADOS_INTENTOS` | Demasiados intentos. Espera un momento. |

## Rutas de la PWA (React Router)
| Ruta | Pantalla | Acceso |
|---|---|---|
| `/login`, `/registro` | P1, P2 | ANON |
| `/` , `/eventos` | P5 Catálogo | ANON |
| `/eventos/:id` | P6 Detalle | ANON |
| `/actividades/:id` | P7 Detalle de actividad: vive dentro de P6 (`/eventos/:id` muestra cupos e inscripción de una actividad o de un evento autónomo, también sin sesión); la ruta lleva a `/eventos/:id` | ANON |
| `/perfil` | P3 | PART |
| `/notificaciones` | P4 | PART |
| `/mis-inscripciones` | P8 | PART |
| `/calendario` | P9 | PART |
| `/gafete` | P10 | PART |
| `/constancias` | P11 | PART |
| `/solicitar-evento`, `/mis-solicitudes` | P12, P13. `/solicitar-evento?reenviar=:id` abre P12 con la solicitud rechazada para corregirla y reenviarla (RN-15) | PART |
| `/organizar` | P14 | miembro |
| `/organizar/nuevo`, `/organizar/:id/editar` | P15 (`/nuevo` lleva a `/solicitar-evento`: un raíz solo nace de una solicitud, RN-08) | ORG |
| `/organizar/:id/actividades` | P16 | ORG |
| `/organizar/:id/colaboradores` | P17 | ORG |
| `/organizar/:id/inscritos` | P18 | STAFF/RESP/ORG |
| `/organizar/:id/plantillas` | P19 | ORG |
| `/organizar/:id/emision` | P20 | ORG |
| `/organizar/:id/reportes` | P21 | RESP/ORG |
| `/organizar/:id/conflictos` | P31 Revisión de conflictos (sin diseño) | ORG |
| `/organizar/:id/bitacora` | P32 Bitácora del evento (sin diseño) | ORG |
| `/organizar/:id/configuracion` | P33 Configuración de operación: va dentro de P15; la ruta lleva a `/organizar/:id/editar#operacion` | ORG |
| `/mis-actividades` | P22 | RESP |
| `/organizar/:id/sesiones` | P35 Sesiones diarias de un autónomo o una actividad (D77) | ORG |
| `/organizar/:id/descripcion` | P22 Editar descripción de una actividad asignada (D67) | RESP |
| `/acceso` | P23 | STAFF/RESP/ORG |
| `/acceso/escaner` | P24 + P25 (resultado) + P26 (modal) | idem |
| `/acceso/cola` | P27 | idem |
| `/admin/solicitudes`, `/admin/solicitudes/:id` | P28, P29 | ADM |
| `/admin/supervision` | P30 (incluye suspender y reactivar) | ADM |
| `/admin/bitacora` | P32 Bitácora completa (sin diseño) | ADM |
| `/recuperar-contrasena` | P34 Recuperar contraseña: pedir el enlace | ANON |
| `/recuperar-contrasena/nueva` | P34 Nueva contraseña (destino del enlace del correo; entra con la sesión de recuperación) | ANON |
| `/privacidad` | aviso de privacidad (D12; paso 13) | ANON |
| `/verificar` | verificación pública (escribir el folio) | ANON |
| `/verificar/:folio` | verificación pública | ANON |
| `/unirse`, `/unirse/:codigo` | Canje de invitación: con el enlace, el código viene escrito y se confirma; sin él, se teclea. Se llega desde Perfil, «Tengo un código» (D52) | PART |

`/acceso?de=<id>` (hallazgo 09) muestra solo ese evento (o su actividad) y enlaza a «Ver todas»; sin el parámetro, todo lo que el usuario puede escanear.
