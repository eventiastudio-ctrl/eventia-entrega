<div align="center">

# Eventia

**Gestión de eventos de punta a punta: inscripción, credencial QR, asistencia con o sin conexión, constancias y reportes.**

Proyecto Integrador · Universidad Autónoma de Yucatán (UADY)

React · TypeScript · Vite · Supabase (PostgreSQL, Auth, Storage) · PWA

</div>

---

## Contenido

1. [Qué es Eventia](#qué-es-eventia)
2. [Funcionalidades](#funcionalidades)
3. [Principios de diseño](#principios-de-diseño)
4. [Arquitectura](#arquitectura)
5. [Estructura del repositorio](#estructura-del-repositorio)
6. [Puesta en marcha](#puesta-en-marcha)
7. [Pruebas](#pruebas)
8. [Documentación](#documentación)
9. [Despliegue](#despliegue)
10. [Flujo de trabajo](#flujo-de-trabajo)
11. [Equipo](#equipo)

---

## Qué es Eventia

Eventia es una aplicación web progresiva (PWA) para organizar y asistir a eventos. Cubre todo el ciclo: el organizador solicita y configura un evento, los participantes se inscriben, reciben una credencial con código QR, el personal registra la asistencia en la puerta (incluso sin señal) y al final se emiten constancias y reportes.

Su rasgo central es que **separa tres conceptos que otras herramientas mezclan**:

| Concepto | Qué es | Cómo se representa |
|---|---|---|
| **Inscripción** | La reserva de un lugar | Registro con estado; el aforo se valida en la base de datos |
| **Credencial** | El pase personal | Un QR que contiene solo un código aleatorio y revocable |
| **Asistencia** | El acceso real al evento | Registro hecho por el personal, con o sin conexión |

## Funcionalidades

- **Catálogo y detalle de eventos**, con buscador sin acentos y filtros por tipo y fecha.
- **Inscripción con control de aforo** validado en la base de datos con bloqueo transaccional.
- **Credencial QR** personal, revocable, descargable como gafete en PDF.
- **Control de asistencia** con escáner QR, registro manual y entradas excepcionales.
- **Modo sin conexión**: precarga del evento, cola local de escaneos con idempotencia y sincronización posterior; el servidor decide en los conflictos.
- **Eventos con actividades** y sesiones diarias para eventos de varios días.
- **Equipo del evento**: organizadores, responsables de actividad y personal de apoyo, por invitación.
- **Constancias** en PDF con folio y verificación pública mediante QR.
- **Reportes** de inscritos, asistentes y porcentaje de asistencia, con exportación a CSV.
- **Administración**: aprobación de solicitudes de evento, suspensiones y bitácora de auditoría.
- **Notificaciones** dentro de la aplicación por cambios relevantes en un evento.
- **Identidad visual «Ticket»** con paletas intercambiables, accesible y adaptada al celular.

## Principios de diseño

Estas reglas guían todo el código y se verifican con pruebas:

1. Inscripción, credencial y asistencia nunca se mezclan.
2. Las operaciones de negocio (inscribirse, registrar asistencia, emitir constancias, resolver solicitudes) se hacen solo mediante funciones RPC `SECURITY DEFINER`; el cliente nunca inserta directamente.
3. El aforo se valida en la base de datos, no en el cliente.
4. Seguridad a nivel de fila (RLS) activa en todas las tablas, con denegación por defecto y pruebas por rol.
5. El QR contiene únicamente `credenciales.codigo`.
6. En modo sin conexión, el cliente genera un `id_cliente` por operación (idempotencia) y el servidor es el árbitro.
7. El cliente no usa `service_role`; los secretos no se versionan.
8. Fechas en UTC en la base de datos y visualización en `America/Merida`. Interfaz en español.

El detalle de estas reglas está en [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Arquitectura

```
                  Navegador / PWA                          Supabase
        +-------------------------------+        +-----------------------------+
        |  React + TypeScript + Vite    |        |  Auth                       |
        |                               | HTTPS  |  PostgreSQL                 |
        |  routes/   pantallas          +------->|    tablas + RLS             |
        |  lib/api/  capa de datos      |        |    funciones RPC            |
        |  lib/      reglas y utilidades|        |  Storage (portadas, fotos)  |
        |  IndexedDB cola sin conexión  |        |  Edge Function              |
        +-------------------------------+        |    generar_constancias      |
                       |                         +-----------------------------+
                       v
                    Netlify
```

- Las pantallas no hablan con Supabase directamente: todas las consultas pasan por `frontend/src/lib/api/`, y una regla de ESLint lo hace cumplir.
- La lógica de negocio crítica vive en la base de datos (funciones RPC, triggers, RLS) y se prueba con pgTAP.
- El código compartido entre el cliente y la Edge Function tiene una sola fuente (`backend/supabase/functions/_shared/composicion.ts`) y se sincroniza con `npm run compartido`.

Diagramas de contexto, contenedores, despliegue, capas, seguridad y modo sin conexión: [`docs/17-arquitectura.md`](docs/17-arquitectura.md). Las decisiones y sus alternativas: [`docs/18-decisiones-arquitectura.md`](docs/18-decisiones-arquitectura.md).

## Estructura del repositorio

```
frontend/              PWA (React + TypeScript + Vite). Es lo único que se despliega en Netlify.
  src/routes/            pantallas por módulo
  src/lib/               reglas, utilidades y capa de datos (lib/api)
  tests-contrato/        pruebas que comparan el frontend con docs/ y backend/
  e2e/                   pruebas de extremo a extremo (Playwright)
backend/               Solo Supabase
  supabase/migrations/   esquema, triggers, RLS y RPC (únicamente por migración)
  supabase/functions/    Edge Function generar_constancias y código compartido
  supabase/tests/        pruebas pgTAP y de concurrencia
  supabase/seed.sql      datos de ejemplo para desarrollo local
  scripts/               utilidades de base de datos
docs/                  Documentación técnica: fuente de verdad (empieza por docs/README.md)
Documentacion academica/  Paquete de entrega: manual, pruebas, aceptación, presentación y copia de docs/
scripts/               Preparación en Windows, sincronía del código compartido y publicación
```

## Puesta en marcha

Requisitos: Node 22.12 o superior y Docker en ejecución.

```bash
npm run instalar                               # npm ci en frontend/ y backend/
npm run db:start                               # Supabase local; muestra la URL y la anon key
cp frontend/.env.example frontend/.env.local   # pega VITE_SUPABASE_ANON_KEY
npm run db:reset                               # migraciones + datos de ejemplo
npm run db:types                               # tipos de TypeScript desde la base
npm run dev                                    # http://localhost:5173
```

La anon key se obtiene con `npx supabase status` desde `backend/`. Los comandos `npm run ...` de la raíz delegan en `frontend/` o `backend/`.

**En Windows:** sigue [`docs/15-ejecutar-en-windows.md`](docs/15-ejecutar-en-windows.md) o ejecuta `scripts\preparar-windows.cmd`, que comprueba e instala lo necesario.

**Cuentas de ejemplo** (solo base local, contraseña `Eventia123!`): `admin@eventia.test`, `organizador@eventia.test` y `participante@eventia.test`. La lista completa y qué probar con cada una está en [`docs/10-guia-desarrollo.md`](docs/10-guia-desarrollo.md).

### Comandos útiles

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo del frontend |
| `npm run build` | Compilación de producción |
| `npm test` | Pruebas unitarias del frontend (Vitest) |
| `npm run e2e` | Pruebas de extremo a extremo (Playwright); requieren `npm run db:reset` antes |
| `npm run db:test` | Pruebas de la base de datos (pgTAP): restricciones, triggers y RLS por rol |
| `npm run db:docs` | Regenera el diccionario de datos desde la base |
| `npm run compartido` | Sincroniza el código compartido entre cliente y Edge Function |
| `npm run publicar:frontend` | Genera el repositorio de despliegue (solo `frontend/`) |
| `npm --prefix frontend run lint` | Análisis estático del frontend |

## Pruebas

| Nivel | Herramienta | Qué verifica |
|---|---|---|
| Unitarias | Vitest | Reglas del cliente, formatos, cola sin conexión, capa de datos |
| Contrato | Vitest (`tests-contrato/`) | El frontend frente a `docs/` y a las migraciones |
| Base de datos | pgTAP | Restricciones, triggers, RPC y RLS por rol |
| Concurrencia | Scripts en `backend/supabase/tests/` | Aforo con inscripciones simultáneas |
| Extremo a extremo | Playwright | Flujos completos por rol |
| Calidad | Lighthouse | Rendimiento y accesibilidad |

Los criterios de aceptación están en [`docs/08-plan-pruebas.md`](docs/08-plan-pruebas.md), la trazabilidad requisito a prueba en [`docs/09-trazabilidad.md`](docs/09-trazabilidad.md) y los resultados ejecutados en [`Documentacion academica/03-casos-de-prueba.md`](Documentacion%20academica/03-casos-de-prueba.md).

## Documentación

Todo el proyecto está documentado. Hay dos lugares: `docs/` (fuente de verdad, técnica) y `Documentacion academica/` (paquete de entrega).

### Paquete académico: `Documentacion academica/`

| Documento | Contenido |
|---|---|
| [`README.md`](Documentacion%20academica/README.md) | Índice del paquete y cómo regenerarlo |
| [`01-manual-de-usuario.md`](Documentacion%20academica/01-manual-de-usuario.md) | Manual de usuario por rol, con capturas, mensajes de error y soluciones |
| [`02-complejidad-ciclomatica.md`](Documentacion%20academica/02-complejidad-ciclomatica.md) | Complejidad ciclomática V(G) de funciones clave, con grafos y caminos independientes |
| [`03-casos-de-prueba.md`](Documentacion%20academica/03-casos-de-prueba.md) | Casos de prueba por camino y su resultado |
| [`04-documento-de-aceptacion.md`](Documentacion%20academica/04-documento-de-aceptacion.md) | Matriz de requisitos contra pantallas, pruebas y resultados |
| [`05-plan-de-cierre.md`](Documentacion%20academica/05-plan-de-cierre.md) | Estado de las acciones de cierre y pendientes |
| `Eventia-Explicado.html` / `.pdf` | El proyecto explicado: módulos, tablas y funciones con sus conexiones y diagramas |
| `Eventia-Mapa-del-Proyecto.html` | Mapa del proyecto para estudiar en equipo |
| `Eventia-Presentacion.html` | Presentación de la exposición (35 láminas; `F` activa pantalla completa) |
| `Eventia-Guia-de-Exposicion.pdf` | Guion, tiempos y preguntas probables de la exposición |
| `Eventia-Pruebas-Manuales.pdf` | 246 casos de prueba manual con casillas Pasa/Falla |
| `fuentes-originales/` | Especificación de requisitos v2.1, propuesta, interfaces y material de diseño |

### Documentación técnica: `docs/`

Se recomienda este orden de lectura: `00` → `01` → `07` → `02` → `03`/`04` → `05` → `06` → `11` → `08` → `09` → `10` → `13` → `14`.

| # | Documento | Para qué sirve |
|---|---|---|
| 00 | [Requisitos](docs/00-requisitos.md) | RF01 a RF33 y RNF01 a RNF21 |
| 01 | [Reglas de negocio](docs/01-reglas-de-negocio.md) | Reglas `RN-xx`: aforo, asistencia, constancias, auditoría |
| 02 | [Matriz de permisos](docs/02-matriz-permisos.md) | Quién puede qué; base de las políticas RLS |
| 03 | [Diagramas de secuencia](docs/03-diagramas-secuencia.md) | Flujos de la aplicación en Mermaid |
| 04 | [Diagramas de estados](docs/04-estados.md) | Evento, solicitud, invitación, credencial, inscripción, cola sin conexión |
| 05 | [Contratos RPC y rutas](docs/05-contratos-rpc.md) | Funciones, códigos de error y rutas |
| 06 | [Modo sin conexión](docs/06-offline.md) | Precarga, cola, sincronización y conflictos |
| 07 | [Registro de decisiones](docs/07-decisiones.md) | Cada decisión (D1 en adelante): qué, por qué y dónde se aplicó |
| 08 | [Plan de pruebas](docs/08-plan-pruebas.md) | Criterios de aceptación en formato Dado / Cuando / Entonces |
| 09 | [Trazabilidad](docs/09-trazabilidad.md) | Requisito, pantalla, tabla, RPC, prueba y paso |
| 10 | [Guía de desarrollo](docs/10-guia-desarrollo.md) | Reglas de trabajo, convenciones, cuentas de ejemplo y riesgos |
| 11 | [Base de datos](docs/11-base-de-datos.md) | Diseño físico, privilegios, RLS, Storage y plan de migraciones |
| 12 | [Bitácora](docs/12-bitacora.md) | Registro de cada cambio y los documentos que tocó |
| 13 | [Plan de construcción](docs/13-plan-construccion.md) | Pasos 0 a 13, con estado y notas de avance |
| 14 | [Identidad visual](docs/14-identidad-visual.md) | Tokens de diseño, estilo «Ticket», paletas, movimiento y accesibilidad |
| 15 | [Ejecutar en Windows](docs/15-ejecutar-en-windows.md) | Puesta en marcha paso a paso en Windows |
| 16 | [Diccionario de datos](docs/16-diccionario-de-datos.md) | Generado desde la base: tablas, columnas, políticas, funciones y diagrama entidad-relación |
| 17 | [Arquitectura](docs/17-arquitectura.md) | Diagramas de contexto, contenedores, despliegue, capas y seguridad |
| 18 | [Decisiones de arquitectura](docs/18-decisiones-arquitectura.md) | ADR con contexto, alternativas y consecuencias |
| 19 | [Despliegue](docs/19-despliegue.md) | Supabase en la nube, Netlify, CSP y lista previa a cada despliegue |
| 20 | [Refactor](docs/20-refactor.md) | Qué se refactorizó antes de desplegar, por qué y qué quedó pendiente |
| 21 | [Documentación completa](docs/21-documentacion-completa.md) | Documento maestro: roles, catálogo de funciones, módulos y glosario |
| 22 | [Secuencias complementarias](docs/22-secuencias-complementarias.md) | Diagramas adicionales y matriz función a diagrama |
| 23 | [Pruebas manuales](docs/23-pruebas-manuales.md) | Casos de prueba manual por función |
| 24 | [Diagrama de clases](docs/24-diagrama-de-clases.md) | Modelo de dominio y capas del cliente |
| 25 | [Manual de operación](docs/25-operacion.md) | Cuentas, respaldos, actualizaciones, incidentes y datos personales |
| 26 | [Modelo de amenazas](docs/26-modelo-de-amenazas.md) | Análisis STRIDE: amenazas, controles y riesgo residual |
| 27 | [Plan de proyecto](docs/27-plan-de-proyecto.md) | Cronograma, equipo y riesgos |
| 28 | [Rendimiento y accesibilidad](docs/28-informe-rendimiento-accesibilidad.md) | Resultados de carga, Lighthouse y accesibilidad |
| — | [`revisiones/`](docs/revisiones/) | Auditorías, hojas de decisiones y hallazgos |
| — | [`fuentes/`](docs/fuentes/) | Documentos originales del equipo |

Otros archivos de la raíz: [`PRODUCT.md`](PRODUCT.md) (usuarios, propósito y posicionamiento), [`DESIGN.md`](DESIGN.md) (sistema de diseño) y [`REFACTOR.md`](REFACTOR.md) (resumen del refactor previo al despliegue).

## Despliegue

Solo el frontend se despliega en Netlify; la base de datos, la autenticación y el almacenamiento viven en Supabase. Hay dos repositorios: este (completo, de trabajo diario) y uno de despliegue que contiene únicamente `frontend/`, generado con `npm run publicar:frontend`. La guía completa, con variables de entorno, políticas de seguridad de contenido y la lista previa a cada despliegue, está en [`docs/19-despliegue.md`](docs/19-despliegue.md); la operación posterior en [`docs/25-operacion.md`](docs/25-operacion.md).

## Flujo de trabajo

El proyecto se construyó por pasos, con la documentación como fuente de verdad:

- Antes de modificar algo se leen los documentos del tema y la bitácora.
- Cada cambio actualiza los documentos afectados y agrega una entrada en [`docs/12-bitacora.md`](docs/12-bitacora.md).
- Los cambios de esquema se hacen solo como migración en `backend/supabase/migrations/`.
- Una decisión abierta en [`docs/07-decisiones.md`](docs/07-decisiones.md) bloquea lo que dependa de ella.
- Si cambia una regla de negocio, se cambia primero en [`docs/01-reglas-de-negocio.md`](docs/01-reglas-de-negocio.md).

Detalle completo en [`CONTRIBUTING.md`](CONTRIBUTING.md) y en [`docs/10-guia-desarrollo.md`](docs/10-guia-desarrollo.md).

## Equipo

Desarrollado por el **Equipo Eventia**, organizado en tres áreas: frontend, base de datos, y back y herramientas.

Proyecto Integrador, Universidad Autónoma de Yucatán, 2026.
