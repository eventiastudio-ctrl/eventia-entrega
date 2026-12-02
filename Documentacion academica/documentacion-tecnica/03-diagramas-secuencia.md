# 03 · Diagramas de secuencia

Cada flujo indica requisitos (`RF`), pantallas (`P#` del PDF de interfaces), reglas (`RN`) y RPC (`05-contratos-rpc.md`).

Participantes comunes: **UI** (React PWA) · **SW** (Service Worker + IndexedDB) · **API** (Supabase PostgREST/RPC con RLS) · **Auth** (Supabase Auth) · **DB** (PostgreSQL) · **ST** (Storage).

Renderizar con https://mermaid.live, `mmdc`, o directo en GitHub/VS Code.

---

## 1. Registro e inicio de sesión
RF01, RF16, RF20 · P1, P2, P3, P34 · RN-40, RN-92

```mermaid
sequenceDiagram
    actor U as Usuario
    participant UI
    participant Auth
    participant DB
    U->>UI: Completa registro (nombre, correo, telefono?, contraseña)
    UI->>UI: Valida formato y que contraseñas coincidan
    UI->>Auth: signUp(correo, contraseña, metadata nombre/telefono)
    Auth-->>UI: sesión o error (correo ya usado)
    Auth->>DB: Trigger on auth.users INSERT
    DB->>DB: INSERT perfiles (id = auth.uid, rol_plataforma = usuario)
    DB->>DB: INSERT credenciales (perfil_id, codigo aleatorio, estado = activa)
    UI-->>U: Redirige al destino previo o al catálogo (P5)
    Note over U,DB: Inicio de sesión
    U->>UI: Correo y contraseña
    UI->>Auth: signInWithPassword
    alt credenciales válidas
        Auth-->>UI: sesión (JWT + refresh)
        UI->>API: SELECT perfiles WHERE id = uid
        UI-->>U: Navega al destino previo (?siguiente=) o al catálogo (RN-106)
    else inválidas
        Auth-->>UI: error
        UI-->>U: Mensaje genérico sin revelar cuál campo falló
    end
    opt Recuperar contraseña (P34, RF16, RN-108)
        U->>UI: Correo en /recuperar-contrasena
        UI->>Auth: resetPasswordForEmail(correo, redirectTo /recuperar-contrasena/nueva)
        UI-->>U: «Si existe una cuenta…» (misma respuesta siempre)
        Auth-->>U: Correo con enlace
        U->>UI: Abre el enlace (sesión de recuperación en la URL)
        UI->>Auth: updateUser(password)
        UI-->>U: Contraseña cambiada, sesión iniciada
    end
```

## 2. Solicitud de evento y resolución por administrador
RF02, RF24, RF26, RF03 · P12, P13, P28, P29 · RN-08, RN-10…15, RN-70

