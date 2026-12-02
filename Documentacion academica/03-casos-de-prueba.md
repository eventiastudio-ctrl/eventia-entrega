# 03 · Casos de prueba de las funciones principales

Un caso por camino independiente de `02-complejidad-ciclomatica.md`. Las pruebas **ya existen y se ejecutaron** el 2026-11-29 sobre la versión entregada (rama `hallazgos-pruebas`, base `6639181` + cambios locales):

| Suite | Herramienta | Resultado |
|---|---|---|
| Unitarias del cliente (`src/**/*.test.ts`) | Vitest | **592 de 592 aprobadas** |
| Base de datos (`supabase/tests/database/001…025`, sin `020`) | pgTAP con `psql` | **672 de 672 aprobadas** |
| Extremo a extremo (`e2e/*.spec.ts`) | Playwright | ver `05-plan-de-cierre.md` (se actualiza al final) |

> `020_privilegios` no declara la extensión pgTAP y suelta falla por su `search_path`; el 2026-11-30 se ejecutó cargando la extensión a mano y pasó (6 de 6). Falta correrla con `supabase test db`.

Formato: **ID · precondiciones · entrada · resultado esperado · prueba que lo cubre · resultado**.

## A. Inscripción

### A1. `accionInscripcion` (cliente) — `src/lib/inscripcion.test.ts`
| ID | Precondiciones | Entrada | Esperado | Resultado |
|---|---|---|---|---|
| IN-C1 | Evento agrupador | `es_agrupador = true` | `ninguna` (se inscribe por actividad) | Aprobado |
| IN-C2 | Evento sin inscripción | `requiere_inscripcion = false` | `libre` | Aprobado |
| IN-C3 | Ya inscrito, evento futuro | `miEstado = confirmada` | `cancelar` | Aprobado |
| IN-C4 | Ya inscrito, evento ya empezó | `miEstado = confirmada`, inicio pasado | `inscrito` (no se cancela, D54) | Aprobado |
| IN-C5 | Evento borrador | `estado ≠ publicado` | `cerrada` | Aprobado |
| IN-C6 | Evento publicado ya terminado | `termina_en` pasado | `cerrada` | Aprobado |
| IN-C7 | Publicado, ya empezó, no inscrito | `inicia_en` pasado | `en-curso` (D75) | Aprobado |
| IN-C8 | Sin sesión iniciada | `sesion = false` | `iniciar-sesion` | Aprobado |
| IN-C9 | Actividad con aforo lleno | `inscritos ≥ aforo` | `sin-cupo` | Aprobado |
| IN-C10 | Actividad con cupo, sin evento padre | `padre = null` | `inscribirme` | Aprobado |
| IN-C11 | Evento general lleno pero ya cuento en él | `padre.yoCuento = true` | `inscribirme` | Aprobado |
| IN-C12 | Evento general lleno, no cuento | `padre` lleno, `yoCuento = false` | `evento-lleno` | Aprobado |
| IN-C13 | Evento general con cupo | `padre` con cupo | `inscribirme` | Aprobado |

### A2. `inscribirse` (RPC) — `supabase/tests/database/012_inscripciones.test.sql`, `021_hallazgos`, `022_sesiones`
| ID | Escenario | Esperado | Resultado |
|---|---|---|---|
| IN-S1 | Éxito (actividad con cupo) | `inscripcion_id` y `cupos_restantes` correctos | Aprobado |
| IN-S2 | Reinscripción tras cancelar (D7) | Reactiva la misma fila, sin duplicar | Aprobado |
| IN-S3 | Evento inexistente | `SIN_PERMISO` | Aprobado |
| IN-S4 | Evento suspendido | `EVENTO_SUSPENDIDO` | Aprobado |
| IN-S5 | Borrador / cerrado / ya terminó / agrupador / sin inscripción | `INSCRIPCION_CERRADA` | Aprobado |
| IN-S6 | Evento que ya empezó (D75) | `INSCRIPCION_CERRADA`; en una feria empezada, una actividad futura **sí** admite inscripción (D75a, `022`) | Aprobado |
| IN-S7 | Ya inscrito | `YA_INSCRITO` | Aprobado |
| IN-S8 | Traslape con otra inscripción (D53) | `HORARIO_TRASLAPADO` | Aprobado |
| IN-S9 | Aforo de la actividad lleno | `ACTIVIDAD_LLENA` | Aprobado |
| IN-S10 | Aforo del evento general lleno | `EVENTO_LLENO` | Aprobado |
| IN-S11 | Sin aforo | `cupos_restantes = null` | Aprobado |
| IN-S12 | Usuario anónimo | Error `42501` (sin permiso de ejecución) | Aprobado |

