# 04 · Documento de aceptación

Relaciona cada requisito funcional original (RF01–RF33, especificación v2.1) con su pantalla, su prueba y su resultado. Fuente: `docs/09-trazabilidad.md` y `docs/08-plan-pruebas.md`.

## Datos de la evaluación
| Campo | Valor |
|---|---|
| Versión evaluada | Rama `hallazgos-pruebas`, base `6639181` más los cambios locales del 2026-11-29 y la corrección del 2026-11-30 (migraciones `001`–`028`) |
| Fecha de las pruebas automáticas | 2026-11-29 |
| Entorno | Supabase local (Docker), Chromium del sistema, viewport de teléfono 390×844 |
| Responsable de la ejecución | _(nombre del integrante que firma)_ |
| Evaluador / aprobación del equipo | _(nombre, fecha y firma)_ |
| Incidencias abiertas | Ninguna bloqueante. Pendiente: `020_privilegios` (requiere el CLI de Supabase) y pruebas manuales en celular con cámara tras el despliegue |

**Cómo leer «Estado».** *Aprobado (auto.)*: la prueba automática indicada se ejecutó y pasó. *Aceptación manual*: queda por marcar al recorrer la pantalla con la cuenta de demostración (ver `01-manual-de-usuario.md`); el equipo la rellena al firmar. No se declara aceptado lo que no se ha recorrido a mano.

## Requisitos originales
| RF | Requisito | Pantallas | Pruebas (ids de `docs/08` y archivos) | Estado auto. | Aceptación manual |
|---|---|---|---|---|---|
| RF01 | Cuenta y sesión | P1, P2 | A1–A4 | Aprobado (auto.) | ☐ |
| RF02 | Solicitar evento | P12 | S1, S8, `solicitud.test.ts`, E2E | Aprobado (auto.) | ☐ |
| RF03 | Resolver solicitud | P28, P29 | S1–S5, `solicitud.test.ts`, E2E | Aprobado (auto.) | ☐ |
| RF04 | Eventos, actividades y estados | P14, P15, P16, P22 (descripción, D67) | E1–E8, E11 | Aprobado (auto.) | ☐ |
| RF05 | Autónomo o agrupador | P15, P16, P6 | E1, E2 | Aprobado (auto.) | ☐ |
| RF06 | Códigos de invitación | P17 | I1–I4 | Aprobado (auto.) | ☐ |
| RF07 | Inscribirse / cancelar | P5–P9 | N4–N7, N9–N12 | Aprobado (auto.) | ☐ |
| RF08 | Aforo | P5, P6, P7, P18 | N1–N3, N8 | Aprobado (auto.) | ☐ |
| RF09 | Credencial QR | P10 | C1 | Aprobado (auto.) | ☐ |
| RF10 | Escaneo y asistencia | P23, P24, P25 | C3, C4, C8–C12, C16, C17, S1–S3, S8 | Aprobado (auto.) | ☐ |
| RF11 | Entrada excepcional | P25, P26 | C5–C7 | Aprobado (auto.) | ☐ |
| RF12 | Asistencias sin conexión | P27, P10, P24 | O1–O4, O6, O12 | Aprobado (auto.) | ☐ |
| RF13 | Plantillas y constancias | P19, P20 | K1–K4, K7, S4 | Aprobado (auto.) | ☐ |
| RF14 | Reportes | P21, P22 | R1, R2, R4, R5 | Aprobado (auto.) | ☐ |
| RF15 | Notificaciones | P4, barra (contador) | R3 | Aprobado (auto.) | ☐ |
| RF16 | Recuperar contraseña | P1, P34 | `recuperacion.test.ts`, E2E | Aprobado (auto.) | ☐ |
| RF17 | Retirar colaborador | P17 | I6, I7 | Aprobado (auto.) | ☐ |
| RF18 | Supervisión | P30 | E2E del paso 12 | Aprobado (auto.) | ☐ |
| RF19 | Catálogo público | P5, P6 | E5, E9, U5, `catalogo.test.ts`, E2E | Aprobado (auto.) | ☐ |
| RF20 | Gestión del perfil | P3 | A3, `007_avatares` | Aprobado (auto.) | ☐ |
| RF21 | Asignar responsable | P17 | I5 | Aprobado (auto.) | ☐ |
| RF22 | Lista de inscritos | P18 | R2, `012` | Aprobado (auto.) | ☐ |
| RF23 | Precarga offline | P24, P27 | O1, O10, O11, O13 | Aprobado (auto.) | ☐ |
| RF24 | Registrar organización | P12 | S1, `solicitud.test.ts`, E2E | Aprobado (auto.) | ☐ |
| RF25 | Descargar gafete y constancias | P10, P11 | K6 | Aprobado (auto.) | ☐ |
| RF26 | Seguimiento y reenvío | P13, P12 (`?reenviar=`) | S6, S7, `EtiquetaEstado.test.tsx`, E2E | Aprobado (auto.) | ☐ |
| RF27 | Configuración de operación | P33 (sección «Operación» de P15) | E10 | Aprobado (auto.) | ☐ |
| RF28 | Revocar y regenerar QR | P10 , P30 (paso 12) | C2, C13 | Aprobado (auto.) | ☐ |
| RF29 | Registro manual | P24 | C14, C15, C18, C19, O12 (paso 9) | Aprobado (auto.) | ☐ |
| RF30 | Revisión de conflictos | P31 | O5, O7–O9 | Aprobado (auto.) | ☐ |
| RF31 | Verificar constancia | `/verificar/:folio` | K5, K8 | Aprobado (auto.) | ☐ |
| RF32 | Suspender y reactivar | P30 | A5, N9, U4, U5 | Aprobado (auto.) | ☐ |
| RF33 | Bitácora de auditoría | P32 | U1–U3 | Aprobado (auto.) | ☐ |

