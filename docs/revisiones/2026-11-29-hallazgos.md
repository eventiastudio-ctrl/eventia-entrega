# Informe de hallazgos e incidencias · 2026-11-29

Lo revisó y resolvió Equipo Eventia, sobre la rama `hallazgos-pruebas`. Fuentes, en `checar/` (sin versionar): `Eventia_Reporte_de_fallos.docx` (10 hallazgos con capturas) y `Eventia_Pendientes_academicos.docx` (siete acciones propuestas para el cierre). Continúa a `2026-11-28-lineamientos-y-hallazgos.md`.

El profesor aceptó que se presente Eventia tal como está (React + Supabase, un proyecto más complejo que el de años anteriores). Por eso **no se rehace la tecnología** ni se discute PHP/MySQL: el trabajo es cerrar los hallazgos. Las correcciones del 2026-11-28 (02a, 04) no se repitieron.

## Resumen

| Id | Hallazgo | Qué se hizo | Decisión / regla |
|---|---|---|---|
| 09 | Control de acceso muestra otras actividades, incluso terminadas | **No era una falla de seguridad:** `registrar_asistencia` ya exige `es_miembro` de esa actividad (C8, C9). Era la pantalla general: «Control de acceso» de cada evento abría la lista de todo lo que el usuario puede escanear (RN-51). Ahora `/acceso?de=<evento>` muestra solo ese evento o sus actividades, con «Ver todas mis actividades» | `01` RN-51; `08` C20 |
| 10 | Inscripciones después del inicio; sin estado «en curso» | RN-31 las admitía hasta `termina_en` (lo decía la regla y lo probaba `012`); no era un incumplimiento sino una regla discutible. Se cambia: **cierra al inicio**, como la cancelación (D54); quien llega tarde entra por la excepcional. Etiqueta «En curso» y aviso en el detalle. **Aclaración del equipo (D75a):** vale para cada evento por separado (un autónomo o una actividad); una feria o simposio que ya empezó no cierra sus actividades que aún no empiezan | **D75**, **D75a**, RN-31, RN-05; N6, N12, S7 |
| 03b | El personal registra su propia asistencia | **Prohibido:** `NO_AUTORIZADO` con `motivo = AUTORREGISTRO` (QR y manual) y rechazo al sincronizar; no aparece en su propia búsqueda | **D72**, RN-51a; C18 |
| 08 | Una cuenta es organizador y responsable del mismo evento | `canjear_invitacion` y `asignar_responsable` rechazan con `YA_ES_ORGANIZADOR` si esa persona ya es ORG del evento o de su raíz | **D76**, RN-24a; R6 |
| 01 | La búsqueda manual no encuentra a un no inscrito | Si nadie inscrito coincide y se escribió un **correo completo**, «Buscar fuera de los inscritos» (`buscar_perfil_por_correo`) y «Autorizar entrada excepcional» (misma ruta de motivo, cupo y auditoría que tras un QR). Sin búsqueda parcial: no es un directorio. Solo en línea | **D73**, RN-58a; C19 |
| 05, 03a | El reporte no lista personas; los escaneos normales no se ven | `reporte_asistencia_detalle` + «Ver quién asistió» y «Exportar lista (CSV)» en P21: tipo, asistió, hora, método y quién registró; sin teléfono. Los escaneos normales quedan trazados ahí; RN-101 (auditoría) no cambia | **D74**, RN-83; R5 |
| 07 | Copiar el enlace de colaboradores falla en el celular | `navigator.clipboard` no existe en `http://<IP>`. `copiarTexto()` prueba la API y cae a `execCommand('copy')`; si tampoco, la pantalla lo dice y deja el enlace seleccionable. **Con HTTPS (Netlify) ya funciona la API normal** | `10` §Probar desde el teléfono |
| 06 | Horarios y asistencia en eventos de varios días | El rango muestra hora de inicio y fin (`1 dic, 09:00 – 5 dic, 17:00`). **Sesiones diarias (D77, aprobada por el equipo):** el ORG define día y horas de cada sesión (`/organizar/:id/sesiones`); se pasa lista en cada una (QR, manual y sin conexión); la inscripción cubre todas; la constancia pide el porcentaje de sesiones atendidas; el reporte y el CSV traen la lista de cada día | RN-110…114; **D77** ✅, migración `025`; S1–S8 |
| 02b | Cámara móvil | Sin cambio: `getUserMedia` exige HTTPS; se resuelve al desplegar en Netlify. Probar con HTTPS | `10` |

## Qué falta que haga el equipo

1. ~~Responder D77~~ Aprobada el 2026-11-29 y construida.
2. **Probar en el teléfono con HTTPS** (tras el despliegue): cámara y QR (02b), copiar enlace (07), registro manual sin conexión y sincronización (02a).
3. **Repetir el reporte con datos nuevos** (hallazgo 10 y 06): el seed y las fechas de la BD local ya vencieron; para ver «En curso» usa la «Muestra de cortometrajes» tras un `db:reset`.

## Pendientes académicos (segundo documento)

Son propuestas, no fallos, y **no se hicieron en esta tanda**: manual de usuario; complejidad ciclomática y casos de prueba de inscripción, cancelación y búsqueda; documento de aceptación (matriz RF → prueba → resultado, a partir de `09`); reportes por tipo de evento, eventos más concurridos y días con más y menos inscripciones; al menos cinco tipos de control en el perfil; despliegue público. Fechas de referencia: 1 de diciembre (funcionalidad completa en servidor remoto) y 8 de diciembre (entrega). Se retoman cuando el equipo diga cuáles quiere y en qué orden; el despliegue (`13` paso 13) es lo más urgente.

## Verificación

- BD local (`supabase_db_eventia`): migración `20261129000024_hallazgos_pruebas.sql` aplicada con `psql`; pgTAP `021_hallazgos` (17/17) y `012_inscripciones` (con N6 y D54 ajustadas) en verde; el resto de `001`–`019` sin cambios (0 fallos). `020_privilegios` no corre con `psql` suelto (necesita el `search_path` de la CLI); no toca estas funciones. No se reinició la BD.
- Vitest: 552 pruebas; `tsc` limpio. E2E: catálogo, inscripción, navegación y reportes en verde (6).
- No hay E2E nuevas: dependen de datos que la BD local del equipo ya no tiene vigentes (ver la revisión del 2026-11-28).