```mermaid
sequenceDiagram
    actor O as Solicitante
    actor A as Administrador
    participant UI
    participant API
    participant DB
    O->>UI: Llena formulario (organización, nombre, tipo, descripción, justificación, fechas)
    UI->>API: rpc crear_solicitud(...)
    API->>DB: INSERT organizaciones si es nueva
    API->>DB: INSERT solicitudes_evento (estado = pendiente)
    API->>DB: INSERT notificaciones para cada administrador (solicitud_nueva)
    API-->>UI: solicitud_id
    UI-->>O: Muestra P13 con estado pendiente

    A->>UI: Abre bandeja P28 filtrando por pendiente
    UI->>API: SELECT solicitudes_evento (RLS: solo ADM)
    A->>UI: Abre detalle P29
    alt Aprueba
        UI->>API: rpc resolver_solicitud(id, aprobar, observaciones?)
        API->>DB: Verifica ADM y estado = pendiente
        API->>DB: INSERT eventos (raiz, estado = borrador, creado_por = solicitante)
        API->>DB: INSERT membresias_evento (organizador_principal)
        API->>DB: UPDATE solicitudes_evento (aprobada, evento_id, revisado_por, revisado_en)
        API->>DB: INSERT notificaciones (solicitud_resuelta al solicitante)
        API-->>UI: evento_id
    else Rechaza
        UI->>API: rpc resolver_solicitud(id, rechazar, observaciones)
        API->>DB: Exige observaciones no vacías
        API->>DB: UPDATE solicitudes_evento (rechazada)
        API->>DB: INSERT notificaciones (solicitud_resuelta)
        API-->>UI: ok
    end
    API->>DB: INSERT auditoria (solicitud_aprobada o solicitud_rechazada)
    Note over API,DB: Todo en una sola transacción. Si falla algo, nada se guarda. Si ya no estaba pendiente, SOLICITUD_YA_RESUELTA y la bandeja se recarga.

    opt Rechazada: corregir y reenviar (RF26, RN-15)
        O->>UI: Abre Mis solicitudes (P13), lee observaciones y corrige
        UI->>API: rpc reenviar_solicitud(id, datos corregidos)
        API->>DB: Verifica solicitante y estado = rechazada
        API->>DB: INSERT revisiones_solicitud (datos anteriores, decisión, observaciones)
        API->>DB: UPDATE solicitudes_evento (datos nuevos, pendiente, limpia revisión)
        API->>DB: INSERT notificaciones (solicitud_nueva a ADM) + auditoria
        API-->>UI: ok
    end
```

## 3. Crear evento, actividades y publicar
RF04, RF05 · P14, P15, P16 · RN-01…07

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI
    participant API
    participant DB
    participant ST as Storage
    O->>UI: Edita datos del evento raíz (P15)
    opt Sube portada
        UI->>ST: upload cover (ruta eventos/{id}/portada)
        ST-->>UI: ruta
    end
    UI->>API: UPDATE eventos SET ... (RLS: ORG del evento)
    API->>DB: Valida CHECK (fechas, aforo) y triggers
    DB-->>API: ok o error de constraint
    API-->>UI: evento actualizado

    O->>UI: Nueva actividad (P16)
    UI->>API: INSERT eventos (evento_padre_id = raíz, estado = borrador)
    API->>DB: Trigger valida padre agrupador (RN-02) y fechas dentro del padre (RN-07)
    alt válido
        DB-->>UI: actividad creada
    else inválido
        DB-->>UI: error con código (PADRE_NO_AGRUPADOR, FECHAS_FUERA_DE_RANGO)
    end

    O->>UI: Asigna responsable (usuario ya miembro)
    UI->>API: INSERT membresias_evento (rol = responsable_actividad, evento_id = actividad)

    O->>UI: Publicar
    UI->>API: rpc cambiar_estado_evento(id, publicado)
    API->>DB: Verifica transición válida (RN-04) y padre publicado (RN-06)
    DB-->>UI: ok
    Note over UI,DB: Ahora aparece en el catálogo P5 para ANON
```

## 4. Invitación y canje de código
RF06 · P17 · RN-20…23

```mermaid
sequenceDiagram
    actor O as Organizador
    actor C as Colaborador
    participant UI
    participant API
    participant DB
    O->>UI: Genera código (rol, usos máximos, vencimiento)
    UI->>API: rpc crear_invitacion(evento_id, rol, usos?, expira?)
    API->>DB: Verifica ORG, evento no cancelado ni suspendido (D51) y rol distinto de organizador_principal
    API->>DB: INSERT invitaciones (codigo aleatorio, estado = activa)
    API-->>UI: codigo
    O-->>C: Comparte el código fuera de la app

    C->>UI: Ingresa código
    UI->>API: rpc canjear_invitacion(codigo)
    API->>DB: SELECT invitacion FOR UPDATE
    alt ya tenía esa membresía
        API-->>UI: evento_id y rol (no consume uso ni avisa, RN-22)
    else activa, no vencida, con usos disponibles, evento no cancelado ni suspendido
        API->>DB: INSERT membresias_evento ON CONFLICT DO NOTHING
        API->>DB: INSERT notificaciones (colaborador_unido al organizador)
        API-->>UI: evento_id y rol
    else inválida
        API-->>UI: error (INVITACION_REVOCADA, INVITACION_VENCIDA, INVITACION_AGOTADA, INVITACION_NO_EXISTE, EVENTO_NO_DISPONIBLE, EVENTO_SUSPENDIDO)
    end

    O->>UI: Revoca código
    UI->>API: rpc revocar_invitacion(id)
    API->>DB: UPDATE estado = revocada, revocada_en = now()
    Note over API,DB: Membresías ya concedidas se conservan (RN-23)
