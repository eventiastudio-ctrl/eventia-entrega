# 08 · Plan de pruebas y criterios de aceptación

Formato: Dado / Cuando / Entonces. Cada criterio cita su `RN`/`RF`. Se debe escribir una prueba por criterio **antes** de implementar la regla (TDD).

## Niveles
| Nivel | Herramienta sugerida | Qué cubre |
|---|---|---|
| Base de datos | `pgTAP` o scripts SQL con `supabase test db` | Constraints, triggers, RPC, **RLS** (probar como cada rol) |
| Unitarias | Vitest | Utilidades, validaciones, algoritmo de escaneo local |
| Componentes | Testing Library | Formularios y estados de pantallas |
| E2E | Playwright | Flujos de `03-diagramas-secuencia.md`, incluido modo offline (`context.setOffline(true)`) |

## Criterios de aceptación

### Auth y perfil (RF01)
- **A1** Dado un correo nuevo, cuando se registra, entonces existen `perfiles` y `credenciales` activas para ese usuario.
- **A2** Dado un correo existente, cuando se registra, entonces error y no se crea nada.
- **A3** Dado un PART, cuando intenta `UPDATE perfiles SET rol_plataforma='administrador'`, entonces falla.
- **A4** Tras iniciar sesión desde una acción que la pedía (p. ej. inscribirse), se regresa a esa acción (RF01).
- **A5** Un usuario suspendido inicia sesión y ve sus datos, pero `inscribirse` devuelve `CUENTA_SUSPENDIDA` (RN-95).

### Solicitudes (RF02/03, RN-10…13)
- **S1** Aprobar crea evento `borrador` + membresía `organizador_principal` + notificación, atómicamente.
- **S2** Rechazar sin observaciones devuelve `OBSERVACIONES_REQUERIDAS` y no cambia estado.
- **S3** Resolver dos veces devuelve `SOLICITUD_YA_RESUELTA`.
- **S4** Un no administrador no puede resolver ni ver solicitudes ajenas.
- **S5** Un administrador no puede resolver su propia solicitud → `SIN_PERMISO` (RN-11).
- **S6** Reenviar una solicitud rechazada la deja `pendiente`, guarda 1 fila en `revisiones_solicitud` y notifica a ADM (RN-15).
- **S7** Reenviar una solicitud `pendiente` o `aprobada` → `SOLICITUD_NO_REENVIABLE`; reenviar una ajena → `SIN_PERMISO`.
- **S8** Solicitud con `fecha_fin_estimada < fecha_inicio_estimada` falla; con fechas iguales funciona (RN-14).

### Eventos (RF04/05, RN-01…08)
- **E1** Crear actividad con padre no agrupador → `PADRE_NO_AGRUPADOR`.
- **E2** Crear actividad cuyas fechas exceden las del padre → `FECHAS_FUERA_DE_RANGO`.
- **E3** Publicar actividad con padre en `borrador` → `TRANSICION_INVALIDA`.
- **E4** Cancelar un agrupador cancela sus actividades y notifica a inscritos.
- **E5** Un ANON ve en el catálogo eventos `publicado` y `cerrado` hasta 15 días después de terminar (actividades: mientras su principal no termine); nunca `borrador`, `cancelado`, terminados hace más de 15 días ni suspendidos (RN-05, D48). Pruebas `009` y `010`.
- **E6** Reabrir un evento `cerrado` que no ha terminado → `publicado`; si ya terminó → `TRANSICION_INVALIDA` (RN-16).
- **E7** Actividad con aforo mayor al del padre → `AFORO_EXCEDE_PADRE`; bajar el aforo del padre por debajo de una actividad, igual (RN-17).
- **E8** Publicar sin `lugar` → `DATOS_INCOMPLETOS` (RN-18).
- **E9** Un inscrito ve un evento cancelado en «Mis inscripciones» aunque no salga en el catálogo.
- **E10** `configurar_evento` con porcentaje fuera de 0–100 falla; el valor por defecto es 80.
- **E11** (D67) `editar_descripcion_actividad`: el RESP cambia la descripción de su actividad (sin aviso a inscritos ni otros cambios) y su UPDATE directo no hace nada; con otra actividad, el raíz o un id inexistente → `SIN_PERMISO`; cancelada → `EVENTO_NO_DISPONIBLE`; suspendida → `EVENTO_SUSPENDIDO`; STAFF y PART → `SIN_PERMISO`; cuenta suspendida → `CUENTA_SUSPENDIDA`. Prueba `019`; E2E `descripcion.spec.ts`.

