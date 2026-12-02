# 09 · Matriz de trazabilidad

Requisito (`00`) → pantallas (`P#`: P1–P30 del PDF *Interfaces de Eventia*; P31–P35 nuevas, sin diseño) → tablas → RPC → secuencia (`03`) → reglas (`01`) → pruebas (`08`) → paso del plan (`13`).

## Requisitos funcionales
| RF | Descripción corta | Pantallas | Tablas | RPC / acceso | Seq. | Reglas | Pruebas | Paso |
|---|---|---|---|---|---|---|---|---|
| RF01 | Cuenta y sesión | P1, P2 | `perfiles`, `credenciales` | Supabase Auth | §1 | RN-40, 92, 104–106 | A1–A4 | 2 |
| RF16 | Recuperar contraseña | P1, P34 | — | Supabase Auth | §1 | RN-108 | `recuperacion.test.ts`, E2E | 2 |
| RF20 | Gestión del perfil | P3 | `perfiles`, Storage `avatares` | UPDATE por columnas | §1 | RN-92, RN-107 | A3, `007_avatares` | 2 |
| RF19 | Catálogo público | P5, P6 | vista `eventos_publicos` | SELECT | §3 | RN-05, 94 | E5, E9, U5, `catalogo.test.ts`, E2E | 5 |
| RF02 | Solicitar evento | P12 | `solicitudes_evento` | `crear_solicitud` | §2 | RN-13, 13a, 14 | S1, S8, `solicitud.test.ts`, E2E | 4 |
| RF24 | Registrar organización | P12 | `organizaciones`, `organizaciones_disponibles` | `crear_solicitud` | §2 | RN-13, 13a | S1, `solicitud.test.ts`, E2E | 4 |
| RF26 | Seguimiento y reenvío | P13, P12 (`?reenviar=`) | `solicitudes_evento`, `revisiones_solicitud` | `reenviar_solicitud` | §2 | RN-10, 15 | S6, S7, `EtiquetaEstado.test.tsx`, E2E | 4 |
| RF03 | Resolver solicitud | P28, P29 | `solicitudes_evento`, `eventos`, `membresias_evento` | `resolver_solicitud` | §2 | RN-10…12 | S1–S5, `solicitud.test.ts`, E2E | 4 |
| RF04 | Eventos, actividades y estados | P14, P15, P16, P22 (descripción, D67) | `eventos` | `cambiar_estado_evento`, `editar_descripcion_actividad` | §3, §15 | RN-03…09, 16…18 | E1–E8, E11 | 5, 13 |
| RF05 | Autónomo o agrupador | P15, P16, P6 | `eventos` | triggers | §3 | RN-01, 02, 07 | E1, E2 | 5 |
| RF27 | Configuración de operación | P33 (sección «Operación» de P15) | `eventos` | `configurar_evento` | — | RN-54, 62 | E10 | 5 |
| RF06 | Códigos de invitación | P17 | `invitaciones`, `membresias_evento` | `crear_/revocar_/canjear_invitacion`, `invitaciones_evento`, `equipo_evento` | §4 | RN-20…25 | I1–I4 | 6 |
| RF21 | Asignar responsable | P17 | `membresias_evento` | `asignar_responsable` | §17 | RN-25, 26 | I5 | 6 |
| RF17 | Retirar colaborador | P17 | `membresias_evento` | `retirar_miembro` | §17 | RN-27 | I6, I7 | 6 |
| RF07 | Inscribirse / cancelar | P5–P9 | `inscripciones` | `inscribirse`, `cancelar_inscripcion` | §5, §6 | RN-30, 31, 31a, 36; D53, D54, D75 | N4–N7, N9–N12 | 7 |
| RF08 | Aforo | P5, P6, P7, P18 | `eventos`, `inscripciones` | `inscribirse` | §5 | RN-32…35 | N1–N3, N8 | 7 |
| RF22 | Lista de inscritos | P18 | vista `inscritos_evento` | SELECT | §13 | RN-90 | R2, `012` | 7 |
| RF09 | Credencial QR | P10 ✅ | `credenciales` | SELECT propio | §7 | RN-40, 41, 43 | C1 | 8 ✅ |
| RF28 | Revocar y regenerar QR | P10 ✅, P30 (paso 12) | `credenciales` | `regenerar_credencial`, `revocar_credencial` | §7 | RN-42, 44 | C2, C13 | 8 ✅ |
| RF10 | Escaneo y asistencia | P23, P24, P25 ✅ | `asistencias`, `credenciales`, `inscripciones`, `limites_validacion`, `sesiones` (D77) | `registrar_asistencia`, `guardar_sesiones` | §8 | RN-50…53, 57, 103, 111…113; D55, D77 | C3, C4, C8–C12, C16, C17, S1–S3, S8 | 8 ✅ |
| RF11 | Entrada excepcional | P25, P26 ✅ | `asistencias` | `capacidad_actividad`, `registrar_asistencia` | §9 | RN-54…56 | C5–C7 | 8 ✅ |
| RF29 | Registro manual | P24 ✅ | `asistencias` | `buscar_inscritos`, `buscar_perfil_por_correo`, `buscar_perfil_por_nombre`, `registrar_asistencia` | §8b | RN-51a, RN-58, RN-58a | C14, C15, C18, C19, O12 (paso 9) | 8 ✅ |
| RF23 | Precarga offline | P24, P27 | IndexedDB (`almacen.ts`) | `snapshot_actividad` | §10 | `06`, RN-59a | O1, O10, O11, O13 ✅ | 9 ✅ |
| RF12 | Asistencias sin conexión | P27, P10, P24 | IndexedDB, `asistencias` | `sincronizar_asistencias` | §10 | RN-57, `06` | O1–O4, O6, O12 ✅ | 9 ✅ |
| RF30 | Revisión de conflictos | P31 | `conflictos_asistencia`, vista `conflictos_evento` | `resolver_conflicto_asistencia` | §16 | RN-59 | O5, O7–O9 ✅ | 9 ✅ |
| RF13 | Plantillas y constancias | P19, P20 | `plantillas`, `constancias` | `activar_plantilla`, `destinatarios_constancia`, `emitir_constancias`, `datos_constancias`, Edge Function `generar_constancias` | §11 | RN-60…63, RN-60a/b, RN-62, RN-62a, RN-111 | K1–K4, K7, S4 | 10 ✅ |
| RF25 | Descargar gafete y constancias | P10, P11 | `constancias`, Storage | `mis_constancias`, `gafetes_disponibles`, URL firmada | §7, §12 | RN-64, 90 | K6 | 10 ✅ |
| RF31 | Verificar constancia | `/verificar/:folio` | `constancias` | `verificar_folio` (ANON) | §12 | RN-65 | K5, K8 | 10 ✅ |
| RF14 | Reportes | P21, P22 | consultas sobre `inscripciones`, `asistencias` (sin tabla, RN-80) | `reporte_evento`, `reporte_asistencia_detalle` | §13 | RN-80…83 | R1, R2, R4, R5 ✅ | 11 ✅ |
| RF15 | Notificaciones | P4, barra (contador) | `notificaciones` | `marcar_notificacion_leida` | §14 | RN-70…72 | R3 ✅ | 11 ✅ |
| RF18 | Supervisión | P30 | `organizaciones`, `eventos`, `perfiles` | SELECT (ADM) | §18 | RN-91 | E2E del paso 12 ✅ | 12 ✅ |
| RF32 | Suspender y reactivar | P30 | `suspendido_*` en 3 tablas | `suspender`, `reactivar` | §18 | RN-93…95 | A5, N9, U4, U5 ✅ | 12 ✅ |
| RF33 | Bitácora de auditoría | P32 | `auditoria`, vista `bitacora` | SELECT con RLS | §19 | RN-100…102 | U1–U3 ✅ | 3 (tabla) y 12 (pantalla) ✅ |

