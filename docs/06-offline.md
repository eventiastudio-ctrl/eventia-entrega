# 06 · Especificación del modo sin conexión (PWA)

Cubre RF23, RF12, RF29, RF30, RNF04, RNF11, RNF16, RNF17, RNF20, RNF21. Estado: aprobado (D20, D21, D35, D56). Construido en el paso 9 (`src/lib/offline.ts`, `almacen.ts`, `sincronizacion.ts`; migración `017`).

## Qué funciona sin conexión
| Función | Sin conexión | Requisito previo |
|---|---|---|
| Ver mi QR (P10) | ✅ | Haber abierto la app con conexión alguna vez (credencial en caché) |
| Ver mi calendario/inscripciones | ❌ en v1 · **implementación futura** | Hoy estas pantallas piden los datos al servidor y sin red muestran el aviso de falta de conexión. Futuro **[PROPUESTA]**: guardar en IndexedDB la última lista de inscripciones (solo lectura, con fecha de la copia, borrada al cerrar sesión como la credencial) para consultarla sin red |
| Escanear y registrar asistencia | ✅ | Haber hecho la precarga con conexión («Iniciar escaneo» o «Actualizar precarga») |
| Registro manual por nombre o correo | ✅ | Igual; busca solo en los inscritos de la precarga (RN-58) |
| Inscribirse, cancelar, emitir, reportes | ❌ | Requieren servidor (aforo) |

## Almacenamiento (IndexedDB)
| Store | Clave | Contenido |
|---|---|---|
| `credencial` | `perfil_id` | `codigo`, `nombre`, `estado`, `cacheado_en` |
| `snapshot_actividad` | `evento_id` | `descargado_en`, `expira_en` (= `termina_en` del evento), aforo, `permite_excepcional`, `inscritos_confirmados`, `sesiones` (D77: `[{id, inicia_en, termina_en}]`), filas `{codigo, perfil_id, nombre, correo, inscrito, revocada, ya_asistio, asistio_sesiones}`. Viene de `snapshot_actividad` |
| `cola_asistencias` | `id_cliente` (UUID) | `evento_id`, `evento_nombre`, `registrado_por`, `codigo?`, `perfil_id?`, `nombre?`, `tipo` (`inscrito`/`excepcional`), `metodo` (`qr`/`manual`), `motivo?`, `escaneado_en`, `estado_local` (`pendiente`/`sincronizando`/`sincronizada`/`en_revision`/`rechazada`), `intentos`, `proximo_intento?`, `motivo_resultado?`, `detalle?` |
| `estado_sync` | `evento_id` | `ultima_precarga`, `ultima_sincronizacion`, `ultimo_error?` (RNF20) |

**Datos mínimos (RNF16, D21):** la precarga solo trae a los inscritos de la actividad elegida, con nombre y correo para el registro manual; nunca teléfono. Se borra (a) al cerrar sesión, (b) cuando el servidor responde `NO_AUTORIZADO` porque se retiró el rol, y (c) al abrir la app después de `expira_en`. La credencial propia en caché se borra al cerrar sesión.

**Cierre de sesión y cola (O10):** al cerrar sesión se borran precargas, credencial y `estado_sync`; la **cola no se borra**, porque son accesos que ya ocurrieron. Cada elemento lleva `registrado_por` y solo lo sincroniza esa misma cuenta cuando vuelve a entrar en el dispositivo. Si quedan pendientes, «Cerrar sesión» avisa cuántos y pide confirmar.

**Persistencia (RNF17):** la cola vive en IndexedDB y sobrevive al cierre de la app y del navegador. Se pide `navigator.storage.persist()` al iniciar el primer escaneo.

**Estado visible (RNF20):** la barra del escáner muestra conexión sí/no, número de pendientes, fecha y hora de la última precarga y de la última sincronización. Si no hay precarga ni conexión, aviso bloqueante (RF23).

Service Worker: precache de la app shell (Workbox) y `registerType: 'autoUpdate'`. Los datos van en IndexedDB, no en la caché HTTP.

## Validación local (algoritmo)
El escáner es **en línea primero**: con red llama a `registrar_asistencia`. Si no hay red, o la llamada no llega (error sin código del contrato), valida contra la precarga y encola **con el mismo `id_cliente`**: si la llamada sí había llegado, la sincronización responde `DUPLICADO` y no se duplica.
```
al escanear codigo (o elegir perfil_id en el registro manual):
  fila = snapshot.filas.find(codigo | perfil_id)
  si fila.revocada                  → ROJO CREDENCIAL_REVOCADA
  si el evento tiene sesiones y ninguna admite acceso ahora → ROJO EVENTO_NO_ACTIVO (D77; el servidor lo revalida)
  si en cola de la misma sesión (no rechazada ni en revisión) → GRIS YA_REGISTRADO
  si fila.ya_asistio (sin sesiones) o la sesión de ahora ∈ fila.asistio_sesiones → GRIS YA_REGISTRADO
  si entrada libre                  → encolar → VERDE (provisional si no hay fila, D56)
  si fila.inscrito                  → encolar(tipo=inscrito) → VERDE
  si no (sin fila o sin inscripción):
      AMARILLO («No está en la precarga» si no hay fila, D56)
      con «Entrada excepcional» si permite_excepcional y capacidad_local > 0
capacidad_local = capacidad_disponible de la precarga − excepcionales encoladas después de descargarla
                  (null = sin límite; RN-55 y RN-33 los calcula el servidor al descargar)
```
D56 cambió lo que aquí decía antes (código fuera de la precarga → rojo): una credencial regenerada después de la precarga ya no se queda sin entrar. Tras un `OK` en línea, la fila se marca `ya_asistio` en la precarga.