Total: 33 requisitos funcionales; todos tienen al menos una prueba automática ejecutada y aprobada (592 Vitest, 672 pgTAP; los E2E se resumen en `05-plan-de-cierre.md`). Los requisitos no funcionales (RNF01–RNF21) y su prueba están en `docs/08-plan-pruebas.md` y `docs/09-trazabilidad.md`.

## Pruebas de aceptación de los ejemplos del profesor
| Requisito | Prueba de aceptación | Evidencia | Estado |
|---|---|---|---|
| RF07 | Inscribirse y cancelar según las reglas vigentes (aforo, traslape, cierre al empezar D75, cancelación hasta el inicio D54) | `03-casos-de-prueba.md` §A y §B; `e2e/inscripcion.spec.ts`, `e2e/cancelar.spec.ts` | Aprobado (auto.) |
| RF14 | Consultar cifras y exportar CSV (también por persona y por sesión) | `016_reportes_notificaciones`, `021`, `022`, `reportes.test.ts`, `e2e/reportes.spec.ts` | Aprobado (auto.) |
| RF19 | Buscar y filtrar eventos del catálogo | `03-casos-de-prueba.md` §C; `e2e/catalogo.spec.ts` | Aprobado (auto.) |

## Mejoras posteriores al informe de hallazgos (no son requisitos originales)
Se registran aparte para distinguirlas de la especificación v2.1. Todas están en `docs/07-decisiones.md` y `docs/revisiones/2026-11-29-hallazgos.md`.
| Decisión | Mejora | Estado |
|---|---|---|
| D72 | El personal de apoyo no se registra a sí mismo | Aprobado (auto.) |
| D73 | Entrada excepcional manual por correo completo | Aprobado (auto.) |
| D74 | Reporte nominal por persona (CSV) | Aprobado (auto.) |
| D75 / D75a | La inscripción cierra al inicio de cada evento (una actividad futura de una feria empezada sigue abierta) | Aprobado (auto.) |
| D76 | Aviso `YA_ES_ORGANIZADOR` | Aprobado (auto.) |
| D77 | Sesiones diarias y constancia por porcentaje de sesiones | Aprobado (auto.) |

## Pendientes del plan de cierre aún no construidos
Reportes adicionales (por tipo, más concurridos, inscripciones por día) y controles ampliados del perfil: **propuestas**, no requisitos aprobados; ver `05-plan-de-cierre.md`.
