# 27 · Plan de proyecto: cronograma real, equipo y riesgos

Reconstruido a partir de `12-bitacora.md`, el historial de git y `13-plan-construccion.md`. Es un **registro de lo que ocurrió**, no un plan a futuro inventado. Donde la información no está en el repositorio (nombres de roles, horas, reuniones) hay un campo marcado **[llenar]**.

## 1. Equipo
| Persona | Aparece en | Rol en el proyecto |
|---|---|---|
| Equipo Eventia | git (todos los commits desde el 2026-11-19), bitácora («pedido por») | **[llenar]** (quien dirige el trabajo y decide; aprobó D1–D78 o las delegó) |
| Cynthia Alessandra Aguilar Uicab | git (2026-11-19 y 2026-11-21) | **[llenar]** |
| Profesor / cliente | `07` (D31), memoria del proyecto | Aceptó presentar el proyecto con React + Supabase (2026-11-29) |
| Otros integrantes del equipo | — | **[llenar]** nombres y roles (los documentos originales hablan de «el equipo») |

**Decisiones.** El equipo repartió el orden y varias decisiones (D1–D35 el 2026-11-21; D64–D70 el 2026-11-28) y se reservó las de producto relevantes (D71 estilo «Ticket»; D77 sesiones diarias; D78). Todo queda en `07`, abierto a que el equipo lo reabra.

## 2. Cronograma real
Fechas de la bitácora (UTC-6). Tres semanas calendario, del 2026-11-19 al 2026-12-01.

| Fecha | Hito | Paso `13` |
|---|---|---|
| 2026-11-19 | Esquema inicial, perfiles y credenciales, jerarquía de eventos, RLS base (migraciones `001`–`005`) | 1 |
| 2026-11-21 | Revisión de la especificación v2.1; decisiones D1–D35; reglas de trabajo; entorno Windows; cuenta, sesión, perfil y recuperación de contraseña; auditoría y suspensiones; solicitudes y su administración; catálogo y eventos, actividades, configuración; datos de ejemplo | 0, 2, 3, 4, 5 |
| 2026-11-22 | Equipo (invitaciones), inscripción con aforo, credencial y escáner en línea, modo sin conexión y conflictos; pulido de interfaces y estilos | 6, 7, 8, 9 |
| 2026-11-23 | Plantillas, constancias, gafete y verificación pública | 10 |
| 2026-11-27 | Reportes y notificaciones; administración (supervisión, suspensiones, bitácora); observabilidad, carga y Lighthouse | 11, 12, 13 (parcial) |
| 2026-11-28 | D64–D70; estilo único «Ticket» (D71); descripción de actividad por el responsable (D67); auditoría y lineamientos | 13, 2 y 5 |
| 2026-11-29 | Informe de hallazgos (D72–D76); sesiones diarias (D77); documentación académica | 13 |
| 2026-11-30 | Fallos nuevos (D78: entrada excepcional por nombre), sesiones públicas, cuentas de demostración | 13 |
| 2026-12-01 | Refactor previo al despliegue (capa `lib/api`, ESLint, componentes); documentación completa y pruebas manuales | 13 |
| **Pendiente** | Despliegue (lo hace el equipo, `19`); ejecución de pruebas manuales (`23`); firma del documento de aceptación | 13 |

Actividad en git: 76 commits; picos el 2026-11-21 (23), 2026-11-27 (12) y 2026-11-30 (17).

## 3. Avance por paso
Resumen del estado (`13`): pasos 1–12 ✅; paso 0 y paso 13 🟡 (falta despliegue, repetir carga y Lighthouse contra producción, y el PR del paso 0). Alcance: RF01–RF33 construidos; ver matriz en `Documentacion academica/04-documento-de-aceptacion.md`.

| Medida | Valor (2026-12-01) |
|---|---|
| Requisitos funcionales | 33 (RF01–RF33) |
| Requisitos no funcionales | 21 (RNF01–RNF21) |
| Reglas de negocio | RN-01…RN-114 |
| Decisiones | D1–D78 |
| Pantallas | 35 (30 del PDF + P31–P35) |
| Migraciones | 28 |
| Tablas / vistas / funciones | 19 / 7 / 82 |
| Pruebas | Vitest, pgTAP (25 archivos), Playwright (21 specs), carga y Lighthouse |
| Documentos técnicos | 29 (`docs/00`–`28`) más revisiones |

## 4. Riesgos del proyecto
Los riesgos técnicos están en `10-guia-desarrollo.md` §Riesgos principales. Los de gestión:

| Riesgo | Prob. | Impacto | Respuesta |
|---|---|---|---|
| Despliegue en la nube sin probar con datos reales | Media | Alto | `19` §4 y lista previa; repetir C1–C4 en producción |
| Pruebas manuales sin ejecutar antes de la entrega | Alta | Medio | Asignar a 2 personas y 1 día; `23` está listo |
| Dependencia de una sola persona con acceso a las cuentas | Media | Alto | Dos propietarios por servicio (`25` §2) |
| Cifras de pruebas desactualizadas en la documentación de entrega | Alta | Bajo | Volver a correr las suites y actualizar `Documentacion academica/03` y `05` |
| Cambios de alcance tardíos (D77, D78 llegaron tras la primera entrega de pruebas) | Media | Medio | Regla W-1…W-7: decisión → `01` primero → prueba → código → bitácora |
| Límites del plan gratuito (Supabase pausa, correo de 2 por hora) | Media | Medio | SMTP propio (D70); revisar el plan antes de la demo (`25` §7) |

## 5. Entregables y su estado
| Entregable | Ubicación | Estado |
|---|---|---|
| Aplicación (PWA + Supabase) | `frontend/`, `backend/` | Construida; despliegue pendiente |
| Documentación técnica | `docs/` | Completa |
| Manual de usuario | `Documentacion academica/01` | Hecho (falta URL pública) |
| Complejidad ciclomática | `Documentacion academica/02` | Hecho |
| Casos de prueba automáticos | `Documentacion academica/03` | Hecho (cifras a refrescar) |
| Pruebas manuales | `Documentacion academica/Eventia-Pruebas-Manuales.pdf` | Listo para ejecutar |
| Documento de aceptación | `Documentacion academica/04` | Hecho (falta firma) |
| Plan de cierre | `Documentacion academica/05` | Hecho |
| Documento explicativo HTML y PDF | `Documentacion academica/Eventia-Explicado.html` | Hecho |
| Diagrama de clases, operación, amenazas, rendimiento | `docs/24`–`28` | Hechos (operación y plan con campos por llenar) |
