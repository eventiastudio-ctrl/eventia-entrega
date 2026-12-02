# Revisión de la documentación (2026-12-01): qué había, qué faltaba y qué falta

Pedido por Equipo Eventia: documentación completa (diseños, base de datos, descripción, módulos y variables, secuencias de todo lo que se puede hacer), un PDF de pruebas manuales por función y un diagnóstico de lo que falta.

## 1. Lo que ya existía (bien cubierto)
| Tema | Dónde | Estado |
|---|---|---|
| Requisitos, reglas, permisos, estados, contratos RPC, offline, decisiones | `00`–`07` | Completos y trazables |
| Base de datos: diseño y diccionario generado (19 tablas, 7 vistas, ER) | `11`, `16` | Al día (generado el 2026-12-01) |
| Arquitectura (12 diagramas) y 21 ADR | `17`, `18` | Completos |
| Identidad visual y las 11 paletas | `14` | Completo |
| Despliegue y refactor | `19`, `20` | Completos |
| Plan de pruebas automáticas y trazabilidad | `08`, `09` | Completos |
| Paquete de entrega: manual, ciclomática, casos de prueba, aceptación, cierre | `Documentacion academica/01…05` | Hecho |

## 2. Lo que faltaba y ya se resolvió con este pedido
| Hueco | Resolución |
|---|---|
| No había **un documento maestro** que reuniera descripción, diseños, BD, módulos y variables | `21-documentacion-completa.md` (descripción, roles, catálogo de 44 funciones, diseños seleccionados, BD, módulos, variables y constantes, glosario) |
| **Secuencias sin diagrama:** perfil/foto/correo, catálogo y detalle, configuración de operación, sesiones diarias (D77), descripción de actividad, mis inscripciones/calendario, regenerar y revocar QR, paleta, PWA sin red, registro de errores | `22-secuencias-complementarias.md` (S1–S10) con matriz «función → diagrama». Ahora **toda** función de la app tiene su diagrama |
| **Pruebas manuales** (solo había automáticas) | `23-pruebas-manuales.md` y `Documentacion academica/Eventia-Pruebas-Manuales.pdf`: 38 bloques, 246 casos con casillas, cuenta de prueba, datos y resultado esperado |
| README de `docs/` desactualizado (decía «20 flujos» y «D1–D71»; sin los documentos nuevos) | Corregido |
| Copia de `docs/` en `Documentacion academica/documentacion-tecnica/` atrasada (`12`, `13`, sin `19`, `20`) | Regenerada con todos los documentos |

## 3. Lo que **sigue faltando** o hay que decidir
Ordenado por importancia para una entrega académica.

### Importante
| # | Hueco | Detalle | Acción sugerida |
|---|---|---|---|
| H1 | **Pruebas manuales sin ejecutar** | El PDF está listo, pero nadie lo ha corrido; no hay resultados ni firmas | Ejecutarlo sobre la versión final (`npm run db:reset` antes) y archivar el PDF lleno |
| H2 | **Cifras de pruebas desactualizadas** | `Documentacion academica/03` y `05` citan 592 Vitest y 672 pgTAP del 2026-11-29; después llegaron D78, las migraciones `026`–`028` y la refactorización | Volver a correr `npm test`, `npm run db:test` y `npm run e2e` y actualizar `03`, `04` y `05` |
| H3 ✅ | **Numeración doble de «P34»** | En `05`, `13` y `14`, P34 es «Recuperar contraseña» y también «Sesiones diarias» (D77) | Renombrar sesiones a **P35** (decisión de numeración; no se hizo para no tocar IDs estables sin tu visto bueno) |
| H4 ✅ | **Discrepancia D-1: calendario e inscripciones sin red** | `06-offline.md` dice «✅ solo lectura, datos cacheados», pero el código no guarda esas pantallas (solo gafete, precarga y cola; no hay persistencia de consultas ni caché de Supabase) | Decidir: o se corrige `06` (lo honesto hoy) o se construye. Mientras tanto la prueba PM-16.4 documenta el comportamiento real |
| H5 ✅ | **Manual de operación en producción** | `19` cubre desplegar y crear el primer administrador, pero no hay respaldo y restauración de la BD, rotación de llaves, monitoreo (¿dónde se ve `errores_cliente`?), qué hacer si Supabase o Netlify caen, ni la política de retención de la bitácora | Escribir `24-operacion.md` si la entrega pide manual de administración |
| H6 | **URL pública sin publicar** | El manual de usuario deja `https://________________` | Llenarla tras el despliegue (lo hace el equipo) |