### Invitaciones (RF06, RN-20…23)
- **I1** Código con `usos_maximos=2`: tercer canje distinto → `INVITACION_AGOTADA`.
- **I2** Código vencido o revocado no canjea. Las membresías previas permanecen.
- **I3** El mismo usuario canjeando dos veces no duplica membresía ni consume uso.
- **I4** No se puede crear invitación con rol `organizador_principal`.
- **I5** `asignar_responsable` con correo inexistente → `USUARIO_NO_EXISTE`; con correo válido crea la membresía en la actividad (RN-26).
- **I6** `retirar_miembro` quita el acceso de inmediato: el retirado recibe `NO_AUTORIZADO` al escanear; sus asistencias previas siguen (RN-27). *(Paso 6: `011` prueba que `es_miembro` deja de valer y que la asistencia se conserva; el `NO_AUTORIZADO` del escáner se prueba en el paso 8.)*
- **I7** Retirar al único `organizador_principal` → `ULTIMO_ORGANIZADOR`.

### Inscripción y aforo (RF07/08, RN-30…36)
- **N1** Actividad con aforo 1, dos usuarios inscribiéndose a la vez (concurrente) → exactamente 1 `OK` y 1 `ACTIVIDAD_LLENA`. *(`npm run db:test:concurrencia`: 10 conexiones a la vez → 1 OK y 9 `ACTIVIDAD_LLENA`. Se comprobó que sin `FOR UPDATE` falla: entran las 10.)*
- **N2** Raíz con aforo general 2 y 3 usuarios distintos en distintas actividades → el tercero recibe `EVENTO_LLENO`.
- **N3** Un usuario ya contado en el general se inscribe en otra actividad → no consume cupo general.
- **N4** Inscribirse dos veces → `YA_INSCRITO`.
- **N5** Cancelar libera cupo. Cancelar con asistencia → `YA_ASISTIO`.
- **N6** Inscribirse en evento `borrador`, `cerrado`, finalizado o **ya empezado** → `INSCRIPCION_CERRADA` (D75; antes RN-31 admitía una actividad empezada).
- **N12** (hallazgo 10) Con la actividad empezada, la inscripción ya confirmada no se cancela (`CANCELACION_CERRADA`) y la persona no inscrita ve «En curso» y no el botón de inscribirme (`estadoVisible`, `accionInscripcion`).
- **N7** Reinscribirse tras cancelar reactiva el registro sin crear uno nuevo.
- **N8** `aforo_maximo` nulo = sin límite.
- **N9** Inscribirse en un evento suspendido → `EVENTO_SUSPENDIDO` (RN-94).
- **N10** Inscribirse en una actividad que se traslapa con otra confirmada → `HORARIO_TRASLAPADO`; una inscripción en un evento cancelado no estorba (D53).
- **N11** Cancelar una actividad ya empezada → `CANCELACION_CERRADA` (D54).