```

## 5. Inscripción con control de aforo
RF07, RF08 · P5, P6, P7, P8 · RN-30…35

```mermaid
sequenceDiagram
    actor P as Participante
    participant UI
    participant API
    participant DB
    P->>UI: Pulsa Inscribirme en la actividad (P7)
    UI->>API: rpc inscribirse(evento_id)
    API->>DB: BEGIN
    API->>DB: SELECT actividad y raíz FOR UPDATE
    API->>DB: SELECT raíz y luego actividad FOR UPDATE (orden fijo, sin interbloqueos)
    API->>DB: Verifica no suspendido, publicado, requiere_inscripcion, no agrupador, no terminado (RN-31)
    API->>DB: Busca inscripción previa (evento_id, perfil_id)
    alt ya confirmada
        API-->>UI: error YA_INSCRITO
    else traslapa con otra inscripción confirmada (D53)
        API-->>UI: error HORARIO_TRASLAPADO
    else sin cupo en actividad (RN-32)
        API-->>UI: error ACTIVIDAD_LLENA
    else participante nuevo en el raíz y raíz lleno (RN-33)
        API-->>UI: error EVENTO_LLENO
    else hay cupo
        API->>DB: INSERT o reactiva inscripciones (confirmada)
        API->>DB: INSERT notificaciones (inscripcion_confirmada)
        API->>DB: COMMIT
        API-->>UI: inscripcion y cupos_restantes
        UI-->>P: Botón cambia a Cancelar inscripción
    end
```

## 6. Cancelar inscripción
RF07 · P7, P8 · RN-36

```mermaid
sequenceDiagram
    actor P as Participante
    participant UI
    participant API
    participant DB
    P->>UI: Cancelar inscripción
    UI->>UI: Confirmación
    UI->>API: rpc cancelar_inscripcion(evento_id)
    API->>DB: SELECT inscripción propia FOR UPDATE
    alt existe asistencia ligada
        API-->>UI: error YA_ASISTIO
    else ya empezó (D54)
        API-->>UI: error CANCELACION_CERRADA
    else confirmada
        API->>DB: UPDATE estado = cancelada, cancelada_en = now()
        API->>DB: INSERT notificaciones (inscripcion_cancelada)
        API-->>UI: ok
        UI-->>P: Cupo liberado, actividad sale de calendario
    end
```

## 7. Mostrar gafete QR (disponible sin conexión)
RF09, RF25 · P10 · RN-40…43

```mermaid
sequenceDiagram
    actor P as Participante
    participant UI
    participant SW
    participant API
    participant ST as Storage
    P->>UI: Abre Mi gafete
    UI->>SW: Lee credencial en caché
    alt hay caché
        SW-->>UI: codigo, nombre
    else no hay y hay conexión
        UI->>API: SELECT credenciales WHERE perfil_id = uid
        API-->>UI: codigo y estado
        UI->>SW: Guarda en IndexedDB
    end
    UI->>UI: Genera QR local desde codigo
    UI-->>P: QR grande + nombre + aviso funciona sin conexión
    opt Descargar PDF
        UI->>API: rpc gafetes_disponibles (uno por evento raíz, D59)
        UI->>ST: Obtiene la imagen de la plantilla gafete activa (si hay · si no, diseño de Eventia)
        UI->>UI: Compone PDF (plantilla + nombre + QR)
        UI-->>P: Descarga gafete.pdf
    end
    Note over UI,SW: El QR contiene solo el código (RN-41)
