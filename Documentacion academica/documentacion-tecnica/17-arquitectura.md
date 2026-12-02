# 17 · Arquitectura

Cómo está armado Eventia, en diagramas. Las razones de cada pieza están en `18-decisiones-arquitectura.md` (ADR); los flujos paso a paso, en `03-diagramas-secuencia.md`; los estados, en `04-estados.md`; las tablas, en `11` y `16`.

Todos los diagramas son [Mermaid](https://mermaid.js.org/): GitHub los dibuja al abrir el archivo. Se comprobó que se dibujan sin errores con `@mermaid-js/mermaid-cli` (2026-11-28).

## Contenido
1. [Contexto](#1-contexto)
2. [Contenedores](#2-contenedores)
3. [Despliegue](#3-despliegue)
4. [Capas del cliente](#4-capas-del-cliente)
5. [Módulos del cliente](#5-módulos-del-cliente)
6. [Mapa de navegación por rol](#6-mapa-de-navegación-por-rol)
7. [Casos de uso por rol](#7-casos-de-uso-por-rol)
8. [Seguridad en capas](#8-seguridad-en-capas)
9. [Anatomía de una RPC](#9-anatomía-de-una-rpc)
10. [Datos en el dispositivo y sin conexión](#10-datos-en-el-dispositivo-y-sin-conexión)
11. [Ciclo de calidad y entrega](#11-ciclo-de-calidad-y-entrega)
12. [Índice de todos los diagramas](#12-índice-de-todos-los-diagramas)

---

## 1. Contexto
Quién usa Eventia y con qué sistemas habla. Los roles salen de `02-matriz-permisos.md`: ANON (sin cuenta), PART (participante, toda cuenta), ORG, RESP y STAFF (por evento, `membresias_evento`) y ADM (plataforma).

```mermaid
flowchart TB
    anon(["Visitante sin cuenta<br/>ve el catálogo y verifica folios"])
    part(["Participante<br/>se inscribe, muestra su QR, descarga constancias"])
    equipo(["Equipo del evento<br/>ORG organiza · RESP su actividad · STAFF escanea"])
    adm(["Administrador<br/>aprueba solicitudes, suspende, audita"])

    eventia["Eventia<br/>PWA de eventos, inscripciones, acceso con QR y constancias"]

    supabase[("Supabase<br/>Auth · PostgreSQL · Storage · Edge Functions")]
    smtp["Servidor de correo SMTP<br/>Gmail o Resend (D70)"]
    netlify["Netlify<br/>sirve la app (D69)"]
    github["GitHub<br/>código y revisiones (D68)"]

    anon --> eventia
    part --> eventia
    equipo --> eventia
    adm --> eventia
    eventia -- "HTTPS: REST, RPC, Storage, Auth" --> supabase
    supabase -- "recuperar contraseña,<br/>confirmar cambio de correo" --> smtp
    netlify -- "entrega los archivos" --> eventia
    github -- "cada push a main publica" --> netlify
```

Fuera de alcance en v1 (regla 8 de `CONTRIBUTING.md`): pagos, app nativa, correo o push propios, transmisión en línea y lista de espera.

## 2. Contenedores
Las piezas que corren y cómo se hablan. No hay servidor propio: el cliente habla directo con Supabase, y las reglas de negocio viven en la base (RLS y funciones `SECURITY DEFINER`).

```mermaid
flowchart LR
    subgraph nav["Navegador o PWA instalada"]
        spa["App React 19 + TypeScript<br/>React Router · TanStack Query"]
        sw["Service Worker<br/>Workbox: precache de la app"]
        idb[("IndexedDB «eventia»<br/>credencial, precarga, cola, errores")]
        ls[("localStorage<br/>sesión de Auth, paleta")]
        spa <--> idb
        spa <--> ls
        sw -. "sirve la app sin red" .-> spa
    end

    subgraph sb["Supabase"]
        auth["Auth<br/>JWT, contraseñas, correos"]
        rest["PostgREST<br/>tablas con RLS y /rpc"]
        pg[("PostgreSQL 17<br/>19 tablas · 7 vistas · 82 funciones")]
        st["Storage<br/>avatares, portadas, plantillas, constancias"]
        ef["Edge Function (Deno)<br/>generar_constancias"]
        rest --> pg
        auth --> pg
        st --> pg
        ef -- "como el usuario: datos_constancias" --> rest
        ef -- "service_role: lee plantillas,<br/>sube los PDF" --> st
    end

    spa -- "supabase-js: llave anónima + JWT" --> auth
    spa --> rest
    spa --> st
    spa -- "POST con el JWT del ORG" --> ef
```

**Qué no se usa:** Realtime (los datos se vuelven a pedir al enfocar la app, y el contador de avisos cada minuto, `03` §14), un backend propio, `service_role` en el cliente (regla 7).

## 3. Despliegue
Producción según D69 (Netlify + GitHub + Supabase en la nube); local según `10` y `15`. Los pasos están en `13` paso 13, «Despliegue».

```mermaid
flowchart TB
    subgraph dev["Equipo de desarrollo (local)"]
        code["Repositorio git<br/>rama por paso (D68)"]
        docker["Docker: Supabase local<br/>npm run db:start"]
        vite["vite dev :5173<br/>vite preview :4173 (E2E)"]
    end

    subgraph gh["GitHub"]
        repo["Repositorio<br/>PR a main"]
    end

    subgraph nt["Netlify (CDN)"]
        build["Build: npm run build<br/>tsc + vite build"]
        cdn["dist/ en la CDN<br/>netlify.toml: SPA, caché, cabeceras"]
        prev["Vistas previas<br/>deploy-preview-N"]
    end

    subgraph cloud["Supabase en la nube (plan gratuito, D14)"]
        db[("PostgreSQL<br/>migraciones 001–023")]
        fn["Edge Function<br/>secreto SITIO_URL"]
        stg["Storage"]
        au["Auth + SMTP (D70)"]
    end

    code -- "git push" --> repo
    repo -- "webhook" --> build
    build --> cdn
    build --> prev
    code -- "npx supabase db push" --> db
    code -- "npx supabase functions deploy" --> fn
    vite <--> docker
    cdn -- "VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY" --> au
```

| Ambiente | App | Base | Datos |
|---|---|---|---|
| Local | `npm run dev` (5173) o `vite preview` (4173, con Service Worker) | Supabase en Docker (`supabase start`) | `seed.sql`: 11 cuentas, contraseña `Eventia123!` |
| Vista previa | `deploy-preview-N--<sitio>.netlify.app` por cada PR | La de producción | Reales |
| Producción | `https://<sitio>.netlify.app` | Supabase en la nube | Reales; sin `seed.sql` |

## 4. Capas del cliente
Una regla guía el código de `src/`: **la lógica de negocio del cliente es pura** (`src/lib`, sin React ni red, con su prueba al lado) y las pantallas solo la conectan con Supabase y con la interfaz.

```mermaid
flowchart TB
    main["main.tsx<br/>QueryClient · Service Worker · paleta · registro de errores"]
    app["src/app<br/>router, sesión, RequiereSesion, SoloAdmin, barra de navegación"]
    routes["src/routes/*<br/>una pantalla por ruta (P1–P35), carga perezosa"]
    comp["src/components<br/>LogoVisor, Icono, SelectorPaleta, CodigoBarras"]
    lib["src/lib (dominio puro)<br/>validación, errores, fechas, aforo, offline, constancias…"]
    io["src/lib (bordes)<br/>supabase.ts · almacen.ts · sincronizacion.ts · registroErrores.ts"]
    css["styles.css + src/estilos<br/>tokens, paletas, ticket"]

    main --> app --> routes
    routes --> comp
    routes --> lib
    routes --> io
    app --> io
    io --> lib
    main --> css
```

| Capa | Qué hace | Cómo se prueba |
|---|---|---|
| `src/lib` puro | Valida formularios, traduce códigos de error de `05`, calcula fechas en `America/Merida`, decide qué hacer sin conexión, compone PDF | Vitest, sin navegador (`*.test.ts` al lado) |
| `src/lib` bordes | Cliente de Supabase, IndexedDB, sincronización de la cola, envío de errores | Vitest con `fake-indexeddb`; E2E |
| `src/routes` | Pantallas: piden datos con TanStack Query, llaman RPC, muestran estados | E2E (Playwright) |
| `src/app` | Rutas, sesión, guardas de acceso, navegación por rol | Vitest (navegación, sesión) y E2E |
| Estilos | Tokens y paletas con contraste AA | `styles.test.ts` (tokens = `14`, AA en las 11 paletas) |

## 5. Módulos del cliente
Qué módulos de `src/lib` importa cada área de pantallas. Sale de los `import` reales del 2026-11-28; `supabase.ts` y `database.types.ts` los usan casi todas y no se repiten. Todas usan `errores` (traducir los códigos de `05`).

| Área (`src/routes/…`) | Pantallas | Módulos de `src/lib` |
|---|---|---|
| `cuenta/` | P1–P4, P34, privacidad | `validacion`, `erroresAuth`, `destino`, `recuperacion`, `avatar`, `notificaciones`, `almacen` |
| `eventos/` | P5–P7 | `catalogo`, `boleto`, `solicitud` (catálogo de tipos) |
| `inscripciones/` | P8, P9 | `inscripcion`, `catalogo`, `fechas` |
| `credencial/` | P10 | `constancias` (PDF del gafete), `almacen` (gafete sin red), `catalogo`, `fechas` |
| `solicitudes/` | P12, P13 | `solicitud`, `fechas` |
| `organizar/` | P14–P22, P31, P33 | `evento`, `equipo`, `reportes`, `inscripcion`, `offline`, `catalogo`, `solicitud`, `avatar`, `fechas` |
| `acceso/` | P23–P27 | `acceso`, `offline`, `almacen`, `sincronizacion`, `inscripcion`, `fechas` |
| `constancias/` | P11, P19, P20, verificar | `constancias`, `plantillas`, `folio`, `fechas` |
| `admin/` | P28–P30, P32 | `administracion`, `solicitud`, `fechas` |
| `src/app` | router, sesión, navegación | `almacen`, `sincronizacion`, `destino`, `notificaciones`, `supabase` |

`estilo` (paletas) lo usan `main.tsx` y `SelectorPaleta`; `registroErrores` lo instala `main.tsx` y lo usan `sincronizacion` y `PantallaError`. Los módulos con estado son `almacen` (IndexedDB) y los dos que lo usan para escribir en segundo plano, `sincronizacion` y `registroErrores`; el resto de `src/lib` son funciones puras.

## 6. Mapa de navegación por rol
Rutas de `src/routes/rutas.ts`, agrupadas por la pestaña que las contiene (`src/app/navegacion.ts`, D43, D44). Quien es miembro de algún evento ve «Organizar» en lugar de «Calendario», que pasa a Perfil; el ADM agrega «Admin».

```mermaid
flowchart LR
    subgraph publico["Sin sesión (ANON)"]
        cat["/ · /eventos<br/>P5 catálogo"]
        det["/eventos/:id<br/>P6 detalle"]
        actv["/actividades/:id<br/>P7 → detalle"]
        login["/login P1"]
        reg["/registro P2"]
        recu["/recuperar-contrasena P34"]
        verif["/verificar/:folio<br/>verificación pública"]
        priv["/privacidad"]
    end

    subgraph part["Con sesión (PART)"]
        insc["Inscrip.<br/>/mis-inscripciones P8"]
        cal["Calendario<br/>/calendario P9"]
        gaf["Gafete<br/>/gafete P10"]
        perfil["Perfil<br/>/perfil P3"]
        notif["/notificaciones P4"]
        mcons["/constancias P11"]
        solic["/solicitar-evento P12"]
        msol["/mis-solicitudes P13"]
        unir["/unirse/:codigo"]
    end

    subgraph miembro["Miembro de un evento (ORG, RESP, STAFF)"]
        org["Organizar<br/>/organizar P14"]
        edit["/organizar/:id/editar P15 · P33"]
        acts["…/actividades P16"]
        colab["…/colaboradores P17"]
        inscr["…/inscritos P18"]
        plant["…/plantillas P19"]
        emis["…/emision P20"]
        rep["…/reportes P21"]
        mact["/mis-actividades P22<br/>…/descripcion (RESP, D67)"]
        conf["…/conflictos P31"]
        bit["…/bitacora P32"]
        acceso["/acceso P23"]
        esc["/acceso/escaner P24–P26"]
        cola["/acceso/cola P27"]
    end

    subgraph admin["Administrador (ADM)"]
        band["Admin<br/>/admin/solicitudes P28"]
        dsol["/admin/solicitudes/:id P29"]
        sup["/admin/supervision P30"]
        abit["/admin/bitacora P32"]
    end

    cat --> det --> login
    actv --> det
    login --> reg
    login --> recu
    perfil --> notif & mcons & msol & cal & unir & priv
    msol --> solic
    org --> edit & acts & colab & inscr & plant & emis & rep & conf & bit
    org --> mact
    org --> acceso --> esc --> cola
    band --> dsol
    band --> sup & abit
```

Los permisos por rol se comprueban **dos veces**: la pantalla oculta lo que no corresponde (`RequiereSesion`, `SoloAdmin`, consultas de rol) y la base lo rechaza aunque alguien llame a la API a mano (RLS y RPC; `02`).

## 7. Casos de uso por rol
Los RF de `00-requisitos.md`, agrupados por actor. Cada rol hereda lo del anterior: un ORG también es participante. La bitácora la ven el ORG (de su evento) y el ADM (completa).

```mermaid
flowchart LR
    anon(["ANON"])
    part(["PART"])
    staff(["STAFF"])
    resp(["RESP"])
    orgr(["ORG"])
    adm(["ADM"])

    subgraph uc["Eventia"]
        u1(["Ver catálogo y detalle · RF19"])
        u2(["Verificar constancia · RF31, D23"])
        u3(["Crear cuenta, iniciar sesión, recuperar contraseña · RF01, RF16"])
        u4(["Inscribirse y cancelar, con aforo · RF07, RF08"])
        u5(["Mostrar y descargar gafete QR, también sin red · RF09, RF25"])
        u6(["Solicitar evento, registrar organización, reenviar · RF02, RF24, RF26"])
        u7(["Descargar constancias · RF25"])
        u8(["Unirse con código de invitación · RF06"])
        u19(["Gestionar perfil · RF20"])
        u9(["Escanear acceso, también sin red · RF10, RF12, RF23"])
        u10(["Registro manual y entrada excepcional · RF29, RF11"])
        u11(["Ver inscritos y reportes · RF22, RF14"])
        u12(["Editar la descripción de su actividad · D67"])
        u13(["Gestionar evento, actividades, operación y equipo · RF04, RF05, RF27, RF21, RF17"])
        u14(["Plantillas y emisión de constancias · RF13"])
        u15(["Revisar conflictos de sincronización · RF30"])
        u16(["Aprobar o rechazar solicitudes · RF03"])
        u17(["Supervisar, suspender, reactivar, revocar QR · RF18, RF32, RF28"])
        u18(["Ver bitácora de auditoría · RF33"])
    end

    anon --> u1 & u2 & u3
    part --> u4 & u5 & u6 & u7 & u8 & u19
    staff --> u9 & u10
    resp --> u11 & u12
    orgr --> u13 & u14 & u15 & u18
    adm --> u16 & u17 & u18
    part -. "hereda" .-> anon
    staff -. "hereda" .-> part
    resp -. "hereda" .-> staff
    orgr -. "hereda" .-> resp
    adm -. "hereda" .-> part
```

## 8. Seguridad en capas
Una petición tiene que pasar todas estas capas. La interfaz es solo comodidad: la seguridad real está en la base (reglas 2, 4 y 7 de `CONTRIBUTING.md`).

```mermaid
flowchart TB
    req["Petición del navegador"]
    l1["1 · Interfaz<br/>RequiereSesion, SoloAdmin, pestañas por rol<br/>(solo comodidad)"]
    l2["2 · Auth<br/>JWT firmado; anon o authenticated; límites de intentos"]
    l3["3 · Privilegios de Postgres<br/>REVOKE ALL por omisión; GRANT por tabla y columna (BD-12, 020)"]
    l4["4 · RLS<br/>activa en las 19 tablas; políticas con es_miembro, es_admin…"]
    l5["5 · RPC SECURITY DEFINER<br/>exigir_usuario_activo, rol, estado, bloqueo FOR UPDATE, códigos de 05"]
    l6["6 · Restricciones y triggers<br/>CHECK, UNIQUE, jerarquía, aforo de actividad ≤ evento"]
    l7["7 · Auditoría inmutable<br/>registrar_auditoria en la misma transacción; trigger proteger_auditoria"]
    ok[("Dato guardado")]

    req --> l1 --> l2 --> l3 --> l4 --> l5 --> l6 --> l7 --> ok
    l3 -. "sin privilegio: 42501" .-> rechazo["Rechazo"]
    l4 -. "fila fuera de la política: invisible o 0 filas" .-> rechazo
    l5 -. "SIN_PERMISO, CUENTA_SUSPENDIDA, AFORO_LLENO…" .-> rechazo
    l6 -. "23505, 23514, P0001" .-> rechazo
```

| Dato sensible | Protección |
|---|---|
| Código del QR | Aleatorio (32 bytes, BD-10), revocable; el ADM no lo ve (regla 5) |
| Contraseña | Solo la maneja Auth (8+ con letras y números, D41) |
| Datos de otros | RLS por persona; listas de inscritos solo con nombre, correo y estado (RN-90) |
| Llave `service_role` | Solo en la Edge Function, como secreto de Supabase (regla 7) |
| Datos en el dispositivo | Se borran al cerrar sesión, salvo la cola pendiente (O10); también la caché de consultas (A-03) |
| Verificación pública | 30 por minuto por dirección (RN-65, `limites_intentos`) |

## 9. Anatomía de una RPC
Toda escritura sensible (inscribirse, registrar asistencia, emitir constancias…) sigue el mismo patrón (`11` §6). Ejemplo: `inscribirse` (`03` §5). Las RPC de acciones sensibles (RN-101: resolver solicitudes, suspender, revocar, emitir…) además llaman a `registrar_auditoria` dentro de la misma transacción.

```mermaid
sequenceDiagram
    autonumber
    participant UI as Pantalla
    participant Q as TanStack Query
    participant API as PostgREST
    participant F as inscribirse()<br/>SECURITY DEFINER
    participant DB as Tablas

    UI->>Q: mutación con evento_id
    Q->>API: POST /rpc/inscribirse + JWT
    API->>F: llama como authenticated
    F->>F: exigir_usuario_activo() da auth.uid() o CUENTA_SUSPENDIDA
    F->>DB: SELECT evento y su raíz FOR UPDATE (RN-35)
    F->>F: valida estado, ventana, traslape (D53), aforo de actividad y de evento
    alt alguna regla falla
        F-->>API: RAISE P0001 'ACTIVIDAD_LLENA' (código de 05)
        API-->>Q: error 400 con el código
        Q-->>UI: traducirError() da el mensaje en español
    else todo en orden
        F->>DB: INSERT o reactiva inscripción (D7)
        F->>DB: notificación en la misma transacción (RN-70)
        F-->>API: fila de resultado
        API-->>Q: 200
        Q->>Q: invalida mis-inscripciones y eventos-publicos
        Q-->>UI: estado nuevo
    end
```

## 10. Datos en el dispositivo y sin conexión
Lo que guarda el navegador (`src/lib/almacen.ts`, base IndexedDB `eventia`, versión 2) y cómo viaja la cola de asistencias (`06-offline.md`).

```mermaid
flowchart LR
    subgraph idb["IndexedDB «eventia»"]
        c1[("credencial<br/>clave perfil_id<br/>gafete sin red (O2)")]
        c2[("snapshot_actividad<br/>clave evento_id<br/>inscritos de la actividad (D21)")]
        c3[("cola_asistencias<br/>clave id_cliente<br/>índice evento_id")]
        c4[("estado_sync<br/>último envío y error por evento")]
        c5[("errores<br/>errores sin enviar (RNF21)")]
    end

    gafete["P10 Gafete"] -- "guarda y lee" --> c1
    escaner["P24 Escáner"] -- "valida contra" --> c2
    escaner -- "encola con id_cliente" --> c3
    sync["sincronizacion.ts<br/>lotes de 50, en orden de escaneo"] -- "lee pendientes" --> c3
    sync -- "POST /rpc/sincronizar_asistencias" --> srv[("Servidor<br/>idempotente por id_cliente")]
    srv -- "aceptada, duplicada o conflicto" --> sync
    sync -- "actualiza" --> c3 & c4
    srv -- "lo que no acepta" --> confl[("conflictos_asistencia<br/>lo resuelve el ORG, P31")]
    reg["registroErrores.ts"] --> c5
    salir["Cerrar sesión"] -. "borra c1, c2, c4, c5 y la caché<br/>conserva la cola (O10)" .-> idb
```

El estado de cada elemento de la cola (pendiente, sincronizando, sincronizada, en revisión, rechazada) está en `04-estados.md` §Elemento de la cola offline.

## 11. Ciclo de calidad y entrega
Qué se corre antes de abrir un PR (`10` §En GitHub, D68) y qué prueba cada nivel (`08`).

```mermaid
flowchart LR
    cambio["Cambio en una rama<br/>(un paso de 13)"]
    doc["Documentos y bitácora<br/>(W-2)"]
    tc["npm run typecheck"]
    vt["npm test<br/>Vitest: 528"]
    dbt["npm run db:test<br/>pgTAP: 615"]
    conc["npm run db:test:concurrencia<br/>aforo y folios reales"]
    e2e["npm run e2e<br/>Playwright: 32"]
    docs["npm run db:docs<br/>si hubo migración"]
    pr["PR a main<br/>(lo abre el equipo)"]
    net["Netlify publica"]

    cambio --> doc --> tc --> vt --> dbt --> conc --> e2e --> docs --> pr --> net
```

| Nivel | Herramienta | Qué cubre | Dónde |
|---|---|---|---|
| Base de datos | pgTAP | Reglas RN, RLS por rol, RPC, privilegios del esquema | `supabase/tests/database/` |
| Concurrencia | `psql` en paralelo | Aforo exacto (N1) y folios únicos (K3) | `supabase/tests/concurrencia/` |
| Dominio del cliente | Vitest | Validación, errores, fechas, offline, PDF, paletas AA | `src/**/*.test.ts` |
| Flujos completos | Playwright | Secuencias de `03` con el Service Worker | `e2e/` |
| Carga | script propio | RNF12: 500 inscripciones/min, 50 dispositivos | `scripts/carga-rnf12.mjs` |
| Rendimiento y accesibilidad | Lighthouse | RNF18, RNF10 | `08` C4 |

## 12. Índice de todos los diagramas

| Documento | Diagramas |
|---|---|
| `03-diagramas-secuencia.md` | 20 secuencias: registro e inicio de sesión, solicitud y resolución, crear y publicar, invitación, inscripción con aforo, cancelar inscripción, gafete sin red, escaneo en línea, registro manual, entrada excepcional, escaneo sin red y sincronización, plantillas y emisión, descarga y verificación de constancias, reportes, notificaciones, cancelar/cerrar/reabrir en cascada, conflictos, equipo, suspensiones y bitácora |
| `04-estados.md` | 8 máquinas de estados: evento o actividad, solicitud, invitación, credencial, inscripción, conflicto de sincronización, resultado del escaneo (P25) y elemento de la cola sin red |
| `11-base-de-datos.md` §3 | Entidad-relación conceptual por áreas |
| `16-diccionario-de-datos.md` | Entidad-relación completo con columnas y cardinalidad, generado desde la base |
| `17-arquitectura.md` (este) | 10 diagramas: contexto, contenedores, despliegue, capas del cliente, navegación por rol, casos de uso, seguridad en capas, anatomía de una RPC, almacenamiento sin red y ciclo de calidad (los módulos van en tabla) |
| `fuentes/DIAGRAMA DE CLASES DEL LOGUIN.pdf` | Diagrama de clases del inicio de sesión (original del equipo) |
| `fuentes/Interfaces de Eventia_015057.pdf` | Wireframes de las 30 pantallas |