### Credencial y asistencia (RF09…11, RN-40…57)
Implementadas en `supabase/tests/database/013_asistencia.test.sql` (paso 8, 53 aserciones; C12 mide la BD: < 300 ms con 200 inscritos) y `src/lib/acceso.test.ts`. Prueba de punta a punta en Chromium con una cámara falsa que muestra el QR (`--use-file-for-fake-video-capture`), que ejercita el lector WebAssembly local.
- **C1** El QR contiene solo `codigo` (no UUIDs de perfil).
- **C2** Regenerar revoca el código anterior: escanearlo da `CREDENCIAL_REVOCADA` o `QR_INVALIDO`.
- **C3** Escaneo de inscrito → `OK`, 1 fila `asistencias` `tipo_registro='inscrito'`.
- **C4** Segundo escaneo → `YA_REGISTRADO` sin fila nueva.
- **C5** No inscrito + `permite_entrada_excepcional=false` → `SIN_INSCRIPCION` sin `puede_excepcional`.
- **C6** Excepcional sin motivo → `MOTIVO_REQUERIDO`.
- **C7** Excepcional cuando ya se llenó (inscritos + excepcionales = aforo) → `SIN_CAPACIDAD`.
- **C8** Un PART sin membresía llamando `registrar_asistencia` → `NO_AUTORIZADO`.
- **C9** STAFF del evento A no puede registrar en el evento B.
- **C10** Reintentar el mismo `id_cliente` es idempotente (mismo resultado, 1 fila).
- **C11** Escaneo fuera de la ventana → `EVENTO_NO_ACTIVO`.
- **C12** Verificar que el escaneo en línea responde < 3 s (RNF03) con 200 inscritos.
- **C13** Credencial revocada por ADM → `CREDENCIAL_REVOCADA`; tras regenerar, el nuevo código da `OK` (RN-44).
- **C14** Registro manual crea asistencia con `metodo_registro='manual'` y `registrado_por` (RN-58).
- **C15** `buscar_inscritos` devuelve solo nombre, correo y estado de inscritos de esa actividad, nunca teléfono.
- **C16** La llamada 61 en un minuto del mismo escáner → `DEMASIADOS_INTENTOS` (RN-103).
- **C17** Evento con `requiere_inscripcion=false`: cualquier credencial activa registra `inscrito` con `inscripcion_id` nulo (RN-37).
- **C18** (RN-51a, D72) El personal que escanea su propio QR, o se registra por búsqueda manual, recibe `NO_AUTORIZADO` con `motivo = AUTORREGISTRO` y no queda asistencia; al sincronizar la cola, `RECHAZADO` por `NO_AUTORIZADO`. Otra persona del equipo sí lo registra.
- **C19** (RN-58a, D73) `buscar_perfil_por_correo`: correo completo sin importar mayúsculas o espacios → una fila; una parte del correo → vacío; sin membresía → `SIN_PERMISO`; evento que no permite excepcional → vacío. La entrada excepcional manual (`p_perfil_id` + `excepcional` + motivo) queda `tipo_registro = excepcional`, `metodo_registro = manual`.
- **C20** (hallazgo 09) «Control de acceso» de un evento (`/acceso?de=<id>`) lista solo ese evento o sus actividades (`filtrarPorEvento`); el servidor ya rechazaba registrar fuera de la membresía (C8, C9).

### Offline (RF12, `06-offline.md`)
- **O1** Con snapshot cargado y red cortada, escanear un inscrito → verde y 1 elemento `pendiente` en cola.
- **O2** Recargar la app sin red: la cola persiste y el QR propio sigue visible.
- **O3** Volver la red → sincroniza solo y la cola queda `sincronizada` con `origen='sin_conexion'`.
- **O4** Dos dispositivos offline escanean al mismo participante → tras sincronizar hay **1** asistencia (la que llegó primero) y el otro recibe `CONFLICTO (YA_REGISTRADO)`.
- **O5** Credencial revocada entre la precarga y la sincronización → `CONFLICTO`, fila `pendiente` en `conflictos_asistencia` y notificación a ORG.
- **O6** Cortar la red a mitad de un lote → sin pérdida ni duplicados al reintentar.
- **O7** Reloj del dispositivo adelantado o escaneo fuera de ventana → `CONFLICTO (EVENTO_NO_ACTIVO)` con detalle.
- **O8** Excepcional offline que supera el aforo → `CONFLICTO (SIN_CAPACIDAD)`; al aceptarlo se inserta aunque supere el aforo (RN-59).
- **O9** Rechazar un conflicto no inserta asistencia; resolver dos veces → `CONFLICTO_YA_RESUELTO`. Ambas cosas quedan en `auditoria`.
- **O10** Cerrar sesión borra la precarga y la credencial en caché (RNF16).
- **O11** Sin precarga y sin conexión, el escáner muestra aviso y no permite escanear (RF23).
- **O12** Registro manual sin conexión encuentra a un inscrito por correo en la precarga.
- **O13** (D56) Código bien formado fuera de la precarga: con inscripción, amarillo y excepcional con capacidad estimada; al sincronizar, si no existe, `RECHAZADO (QR_INVALIDO)` y se quita a mano en P27.