```

## 8. Escaneo de asistencia en línea
RF10, RF29 · P23, P24, P25 · RN-50…58, RN-103

```mermaid
sequenceDiagram
    actor S as Personal
    participant UI
    participant API
    participant DB
    S->>UI: Elige evento y actividad (P23) e inicia escaneo
    UI->>UI: Cámara lee QR, obtiene codigo
    UI->>UI: Genera id_cliente UUID y escaneado_en = ahora
    UI->>UI: Si no tiene forma de código (43 caracteres base64url), QR_INVALIDO local sin llamar
    UI->>API: rpc registrar_asistencia(codigo, evento_id, id_cliente, escaneado_en)
    API->>DB: Verifica STAFF/RESP/ORG autorizado y no suspendido (RN-51) y límite de 60/min (RN-103)
    Note over API,DB: Implementación (016): el id_cliente repetido se revisa justo después del límite, antes de validar la credencial, para que un reintento devuelva lo mismo aunque la ventana ya haya cerrado
    API->>DB: SELECT credencial por codigo
    alt no existe
        API-->>UI: QR_INVALIDO
    else revocada
        API-->>UI: CREDENCIAL_REVOCADA
    else actividad no activa o fuera de ventana
        API-->>UI: EVENTO_NO_ACTIVO
    else id_cliente ya existe
        API-->>UI: resultado previo (idempotente)
    else ya hay asistencia (evento, perfil)
        API-->>UI: YA_REGISTRADO
    else tiene inscripción confirmada
        API->>DB: INSERT asistencias (inscrito, origen = en_linea)
        API-->>UI: OK + nombre del participante
    else sin inscripción
        API-->>UI: SIN_INSCRIPCION + puede_excepcional
    end
    UI-->>S: Pantalla verde, roja, gris o amarilla con ícono y texto (P25, RNF10)
    Note over UI,S: Verde y gris se cierran solos a los 2 s · rojo y amarillo esperan el botón (D55)
    S->>UI: Siguiente escaneo
```

### 8b. Registro manual de respaldo (RF29, RN-58)
```mermaid
sequenceDiagram
    actor S as Personal
    participant UI
    participant API
    participant DB
    Note over S,UI: La cámara falla o no hay permiso
    S->>UI: Abre Registro manual y escribe nombre o correo
    alt con conexión
        UI->>API: rpc buscar_inscritos(evento_id, texto)
        API-->>UI: coincidencias (nombre, correo, estado)
    else sin conexión
        UI->>UI: Busca en la precarga (06)
    end
    S->>UI: Elige a la persona y confirma
    UI->>API: rpc registrar_asistencia(perfil_id, evento_id, id_cliente, escaneado_en, metodo = manual)
    API->>DB: Mismas validaciones que el escaneo
    API->>DB: INSERT asistencias (metodo_registro = manual, registrado_por) + auditoria
    API-->>UI: resultado
```

## 9. Entrada excepcional
RF11 · P25, P26 · RN-54…56

```mermaid
sequenceDiagram
    actor S as Personal
    participant UI
    participant API
    participant DB
    Note over S,UI: Parte de resultado amarillo SIN_INSCRIPCION
    S->>UI: Pulsa Entrada excepcional
    UI->>API: rpc capacidad_actividad(evento_id)
    API-->>UI: permite_excepcional, capacidad_disponible
    alt no permitido o sin capacidad
        UI-->>S: Botón Autorizar deshabilitado con motivo
    else permitido
        S->>UI: Escribe motivo (obligatorio) y pulsa Autorizar
        UI->>API: rpc registrar_asistencia(codigo, evento_id, id_cliente, escaneado_en, excepcional, motivo)
        API->>DB: Revalida capacidad con bloqueo (RN-55)
        alt hay capacidad
            API->>DB: INSERT asistencias (excepcional, inscripcion_id NULL, motivo) + auditoria
            API-->>UI: OK
            UI-->>S: Verde, acceso registrado
        else se llenó entre tanto
            API-->>UI: SIN_CAPACIDAD
            UI-->>S: Rojo, no se puede autorizar
        end
    end
