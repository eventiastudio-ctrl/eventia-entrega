# 22 · Secuencias complementarias y matriz de cobertura

`03-diagramas-secuencia.md` dibuja 19 flujos (20 con 8b). Faltaban las funciones que se agregaron después (sesiones diarias, descripción de actividad, configuración de operación) y algunas que `03` solo menciona de pasada (perfil, catálogo, credencial, calendario, paleta, PWA, registro de errores). Este documento las completa y cierra con la **matriz de cobertura**: cada función de `21` §3 tiene su diagrama.

Participantes como en `03`: **UI** (PWA React) · **SW** (Service Worker + IndexedDB) · **API** (Supabase PostgREST/RPC con RLS) · **Auth** · **DB** · **ST** (Storage).

## S1. Perfil: datos, foto y cambio de correo (F04)
RF20 · P3 · RN-92, RN-107

```mermaid
sequenceDiagram
    actor U as Usuario
    participant UI
    participant ST as Storage (avatares)
    participant API
    participant Auth
    participant DB
    U->>UI: Cambia nombre o teléfono y guarda
    UI->>UI: Valida (teléfono de 10 dígitos, nombre no vacío)
    UI->>API: UPDATE perfiles (nombre_completo, telefono) WHERE id = uid
    API->>DB: RLS: solo la fila propia y solo esas columnas
    DB-->>UI: ok (trigger fija actualizado_en)
    opt Cambiar foto
        U->>UI: Elige imagen
        UI->>UI: Reduce a 512 px y la convierte a JPEG (≤ 1 MB)
        UI->>ST: upload {perfil_id}/avatar.jpg
        ST-->>UI: ok (política: solo la ruta propia)
        UI->>ST: URL firmada para mostrarla
    end
    opt Cambiar correo
        U->>UI: Escribe el correo nuevo
        UI->>Auth: updateUser({ email })
        Auth-->>U: Correo de confirmación
        U->>Auth: Abre el enlace
        Auth->>DB: Trigger sincroniza perfiles.correo
    end
    opt Cuenta suspendida (RN-95)
        UI-->>U: Aviso y edición bloqueada
    end
```

## S2. Catálogo y detalle públicos (F05, F06)
RF19 · P5, P6, P7 · RN-05, RN-94, RN-110, D48

```mermaid
sequenceDiagram
    actor V as Visitante o participante
    participant UI
    participant API
    participant DB
    V->>UI: Abre / o /eventos
    UI->>API: SELECT eventos_publicos
    API->>DB: Vista: publicados y cerrados hasta 15 días tras terminar · sin suspendidos
    DB-->>UI: eventos con inscritos
    UI->>API: SELECT sesiones_publicas
    UI->>UI: Busca (sin acentos), filtra por tipo y fecha (URL), ordena
    UI-->>V: Boletos (los terminados, «Finalizado», al final)
    V->>UI: Abre un evento
    UI->>API: SELECT del evento, sus actividades y sesiones
    UI->>UI: accionInscripcion() decide el botón
    alt Sin sesión
        UI-->>V: «Iniciar sesión» (vuelve aquí después, A4)
    else Con sesión
        UI-->>V: Inscribirme / Cancelar / Sin cupo / Cerrada / En curso (según reglas)
    end
```

## S3. Configurar la operación del evento (F13)
RF27 · P33 · RN-54, RN-62

```mermaid
sequenceDiagram
    actor O as ORG
    participant UI
    participant API
    participant DB
    O->>UI: Marca «entrada excepcional» y fija % mínimo de constancia (0–100)
    UI->>API: rpc configurar_evento(p_evento_id, p_permite_entrada_excepcional, p_porcentaje_minimo_constancia)
    API->>DB: exigir_organizador · evento no suspendido ni cancelado
    alt Fuera de rango
        DB-->>UI: DATOS_INCOMPLETOS
    else Válido
        DB->>DB: UPDATE eventos
        DB->>DB: registrar_auditoria
        DB-->>UI: ok
    end
    UI-->>O: Confirmación
```

## S4. Sesiones diarias de un evento de varios días (F14)
D77 · RN-111…114 · P35 (sesiones)