*Estado (paso 9):* servidor en `014_offline.test.sql` (51 aserciones: precarga, O3–O9, O13, lotes, RLS y resolución). Cliente en `offline.test.ts` (validación local, capacidad, lotes, resumen, reintentos) y `almacen.test.ts` (IndexedDB con `fake-indexeddb`, purga y O10). E2E en Chromium con `vite preview` (Service Worker activo), `context.setOffline` y cámara falsa: O1–O4, O10–O13, recarga sin red, P27, P31 y P10 sin conexión (17 verificaciones). O6 se probó en la BD (reenvío) y por el caso real que encontró la E2E (lote a medias al recargar).

### Constancias (RF13, RN-60…65)
- **K1** Activar plantilla desactiva la anterior del mismo tipo.
- **K2** Emitir dos veces a la misma persona no duplica (mismo folio).
- **K3** Los folios son únicos bajo emisión concurrente.
- **K4** Constancia `participante` de una actividad o evento autónomo solo a quien asistió.
- **K7** Agrupador con 80 %: inscrito en 5 actividades y asistió a 4 → elegible; a 3 → no elegible (RN-62).
- **K8** `verificar_folio` funciona sin sesión (ANON) (RN-65).
- **K5** `verificar_folio` no expone correo ni teléfono.
- **K6** Descarga usa URL firmada con expiración.

*Estado (paso 10):* servidor en `015_constancias.test.sql` (70 aserciones: K1, K2, K4, K5, K7, K8, RLS de `plantillas` y `constancias` por rol, D59–D62, RN-60b, avisos y auditoría, `gafetes_disponibles`, `datos_constancias` y las funciones de las políticas de Storage). K3 con conexiones simultáneas en `supabase/tests/concurrencia/k3.sh` (8 emisiones a la vez para 30 personas: 30 constancias, 30 folios distintos, sin errores). Cliente: `composicion.test.ts` (configuración, juego de letras, ajuste del texto, QR, PDF), `plantillas.test.ts`, `constancias.test.ts`. K6 y la Edge Function se probaron de punta a punta en Chromium: plantilla subida y arrastrada, emisión con PDF, descarga firmada, gafete, verificación anónima; los QR de los PDF se leyeron con `zbarimg` (gafete = solo el código; constancia = `/verificar/{folio}`).

### Sesiones diarias (D77, RN-111…114)
Servidor en `supabase/tests/database/022_sesiones.test.sql` (23 aserciones); cliente en `sesiones.test.ts`, `acceso.test.ts` (ventana por sesión), `offline.test.ts` (validación local por sesión), `reportes.test.ts` (CSV por sesión) y `e2e/sesiones.spec.ts`. Regresión del 2026-11-30: `023_sin_dml_sin_where.test.sql` (ninguna función de `public` hace `UPDATE`/`DELETE` sin `WHERE`, que `pg_safeupdate` de PostgREST rechaza) y la prueba E2E «guardar sesiones por la app», que sí guarda y vuelve a dejar la actividad sin sesiones. Fechas (RN-110a): `sesiones.test.ts` (`diasSesiones`, `horarioComun`, `cuandoSesiones`), `catalogo.test.ts` («Del … al …») y E2E en `catalogo.spec.ts` (días separados y seguidos, con datos temporales); `024_sesiones_publicas` comprueba que `anon` lee solo las sesiones del catálogo. pgTAP por `psql` no carga `pg_safeupdate`: lo que pasa solo en PostgREST se prueba por la app.
- **S1** `guardar_sesiones`: el ORG guarda tres sesiones; una fuera del rango → `SESION_FUERA_DE_RANGO`; traslapadas → `SESIONES_TRASLAPADAS`; en un agrupador → `DATOS_INCOMPLETOS`; el personal de apoyo → `SIN_PERMISO`.
- **S2** Haber asistido ayer no impide registrar la sesión de hoy (dos filas, una por sesión); dos veces en la misma sesión → `YA_REGISTRADO`; la asistencia queda en la sesión de ahora.
- **S3** Con sesiones, entre sesiones el escaneo da `EVENTO_NO_ACTIVO` aunque el evento esté en su rango (RN-53).
- **S4** Constancia (RN-62): 2 de 3 sesiones (66,7 %) no alcanzan el 80 %; 3 de 3 sí; sin sesiones la base sigue siendo 1.
- **S5** Reportes: tres registros de una persona cuentan como 1 asistente y el reporte trae 3 sesiones; el detalle trae una fila por persona y sesión.
- **S6** No se borra una sesión con asistencias; no se pasa a sesiones si el evento ya tiene asistencias sin sesión; el rango del evento no deja fuera a sus sesiones (trigger).
- **S7** (D75a) En una feria ya empezada, una actividad futura admite inscripción y una ya empezada no.
- **S8** Sin conexión: la precarga trae las sesiones; un escaneo encolado ayer no bloquea el de hoy; entre sesiones el escáner da `EVENTO_NO_ACTIVO`.