## B. Cancelación de inscripción

### B1. `puedeCancelar` — `inscripcion.test.ts` («solo confirmada, evento no cancelado y antes de empezar»)
| ID | Entrada | Esperado | Resultado |
|---|---|---|---|
| CA-C1 | Estado `cancelada` | `false` | Aprobado |
| CA-C2 | Evento cancelado | `false` | Aprobado |
| CA-C3 | Evento ya empezó | `false` | Aprobado |
| CA-C4 | Confirmada, evento futuro | `true` | Aprobado |

### B2. `cancelar_inscripcion` (RPC) — `012_inscripciones.test.sql`, E2E `cancelar.spec.ts`
| ID | Escenario | Esperado | Resultado |
|---|---|---|---|
| CA-S1 | No tengo inscripción | `SIN_PERMISO` | Aprobado |
| CA-S2 | Ya estaba cancelada | Sin cambios (idempotente) | Aprobado |
| CA-S3 | Ya asistí (por inscripción o por evento y perfil) | `YA_ASISTIO` | Aprobado |
| CA-S4 | El evento ya empezó | `CANCELACION_CERRADA` | Aprobado |
| CA-S5 | Cancelación válida | Estado `cancelada`, notificación `inscripcion_cancelada` | Aprobado |

## C. Búsqueda del catálogo — `src/lib/catalogo.test.ts`, E2E `catalogo.spec.ts`
| ID | Entrada (`texto`, `tipo`, `fecha`) | Esperado | Resultado |
|---|---|---|---|
| BU-1 | vacía | Solo eventos raíz, ordenados por inicio | Aprobado |
| BU-2 | `tecnologica` | Coincide con «Feria Tecnológica» (sin acentos) | Aprobado |
| BU-3 | texto sin coincidencias | Lista vacía | Aprobado |
| BU-4 | `tipo = feria` | Solo ferias | Aprobado |
| BU-5 | `fecha = hoy`, `7`, `30` | Eventos que se traslapan con la ventana (día de Mérida) | Aprobado |
| BU-6 | Texto + tipo + fecha combinados | Intersección de los filtros | Aprobado |
| BU-7 | Evento sin lugar ni organización | No falla (`??`) | Aprobado |
| BU-8 | Finalizados | Al final, el más reciente primero (D48) | Aprobado |

## D. Sesiones diarias y asistencia (D77)
`022_sesiones.test.sql` (23 aserciones), `sesiones.test.ts`, `offline.test.ts` (validación por sesión) y `e2e/sesiones.spec.ts`; detalle S1–S8 en `docs/08-plan-pruebas.md`.

## Cómo repetir las pruebas
```bash
npm install
npx supabase start && npm run db:reset      # base local con el seed
npx vitest run                              # unitarias (592)
for f in supabase/tests/database/0*.test.sql; do docker exec -i supabase_db_eventia psql -U postgres -X -q -t -A < $f; done   # pgTAP (sin 020: supabase test db)
npm run e2e                                 # Playwright (requiere el seed recién cargado)
```
Evidencia: salida de consola de cada comando (se recomienda adjuntar captura al entregar).