### Si la rúbrica lo pide
| # | Hueco | Detalle |
|---|---|---|
| H7 ✅ | **Diagrama de clases / modelo de dominio** | Hay ER (`16`) y diagramas de estados, pero no un diagrama de clases UML propio del sistema (existe solo el del login en `fuentes/`). Puedo derivarlo del ER y de `lib/` |
| H8 ✅ | **Plan de proyecto** | Hay plan de construcción técnico (`13`) y riesgos (`10`), pero no cronograma por semana, reparto de roles del equipo ni minutas |
| H9 ✅ | **Modelo de amenazas** | La seguridad está en `17` §8 y `02`, pero no hay un análisis STRIDE/abuso por separado |
| H10 ✅ | **Informe de rendimiento y accesibilidad** | Las cifras de Lighthouse y carga están dispersas en `09`; no hay un informe fechado con capturas |
| H11 ✅ | **Diagramas fuera de Markdown** | Todos los diagramas son Mermaid: se ven en GitHub/VS Code, pero en un PDF o Word hay que exportarlos a imagen (`mmdc`); no se hizo para no instalar dependencias |

### Menores
- `01-reglas-de-negocio.md` dice «decisiones D1–D76»; hay hasta D78 (y D75a).
- `Documentacion academica/04` tiene los espacios de firma vacíos.
- Las pantallas P31–P34 no tienen diseño en el PDF original: están descritas en `14` pero sin maqueta.
- `docs/fuentes/` tiene los originales; no hay un índice que diga cuál PDF alimenta cada documento (el README lo menciona en un párrafo).

## 4. Dónde cambiar si algo está mal
- Casos de prueba manual: editar `scripts/pruebas-manuales-datos.py` y `python3 scripts/generar-pruebas-manuales.py`.
- Catálogo de funciones: `21` §3 (cada fila enlaza a su diagrama y a su bloque PM).
- Secuencias: `22` (nuevas) y `03` (originales).

## 5. Actualización (mismo día, segundo pedido)
Se escribieron los documentos que faltaban y se verificó que **los 49 diagramas Mermaid renderizan sin error** (`scripts/render_mermaid.py`).

| Hueco | Resultado |
|---|---|
| H5 | `25-operacion.md` (cuentas, revisión periódica, respaldos y restauración, actualizaciones, llaves, incidentes, datos personales, lista previa a un evento). Los pasos que dependen del plan de Supabase o Netlify quedaron marcados **[verificar]** |
| H7 | `24-diagrama-de-clases.md` (dominio y capas del cliente) |
| H8 | `27-plan-de-proyecto.md`: cronograma real reconstruido de la bitácora y de git; los **roles del equipo quedaron en blanco [llenar]** porque no constan en el repositorio |
| H9 | `26-modelo-de-amenazas.md` (STRIDE, 26 amenazas, riesgo residual) |
| H10 | `28-informe-rendimiento-accesibilidad.md`: reúne las mediciones existentes; **no hay mediciones nuevas** y sigue pendiente medir en producción |
| H11 | `Eventia-Explicado.html` y `.pdf` llevan todos los diagramas ya dibujados (el PDF de documentación con imágenes) |
| Hallazgo nuevo | `11` y `17` decían 18 tablas / 75 funciones; son 19 / 82. Corregido |

**Siguen abiertos** (requieren decisión o ejecución del equipo): H1 ejecutar pruebas manuales, H2 refrescar cifras de pruebas, H3 numeración de P34, H4 discrepancia del calendario sin red, H6 URL pública, y llenar los roles del equipo (`27` §1) y los contactos (`25` §10).

## 6. Resuelto el 2026-12-01 (tercer pedido)
- **H3:** las sesiones diarias pasan a **P35** (`rutas.ts`, `rutas.test.ts`, `PantallaSesiones.tsx` y los documentos `02`, `05`, `08`, `09`, `10`, `13`, `17`, `21`, `22`, `27`, `CONTRIBUTING.md`). P34 queda solo para Recuperar contraseña. Los comentarios de las migraciones `025` y `027` (que dicen «P34») no se tocaron porque las migraciones aplicadas no se editan; la bitácora histórica tampoco.
- **H4:** `06-offline.md` ya no promete calendario e inscripciones sin red: dice que es una **implementación futura** y describe la propuesta (copia de solo lectura en IndexedDB, con fecha, borrada al cerrar sesión). Se ajustaron la secuencia S6 de `22` y la prueba PM-16.4.