### Reportes y notificaciones (RF14/15)
- **R1** Totales de `reporte_evento` coinciden con conteos manuales. Las excepcionales salen aparte.
- **R2** RESP solo ve reportes de sus actividades.
- **R3** Un usuario no puede leer ni marcar notificaciones ajenas.
- **R4** El reporte separa asistencias normales, excepcionales y manuales (RF14).
- **R5** (RN-83, D74) `reporte_asistencia_detalle`: ORG ve a todos los inscritos y asistentes sin inscripción de su evento (con tipo, método y quién registró); un inscrito que no asistió figura como «No asistió»; STAFF y PART reciben `SIN_PERMISO`. El CSV nominal (`csvDetalle`) no lleva teléfono y neutraliza fórmulas.
- **R6** (RN-24a, D76) Un ORG no canjea un código de apoyo ni se designa responsable en su propio evento: `YA_ES_ORGANIZADOR`.

*Estado (hallazgos 2026-11-29):* C18, C19, R5 y R6 en `supabase/tests/database/021_hallazgos.test.sql` (17 aserciones); N6 y N12 en `012_inscripciones.test.sql`; `acceso.test.ts` (autorregistro y `filtrarPorEvento`), `reportes.test.ts` (`csvDetalle`), `catalogo.test.ts` (`en-curso`, horas en varios días), `inscripcion.test.ts` (`en-curso`) y `portapapeles.test.ts` (hallazgo 07). Las pruebas de BD se corrieron con `psql` sobre el contenedor local porque este equipo no tiene la CLI de Supabase.

*Estado (paso 11):* servidor en `016_reportes_notificaciones.test.sql` (32 aserciones: R1–R4, entrada libre sin porcentaje, inscripción cancelada fuera, filtro de actividad, alcance de ORG, RESP, STAFF, ADM y participante, suspensión y sin sesión). Cliente: `reportes.test.ts` (totales, porcentaje, CSV con BOM, comillas y fórmulas neutralizadas, nombre del archivo), `notificaciones.test.ts` (destino por tipo, fecha relativa en Mérida, contador) y `BarraNavegacion.test.tsx` (contador accesible). E2E en Chromium: 43 verificaciones a 390 y 1280 px por rol (ORG, RESP, STAFF, participante), descarga del CSV y P4 y P21 en los 14 estilos.

### Auditoría y suspensiones (RF32, RF33, RN-93…102)
- **U1** Cada acción de RN-101 deja exactamente 1 fila en `auditoria` con actor y fecha.
- **U2** Nadie (ni ADM) puede hacer `UPDATE` o `DELETE` en `auditoria`.
- **U3** ORG ve solo la bitácora de sus eventos; ADM ve toda; PART ninguna.
- **U4** Suspender sin motivo → `MOTIVO_REQUERIDO`. Reactivar devuelve el evento a su estado previo.
- **U5** Un evento de una organización suspendida no aparece en el catálogo.

*Estado (paso 12):* servidor en `017_administracion.test.sql` (48 aserciones: U2–U5, suspensión heredada en la actividad (N9), idempotencia, auditoría de suspender y reactivar, usuario suspendido y reactivado, autosuspensión, entidad inválida, ADM suspendido, ORG sin permiso, columnas sin escritura directa, vista `bitacora` por rol con nombres y el ADM oculto al ORG, y lecturas del ADM). U1 de las demás acciones ya lo comprueban las pruebas de cada paso. Cliente: `administracion.test.ts` (catálogo de acciones igual al CHECK, resúmenes del detalle, suspensión heredada, búsqueda segura, días de Mérida a UTC). E2E en Chromium: 42 verificaciones (suspender sin y con motivo, salida y regreso al catálogo, suspensión heredada, cuenta propia, sin teléfono, bitácora del ADM y del ORG, filtro, permisos de STAFF, 390 y 1280 px y los 14 estilos).