```

## 10. Escaneo sin conexión y sincronización
RF23, RF12, RF30 · P23, P24, P27 · RN-57, RN-59, RN-59a · `06-offline.md`

*(paso 9)* El escáner es en línea primero; si la llamada no llega, valida con la precarga y encola con el mismo `id_cliente`. Código fuera de la precarga: provisional (D56). Sincroniza al volver la red, al abrir la app, cada 30 s si toca reintentar y con «Sincronizar ahora» en P27; el resumen se muestra en P27.

```mermaid
sequenceDiagram
    actor S as Personal
    participant UI
    participant SW as SW + IndexedDB
    participant API
    participant DB
    Note over S,API: Con conexión, al iniciar escaneo
    UI->>API: rpc snapshot_actividad(evento_id)
    API-->>UI: lista codigo, perfil, nombre, correo, inscrito, ya_asistio, aforo, permite_excepcional
    UI->>SW: Guarda precarga y su fecha (RF23)

    Note over S,SW: Se pierde la conexión
    S->>UI: Escanea QR
    UI->>SW: Busca codigo en snapshot y en cola local
    alt codigo desconocido
        UI-->>S: Rojo QR_INVALIDO (solo local)
    else ya en snapshot ya_asistio o en cola
        UI-->>S: Rojo YA_REGISTRADO
    else inscrito
        UI->>SW: Encola asistencia (id_cliente, escaneado_en, origen = sin_conexion)
        UI-->>S: Verde
    else no inscrito
        UI-->>S: Amarillo, excepcional si permitido y capacidad local
    end
    UI-->>S: Contador y P27 muestran pendientes

    Note over S,DB: Regresa la conexión o pulsa Sincronizar ahora
    UI->>SW: Lee cola pendiente (por lotes)
    UI->>API: rpc sincronizar_asistencias(lote)
    loop cada elemento
        API->>DB: Revalida como registrar_asistencia usando escaneado_en original
        alt válido
            API->>DB: INSERT asistencias ON CONFLICT (id_cliente) DO NOTHING
        else no aceptable (revocada, inscripción cancelada, otro dispositivo, sobre aforo, fuera de ventana)
            API->>DB: INSERT conflictos_asistencia (pendiente, motivo)
        end
    end
    API->>DB: Si hubo conflictos, INSERT notificaciones (asistencias_en_revision a ORG)
    API-->>UI: resultado por id_cliente (OK, DUPLICADO, CONFLICTO + motivo, RECHAZADO + motivo)
    UI->>SW: Marca sincronizadas, en revisión o rechazadas
    UI-->>S: Resumen: n sincronizadas, m en revisión, k rechazadas (RF12)
