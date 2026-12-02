# 05 · Plan de cierre

Estado de las siete acciones del documento *Pendientes prioritarios para el cumplimiento de los lineamientos académicos* (2026-11-28), con la evidencia que las respalda. Fechas de referencia de los lineamientos: **1 de diciembre** (funcionalidad completa en servidor remoto) y **8 de diciembre** (entrega final); confirmar vigencia con el profesor.

| # | Actividad | Prioridad | Estado | Evidencia |
|---|---|---|---|---|
| 1 | Manual de usuario | Alta | **Hecho** (revisar capturas con el despliegue) | `01-manual-de-usuario.md`, `capturas/` |
| 2a | Complejidad ciclomática | Alta | **Hecho** | `02-complejidad-ciclomatica.md` (5 funciones, grafos, V(G) = E − N + 2) |
| 2b | Casos de prueba | Alta | **Hecho** | `03-casos-de-prueba.md` (reutiliza Vitest, pgTAP y E2E; resultados ejecutados) |
| 3 | Documento de aceptación | Alta | **Hecho**; falta la firma del equipo | `04-documento-de-aceptacion.md` |
| 4 | Reportes adicionales | Alta | **Pendiente** (propuesta, no construida) | Ver abajo |
| 5 | Controles del perfil | Media-alta | **Pendiente** (propuesta, no construida) | Ver abajo |
| 6 | Despliegue público | Alta | **Lo hace el equipo** cuando no haya errores | Pasos en `docs/13-plan-construccion.md` §Despliegue |
| 7 | Plan de cierre | — | Este documento | — |

## Resultado de las pruebas (2026-11-29; actualizado el 2026-11-30)
| Suite | Resultado |
|---|---|
| Vitest (cliente) | 592 de 592 aprobadas |
| pgTAP (base, `001`–`025` sin `020`) | 672 de 672 aprobadas (649 del 29 de noviembre + `023`, `024` y `025`, nuevas) |
| pgTAP `020_privilegios` | 6 de 6 aprobadas (2026-11-30, con la extensión pgTAP cargada a mano; sin el CLI de Supabase) |
| Playwright E2E (tras `npm run db:reset`) | 42 aprobadas, 0 fallidas, 5 omitidas (4 son las capturas del manual, solo con `CAPTURAS=1`; 1 requiere `functions:serve` para el PDF). Medido el 2026-11-30 con la BD recién reiniciada |
| `tsc --noEmit` | sin errores |

## Aspectos que requieren aprobación académica
- React + Supabase/PostgreSQL en lugar de PHP + MySQL/MariaDB y la adaptación de ventas a gestión de eventos: **el profesor aceptó la tecnología** (2026-11-29).
- Alcance del CRUD administrativo y consultas mínimas: confirmar con el profesor (el administrador gestiona solicitudes, organizaciones, suspensiones y bitácora; ver `docs/02-matriz-permisos.md`).

## Pendientes de construcción (propuestas)
**4. Reportes adicionales.** Propuestos: por tipo de evento, eventos más concurridos (asistentes únicos, aforo y %), inscripciones por día (con días en cero), y el reporte individual (ya existe: `reporte_asistencia_detalle`, D74). Faltan los tres primeros con filtros de periodo/tipo/evento y CSV. Decisión pendiente antes de construir: contar inscripciones confirmadas o todas las realizadas (recomendación: confirmadas, para no duplicar a quien canceló y se reinscribió).

**5. Controles del perfil.** Propuestos: `input text` (nombre visible, ya existe), `select` (preferencia de tipo de evento), `radio` (modalidad preferida), `checkbox` (avisos opcionales), `textarea` (intereses). Requiere aprobar la finalidad de cada dato (RNF16, minimización) y una migración con columnas nuevas en `perfiles`.

Ambas se construirían como un paso nuevo de `docs/13-plan-construccion.md`, con su prueba escrita primero y su regla en `docs/01`.

## Despliegue (a cargo del equipo)
Netlify (frontend) + Supabase (backend), según `docs/07-decisiones.md` (D69) y `netlify.toml`. Aplica las migraciones `001`–`028`, configura las variables públicas (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), las redirecciones de Auth y HTTPS. **Nunca** exponer `service_role`. Usar un proyecto de pruebas separado. Evidencia: URL pública, repositorio, versión y pruebas en computadora y celular (cámara, portapapeles, registro manual, roles).