### Observabilidad y privacidad (RNF21, RNF09; paso 13)
- **O-E1** Un usuario con sesión registra un error; no lee ni borra ninguno; el ADM los lee; sin sesión no se escribe; sin columnas de persona.
- **O-E2** El cliente quita del error los identificadores, la consulta, los correos y los tokens; sin red lo guarda y lo manda al volver.
- **O-E3** `verificar_folio`: 30 por minuto por dirección; la 31 da `DEMASIADOS_INTENTOS`; otra dirección sigue; no se guarda la dirección.

*Estado (D71, estilo «Ticket»):* `styles.test.ts` comprueba en las 11 paletas el AA de texto, estados (P25), botones, tinta y serie sobre cada cartulina y talón, y bordes ≥ 3:1; que `ticket.css` no traiga colores y que `docs/14` coincida con `:root`. `estilo.test.ts` (paletas, lectura, guardado, `index.html`) y `boleto.test.ts` (grupo por tipo, número de serie y barras estables).

*Estado (paso 13):* servidor en `018_observabilidad.test.sql` (17 aserciones: O-E1, O-E3). Cliente: `registroErrores.test.ts` (ruta, mensaje, navegador, repetidos) y `almacen.test.ts` (máx. 50, cerrar sesión no los borra). E2E en Chromium: 30 verificaciones (aviso sin sesión desde Registro y Perfil, 404, dos errores en línea limpios, uno sin red que se manda al volver, «Demasiados intentos» en la consulta 31, 390 y 1280 px y los 14 estilos).

### Carga y rendimiento (RNF03, RNF12, RNF18; paso 13)
- **C1** 500 inscripciones a ritmo constante durante un minuto a una actividad con aforo 400: exactamente 400 confirmadas, las demás `ACTIVIDAD_LLENA`, p95 < 3 s (RNF03).
- **C2** Ráfaga de 300 inscripciones (50 en paralelo) a una actividad con aforo 100: exactamente 100 confirmadas, sin otros errores (RN-35).
- **C3** 50 dispositivos sincronizan a la vez un lote de 50 escaneos con participantes repetidos entre dispositivos: 0 fallidos, una asistencia por persona, cada repetido como `CONFLICTO (YA_REGISTRADO)` con una fila en `conflictos_asistencia`; reenviar los mismos lotes no crea asistencias ni conflictos (O6, RN-57).
- **C4** Pantalla principal utilizable < 4 s en 4G (RNF18) y accesibilidad AA (RNF10): Lighthouse en modo móvil.

*Estado (paso 13):* C1–C3 en `scripts/carga-rnf12.mjs` (`npm run carga`, solo contra el Supabase local; firma sus propios tokens con el `JWT_SECRET` local, crea 551 usuarios con prefijo `99000000-` y los borra al final): 10/10. Resultado del 2026-11-27 en el equipo de desarrollo: C1 p95 29–31 ms; C2 1,3–1,9 s en total, p95 0,55–0,76 s; C3 2,9–3,3 s para los 50 lotes, p95 por lote 2,8–3,1 s (sincronización en segundo plano, fuera de RNF03); reenvío p95 0,3–0,4 s. Son cifras de una máquina local, sin red real: en producción hay que repetir C1 y C3 contra el plan de Supabase elegido (D14). C4 (2026-11-27, Lighthouse 13.6.0 en modo móvil, 4G simulada y CPU 4× más lenta, contra `vite preview`; dos corridas por página): `/` interactiva en 2,9–3,6 s, `/login` 2,9–3,1 s, `/verificar` 2,7–2,8 s (antes 3,5 s); accesibilidad 100 y buenas prácticas 100 en las tres; 191–194 KB de JS. Lo que queda de bloqueo (TBT 0,3–1,4 s) es evaluar React, React Router y TanStack Query, sin recorte fácil. Las pantallas con sesión no se midieron con Lighthouse: su accesibilidad se revisó en la E2E de cada paso. Para RNF18: cada pantalla, salvo catálogo, detalle, cuenta y error, se descarga al abrirla (`React.lazy`); el JS inicial bajó de 412 KB a ~184 KB comprimido y la librería de PDF (188 KB) solo se baja en las pantallas que hacen PDF (`/verificar` la bajaba por importar `normalizarFolio`; pasó a `src/lib/folio.ts`). El Service Worker precachea todos los trozos: se comprobó en Chromium que `/privacidad` y `/verificar` abren sin red.