## Requisitos no funcionales
| RNF | Cómo se cumple | Dónde se verifica |
|---|---|---|
| RNF01 Seguridad (RLS) | `02-matriz-permisos.md`, `11` §7 | `08` §Seguridad |
| RNF02 QR seguro | RN-41…44 | C1, C2, C13 |
| RNF03 Validación < 3 s (< 1 s con precarga) | RPC única, índices en `credenciales.codigo`, `asistencias(evento_id, perfil_id)` | C12 |
| RNF04 Offline | `06-offline.md` | O1–O12 |
| RNF05 Usabilidad, PWA, fechas en `America/Merida` | Mobile-first, manifest, SW (`10`, `14`) | DoD punto 6 |
| RNF06 Integridad | CHECK/UNIQUE/FK (`11`) | pruebas de BD |
| RNF07 Compatibilidad | Chrome, Edge, Firefox, Safari (cámara en Safari iOS requiere HTTPS y gesto) | E2E multinavegador |
| RNF08 Mantenibilidad | `10-guia-desarrollo.md` | revisión de PR |
| RNF09 Privacidad | RN-90…92, aviso de privacidad en `/privacidad` (D12; paso 13 ✅, RN-109, D65) | R3, K5, C15 |
| RNF10 Accesibilidad | Ícono + texto + color en resultados; WCAG AA (`14`) | revisión con Lighthouse/axe |
| RNF11 QR offline | Credencial en IndexedDB (`06`) | O2 |
| RNF12 Escalabilidad | Bloqueo corto en inscripción, lotes de sincronización ≤ 50 | C1–C3: `scripts/carga-rnf12.mjs` (`npm run carga`), 10/10 en local |
| RNF13 Disponibilidad | Plan de Supabase (D14) | — |
| RNF14 Auditoría | RN-100…102 | U1–U3 |
| RNF15 Abuso | Límites de Auth; RN-103 | C16 |
| RNF16 Datos locales mínimos | `06` §Datos mínimos | O10 |
| RNF17 Persistencia de cola | IndexedDB + `storage.persist()` | O2 |
| RNF18 Carga < 4 s en 4G | Code splitting por ruta (`React.lazy` en `router.tsx`), precache de todos los trozos | C4: Lighthouse móvil, interactiva en 2,7–3,6 s; accesibilidad 100 |
| RNF19 Idempotencia y concurrencia | RN-35, RN-57 | N1, C10, O4, O6 |
| RNF20 Estado visible | Barra de estado del escáner (`06`) | E2E |
| RNF21 Registro de errores | `06` §Registro de errores, `10` §Observabilidad; `errores_cliente` (`021`) ✅ | O-E1, O-E2 ✅ |

## Índices de BD recomendados (RNF03)
- `credenciales(codigo)` único.
- `asistencias(evento_id, perfil_id)` único, `asistencias(id_cliente)` único.
- `inscripciones(evento_id, estado)` para aforo.
- `eventos(evento_padre_id)`, `eventos(estado, inicia_en)` para catálogo.
- `membresias_evento(usuario_id)`, `membresias_evento(evento_id, rol)` para RLS.
- `notificaciones(perfil_id, leida, creado_en DESC)`.
- `conflictos_asistencia(evento_id, estado)`, `auditoria(evento_id, creado_en DESC)`.