```mermaid
sequenceDiagram
    actor O as ORG
    participant UI
    participant API
    participant DB
    O->>UI: Agrega o edita sesiones (día, hora de inicio y fin)
    UI->>UI: Valida máx. 31, fin > inicio, sin traslapes, dentro del evento
    UI->>API: rpc guardar_sesiones(p_evento_id, p_sesiones[])
    API->>DB: exigir_organizador · evento no suspendido
    DB->>DB: Sin id = nueva, con id = actualiza, ausentes = se borran
    alt Quita una sesión con asistencias
        DB-->>UI: SESION_CON_ASISTENCIAS
    else Fuera del rango del evento
        DB-->>UI: SESION_FUERA_DE_RANGO
    else Traslape
        DB-->>UI: SESIONES_TRASLAPADAS
    else Evento con asistencias previas y sin sesiones
        DB-->>UI: EVENTO_CON_ASISTENCIAS
    else Válido
        DB->>DB: validar_rango_sesiones (trigger)
        DB-->>UI: número de sesiones guardadas
    end
    Note over UI,DB: Desde aquí cada sesión tiene su ventana de acceso (RN-53) y su lista ·<br/>registrar_asistencia asigna la asistencia con sesion_de() · la constancia usa % de sesiones
```

## S5. Editar la descripción de mi actividad (F19)
D67 · RN-24 · `/organizar/:id/descripcion`

```mermaid
sequenceDiagram
    actor R as RESP
    participant UI
    participant API
    participant DB
    R->>UI: Abre «Mis actividades» y elige una
    UI->>API: SELECT eventos (RLS: solo donde es RESP)
    R->>UI: Edita el texto y guarda
    UI->>API: rpc editar_descripcion_actividad(p_evento_id, p_descripcion)
    API->>DB: Exige membresía responsable_actividad en ese mismo evento
    alt Sin membresía
        DB-->>UI: SIN_PERMISO
    else Evento suspendido o cancelado
        DB-->>UI: EVENTO_SUSPENDIDO / EVENTO_NO_DISPONIBLE
    else Válido
        DB->>DB: UPDATE descripcion (se recortan espacios · vacía se permite)
        DB-->>UI: descripción guardada (sin aviso ni auditoría)
    end
```

## S6. Mis inscripciones y calendario (F21)
RF07 · P8, P9 · RN-110

```mermaid
sequenceDiagram
    actor P as Participante
    participant UI
    participant API
    P->>UI: Abre /mis-inscripciones o /calendario
    UI->>API: SELECT inscripciones propias (RLS) + eventos y sesiones
    API-->>UI: filas
    UI->>UI: Agrupa por día en America/Merida · muestra horas de inicio y fin
    UI-->>P: Lista y calendario · «Cancelar» solo si puedeCancelar()
    Note over P,API: Sin conexión estas pantallas no cargan datos nuevos (lectura sin red es una implementación futura, 06) · el gafete sí funciona sin red (03 §7)
```

## S7. Regenerar y revocar la credencial (F24, F25)
RF28 · P10, P30 · RN-42, RN-44

```mermaid
sequenceDiagram
    actor P as Participante
    actor A as ADM
    participant UI
    participant API
    participant DB
    participant SW
    P->>UI: «Regenerar mi QR» en el gafete
    UI->>API: rpc regenerar_credencial()
    API->>DB: Nuevo codigo aleatorio, estado = activa
    DB->>DB: registrar_auditoria
    DB-->>UI: codigo nuevo
    UI->>SW: Reemplaza la credencial en caché
    UI-->>P: QR nuevo · el anterior ya no funciona
    Note over A,DB: Revocación por el administrador
    A->>UI: En Supervisión → usuario → «Revocar QR» con motivo
    UI->>API: rpc revocar_credencial(p_perfil_id, p_motivo)
    alt Sin motivo
        DB-->>UI: MOTIVO_REQUERIDO
    else No es ADM
        DB-->>UI: SIN_PERMISO
    else Válido
        DB->>DB: estado = revocada · notificación credencial_revocada · auditoría
        DB-->>UI: ok
    end
    Note over P,DB: Al escanear una credencial revocada: CREDENCIAL_REVOCADA (rojo)
```

## S8. Elegir paleta de color (F41)
D71