**Sesiones diarias (D77).** Si el evento tiene sesiones, la precarga las trae y marca por persona a cuáles ya asistió (`asistio_sesiones`). El escáner usa la sesión que admite acceso a la hora del escaneo; el servidor la vuelve a calcular con la hora original (`escaneado_en`) al sincronizar, así un escaneo hecho en la sesión de ayer y enviado hoy se asigna a ayer. Un escaneo fuera de toda sesión queda como conflicto `EVENTO_NO_ACTIVO` (RN-59).

## Sincronización
- Disparadores: evento `online`, botón «Sincronizar ahora» (P27), al abrir la app (con sesión) y cada 30 s mientras haya algo cuyo reintento ya toque. No se usa Background Sync: no todos los navegadores lo tienen y la app abierta ya cubre el caso del escáner.
- Envío por lotes (≤ 50) a `sincronizar_asistencias`. Orden por `escaneado_en` ascendente.
- **Idempotencia:** `id_cliente` único. Reenviar el mismo elemento nunca duplica; devuelve `DUPLICADO` y se marca sincronizada. Si el `id_cliente` ya está en `conflictos_asistencia` se repite su respuesta (pendiente → `CONFLICTO`, rechazado → `RECHAZADO`, aceptado → `DUPLICADO`): así un elemento que se reenvía porque la app se cerró a mitad del lote no pierde su estado «en revisión».
- Un elemento que quedó `sincronizando` (la app se cerró antes de recibir la respuesta) se vuelve a enviar.
- Reintentos con *backoff* exponencial (5 s, 15 s, 45 s, 2 min, 5 min y luego cada 10 min). Errores de red no cambian el estado a `rechazada`.

## Reglas de conflicto (el servidor manda)
El servidor re-valida cada elemento **con la hora original** (`escaneado_en`) y el estado actual. Lo que no puede aceptar pero sí ocurrió físicamente va a **revisión del organizador** (`conflictos_asistencia`, RN-59, D20):

| Situación al sincronizar | Resultado | Acción |
|---|---|---|
| Todo válido | `OK` | INSERT con `origen='sin_conexion'`, `sincronizado_en=now()` |
| `id_cliente` ya existe | `DUPLICADO` | Marcar sincronizada |
| Ya hay asistencia `(evento, perfil)` de otro dispositivo | `CONFLICTO (YA_REGISTRADO)` | Se conserva la primera que llegó al servidor; el conflicto queda para que el ORG lo cierre |
| Inscripción cancelada después de la precarga | `CONFLICTO (INSCRIPCION_CANCELADA)` | Revisión del ORG |
| Credencial revocada después de la precarga | `CONFLICTO (CREDENCIAL_REVOCADA)` | Revisión del ORG (se identifica por el `perfil_id` de la precarga) |
| Excepcional que supera el aforo | `CONFLICTO (SIN_CAPACIDAD)` | Revisión del ORG; si acepta, se registra aunque supere el aforo |
| Fuera de ventana u hora del dispositivo incorrecta | `CONFLICTO (EVENTO_NO_ACTIVO)` | Revisión del ORG |
| Escáner sin autorización vigente (rol retirado, cuenta suspendida) | `RECHAZADO (NO_AUTORIZADO)` | Cola `rechazada`; se borra la precarga |
| Código que nunca existió (incluido el provisional de D56) | `RECHAZADO (QR_INVALIDO)` | Cola `rechazada` |
| Evento cancelado o suspendido | `RECHAZADO (EVENTO_NO_ACTIVO)` | Cola `rechazada` |

Tras cada lote se muestra el resumen «n sincronizadas, m en revisión, k rechazadas» (RF12). Los rechazos no se borran solos: aparecen en P27 con motivo. Los conflictos se resuelven en P31 (`03` §16) y se notifican a los ORG (`asistencias_en_revision`).

## Reloj del dispositivo
`escaneado_en` es la hora del dispositivo y puede estar mal. El servidor guarda también `sincronizado_en`. Si `escaneado_en` está en el futuro respecto al servidor, o queda fuera de la ventana de RN-53, va a revisión como `CONFLICTO (EVENTO_NO_ACTIVO)` con detalle «hora del dispositivo incorrecta».

## Registro de errores (RNF21)
Los errores de sincronización (red, respuesta inesperada) se guardan en `estado_sync.ultimo_error` (paso 9). Paso 13: si falla un lote con red, el error también va al registro del servidor (`errores_cliente`, origen `sincronizacion`; `10` §Observabilidad). Sin red no se registra: es lo esperado y ya lo muestra el estado de sincronización.

## Pruebas obligatorias
Ver `08-plan-pruebas.md` §Offline. Mínimo: escanear sin red, recargar la app, volver la red y verificar 0 duplicados con 2 dispositivos escaneando al mismo participante.