### E2E en el repositorio (paso 13)
`e2e/` con `@playwright/test` (`npm run e2e`): contra `vite preview` (Service Worker activo), 390 px, `es-MX` y `America/Merida`, el Supabase local recién reiniciado y una prueba a la vez. Cada prueba prepara y borra sus datos con SQL en el contenedor (`e2e/ayudas.ts`), así se puede repetir sin otro `db:reset`; las fechas del seed sí dependen de un reset reciente.

| Archivo | Flujo (`03`) | Qué comprueba |
|---|---|---|
| `cuenta.spec.ts` | §1 | contraseña equivocada, ruta protegida sin sesión, catálogo anónimo, entrar y salir, 404 |
| `inscripcion.spec.ts` | §5, §6 | inscribirse, verla en P8, cancelar con confirmación (estado en la BD) |
| `gafete.spec.ts` | §7 | QR visible tras recargar sin red (O2) |
| `acceso.spec.ts` | §8, §10 | registro manual en línea, doble registro («Entró …»), sin red queda 1 pendiente y se sincroniza al volver (O1, O12); lo mismo **sin `crypto.randomUUID`**, como en `http://<IP>` (hallazgo 02a del 2026-11-28) |
| `navegacion.spec.ts` | — | regreso en Control de acceso, Mi calendario y Unirse; el aviso de privacidad vuelve a Perfil o, abierto directo, al catálogo (hallazgo 04 del 2026-11-28) |
| `verificacion.spec.ts` | §12 | folio válido en minúsculas sin sesión (RN-65), folio inexistente |
| `permisos.spec.ts` | `02` | PART sin bandeja de ADM, STAFF sin reportes |
| `organizar.spec.ts` | §3 | crear actividad en borrador (organización heredada, RN-09) y eliminarla; fechas fuera del evento (RN-07); publicar sin lugar falla (RN-18) |
| `invitacion.spec.ts` | §4 | canje por enlace (rol, pestaña Organizar, aviso al ORG); código revocado |
| `notificaciones.spec.ts` | §14 | contador en Perfil y «Marcar leída» |
| `reportes.spec.ts` | §13 | totales y CSV con BOM |
| `conflictos.spec.ts` | §16 | ORG acepta un conflicto `SIN_CAPACIDAD` con nota: queda la asistencia |
| `constancias.spec.ts` | §11, §12 | emitir desde P20, descargar el PDF como participante (URL firmada, K6) y verificar el folio; se omite si no corre `npm run functions:serve` |
| `equipo.spec.ts` | §4, §17 | designar responsable por correo (correo sin cuenta da error; aviso D50) y retirarlo; generar un código con usos y revocarlo |
| `camara.spec.ts` | §8 | cámara falsa de Chromium con un `.y4m` del QR de Diego (hecho con `qrcode` y `ffmpeg` al cargar la prueba): «Acceso registrado» por QR y la segunda lectura da «Ya registrado» (RN-50); se omite sin `ffmpeg` |
| `cancelar.spec.ts` | §15 | ORG cancela el evento raíz: todo el árbol queda `cancelado` (también la actividad `cerrado`, RN-04 y RN-06), un aviso por inscrito (D8) y sale del catálogo; al final se restauran los estados |
| `admin.spec.ts` | §2, §18, §19 | rechazar sin y con observaciones (aviso al solicitante); suspender sin y con motivo y reactivar a un usuario; verlo en la bitácora |
| `descripcion.spec.ts` | `02` fila 15 (D67) | el RESP edita la descripción de su actividad desde P22 (queda en la BD); el STAFF no ve esa opción |
| `sesiones.spec.ts` | P35 (D77) | el ORG abre las sesiones de una actividad, agrega y quita una sesión (sin guardar); el personal de apoyo recibe «sin permiso» al guardar |
| `catalogo.spec.ts` | P5 (D71) | las fichas de tipo filtran (`aria-pressed`, `?tipo=` en la URL) y «Todos» devuelve la lista; la paleta elegida pone `data-paleta` y `data-forma` en `<html>`, cambia el talón por el código de barras, sigue tras recargar y Jacaranda quita los atributos |

