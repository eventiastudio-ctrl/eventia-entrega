# 04 · Diagramas de estados

Complementan `03-diagramas-secuencia.md`. Las transiciones no listadas están **prohibidas** y la BD las rechaza (`TRANSICION_INVALIDA`).

## Evento / actividad (`eventos.estado`) — RN-04, RN-06, RN-16, RN-18
```mermaid
stateDiagram-v2
    [*] --> borrador: creado (al aprobar solicitud o crear actividad)
    borrador --> publicado: publicar (datos mínimos, padre publicado)
    publicado --> borrador: despublicar (solo sin inscripciones; un agrupador lleva sus actividades publicadas a borrador, D45)
    publicado --> cerrado: cerrar
    cerrado --> publicado: reabrir (solo si no ha terminado)
    borrador --> cancelado: cancelar
    publicado --> cancelado: cancelar (notifica inscritos)
    cerrado --> cancelado: cancelar (notifica inscritos)
    cancelado --> [*]
```
- `publicado`: admite inscripciones y escaneo.
- `cerrado`: sin inscripciones; admite escaneo dentro de la ventana (RN-53), reportes y constancias. Aparece en el catálogo hasta 15 días después de `termina_en`; ya terminado, como «Finalizado» (RN-05, D48). Lo mismo vale para `publicado`.
- `cancelado`: final, solo lectura.
- **Suspensión** (RN-93) no es un estado: es una marca aparte (`suspendido_en`). Mientras exista, el evento se comporta como no visible y no operable, y al quitarla conserva su estado.

## Solicitud (`solicitudes_evento.estado`) — RN-10, RN-15
```mermaid
stateDiagram-v2
    [*] --> pendiente: enviada
    pendiente --> aprobada: ADM aprueba (crea evento)
    pendiente --> rechazada: ADM rechaza (observaciones obligatorias)
    rechazada --> pendiente: solicitante corrige y reenvía (copia a revisiones_solicitud)
    aprobada --> [*]
```

## Invitación (`invitaciones.estado`) — RN-22, RN-23
```mermaid
stateDiagram-v2
    [*] --> activa
    activa --> revocada: revocar (auditado)
    activa --> activa: canje (usos++)
    note right of activa
        Vencida o agotada = activa pero no canjeable.
        Se calcula con expira_en y usos_maximos.
        Evento cancelado o suspendido: no canjeable (D51).
    end note
```

## Credencial (`credenciales.estado`) — RN-42, RN-44
```mermaid
stateDiagram-v2
    [*] --> activa: creada con el perfil
    activa --> activa: regenerar (nuevo codigo, el anterior deja de existir)
    activa --> revocada: ADM revoca (motivo)
    revocada --> activa: usuario regenera (nuevo codigo)
```

## Inscripción (`inscripciones.estado`) — RN-30, RN-36
```mermaid
stateDiagram-v2
    [*] --> confirmada: inscribirse (solo antes de inicia_en, D75)
    confirmada --> cancelada: cancelar (sin asistencia y antes de inicia_en, D54)
    cancelada --> confirmada: reinscribirse (si hay cupo y no se traslapa, D53)
```

## Conflicto de sincronización (`conflictos_asistencia.estado`) — RN-59
```mermaid
stateDiagram-v2
    [*] --> pendiente: el servidor no acepta el elemento al sincronizar
    pendiente --> aceptado: ORG acepta (inserta asistencia, salvo duplicado)
    pendiente --> rechazado: ORG rechaza (no inserta)
    aceptado --> [*]
    rechazado --> [*]
```

## Resultado de un escaneo (UI P25) — RN-52, RNF10
```mermaid
stateDiagram-v2
    [*] --> Leyendo
    Leyendo --> Verde: OK
    Leyendo --> Rojo: QR_INVALIDO / CREDENCIAL_REVOCADA / EVENTO_NO_ACTIVO / NO_AUTORIZADO / DEMASIADOS_INTENTOS
    Leyendo --> Gris: YA_REGISTRADO (muestra hora del primero)
    Leyendo --> Amarillo: SIN_INSCRIPCION
    Amarillo --> Excepcional: Entrada excepcional (si permitida y con capacidad)
    Excepcional --> Verde: Autorizar con motivo
    Excepcional --> Leyendo: Cancelar
    Verde --> Leyendo: Siguiente escaneo
    Rojo --> Leyendo: Siguiente escaneo
    Gris --> Leyendo: Siguiente escaneo
```
Cada color va con ícono y texto (RNF10, `14-identidad-visual.md`).

## Elemento de la cola offline (IndexedDB) — `06-offline.md`
```mermaid
stateDiagram-v2
    [*] --> pendiente: escaneo o registro manual guardado
    pendiente --> sincronizando: enviar lote
    sincronizando --> sincronizada: OK o DUPLICADO
    sincronizando --> en_revision: CONFLICTO (queda en conflictos_asistencia del servidor)
    sincronizando --> rechazada: RECHAZADO (NO_AUTORIZADO, QR_INVALIDO)
    sincronizando --> pendiente: error de red (reintento)
    en_revision --> [*]: el ORG lo resuelve en el servidor
    rechazada --> [*]: el personal la descarta
    sincronizada --> [*]: purgada a los 7 días
```
