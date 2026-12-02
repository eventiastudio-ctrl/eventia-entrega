# 21 · Documentación completa del proyecto

Documento maestro: reúne en un solo lugar la descripción del proyecto, los diseños elegidos, la base de datos, los módulos, las variables y constantes, y el mapa de todo lo que se puede hacer en la app. No reemplaza a los demás: **resume y apunta** al documento que manda en cada tema. Si algo aquí contradice a `00`–`20`, gana el otro y se corrige este (regla de `README.md`).

Complementos: secuencias de las funciones que `03` no dibuja → [`22-secuencias-complementarias.md`](22-secuencias-complementarias.md). Pruebas manuales por función → [`23-pruebas-manuales.md`](23-pruebas-manuales.md) (y su PDF en `Documentacion academica/`).

## Contenido
1. [Descripción del proyecto](#1-descripción-del-proyecto)
2. [Roles y permisos](#2-roles-y-permisos)
3. [Catálogo de funciones (casos de uso)](#3-catálogo-de-funciones-casos-de-uso)
4. [Diseños seleccionados](#4-diseños-seleccionados)
5. [Base de datos](#5-base-de-datos)
6. [Módulos](#6-módulos)
7. [Variables, constantes y configuración](#7-variables-constantes-y-configuración)
8. [Glosario](#8-glosario)

---

## 1. Descripción del proyecto

**Eventia** es una aplicación web progresiva (PWA) para gestionar eventos de una institución (proyecto académico, UADY): catálogo público, solicitud y aprobación de eventos, actividades, inscripción con control de aforo, credencial con QR, registro de asistencia (también sin conexión), constancias en PDF verificables, reportes, notificaciones y supervisión con bitácora de auditoría.

**Tres conceptos que nunca se mezclan** (regla 1 de `CONTRIBUTING.md`):

| Concepto | Qué es | Dónde vive |
|---|---|---|
| **Inscripción** | La reserva de un lugar en un evento o actividad | `inscripciones` |
| **Credencial** | El QR personal (un código aleatorio y revocable) | `credenciales.codigo` |
| **Asistencia** | El acceso real registrado al escanear | `asistencias` |

**Alcance v1:** quedan fuera pagos, app nativa, registro de salidas, lista de espera, transmisión en línea, jerarquías de más de un nivel, y correo/push (salvo los correos de Supabase Auth para recuperar contraseña y verificar cambio de correo).

**Stack**

| Capa | Tecnología |
|---|---|
| Cliente | React 19 + TypeScript + Vite; React Router; TanStack Query; PWA con `vite-plugin-pwa` (Workbox); `idb` (IndexedDB); `@yudiel/react-qr-scanner` y `zxing-wasm` (lector QR); `qrcode`; `pdf-lib` |
| Servidor | Supabase: PostgreSQL (RLS, funciones `SECURITY DEFINER`, triggers), Auth, Storage, Edge Function (Deno) `generar_constancias` |
| Pruebas | Vitest (unitarias del cliente y contrato), pgTAP (base de datos), Playwright (E2E), Lighthouse (rendimiento) |
| Despliegue | Netlify (solo el front, desde un repo de despliegue generado) + Supabase en la nube (`19-despliegue.md`) |

**Estructura del repositorio (ADR-21)**

| Carpeta | Contenido |
|---|---|
| `frontend/` | PWA (`src/`, `e2e/`, `tests-contrato/`, `public/`). Es lo único que se despliega |
| `backend/` | `supabase/migrations` (28), `functions`, `tests/database` (25 archivos pgTAP), `seed.sql`; `scripts/` de BD |
| `docs/` | Documentación técnica (fuente de verdad) |
| `Documentacion academica/` | Paquete de entrega: manual, ciclomática, casos de prueba, aceptación, plan de cierre, PDF de pruebas manuales |
| `scripts/` | Preparar Windows, publicar el front, sincronizar código compartido |

**Reglas innegociables** (resumen; texto completo en `CONTRIBUTING.md`): operaciones de negocio solo por RPC; aforo validado en BD con bloqueo transaccional (RN-35); RLS en todas las tablas; el QR contiene solo `credenciales.codigo`; offline con idempotencia por `id_cliente` y el servidor decide; sin `service_role` en el cliente; UI en español, BD en snake_case sin acentos, fechas en UTC y mostradas en `America/Merida`.

**Mapa de la documentación**

| Tema | Documento |
|---|---|
| Requisitos RF01–RF33 / RNF01–RNF21 | `00` |
| Reglas de negocio RN-xx | `01` |
| Permisos (base de RLS) | `02` |
| Flujos | `03`, `22` (secuencias) · `04` (estados) |
| Contratos RPC, errores y rutas | `05` |
| Sin conexión | `06` |
| Decisiones D1–D78 | `07` · arquitectura: `18` (ADR) |
| Pruebas | `08` (criterios), `23` (manuales), `Documentacion academica/03` |
| Trazabilidad RF ↔ pantalla ↔ tabla ↔ RPC ↔ prueba | `09` |
| Base de datos | `11` (diseño) y `16` (diccionario generado) |
| Identidad visual | `14` |
| Arquitectura y diagramas | `17` |
| Despliegue, refactor y operación | `19`, `20`, `25` |
| Diagrama de clases | `24` |
| Seguridad (amenazas) | `26` |
| Plan de proyecto | `27` |
| Rendimiento y accesibilidad | `28` |
| Documento explicativo (HTML con conexiones entre módulos) | `Documentacion academica/Eventia-Explicado.html` |

---

## 2. Roles y permisos

| Rol | Alcance | Cómo se obtiene |
|---|---|---|
| **ANON** | Sin cuenta: catálogo, detalle, verificar constancia, registro, inicio de sesión | — |
| **PART** (participante) | Toda cuenta: inscribirse, gafete, constancias, solicitar eventos, perfil, notificaciones | Registrarse |
| **STAFF** (apoyo) | Escanear y registrar asistencia en el evento donde tiene membresía | Código de invitación (rol apoyo) |
| **RESP** (responsable) | Su actividad: inscritos, reportes, descripción, escáner | Código de invitación o designación por correo |
| **ORG** (organizador principal) | Su evento y actividades: edición, equipo, plantillas, constancias, conflictos, bitácora | Aprobación de su solicitud |
| **ADM** (administrador) | Plataforma: resolver solicitudes, supervisar, suspender, revocar QR, bitácora completa | `perfiles.rol_plataforma = 'administrador'` |

STAFF, RESP y ORG son **por evento** (`membresias_evento`); ADM es de plataforma. Cada rol hereda lo del anterior (un ORG también es participante). Matriz completa por tabla: `02-matriz-permisos.md`. Los permisos se comprueban dos veces: la pantalla oculta lo que no corresponde y la base lo rechaza aunque se llame directo (RLS + RPC).

---

## 3. Catálogo de funciones (casos de uso)

Cada fila es **algo que una persona puede hacer** en la app. `Sec.` apunta al diagrama de secuencia (`03` = `03-diagramas-secuencia.md §n`; `22` = `22-secuencias-complementarias.md §Sn`). `Prueba` es el bloque de `23-pruebas-manuales.md`.

| ID | Función | Rol | RF | Pantalla · ruta | RPC / acceso | Sec. | Prueba |
|---|---|---|---|---|---|---|---|
| F01 | Crear cuenta | ANON | RF01 | P2 `/registro` | Auth `signUp` + trigger | 03 §1 | PM-01 |
| F02 | Iniciar y cerrar sesión | ANON/PART | RF01 | P1 `/login`, P3 | Auth | 03 §1 | PM-01 |
| F03 | Recuperar contraseña | ANON | RF16 | P34 `/recuperar-contrasena` | Auth | 03 §1 | PM-02 |
| F04 | Editar perfil, foto y correo | PART | RF20 | P3 `/perfil` | `UPDATE` por columnas, Storage `avatares`, Auth | 22 §S1 | PM-03 |
| F05 | Ver catálogo, buscar y filtrar | ANON | RF19 | P5 `/eventos` | vista `eventos_publicos` | 22 §S2 | PM-04 |
| F06 | Ver detalle de evento/actividad | ANON | RF19 | P6/P7 `/eventos/:id` | vistas `eventos_publicos`, `sesiones_publicas` | 22 §S2 | PM-04 |
| F07 | Solicitar evento (y registrar organización) | PART | RF02, RF24 | P12 `/solicitar-evento` | `crear_solicitud` | 03 §2 | PM-05 |
| F08 | Seguir y reenviar solicitud | PART | RF26 | P13 `/mis-solicitudes` | `reenviar_solicitud` | 03 §2 | PM-05 |
| F09 | Aprobar o rechazar solicitud | ADM | RF03 | P28/P29 `/admin/solicitudes` | `resolver_solicitud` | 03 §2 | PM-06 |
| F10 | Mis eventos / editar evento | ORG | RF04 | P14/P15 `/organizar` | `UPDATE` ORG | 03 §3 | PM-07 |
| F11 | Crear, editar y borrar actividades | ORG | RF04, RF05 | P16 `…/actividades` | `INSERT/UPDATE/DELETE` ORG + triggers | 03 §3 | PM-08 |
| F12 | Cambiar estado (publicar, cerrar, reabrir, cancelar) | ORG | RF04 | P15 | `cambiar_estado_evento` | 03 §3, §15 | PM-09 |
| F13 | Configurar operación (excepcional, % constancia) | ORG | RF27 | P33 `…/editar#operacion` | `configurar_evento` | 22 §S3 | PM-10 |
| F14 | Definir sesiones diarias | ORG | D77 | P35 `…/sesiones` | `guardar_sesiones` | 22 §S4 | PM-11 |
| F15 | Generar y revocar códigos de invitación | ORG | RF06 | P17 `…/colaboradores` | `crear_invitacion`, `revocar_invitacion` | 03 §4 | PM-12 |
| F16 | Unirse con código | PART | RF06 | `/unirse/:codigo` | `canjear_invitacion` | 03 §4 | PM-12 |
| F17 | Designar responsable por correo | ORG | RF21 | P17 | `asignar_responsable` | 03 §17 | PM-13 |
| F18 | Retirar colaborador | ORG | RF17 | P17 | `retirar_miembro` | 03 §17 | PM-13 |
| F19 | Editar descripción de mi actividad | RESP | D67 | `…/descripcion` | `editar_descripcion_actividad` | 22 §S5 | PM-14 |
| F20 | Inscribirse | PART | RF07, RF08 | P6/P7 | `inscribirse` | 03 §5 | PM-15 |
| F21 | Ver mis inscripciones y calendario | PART | RF07 | P8, P9 | `SELECT` propio | 22 §S6 | PM-16 |
| F22 | Cancelar inscripción | PART | RF07 | P8 | `cancelar_inscripcion` | 03 §6 | PM-17 |
| F23 | Mostrar gafete QR (también sin red) | PART | RF09, RF25 | P10 `/gafete` | `gafetes_disponibles`, caché local | 03 §7 | PM-18 |
| F24 | Regenerar mi QR | PART | RF28 | P10 | `regenerar_credencial` | 22 §S7 | PM-19 |
| F25 | Revocar QR de una persona | ADM | RF28 | P30 | `revocar_credencial` | 22 §S7 | PM-19 |
| F26 | Ver inscritos | STAFF/RESP/ORG | RF22 | P18 `…/inscritos` | vista `inscritos_evento` | 03 §13 | PM-20 |
| F27 | Escanear asistencia (en línea) | STAFF/RESP/ORG | RF10 | P23–P25 `/acceso` | `registrar_asistencia` | 03 §8 | PM-21 |
| F28 | Registro manual (por nombre o correo) | STAFF/RESP/ORG | RF29 | P24 | `buscar_inscritos`, `buscar_perfil_por_*`, `registrar_asistencia` | 03 §8b | PM-22 |
| F29 | Entrada excepcional | STAFF/RESP/ORG | RF11 | P26 | `capacidad_actividad`, `registrar_asistencia` | 03 §9 | PM-23 |
| F30 | Precargar y escanear sin conexión | STAFF/RESP/ORG | RF23, RF12 | P24, P27 `/acceso/cola` | `snapshot_actividad`, `sincronizar_asistencias` | 03 §10 | PM-24 |
| F31 | Revisar conflictos de sincronización | ORG | RF30 | P31 `…/conflictos` | `resolver_conflicto_asistencia` | 03 §16 | PM-25 |
| F32 | Plantillas de gafete y constancia | ORG | RF13 | P19 `…/plantillas` | `INSERT/UPDATE` ORG, `activar_plantilla`, Storage | 03 §11 | PM-26 |
| F33 | Emitir constancias | ORG | RF13 | P20 `…/emision` | `destinatarios_constancia`, `emitir_constancias`, Edge Function | 03 §11 | PM-27 |
| F34 | Descargar mis constancias | PART | RF25 | P11 `/constancias` | `mis_constancias`, URL firmada | 03 §12 | PM-28 |
| F35 | Verificar constancia por folio | ANON | RF31 | `/verificar/:folio` | `verificar_folio` | 03 §12 | PM-29 |
| F36 | Reportes y CSV | RESP/ORG | RF14 | P21 `…/reportes` | `reporte_evento`, `reporte_asistencia_detalle` | 03 §13 | PM-30 |
| F37 | Notificaciones (leer, marcar) | PART | RF15 | P4 `/notificaciones` | `marcar_notificacion_leida` | 03 §14 | PM-31 |
| F38 | Supervisar organizaciones, eventos y usuarios | ADM | RF18 | P30 `/admin/supervision` | `SELECT` ADM | 03 §18 | PM-32 |
| F39 | Suspender y reactivar | ADM | RF32 | P30 | `suspender`, `reactivar` | 03 §18 | PM-32 |
| F40 | Consultar bitácora | ADM/ORG | RF33 | P32 `/admin/bitacora`, `…/bitacora` | vista `bitacora` | 03 §19 | PM-33 |
| F41 | Elegir paleta de color | todos | D71 | selector (catálogo y P3) | `localStorage` | 22 §S8 | PM-34 |
| F42 | Instalar la app y usarla sin red | todos | RNF04, RNF05 | navegador | Service Worker | 22 §S9 | PM-35 |
| F43 | Ver aviso de privacidad | ANON | RNF09 | `/privacidad` | — | — | PM-36 |
| F44 | Registro de errores del cliente | sistema | RNF21 | — | `INSERT errores_cliente` | 22 §S10 | PM-36 |

Pruebas transversales: **PM-37** seguridad por rol y por API, **PM-38** responsivo y accesibilidad.

---

## 4. Diseños seleccionados

Todo el detalle (valores exactos, movimiento, accesibilidad, pantallas sin diseño) está en [`14-identidad-visual.md`](14-identidad-visual.md); la decisión, en `07` (D33, D43, D44, D49, D71) y `18`.

### 4.1 Estilo único «Ticket» (D71, 2026-11-28)
Un solo mundo visual, **la taquilla**: cada evento del catálogo es un boleto de cartulina con talón perforado; tarjetas, campos, botones, estados y navegación usan la misma cartulina, tipografía condensada y recuadro punteado. Antes del D71 se evaluaron cinco estilos (Clásico, Pasta, Riso, Tablero, Periódico; D49) y dos más (Placa, Lanzamiento, D57): **se descartaron** y se dejó uno solo.

Fuente del diseño: `docs/fuentes/INFORMACION ACERCA DE DISEÑO DE EVENTIA.pdf`, `EJEMPLOS PARA EL CSS_075424.pdf`, `Interfaces de Eventia_015057.pdf` y `eventia-interfaces.html` (30 pantallas).

### 4.2 Paletas (11)
Se guardan en el dispositivo (`localStorage`, clave `eventia-paleta`) y se aplican como `data-paleta` en `<html>`; la predeterminada es **Jacaranda**. Cada una cumple contraste AA (probado por `styles.test.ts`).

| Id | Nombre | Forma del boleto | Tema | Fondo | Acento |
|---|---|---|---|---|---|
| `jacaranda` | Jacaranda (predeterminada) | talón | claro | `#ece6f6` | `#5b2a9e` |
| `caribe` | Mar Caribe | talón | claro | `#ddefeb` | `#0d6e68` |
| `rosa` | Rosa mexicano | talón | claro | `#fde1ea` | `#b8155a` |
| `marino` | Azul marino y arena | talón | claro | `#e8e6e1` | `#1f3a5f` |
| `vino` | Vino y champagne | talón | claro | `#f2e7e4` | `#7a1f35` |
| `oro` | Oro antiguo | talón | claro | `#f2ebda` | `#7a5714` |
| `negro` | Negro y oro | código de barras | oscuro | `#15130e` | `#e3bd63` |
| `champagne` | Champagne suave | código de barras | claro | `#efe8dc` | `#5a4630` |
| `rosaoliva` | Rosa antiguo y oliva | código de barras | claro | `#f6ece9` | `#7d4652` |
| `oceano` | Océano y menta | código de barras | claro | `#e6efee` | `#2f5d63` |
| `medianoche` | Medianoche y oro rosa | código de barras | oscuro | `#121a31` | `#d9b46a` |

### 4.3 Elementos de identidad
| Elemento | Decisión |
|---|---|
| Logo | «Visor» (`LogoVisor.tsx`, `public/logo-visor.svg`), versión clara y oscura |
| Tipografía | Archivo variable (autoalojada, `@fontsource-variable/archivo`), condensada para títulos |
| Estados | Siempre color + ícono + texto (RNF10): éxito `#1d6b3a` ✓, aviso `#7d4b00` !, error `#a81e17` ✕, neutro `#4f4c45` reloj |
| Íconos | SVG propios en `components/Icono.tsx` |
| Navegación | Barra inferior en celular y riel lateral en ≥ 1024 px (D43, D44); pestañas por rol; «Organizar» para miembros, «Admin» para ADM |
| Boleto | Cartulina por tipo de evento (`boleto.ts`); número de serie y código de barras decorativos (`aria-hidden`), no se escanean |
| Gafete (P10) | El QR va en un boleto con talón; el QR conserva fondo propio (`--qr-fondo`) |
| Accesibilidad | Objetivos táctiles de 44 px, contraste AA, `prefers-reduced-motion`, sin estrellas de calificación, sin «ADMIT ONE» (UI en español) |

### 4.4 Pantallas (P1–P35)
30 vienen del PDF de interfaces; P31–P35 se agregaron sin diseño y siguen el mismo estilo (detalle en `14` §«Pantallas sin diseño en el PDF»).

| Grupo | Pantallas |
|---|---|
| Cuenta | P1 Inicio de sesión · P2 Registro · P3 Mi perfil · P4 Notificaciones · P34 Recuperar contraseña |
| Catálogo | P5 Catálogo · P6 Detalle de evento · P7 Detalle de actividad (dentro de P6) |
| Participante | P8 Mis inscripciones · P9 Calendario · P10 Gafete · P11 Mis constancias · P12 Solicitar evento · P13 Mis solicitudes |
| Organizar | P14 Mis eventos · P15 Editar evento (con P33 Operación) · P16 Actividades · P17 Colaboradores · P18 Inscritos · P19 Plantillas · P20 Emisión · P21 Reportes · P22 Mis actividades · P31 Conflictos · P32 Bitácora · P35 Sesiones diarias (D77) |
| Acceso | P23 Control de acceso · P24 Escáner · P25 Resultado · P26 Entrada excepcional · P27 Cola |
| Admin | P28 Bandeja · P29 Detalle de solicitud · P30 Supervisión · P32 Bitácora completa |
| Públicas | Verificar constancia · Privacidad · Error y 404 |

(Numeración: P34 es Recuperar contraseña y P35 Sesiones diarias; antes de 2026-12-01 ambas se llamaban P34.)

---

## 5. Base de datos

Diseño y razones: [`11-base-de-datos.md`](11-base-de-datos.md). Diccionario completo generado desde la base (columnas, restricciones, índices, políticas, privilegios, ER): [`16-diccionario-de-datos.md`](16-diccionario-de-datos.md). Se regenera con `npm run db:docs`.

**Resumen (2026-12-01):** 19 tablas, 7 vistas, 44 llaves foráneas, 77 índices, 27 políticas RLS, 9 triggers, 82 funciones (3 RPC públicas, 52 RPC autenticadas, 18 internas, 9 de trigger), 4 buckets de Storage con 13 políticas. 28 migraciones (`20261119000001` … `20261130000028`).

### 5.1 Tablas
| Tabla | Para qué sirve | Notas clave |
|---|---|---|
| `perfiles` | Datos de la persona; 1:1 con `auth.users` | Se crea por trigger; `rol_plataforma ∈ {usuario, administrador}`; el correo lo controla Auth |
| `credenciales` | El QR (`codigo` aleatorio) | 1:1 con `perfiles`; `estado` activa/revocada (`04`) |
| `organizaciones` | Quién organiza | Nombre único sin importar mayúsculas; `tipo ∈ {universidad, institucion, empresa, independiente}`; suspendible |
| `solicitudes_evento` | Petición de un evento | `pendiente → aprobada/rechazada`; reenvío (RN-15) |
| `revisiones_solicitud` | Historial de revisiones de una solicitud | Una fila por rechazo reenviado |
| `eventos` | Eventos raíz (autónomo o agrupador) y actividades | Jerarquía de un nivel (`evento_padre_id`); estados borrador/publicado/cerrado/cancelado (`04`) |
| `sesiones` | Días y horas de un evento o actividad de varios días (D77) | Máx. 31, sin traslapes, dentro del evento |
| `membresias_evento` | Rol de una persona en un evento (organizador_principal, responsable_actividad, personal_apoyo) | Base de RLS por evento |
| `invitaciones` | Códigos de 10 caracteres para unirse | Usos máximos, vencimiento, revocables |
| `inscripciones` | Reserva de lugar | Única por (evento, persona); se reactiva al reinscribir (D7) |
| `asistencias` | Acceso registrado | Única por (evento, persona, sesión) (D77); `id_cliente` único (idempotencia); `tipo_registro` inscrito/excepcional, `metodo_registro` qr/manual |
| `conflictos_asistencia` | Asistencias sincronizadas que requieren revisión | `pendiente → aceptado/rechazado` |
| `plantillas` | Diseño de gafete/constancia por evento | Una activa por (evento, tipo) |
| `constancias` | Constancia emitida con folio | Folio único; PDF en Storage |
| `notificaciones` | Avisos dentro de la app | Las crea la BD junto al hecho |
| `auditoria` | Bitácora inmutable | Trigger que impide `UPDATE`/`DELETE` |
| `errores_cliente` | Errores del cliente (RNF21) | Sin datos personales |
| `limites_validacion` | Límite de 60 escaneos/min (RN-103) | Solo escribe `registrar_asistencia` |
| `limites_intentos` | Límite de 30 verificaciones/min por dirección | Solo escribe `verificar_folio` |

### 5.2 Vistas
`eventos_publicos` (catálogo con inscritos) · `sesiones_publicas` (sesiones de eventos del catálogo; la única que lee un visitante) · `sesiones_evento` (catálogo, miembros y ADM) · `inscritos_evento` (sin teléfono, RN-90) · `organizaciones_disponibles` (buscador de P12) · `conflictos_evento` · `bitacora` (auditoría con nombres).

### 5.3 Funciones (RPC) por tema
Contratos, parámetros y errores: [`05-contratos-rpc.md`](05-contratos-rpc.md).

| Tema | Funciones |
|---|---|
| Solicitudes | `crear_solicitud`, `reenviar_solicitud`, `resolver_solicitud` |
| Eventos | `cambiar_estado_evento`, `configurar_evento`, `editar_descripcion_actividad`, `guardar_sesiones` |
| Equipo | `crear_invitacion`, `revocar_invitacion`, `canjear_invitacion`, `asignar_responsable`, `retirar_miembro`, `equipo_evento`, `invitaciones_evento` |
| Inscripción | `inscribirse`, `cancelar_inscripcion` |
| Credencial | `regenerar_credencial`, `revocar_credencial`, `gafetes_disponibles` |
| Asistencia | `registrar_asistencia`, `buscar_inscritos`, `buscar_perfil_por_nombre`, `buscar_perfil_por_correo`, `capacidad_actividad` |
| Sin conexión | `snapshot_actividad`, `sincronizar_asistencias`, `resolver_conflicto_asistencia` |
| Constancias | `activar_plantilla`, `destinatarios_constancia`, `emitir_constancias`, `datos_constancias`, `mis_constancias`, `verificar_folio` |
| Reportes y avisos | `reporte_evento`, `reporte_asistencia_detalle`, `marcar_notificacion_leida` |
| Administración | `suspender`, `reactivar` |

### 5.4 Seguridad
RLS activa en todas las tablas, denegar por defecto; los privilegios por columna impiden cambiar `rol_plataforma` o `suspendido_*`; las funciones `SECURITY DEFINER` validan `auth.uid()` y fijan `search_path`. Detalle en `11` §7 y `02`. Probado por rol con pgTAP (`backend/supabase/tests/database/001…025`).

### 5.5 Storage
| Bucket | Público | Límite | Tipos | Contenido |
|---|---|---|---|---|
| `avatares` | no | 1 MB | jpeg, png, webp | Foto de perfil (`{perfil_id}/avatar.jpg`) |
| `portadas` | sí | 2 MB | jpeg, png, webp | Imagen del evento |
| `plantillas` | no | 5 MB | png, jpeg | Fondos de gafete y constancia |
| `constancias` | no | 5 MB | pdf | PDF emitidos (URL firmada) |

### 5.6 Almacenamiento en el dispositivo
| Dónde | Nombre | Contenido |
|---|---|---|
| IndexedDB `eventia` v2 | `credencial` | QR propio para mostrarlo sin red |
| | `snapshot_actividad` | Precarga de una actividad (inscritos, aforo, sesiones) |
| | `cola_asistencias` | Asistencias pendientes de sincronizar (`id_cliente`) |
| | `estado_sync` | Última precarga/sincronización por evento |
| | `errores` | Errores en espera de enviarse |
| `localStorage` | `eventia-paleta` | Paleta de color elegida |
| Service Worker | precache de Workbox | La app y el lector QR (WebAssembly); nunca las llamadas a Supabase |

---

## 6. Módulos

### 6.1 Cliente (`frontend/src`)
| Carpeta | Contenido |
|---|---|
| `app/` | `router.tsx` (rutas con carga diferida), `sesion.tsx` (proveedor de sesión), `RequiereSesion`, `SoloAdmin`, `BarraNavegacion`, `navegacion.ts` (pestañas por rol) |
| `components/` | `LogoVisor`, `Icono`, `CodigoBarras`, `SelectorPaleta` |
| `estilos/` | `ticket.css` (estilo Ticket), `paletas.css` (las 11 paletas); tokens base en `styles.css` |
| `routes/cuenta` | P1–P4, P34 recuperar, privacidad, perfil (datos, foto, correo) |
| `routes/eventos` | P5 catálogo, P6/P7 detalle |
| `routes/inscripciones` | P8 mis inscripciones, P9 calendario |
| `routes/credencial` | P10 gafete |
| `routes/organizar` | P14–P18, P21, P22, P31, sesiones, unirse, colaboradores, descripción |
| `routes/acceso` | P23 control de acceso, P24–P26 escáner (resultado, registro manual, entrada excepcional), P27 cola |
| `routes/constancias` | P11 mis constancias, P19 plantillas, P20 emisión, verificar |
| `routes/admin` | P28 bandeja, P29 detalle, P30 supervisión, P32 bitácora |

### 6.2 Lógica del cliente (`frontend/src/lib`)
Las reglas puras viven aquí y tienen su prueba `*.test.ts`; la base vuelve a validar todo.

| Módulo | Responsabilidad |
|---|---|
| `supabase.ts` | Cliente con llave publicable y JWT del usuario (nunca `service_role`) |
| `api/*` | **Capa de datos**: `rpc.ts` (único punto de llamadas RPC), `eventos`, `solicitudes`, `personal`, `perfiles`, `plantillas`, `administracion`, `almacenamiento` (Storage), `cuenta` (Auth), `consulta` (desenvuelve resultados). ESLint impide que las pantallas usen el cliente directo |
| `errores.ts`, `erroresAuth.ts` | Traducen códigos de error a texto en español (`05`) |
| `validacion.ts`, `recuperacion.ts`, `destino.ts` | Formularios de cuenta, recuperación, regreso tras iniciar sesión |
| `catalogo.ts`, `boleto.ts` | Filtros del catálogo; cartulina, serie y barras del boleto |
| `evento.ts`, `sesiones.ts`, `equipo.ts` | Reglas de edición de eventos, sesiones diarias, invitaciones |
| `solicitud.ts` | Parámetros de solicitudes, tipos de evento y de organización |
| `inscripcion.ts` | Qué botón ofrecer (`accionInscripcion`) y cuándo se puede cancelar |
| `acceso.ts`, `offline.ts`, `almacen.ts`, `sincronizacion.ts`, `ids.ts` | Escáner, validación local, IndexedDB, sincronización por lotes, `id_cliente` |
| `constancias.ts`, `folio.ts`, `plantillas.ts` | PDF del gafete y constancias, folio, editor de plantillas |
| `reportes.ts`, `notificaciones.ts`, `administracion.ts` | Totales y CSV, avisos, textos de la bitácora |
| `avatar.ts`, `estilo.ts`, `fechas.ts`, `ahora.ts`, `volver.ts`, `portapapeles.ts`, `redLocal.ts`, `segundoPlano.ts`, `registroErrores.ts` | Utilidades (foto, paleta, fechas en `America/Merida`, reloj, regreso, copiar, red local, tareas en segundo plano, errores) |

### 6.3 Servidor (`backend`)
| Pieza | Contenido |
|---|---|
| `supabase/migrations/` | 28 migraciones: `001` utilidades · `002` esquema · `003` perfiles y credenciales · `004` jerarquía · `005` RLS base · `006` auditoría y suspensiones · `007` solicitudes · `008` cuenta · `009` avatares · `010` membresías propias · `011` gestión de eventos · `012`–`013` catálogo · `014` equipo · `015` inscripciones · `016` asistencia · `017` offline y conflictos · `018` constancias · `019` reportes y notificaciones · `020` administración · `021` observabilidad · `022` descripción de actividad · `023` privilegios e índices · `024` hallazgos · `025` sesiones diarias · `026`–`027` sesiones · `028` fallos nuevos |
| `supabase/functions/generar_constancias` | Edge Function (Deno): arma los PDF con los datos de `datos_constancias` y los sube a Storage |
| `supabase/functions/_shared/composicion.ts` | Código compartido con el front (se sincroniza con `npm run compartido`) |
| `supabase/tests/database/` | 25 archivos pgTAP (672 pruebas) |
| `supabase/seed.sql` | Cuentas y datos de ejemplo |
| `scripts/` | `documentar-bd.mjs` (genera `16`), `carga-rnf12.mjs` (carga), `cuentas-terror.sql` (BD limpia con 6 cuentas) |

### 6.4 Pruebas automáticas
| Suite | Dónde | Comando |
|---|---|---|
| Unitarias (Vitest) | `frontend/src/**/*.test.ts(x)` | `npm test` |
| Contrato front ↔ docs ↔ backend | `frontend/tests-contrato/` | `npm --prefix frontend run test:contrato` |
| Base de datos (pgTAP) | `backend/supabase/tests/database/` | `npm run db:test` |
| E2E (Playwright, 21 archivos) | `frontend/e2e/` | `npm run e2e` (antes: `npm run db:reset`) |
| Carga (RNF12) | `backend/scripts/carga-rnf12.mjs` | `npm --prefix backend run carga` |
| Lint / tipos | — | `npm --prefix frontend run lint` · `npm run typecheck` |

---

## 7. Variables, constantes y configuración

### 7.1 Variables de entorno
| Variable | Dónde | Para qué |
|---|---|---|
| `VITE_SUPABASE_URL` | `frontend/.env.local`, Netlify | URL de Supabase (local `http://127.0.0.1:54321`) |
| `VITE_SUPABASE_ANON_KEY` | ídem | Llave **publicable** (nunca la secreta ni `service_role`) |
| `VITE_CORREO_CONTACTO` | ídem (opcional) | Correo del aviso de privacidad (D65) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Edge Function (las pone Supabase) | Nunca llegan al navegador |
| `SITIO_URL` | Edge Function (opcional) | Origen público para el QR de verificación del PDF |
| `__VERSION_APP__` | Vite `define` | Versión de `package.json`, va en cada error registrado |

### 7.2 Constantes de negocio del cliente
| Constante | Valor | Archivo | Significado |
|---|---|---|---|
| `ZONA_HORARIA` | `America/Merida` | `fechas.ts` | Zona para mostrar fechas (la BD guarda UTC) |
| `VENTANA_ACCESO_MIN` | 120 | `acceso.ts` | Minutos antes del inicio en que se puede escanear (RN-53) |
| `VENTANA_SESION_MIN` | 120 | `sesiones.ts` | Igual, para sesiones diarias |
| `MAX_SESIONES` | 31 | `sesiones.ts` | Máximo de sesiones por evento |
| `AUTOCIERRE_MS` | 2000 | `acceso.ts` | Cierre automático del resultado de escaneo (D55) |
| `TAMANO_LOTE` | 50 | `sincronizacion.ts` | Asistencias por lote al sincronizar |
| `CONTRASENA_MIN` | 8 | `validacion.ts` | Longitud mínima (letras y números, D41) |
| `AVATAR_LADO_MAX` / `AVATAR_MAX_BYTES` | 512 px / 1 MB | `avatar.ts` | Reducción y límite de la foto |
| `MAX_BYTES_PLANTILLA` | 5 MB | `plantillas.ts` | Tamaño de fondo de plantilla |
| `TEXTO_MIN`/`TEXTO_MAX` | 6 / 72 | `plantillas.ts` | Tamaño de texto de la plantilla |
| `QR_MIN`/`QR_MAX` | 0,05 / 0,6 | `plantillas.ts` | Tamaño relativo del QR en el gafete |
| `LOTE_PDF` | 25 | `constancias.ts` | Constancias por llamada a la Edge Function (máx. 50) |
| `CLAVE_PALETA` | `eventia-paleta` | `estilo.ts` | Clave de `localStorage` |
| `EVENTO_COLA` | `eventia-cola` | `almacen.ts` | Evento del navegador que avisa cambios en la cola |

### 7.3 Límites y reglas en la base
Inscripción y cancelación cierran al inicio de cada evento (D75, D54); catálogo conserva 15 días los eventos terminados (D48); escaneos máx. 60/min por persona (RN-103); verificación de folio máx. 30/min por dirección; sincronización máx. 50 por lote; emisión 1–1000 destinatarios; invitaciones de 10 caracteres; búsqueda manual por nombre ≥ 3 letras, máx. 8 resultados con correo enmascarado (D78).

### 7.4 Configuración
| Archivo | Qué fija |
|---|---|
| `backend/supabase/config.toml` | Puertos locales, `site_url`, rutas de retorno permitidas, `jwt_expiry = 3600`, contraseña mínima 8, límites de Auth, buckets |
| `frontend/vite.config.ts` | PWA (manifest «Eventia», `es-MX`, autoUpdate), proxy a Supabase para probar desde el teléfono, `__VERSION_APP__` |
| `frontend/netlify.toml` | Build, `NODE_VERSION = 22`, redirección SPA, caché (`/sw.js` y manifiesto sin caché; `/assets` un año), CSP |
| `frontend/eslint.config.js` | Impide que las pantallas importen el cliente de Supabase (usan `lib/api`) |

### 7.5 Cuentas de demostración (solo local)
Contraseña `Eventia123!`, dominio `@eventia.test`: `admin`, `organizador`, `organizador2`, `solicitante`, `responsable`, `staff`, `participante`, `lucia`, `diego`, `maria`, `suspendido`. Tras `npm run db:reset`. Detalle de qué probar con cada una: `10-guia-desarrollo.md` §«Cuentas y datos de trabajo».

---

## 8. Glosario
| Término | Significado |
|---|---|
| Evento raíz | Evento sin padre: **autónomo** (sin actividades) o **agrupador** (con actividades) |
| Actividad | Evento hijo de un agrupador (un solo nivel) |
| Aforo | Cupo máximo; se valida en BD con bloqueo (RN-35) |
| Gafete | Boleto con el QR de la persona (P10), descargable en PDF |
| Escaneo | Lectura del QR por STAFF/RESP/ORG que registra la asistencia |
| Entrada excepcional | Asistencia de alguien sin inscripción, si el evento lo permite y hay capacidad (RN-54…56) |
| Conflicto | Asistencia sincronizada que no se pudo aceptar sola; la revisa el ORG (RN-59) |
| Sesión | Día y horario de un evento de varios días (D77) |
| Folio | Identificador de una constancia, verificable públicamente |
| Suspensión | Bloqueo reversible de organización, evento o usuario, con motivo (RN-93) |
| `id_cliente` | UUID del dispositivo para que sincronizar dos veces no duplique (RN-57) |
| RPC | Función de PostgreSQL llamada desde el cliente; única vía de escritura de negocio |
| RLS | Seguridad por filas de PostgreSQL |