*Estado:* 30/30 con `functions:serve` y `ffmpeg` (2026-11-28: 29 pasan y constancias se omite sin `functions:serve`) (sin ellos se omiten constancias y cámara), ~2 min; varias corridas seguidas sin fallas. Después de una corrida la BD queda igual que antes (eventos, membresías, inscripciones, asistencias, conflictos, constancias, avisos, solicitudes, suspensiones y archivos de Storage), salvo la bitácora, que es inmutable (RN-93): cada corrida le agrega las acciones auditadas que hace. Encontró que «Cerrar sesión» a veces terminaba en `/login?siguiente=/perfil` en vez del catálogo (corregido). Sin cubrir aquí: aprobar una solicitud (crea un evento que la bitácora referencia, y como es inmutable no se puede borrar, así que la prueba no sería repetible) y subir plantillas (P19); se probaron a mano en sus pasos y en pgTAP.

### Seguridad / RLS (RNF01, 02, 06, 09)
Para cada tabla de `02-matriz-permisos.md`, una prueba por celda ❌ (debe fallar) y por celda ✅ (debe funcionar), ejecutadas como `anon`, PART, STAFF, RESP, ORG y ADM. Las celdas ⚙️ se prueban verificando que el `INSERT` directo falla.

- **AU1** (auditoría A-01, A-02, A-05) `020_privilegios.test.sql`, sobre **todo** el esquema `public`, no tabla por tabla, para que una tabla nueva no se escape:
  - `anon` no escribe en ninguna tabla ni vista;
  - `authenticated` no tiene `TRUNCATE`, `TRIGGER` ni `REFERENCES`;
  - las únicas escrituras de tabla completa de `authenticated` son `DELETE` en `eventos` y `plantillas` (el resto, por columnas o RPC);
  - `anon` no lee `conflictos_asistencia`;
  - toda llave foránea tiene índice;
  - toda función `SECURITY DEFINER` fija `search_path`.

  *Estado:* 6 aserciones, en verde tras la migración `023`; antes fallaban las 6.
- **AU2** (auditoría A-03) `src/app/sesion.test.ts`: al cerrar sesión se vacía la caché de consultas (y los datos locales); otros eventos de Auth no la tocan.

## Definición de terminado (DoD) por funcionalidad
1. Criterios de aceptación anteriores con pruebas en verde.
2. Migración SQL versionada y reversible (`supabase/migrations`).
3. RLS probada con roles.
4. Tipos regenerados, sin `any`.
5. Textos de error en español según `05-contratos-rpc.md`.
6. Probado en celular (viewport 375 px) y en la PWA instalada.
7. Documentación actualizada (si cambió una regla, cambiar su `RN` primero).

### Fallos nuevos del 2026-11-30 (`checar/Fallos_nuevos.docx`)
Servidor en `supabase/tests/database/025_fallos_nuevos.test.sql` (17 aserciones); cliente en `errores.test.ts` y `notificaciones.test.ts`; E2E en `acceso.spec.ts`, `equipo.spec.ts`, `invitacion.spec.ts` y `navegacion.spec.ts`.
- **F1** `retirar_miembro` avisa al retirado (`colaborador_retirado`, mensaje con el evento y el acceso perdido); la E2E lo comprueba tras retirar desde P17.
- **F2** (RN-27a) `canjear_invitacion`: inscrito en otro evento a esa hora → `COLABORACION_TRASLAPADA`; colaborador de otro evento a esa hora → igual; evento cancelado, el propio evento y sin traslape → canjea; canjear de nuevo es idempotente.
- **F3** (RN-58b, D78) `buscar_perfil_por_nombre`: busca por parte del nombre; no devuelve suspendidos ni inscritos; correo enmascarado; menos de 3 letras → `DATOS_INCOMPLETOS`; evento sin excepcional → vacío; quien no es del equipo → `SIN_PERMISO`; los comodines de `LIKE` se buscan tal cual. E2E: botón «Registrar entrada excepcional» → buscar → elegir → motivo obligatorio → registrar (queda `excepcional/manual`); el botón no aparece si el evento no la permite.
- **F4** «Mis solicitudes» tiene «← Mi perfil»; **F5** el botón «Exportar lista (CSV)» de Reportes se separa de la lista (solo visual).