```

## 11. Plantillas y emisión de constancias
RF13 · P19, P20 · RN-60…64

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI
    participant ST as Storage
    participant API
    participant DB
    O->>UI: Sube imagen PNG o JPG (P19, D60)
    UI->>ST: upload plantillas/{evento_id}/...
    O->>UI: Posiciona campos (nombre, evento, folio, QR) y guarda
    UI->>API: INSERT plantillas (configuracion jsonb, activa = false)
    O->>UI: Activar plantilla
    UI->>API: rpc activar_plantilla(id)
    API->>DB: Desactiva la anterior del mismo tipo y activa esta
    Note over UI,DB: Sin plantilla activa se usa el diseño de Eventia (D61)

    O->>UI: Emisión (P20), solo si el evento terminó o está cerrado (D62)
    UI->>API: rpc destinatarios_constancia(evento_id, filtro)
    API-->>UI: lista
    O->>UI: Vista previa y Generar
    UI->>API: rpc emitir_constancias(evento_id, plantilla_id, perfiles[], concepto)
    loop cada destinatario elegible (RN-62: % mínimo o designación)
        API->>DB: Si existe constancia, reutilizar (RN-63)
        API->>DB: Si no, genera folio único e INSERT constancias
        API->>DB: INSERT notificaciones (constancia_emitida)
    end
    API->>DB: INSERT auditoria (constancias_emitidas)
    API-->>UI: constancias con folio
    UI->>API: Invoca Edge Function generar_constancias(evento_id, folios[]) en lotes de 25
    API->>DB: datos_constancias con el JWT del ORG (permiso)
    API->>ST: Genera y sube constancias/{evento}/{folio}.pdf y fija archivo_url
    API-->>UI: generadas y fallidas (se pueden reintentar)
    Note over UI,ST: Emisión masiva: los PDF se generan en una Edge Function por lotes (D4). Solo se reintentan las fallidas (RN-63)
```

## 12. Descarga de constancia y verificación de folio
RF25, RF31 · P11 · RN-65 (verificación pública)

```mermaid
sequenceDiagram
    actor P as Participante
    actor T as Tercero
    participant UI
    participant API
    participant ST as Storage
    P->>UI: Abre Mis constancias
    UI->>API: rpc mis_constancias
    API-->>UI: lista con folio y fecha
    P->>UI: Descargar PDF
    UI->>ST: createSignedUrl(archivo_url, 60s)
    ST-->>UI: URL temporal
    UI-->>P: Descarga
    T->>UI: Abre /verificar/{folio}
    UI->>API: rpc verificar_folio(folio)
    API-->>UI: valido, nombre, evento, fecha (sin correo ni teléfono)
```

## 13. Reportes
RF22, RF14 · P18, P21 · RN-80…82

```mermaid
sequenceDiagram
    actor O as Organizador o responsable
    participant UI
    participant API
    participant DB
    O->>UI: Elige evento y actividad
    UI->>API: rpc reporte_evento(evento_id, actividad_id?)
    API->>DB: Verifica membresía con alcance
    API->>DB: Agrega inscritos, asistentes, excepcionales, manuales, % asistencia
    API-->>UI: una fila por actividad (el cliente suma los totales)
    UI-->>O: Cifras, detalle por actividad y barra de asistencia
    O->>UI: Exportar
    UI->>UI: Genera CSV en cliente
    UI-->>O: Descarga reporte.csv
```

## 14. Notificaciones
RF15 · P4 · RN-70…72

```mermaid
sequenceDiagram
    actor U as Usuario
    participant UI
    participant API
    participant DB
    Note over DB: Una función de BD inserta la notificación junto al hecho que la origina
    UI->>API: SELECT notificaciones WHERE perfil_id = uid ORDER BY creado_en DESC
    API-->>UI: lista con leida y no leidas
    UI-->>U: Insignia con contador
    U->>UI: Marcar como leída
    UI->>API: rpc marcar_notificacion_leida(id) (sin id: todas)
    Note over UI,API: Sin push ni correo. Frescura (paso 11): el contador se vuelve a pedir al enfocar la app y cada minuto · sin Realtime
```

## 15. Cancelar, cerrar o reabrir un evento (cascada)
RF04 · RN-04, RN-06, RN-16 · P14, P15

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI
    participant API
    participant DB
    O->>UI: Cambia estado a cancelado
    UI->>UI: Confirmación con número de inscritos afectados
    UI->>API: rpc cambiar_estado_evento(id, cancelado)
    API->>DB: Verifica transición válida
    API->>DB: UPDATE eventos del raíz y sus actividades
    API->>DB: INSERT notificaciones (evento_cancelado) a cada inscrito confirmado
    API->>DB: INSERT auditoria (evento_estado_cambiado)
    API-->>UI: ok
    Note over API,DB: Las inscripciones se conservan por historial. El catálogo deja de mostrar el evento
    Note over O,DB: Reabrir: cambiar_estado_evento(id, publicado) desde cerrado, solo si termina_en > now() (RN-16). No reabre actividades en cascada.
