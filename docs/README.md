# Documentación de Eventia

Está escrita para que cualquier persona del equipo pueda implementar sin adivinar.

**Fuentes originales** (en [`fuentes/`](fuentes/), no se editan): especificación de requisitos v2.1 (`Eventia_especificación_de_requisitos_del_sistema.pdf`, fuente de los RF y RNF, D31), propuesta (`Eventia_Propuesta_Completa.docx`: modelo y diccionario de datos), interfaces (`Interfaces de Eventia_015057.pdf`, `eventia-interfaces.html`), diseño (`INFORMACION ACERCA DE DISEÑO DE EVENTIA.pdf`) y diagramas de inicio de sesión (`DIAGRAMA DE CLASES DEL LOGUIN.pdf`); ejemplos del estilo «Ticket» (`EJEMPLOS PARA EL CSS_075424.pdf`, D71).

| # | Documento | Para qué sirve |
|---|---|---|
| 00 | [Requisitos](00-requisitos.md) | RF01–RF33 y RNF01–RNF21, con prioridad y reglas que los implementan |
| 01 | [Reglas de negocio](01-reglas-de-negocio.md) | Reglas `RN-xx`: aforo, asistencia, constancias, auditoría, etc. |
| 02 | [Matriz de permisos](02-matriz-permisos.md) | Quién puede qué (base de RLS) |
| 03 | [Diagramas de secuencia](03-diagramas-secuencia.md) | 19 flujos de la app (Mermaid); los que faltaban están en `22` |
| 04 | [Diagramas de estados](04-estados.md) | Evento, solicitud, invitación, credencial, inscripción, conflicto, escaneo, cola offline |
| 05 | [Contratos RPC y rutas](05-contratos-rpc.md) | Funciones, errores, rutas |
| 06 | [Modo sin conexión](06-offline.md) | Precarga, cola, sincronización, conflictos |
| 07 | [Registro de decisiones](07-decisiones.md) | D1–D79 (todas tomadas): qué se decidió, por qué y dónde se aplicó |
| 08 | [Plan de pruebas](08-plan-pruebas.md) | Criterios de aceptación y DoD |
| 09 | [Trazabilidad](09-trazabilidad.md) | RF ↔ pantalla ↔ tabla ↔ RPC ↔ prueba ↔ paso |
| 10 | [Guía de desarrollo](10-guia-desarrollo.md) | Reglas de trabajo W-1…W-7, convenciones, riesgos |
| 11 | [Base de datos](11-base-de-datos.md) | Diseño físico y sus razones: convenciones, privilegios, RLS, Storage, historial de cambios y migraciones |
| 12 | [Bitácora](12-bitacora.md) | Registro de cada cambio, quién lo hizo y qué documentos tocó |
| 13 | [Plan de construcción](13-plan-construccion.md) | Pasos 0–13 con su estado y notas de avance |
| 14 | [Identidad visual](14-identidad-visual.md) | Colores, tipografía, medidas, logo, estilo «Ticket» y paletas (D71), movimiento y accesibilidad |
| 15 | [Ejecutar en Windows](15-ejecutar-en-windows.md) | Requisitos, script de preparación y comprobación, uso diario y problemas comunes |
| 16 | [Diccionario de datos](16-diccionario-de-datos.md) | **Generado** desde la base (`npm run db:docs`): cada tabla, columna, restricción, índice, política, privilegio, trigger y función, con el diagrama entidad-relación completo |
| 17 | [Arquitectura](17-arquitectura.md) | Diagramas: contexto, contenedores, despliegue, capas, navegación por rol, casos de uso, seguridad, RPC, sin conexión, calidad; índice de todos los diagramas |
| 18 | [Decisiones de arquitectura](18-decisiones-arquitectura.md) | 21 ADR: contexto, decisión, alternativas y consecuencias, ligadas a las D-xx de `07` |
| 19 | [Despliegue](19-despliegue.md) | Dos repos (completo y de despliegue), Supabase en la nube, Netlify, CSP y lista previa a cada despliegue |
| 20 | [Refactor](20-refactor.md) | Qué se refactorizó antes de desplegar, por qué, qué quedó pendiente |
| 21 | [Documentación completa](21-documentacion-completa.md) | Documento maestro: descripción, roles, catálogo de 44 funciones, diseños elegidos, BD, módulos, variables y constantes, glosario |
| 22 | [Secuencias complementarias](22-secuencias-complementarias.md) | Diagramas S1–S10 de lo que `03` no dibuja y matriz función → diagrama |
| 23 | [Pruebas manuales](23-pruebas-manuales.md) | 38 bloques y 246 casos por función; el PDF imprimible sale de `scripts/generar-pruebas-manuales.py` |
| 24 | [Diagrama de clases](24-diagrama-de-clases.md) | Modelo de dominio (clases, atributos y operaciones) y capas del cliente |
| 25 | [Manual de operación](25-operacion.md) | Producción: cuentas, respaldos y restauración, actualizaciones, llaves, incidentes, datos personales |
| 26 | [Modelo de amenazas](26-modelo-de-amenazas.md) | STRIDE: activos, amenazas, controles existentes y riesgo residual |
| 27 | [Plan de proyecto](27-plan-de-proyecto.md) | Cronograma real, equipo, riesgos de gestión y entregables |
| 28 | [Rendimiento y accesibilidad](28-informe-rendimiento-accesibilidad.md) | Carga, Lighthouse y accesibilidad reunidos, con lo pendiente en producción |
| — | Documento explicativo HTML | `Documentacion academica/Eventia-Explicado.html` (y `.pdf`): módulos, tablas y funciones con sus conexiones y diagramas; se genera con `scripts/generar-documento-html.py` |
| — | Mapa del proyecto para estudiar | `Documentacion academica/Eventia-Mapa-del-Proyecto.html`: arquitectura, reparto front / base de datos / back y herramientas, decisiones por persona, caso del fallo de los PDF y 28 tarjetas de estudio |
| — | Presentación y guía de exposición | `Documentacion academica/Eventia-Presentacion.html` (35 láminas, una paleta por parte, con apartado de bad smells y errores) y `Eventia-Guia-de-Exposicion.pdf` (guion por persona, tiempos, preguntas probables y checklist) |
| — | [`fuentes/`](fuentes/) | Documentos originales del equipo (PDF, `.docx`, HTML) |
| — | [`revisiones/`](revisiones/) | Revisiones, hojas de decisiones y la auditoría del 2026-11-28 (`2026-11-28-auditoria.md`) |

## Orden de lectura
`00` → `01` → `07` → `02` → `03`/`04` → `05` → `06` → `11` → `08` → `09` → `10` → `13` → `14`. Para entender la arquitectura de un vistazo: `17` y `18`; para consultar una tabla o función: `16`. Para solo correr la app en Windows: `15`.

## Estado
- Decisiones tomadas: D1–D79 (`07`); D71 (estilo único «Ticket» con 11 paletas) el 2026-11-28; D64–D70 el 2026-11-28 con la recomendación de la hoja `revisiones/2026-11-27-decisiones-pendientes.pdf` (hosting: Netlify con GitHub y Supabase). Ninguna abierta.
- Ante conflicto entre documentos, gana el de numeración menor (`00` > `01` > `03` > …) y se corrige el otro.
- Los IDs (`RF01`, `RNF01`, `RN-xx`, `P#`, `D#`, `BD-xx`, pruebas `A1…U5`) son estables: no se renumeran.
- Toda modificación se anota en `12-bitacora.md` y, si corresponde a un paso, en `13`.