```mermaid
sequenceDiagram
    actor U as Usuario
    participant UI
    participant LS as localStorage
    U->>UI: Elige una de las 11 paletas en el selector
    UI->>UI: document.documentElement.dataset.paleta = id
    UI->>LS: guarda eventia-paleta (dentro de try/catch)
    Note over UI,LS: Al abrir la app: lee la clave y aplica la paleta ·<br/>si no existe o falla el acceso, usa «jacaranda»
```

## S9. Instalar la PWA y abrir sin conexión (F42)
RNF04, RNF05, RNF11 · `06-offline.md`

```mermaid
sequenceDiagram
    actor U as Usuario
    participant Nav as Navegador
    participant SW as Service Worker
    participant Net as Red (Netlify)
    U->>Nav: Visita la app con conexión
    Nav->>Net: index.html, assets con huella, manifiesto
    Nav->>SW: registra sw.js (autoUpdate)
    SW->>SW: Precachea la app y el lector QR (WebAssembly)
    Nav-->>U: Ofrece «Instalar»
    Note over U,SW: Más tarde, sin red
    U->>Nav: Abre la app instalada
    Nav->>SW: Petición de navegación
    SW-->>Nav: index.html del caché (las llamadas a Supabase nunca se cachean)
    Nav-->>U: App abierta · gafete, cola y precargas desde IndexedDB
    Note over SW,Net: Con red de nuevo: sw.js se revalida (no-cache), se descarga la versión nueva y se activa
```

## S10. Registro de errores del cliente (F44)
RNF21 · `06` §Registro de errores

```mermaid
sequenceDiagram
    participant App
    participant Reg as registroErrores
    participant IDB as IndexedDB (errores)
    participant API
    participant DB
    App->>Reg: window.onerror / unhandledrejection / pantalla de error / fallo de sincronización
    Reg->>Reg: Normaliza la ruta y quita correos, teléfonos, UUID y tokens
    Reg->>IDB: Guarda {ruta, mensaje, versión, navegador, origen}
    opt Hay sesión y conexión
        Reg->>API: INSERT errores_cliente (lote)
        API->>DB: RLS: cualquier usuario con sesión inserta · solo ADM lee
        Reg->>IDB: Borra los enviados
    end
    Note over Reg: Nunca lanza: si falla el registro, se ignora
```

---

## Matriz de cobertura: función → diagrama

| Función | Diagrama | Función | Diagrama |
|---|---|---|---|
| F01–F03 Cuenta, sesión, recuperar | `03` §1 | F23 Gafete QR | `03` §7 |
| F04 Perfil | `22` S1 | F24–F25 Regenerar/revocar QR | `22` S7 |
| F05–F06 Catálogo y detalle | `22` S2 | F26 Inscritos | `03` §13 |
| F07–F08 Solicitar y reenviar | `03` §2 | F27 Escaneo | `03` §8 |
| F09 Resolver solicitud | `03` §2 | F28 Registro manual | `03` §8b |
| F10–F11 Evento y actividades | `03` §3 | F29 Entrada excepcional | `03` §9 |
| F12 Cambiar estado | `03` §3, §15 | F30 Sin conexión | `03` §10 |
| F13 Operación | `22` S3 | F31 Conflictos | `03` §16 |
| F14 Sesiones diarias | `22` S4 | F32–F33 Plantillas y emisión | `03` §11 |
| F15–F16 Invitaciones | `03` §4 | F34–F35 Descarga y verificación | `03` §12 |
| F17–F18 Responsable y retiro | `03` §17 | F36 Reportes | `03` §13 |
| F19 Descripción de actividad | `22` S5 | F37 Notificaciones | `03` §14 |
| F20 Inscribirse | `03` §5 | F38–F39 Supervisión y suspensión | `03` §18 |
| F21 Mis inscripciones y calendario | `22` S6 | F40 Bitácora | `03` §19 |
| F22 Cancelar inscripción | `03` §6 | F41 Paleta · F42 PWA · F44 Errores | `22` S8 · S9 · S10 |

**Sin diagrama (a propósito):** F43 aviso de privacidad (página estática).

**Diagramas de estados** (qué estados existen y cómo cambian): `04-estados.md` (evento, solicitud, invitación, credencial, inscripción, conflicto, resultado de escaneo, cola offline).