```

## 16. Revisión de conflictos de sincronización
RF30 · P31 · RN-59

*(paso 9)* P31 se abre desde «Conflictos» en P14 (ORG del raíz). Lista los del evento y sus actividades, pendientes primero; «Decidir» → nota opcional → «Aceptar asistencia» o «Rechazar».

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI
    participant API
    participant DB
    Note over DB: Notificación asistencias_en_revision
    O->>UI: Abre Conflictos del evento (P31)
    UI->>API: SELECT conflictos_asistencia (RLS: ORG del evento)
    API-->>UI: lista con motivo, persona, dispositivo y hora de escaneo
    O->>UI: Acepta o rechaza
    UI->>API: rpc resolver_conflicto_asistencia(id, aceptar o rechazar, nota?)
    API->>DB: Verifica ORG y estado = pendiente
    alt aceptar y no hay asistencia previa
        API->>DB: INSERT asistencias (origen = sin_conexion, excepcional puede superar aforo)
    else aceptar y ya había asistencia de otro dispositivo
        API->>DB: Solo cierra el conflicto (se conserva la primera)
    end
    API->>DB: UPDATE conflictos_asistencia (aceptado o rechazado, resuelto_por, resuelto_en)
    API->>DB: INSERT auditoria (conflicto_resuelto)
    API-->>UI: ok
```

## 17. Equipo: designar responsable y retirar colaborador
RF21, RF17 · P17 · RN-26, RN-27

```mermaid
sequenceDiagram
    actor O as Organizador
    participant UI
    participant API
    participant DB
    O->>UI: Designar responsable: correo y actividad
    UI->>API: rpc asignar_responsable(actividad_id, correo)
    API->>DB: Busca perfil por correo exacto (si no, USUARIO_NO_EXISTE)
    API->>DB: INSERT membresias_evento (responsable_actividad) + notificación responsable_designado (D50) + auditoria
    O->>UI: Retirar a un colaborador
    UI->>API: rpc retirar_miembro(membresia_id)
    API->>DB: Verifica que no sea el último organizador_principal
    API->>DB: DELETE membresias_evento + auditoria
    Note over API,DB: Las asistencias que registró se conservan. Sus envíos offline posteriores se rechazan con NO_AUTORIZADO
```

## 18. Suspender y reactivar (administrador)
RF18, RF32 · P30 · RN-93…95

```mermaid
sequenceDiagram
    actor A as Administrador
    participant UI
    participant API
    participant DB
    A->>UI: Supervisión (P30): elige organización, evento o usuario
    A->>UI: Suspender con motivo
    UI->>API: rpc suspender(entidad, id, motivo)
    API->>DB: UPDATE suspendido_en, suspendido_por, motivo_suspension
    API->>DB: INSERT auditoria (suspension)
    API-->>UI: ok
    Note over API,DB: Evento suspendido sale del catálogo y no admite inscripciones ni escaneo. Usuario suspendido no puede escribir.
    A->>UI: Reactivar
    UI->>API: rpc reactivar(entidad, id)
    API->>DB: Limpia la marca de suspensión + auditoria
```

## 19. Bitácora de auditoría
RF33 · P32 · RN-100…102

```mermaid
sequenceDiagram
    actor U as Administrador u organizador
    participant UI
    participant API
    U->>UI: Abre Bitácora (P32), filtra por fecha, acción o evento
    UI->>API: SELECT bitacora (vista con el filtro de la RLS: ADM todo, ORG solo sus eventos)
    API-->>UI: filas con actor, acción, entidad, evento, persona afectada y detalle, de 50 en 50
```
