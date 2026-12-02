# 07 · Registro de decisiones

Antes `07-decisiones-abiertas.md`. Aquí queda **qué se decidió, por qué y dónde se aplicó**. Una decisión nueva entra como fila con estado ⬜ y se resuelve con una hoja en `revisiones/` (regla W-3 de `10`).

**Resolución del 2026-11-21:** se acordó tomar las decisiones más apropiadas para la construcción, a partir de la hoja `revisiones/2026-11-21-revision-srs-v2.1-decisiones.pdf`. Se adoptaron las recomendaciones salvo donde se indica. Cualquier integrante puede reabrir una decisión antes de que se construya su paso en `13`; después, se cambia con una decisión nueva y una migración.

Estado: ✅ decidida · 🔁 reemplazada · ⬜ abierta.

## Decisiones de la propuesta original (D1–D14)
| # | Tema | Decisión | Aplicada en | Estado |
|---|---|---|---|---|
| D1 | Aforo general del raíz | Cuenta participantes distintos | RN-33 | ✅ |
| D2 | Eventos sin inscripción | `tipo_registro='inscrito'` con `inscripcion_id` nulo; se relaja el CHECK | RN-37, `11` §10 | ✅ |
| D3 | Gafetes | Al vuelo, sin tabla ni folio | RN-64 | ✅ |
| D4 | Dónde se genera el PDF | Gafete en el cliente (`pdf-lib`); emisión masiva de constancias en Edge Function | RN-64, `03` §11 | ✅ |
| D5 | Ventana de acceso | Desde 2 h antes de `inicia_en` hasta `termina_en` | RN-53 | ✅ |
| D6 | Herencia de roles raíz → actividades | Sí | RN-24 | ✅ |
| D7 | Reinscripción tras cancelar | Reactivar el mismo registro | RN-30 | ✅ |
| D8 | Cancelación en cascada y aviso | Sí | RN-06 | ✅ |
| D9 | Excepcional offline sobre aforo | Reemplazada por D20 (no se usa columna `sobrecupo`) | — | 🔁 |
| D10 | Constancia del raíz | Reemplazada por D19 | — | 🔁 |
| D11 | Identidad visual | Ver D33 | `14` | 🔁 |
| D12 | Privacidad y retención | Aviso de privacidad básico; al eliminar cuenta se borran perfil, credencial y foto; las referencias de gestión se conservan (BD-11) | `10` §Privacidad | ✅ |
| D13 | Zona horaria | Ver D26 | — | 🔁 |
| D14 | Plan de Supabase | Plan gratuito durante el curso; verificar límites de Storage y conexiones antes de la demo | `10` | ✅ |

## Decisiones por la especificación v2.1 (D15–D35)
| # | Tema | Decisión | Aplicada en | Estado |
|---|---|---|---|---|
| D15 | Reenvío de solicitud rechazada | Se reenvía la misma: `rechazada → pendiente`, historial en `revisiones_solicitud` | RN-10, RN-15, `04`, `11` | ✅ |
| D16 | Reabrir evento cerrado | `cerrado → publicado` solo si no ha terminado; auditado. Además se permite `cerrado → cancelado` | RN-04, RN-16, `04` | ✅ |
| D17 | Catálogo | Publicados + cerrados hasta su fin; nunca cancelados ni suspendidos; el inscrito ve los cancelados en «Mis inscripciones» | RN-05, `02`, `00` RF19 | ✅ |
| D18 | Evento autónomo | Opción A: la actividad implícita es el propio evento; sin fila hija | RN-01, RN-25, `00` RF05 | ✅ |
| D19 | Asistencia mínima para constancia | % configurable por evento (80 % por defecto) sobre actividades inscritas (+ asistidas sin inscripción); autónomo y actividad: sí/no | RN-62, `11` | ✅ |
| D20 | Conflictos de sincronización | Tabla aparte `conflictos_asistencia` + RPC `resolver_conflicto_asistencia`. «La primera» = la que llegó primero al servidor | RN-59, `06`, `11` | ✅ |
| D21 | Registro manual y datos en el dispositivo | La precarga incluye nombre y correo **solo** de inscritos de la actividad elegida; columna `metodo_registro` | RN-58, `06`, `11` | ✅ |
| D22 | ADM revoca credenciales | Sí, con motivo, notificado y auditado | RN-44 | ✅ |
| D23 | Verificación de folio | **Pública** (se ajusta RF31 de la especificación) | RN-65, `00` | ✅ |
| D24 | Suspensiones | Columnas aparte (no estado). Usuario suspendido inicia sesión pero no escribe | RN-93…95, `11` | ✅ |
| D25 | Auditoría | Tabla `auditoria` escrita por las RPC, solo inserción | RN-100…102, `11` | ✅ |
| D26 | Zona horaria | Fija `America/Merida` en v1 (se ajusta RNF05) | `00`, `10` | ✅ |
| D27 | Límite de intentos | Auth: límites de Supabase. QR: 60/min por escáner, `DEMASIADOS_INTENTOS` | RN-103, `05` | ✅ |
| D28 | Aforo actividad ≤ evento | Sí, por trigger, `AFORO_EXCEDE_PADRE` | RN-17 | ✅ |
| D29 | Aviso de asistencias en revisión | Tipo `asistencias_en_revision` a los ORG | RN-71 | ✅ |
| D30 | Fuera de alcance | Se agregan lista de espera y transmisión en línea; correo solo el de Supabase Auth | `00`, `CONTRIBUTING.md` | ✅ |
| D31 | Fuente de requisitos | La especificación v2.1 es la fuente; formato `RF01`; se transcribe en `00-requisitos.md` | `00`, `09` | ✅ |
| D32 | Fechas de la solicitud | Fin ≥ inicio (de día); en eventos fin > inicio (fecha y hora) | RN-14 | ✅ |
| D33 | Identidad visual | App con estilo «Cristal y aurora» (oscuro) y logo «Visor». Reemplazada por D71 (se conserva el logo). Solo tema oscuro en v1; se agregan colores de estado | `14` | 🔁 |
| D34 | Sincronizar el repositorio | Subir `docs/`, `CONTRIBUTING.md` a GitHub en un PR `docs:` antes de programar. Nombre de la propuesta: `Eventia_Propuesta_Completa.docx` | `13` paso 0 | ✅ |
| D35 | Propuestas previas de `01`–`11` | Se aprueban todas las reglas que estaban como [PROPUESTA] y BD-01…BD-14 | `01`, `11` | ✅ |

## Decisiones de construcción (D36–)
Las tomó el usuario (Equipo Eventia) al construir los pasos 2, 3 y 4, el 2026-11-21, sobre huecos que los documentos no resolvían.

| # | Tema | Decisión | Aplicada en | Estado |
|---|---|---|---|---|
| D36 | Organización existente al solicitar | Cualquier usuario con sesión elige entre las organizaciones activas con un buscador (vista `organizaciones_disponibles`: id, nombre, tipo). El ADM valida al aprobar | RN-13, `02`, `05`, migración `007` | ✅ |
| D37 | Justificación de la solicitud (RF02) | Columna nueva `solicitudes_evento.justificacion`, obligatoria. Se guarda en `revisiones_solicitud` y no pasa al evento | RN-13a, `05`, `007` | ✅ |
| D38 | Fechas del evento que nace de una solicitud | Días completos en `America/Merida`; independiente y sin lugar | RN-12a, `007` | ✅ |
| D39 | Quién edita una organización | Quien la creó y el ADM: tipo, correo y sitio web. El nombre no se edita | RN-13b, `02`, `007` | ✅ |
| D40 | Suspensión de actividades | Una actividad hereda la suspensión de su raíz | RN-94, `006` | ✅ |
| D41 | Contraseña y teléfono | Contraseña de 8 o más con letras y números; teléfono opcional de 10 dígitos, guardado solo con dígitos | RN-104, RN-105, `config.toml`, `008` | ✅ |
| D42 | Destino tras iniciar sesión | Sin destino previo, catálogo para todos los roles. A4 = volver a la pantalla, sin ejecutar la acción | RN-106, `03` §1 | ✅ |
| D43 | Dónde van las pantallas sin pestaña (2026-11-21, usuario) | Dentro de Perfil: «Mis solicitudes de evento» (con «Solicitar evento»), «Notificaciones» y «Mis constancias» | `14` §Navegación | ✅ |
| D44 | Navegación por rol (2026-11-21, usuario) | Barra de 5 pestañas del wireframe (Eventos, Inscrip., Calendario, Gafete, Perfil). Miembro de algún evento: «Organizar» en lugar de «Calendario» (que pasa a Perfil). ADM: agrega «Admin» antes de Perfil (6 pestañas). En ≥ 1024 px la barra es un menú lateral de 240 px | `14` §Navegación, `11` (`010`) | ✅ |
| D45 | Despublicar un agrupador (2026-11-21, usuario) | Sus actividades publicadas vuelven a borrador en cascada. Solo si ni el agrupador ni sus actividades tienen inscripciones confirmadas | RN-04, RN-06, `04` | ✅ |
| D46 | Cuándo se envía `evento_modificado` (2026-11-21, usuario) | Al cambiar inicio, término o lugar de un evento publicado o cerrado, a sus inscritos confirmados. Otros cambios (nombre, descripción, portada) no avisan | RN-71, RN-72a | ✅ |
| D49 | ¿Un solo estilo visual o varios? (2026-11-21, usuario) | Cinco estilos intercambiables: Clásico (el actual, predeterminado), 1 Pasta, 2 Riso, 3 Tablero y 4 Periódico (pedido después, «inspirado en los periódicos elegantes»). Libertad creativa total, incluida la estructura. Se eligen en el catálogo y en Perfil y se recuerdan en el dispositivo | `14` §Estilos intercambiables, `src/estilos/` Reemplazada por D71. | 🔁 |
| D48 | ¿Qué pasa en el catálogo con un evento que ya terminó? (2026-11-21, usuario) | Sigue publicado o cerrado como está, marcado «Finalizado», y sale solo del catálogo 15 días después de `termina_en`, salvo una actividad cuyo evento principal no haya terminado. Interpretación del equipo (reabrible): «se elimina» = sale del catálogo, no se borra de la BD (conserva inscripciones, asistencias y constancias); aplica igual a `publicado` y `cerrado` | `01` RN-05, `04`, migración `013` | ✅ |
| D50 | Aviso al designar responsable (2026-11-22, usuario) | Tipo de notificación nuevo `responsable_designado` para quien designan (RF21); el diagrama §17 ya pedía un aviso y RN-71 no tenía tipo | RN-26, RN-71, `014` | ✅ |
| D51 | Invitaciones de un evento cancelado o suspendido (2026-11-22, usuario) | No se crean ni se canjean: error nuevo `EVENTO_NO_DISPONIBLE` (cancelado) o `EVENTO_SUSPENDIDO`. Los códigos se conservan (no se revocan solos) | RN-26a, `05`, `014` | ✅ |
| D52 | Dónde se escribe el código de invitación (2026-11-22, usuario) | `/unirse/:codigo` trae el código y pide confirmar; `/unirse` (ruta nueva) lo pide tecleado; Perfil enlaza con «Tengo un código de colaborador» | `05` §Rutas, `14` | ✅ |
| D53 | Inscripciones con horario traslapado (2026-11-22, usuario; pregunta del wireframe P7) | Se bloquean: `HORARIO_TRASLAPADO`. No cuentan las de eventos cancelados; tocarse en el borde no es traslape | RN-31a, `05`, `015` | ✅ |
| D54 | ¿Se cancela una inscripción ya empezada? (2026-11-22, usuario; pregunta del wireframe P8) | No: solo antes de `inicia_en` (`CANCELACION_CERRADA`) | RN-36, `05`, `015` | ✅ |
| D55 | ¿Cómo se pasa al siguiente escaneo tras el resultado? (2026-11-22, usuario; pregunta del wireframe P25) | Mixto: verde y gris se cierran solos a los 2 s; rojo y amarillo esperan «Siguiente escaneo» (piden atención o una decisión). Vibración corta en verde y doble en rojo si el teléfono la tiene | RF10, RNF10, `14`, `acceso.ts` | ✅ |
| D56 | Sin conexión, ¿qué pasa con un código bien formado que no está en la precarga? (2026-11-22, usuario; vacío de `06`, que lo daba por rojo) | Provisional: en entrada libre, verde «Registrado sin verificar» y se encola; con inscripción, amarillo «No está en la precarga» con entrada excepcional si se permite y hay capacidad local. El servidor decide al sincronizar (`QR_INVALIDO` si no existe) | RN-59a, `06`, `offline.ts`, `017` | ✅ |
| D57 | Dos estilos más, a criterio del equipo: uno tecnológico y otro de página de lanzamiento, con imágenes hechas en HyperFrames (2026-11-22, usuario pidió; el equipo eligió el mundo) | 5 «Placa» (circuito impreso: máscara verde, contactos dorados, serigrafía; Geist y Geist Mono) y 6 «Lanzamiento» (banda violeta, lima y mandarina, tarjetas redondeadas, barra superior en escritorio; Anybody ancha y Figtree). Portadas por tipo de evento y arte de cabecera generados con HyperFrames (`diseno/portadas`) y servidos como WebP. El selector compacto muestra números (0 = Clásico) para que quepan siete | `14` §Estilos, `src/estilos/placa.css`, `lanzamiento.css` Reemplazada por D71. | 🔁 |
| D58 | Siete estilos más propuestos por el equipo y aprobados por el usuario (2026-11-22) | 7 Boleto, 8 Alto contraste, 9 Lotería, 10 Cuaderno, 11 Henequén, 12 Suizo y 13 Arcade. Portadas de 9–13 hechas con HyperFrames (`diseno/portadas/mas.mjs`); Boleto y Alto contraste no usan imágenes. Con 14 estilos el selector del catálogo pasa a ser una lista desplegable nativa con la muestra del estilo activo; Perfil conserva la rejilla de radios | `14` §Estilos, `src/estilos/`, `SelectorEstilo.tsx` Reemplazada por D71. | 🔁 |
| D59 | ¿Qué gafete descarga el participante si cada evento tiene su plantilla? (2026-11-23, usuario) | Un gafete por evento **raíz**: un agrupador (feria, congreso, semana cultural) da un solo gafete que vale para todas sus actividades; un evento autónomo, uno propio. P10 lista los raíz o autónomos con inscripción confirmada (propia o en alguna de sus actividades). La plantilla `gafete` solo se crea en el raíz o autónomo | RN-64, `14` P10, P19 | ✅ |
| D60 | Archivo base y editor de plantillas (2026-11-23, usuario; pregunta del wireframe P19) | Solo imagen PNG o JPG (sin PDF base: no hace falta pdf.js). Los campos se arrastran sobre la vista previa y también se ajustan con números (teclado). Posiciones relativas a la página (0–1) en `configuracion` | RN-60a, `14` P19, `11` | ✅ |
| D61 | ¿Se emite sin plantilla activa? (2026-11-23, usuario) | Sí: diseño predeterminado de Eventia (paleta «Clara» de `14`). Lo mismo para el gafete. Una actividad sin plantilla de constancia activa usa la de su raíz y, si tampoco hay, la de Eventia (equipo, reabrible) | RN-60b, RN-64 | ✅ |
| D62 | ¿Desde cuándo se emiten constancias? (2026-11-23, usuario) | Solo al terminar: `termina_en` ya pasó o el evento está `cerrado`. Nunca en `borrador` ni `cancelado`. Error nuevo `EVENTO_NO_TERMINADO` | RN-62a, `05` | ✅ |
| D63 | Contenido de los PDF (2026-11-23, equipo; el equipo puede reabrirla) | Constancia: nombre, evento, concepto, fecha y folio, con un QR que lleva a `/verificar/{folio}`. Gafete: nombre, evento y el QR de la credencial (solo `codigo`, RN-41). Letra Helvetica del PDF; caracteres fuera de su juego se reemplazan por su forma sin acento | RN-64, RN-65 | ✅ |
| D64 | ¿Un miembro del equipo (ORG, RESP, STAFF) puede inscribirse en el evento que gestiona? (2026-11-27, pregunta del usuario; decidida 2026-11-28) | **A:** se permite tal cual. Un ORG, RESP o STAFF puede inscribirse en su propio evento, ocupar un lugar, registrar su asistencia y recibir constancia; el aforo lo sigue cuidando la BD (RN-35). No se programa nada (2026-11-28, el equipo adoptó la recomendación de la hoja) | RN-38 | ✅ |
| D65 | Contacto del aviso de privacidad y eliminación de cuenta (2026-11-27, equipo; decidida 2026-11-28) | **A:** sin pantalla. El aviso da un correo de contacto (`VITE_CORREO_CONTACTO`, se configura en Netlify) y el ADM borra la cuenta a mano en el panel de Supabase. Si la persona creó eventos u organizaciones, registró asistencias o emitió constancias, BD-11 lo impide y el ADM lo resuelve con el equipo (2026-11-28, el equipo adoptó la recomendación de la hoja) | RN-109, `PantallaPrivacidad.tsx` | ✅ |
| D66 | ¿El ADM borra eventos? (2026-11-27, equipo; decidida 2026-11-28) | **A:** no se borran. El ADM suspende (RN-93) y el ORG cancela; solo se borran actividades en borrador sin inscripciones (D47). Se corrige la celda de `02`, que decía «✅ paso 12» (2026-11-28, el equipo adoptó la recomendación de la hoja) | `02` fila DELETE | ✅ |
| D67 | ¿El RESP edita su actividad? (2026-11-27, equipo; decidida 2026-11-28) | **A:** solo la descripción, con la RPC `editar_descripcion_actividad` (`022`) y el formulario `/organizar/:id/descripcion` desde P22. Sin aviso a inscritos ni auditoría. El horario y el lugar los sigue cambiando el ORG (avisan, D46, y deben caber en el evento) (2026-11-28, el equipo adoptó la recomendación de la hoja) | `02` fila 15, `05`, `08` E11, `022` | ✅ |
| D68 | Reglas de GitHub (2026-11-27, equipo; decidida 2026-11-28) | **A:** se adoptan tal cual las de `10` §En GitHub (rama por paso, nada directo a `main`, commits convencionales, PR con paso, RF/RN, documentos y bitácora, y aprobación de otra persona). El repositorio vive en GitHub (2026-11-28, el equipo adoptó la recomendación de la hoja) | `10` §En GitHub | ✅ |
| D69 | Hosting de la app y responsable de las cuentas (2026-11-27, equipo; decidida 2026-11-28 por el usuario) | **Netlify** (opción B; el usuario la eligió en lugar de Vercel), conectado al repositorio de **GitHub**: publica cada push a `main` y una vista previa por PR, con HTTPS. Supabase en la nube, plan gratuito (D14). `netlify.toml` sirve `index.html` en toda ruta. Las cuentas (GitHub, Netlify, Supabase) van a nombre de una cuenta del equipo, no personal | `netlify.toml`, `13` paso 13 | ✅ |
| D70 | Proveedor SMTP para los correos de Auth (2026-11-27, equipo; decidida 2026-11-28) | Según la recomendación: **Resend** si el equipo tiene un dominio propio; sin dominio (con Netlify la app queda en `*.netlify.app`, que no se puede verificar para enviar correo), **Gmail de una cuenta del equipo** con contraseña de aplicación. Solo para recuperar la contraseña y verificar el cambio de correo (2026-11-28, el equipo adoptó la recomendación de la hoja) | `13` paso 13, RN-103 | ✅ |
| D71 | Estilo visual definitivo (2026-11-28, el equipo; PDF «EJEMPLOS PARA EL CSS») | Un solo estilo, **«Ticket»**: cada evento del catálogo es un boleto de taquilla con talón perforado. El equipo pidió ver varios diseños y aplicar buenas prácticas de UX/UI respetando el concepto: **11 paletas** del PDF, elegibles en el catálogo y en Perfil, en dos formas (talón con el tipo en vertical; talón con código de barras). Jacaranda (clara) es la predeterminada. Cartulina por tipo de evento; número de serie y barras decorativos salen del id; sin estrellas ni «ADMIT ONE»; filtro de tipo en fichas. Se quitan los 13 estilos de D49/D57/D58, sus fuentes y sus portadas (quedan en git). Letra única Archivo; se conserva el logo «Visor» | `14` §Estilo «Ticket», `src/estilos/`, `src/lib/boleto.ts`, `SelectorPaleta.tsx` | ✅ |
| D72 | Autorregistro de asistencia del personal (2026-11-28, informe de hallazgos §03b; decidida 2026-11-29) | **Prohibido** en el servidor, también al sincronizar: `NO_AUTORIZADO` (con `motivo = AUTORREGISTRO` en línea). La registra otra persona del equipo (2026-11-29: el usuario pidió resolver los hallazgos; el equipo adoptó la recomendación, reabrible) | `01` RN-51a, `05`, migración `024` | ✅ |
| D73 | Entrada excepcional desde el registro manual, sin QR (2026-11-28, §01; decidida 2026-11-29) | **Permitida** buscando por **correo completo**, en línea, con las reglas de RN-54…56 y sin directorio de cuentas (2026-11-29, recomendación adoptada por el equipo, reabrible) | `01` RN-58a, `05` `buscar_perfil_por_correo`, `024` | ✅ |
| D74 | Reporte detallado de asistencia por persona (2026-11-28, §05 y §03a; decidida 2026-11-29) | **Sí**: lista por actividad con tipo, asistió, hora, método y quién registró; en P21 y en CSV; sin teléfono (2026-11-29, recomendación adoptada por el equipo, reabrible) | `01` RN-83, `05` `reporte_asistencia_detalle`, `024` | ✅ |
| D75 | Cierre de la inscripción ordinaria (2026-11-29, hallazgo 10) | La inscripción cierra al **inicio** (`inicia_en`), no al final: coincide con la cancelación (D54) y con lo que pedía el informe. Antes RN-31 la dejaba abierta hasta `termina_en` y `08` N6 lo probaba; cambia. Quien llega ya empezado entra por la entrada excepcional (RN-54…56). Etiqueta «En curso» entre inicio y fin. Reabrible: si el equipo prefiere inscribirse a mitad de un evento de varios días, vuelve a `termina_en` | `01` RN-05, RN-31, `04`, `05`, `08`, `024` | ✅ |
| D76 | Roles simultáneos en un evento (2026-11-29, hallazgo 08) | Un ORG no recibe apoyo ni responsable en su propio evento (ni en sus actividades): `YA_ES_ORGANIZADOR`. Ya hace todo lo que ellos hacen (RN-24, RN-51), así que la asignación era redundante y confundía las pantallas | `01` RN-24a, `05`, `024` | ✅ |
| D77 | Sesiones diarias en eventos de varios días (2026-11-29, hallazgo 06; **aprobada por el equipo el 2026-11-29**: «en eventos de varios días se pasa lista diario; se necesita cierto porcentaje de asistencias para la constancia») | **Sí.** Tabla `sesiones` (día y horas) en autónomos y actividades; una asistencia por (evento, persona, sesión); ventana de acceso por sesión; la inscripción cubre todas; constancia por porcentaje de sesiones atendidas (D19). Un evento sin sesiones se comporta como antes. Un agrupador no tiene sesiones (las tienen sus actividades) | `01` RN-50, 53, 62, 111–114, `05`, `06`, `025` | ✅ |
| D79 | `verify_jwt = false` en la Edge Function `generar_constancias` (2026-12-01, hallazgo de producción: PDF «en preparación») | **Sí.** El gateway con `verify_jwt = true` verifica con HS256 y rechaza los tokens de proyectos con llaves de firma asimétricas. La función comprueba la sesión con `auth.getUser()` y la BD decide el permiso (`datos_constancias`): misma seguridad, sin depender del tipo de llave | `05`, `19` | ✅ |
| D78 | Entrada excepcional buscando por **nombre** (2026-11-30, `Fallos_nuevos`; el equipo pidió «buscar el nombre de la persona»; **reabre en parte D73**, que solo permitía correo completo) | **Sí**, con salvaguardas para no ser un directorio: ≥3 letras, ≤8 resultados, solo personal del evento y en eventos que la permiten, límite 60/min, sin suspendidos ni inscritos, correo enmascarado. Botón propio «Registrar entrada excepcional» que reutiliza el formulario del escaneo | `01` RN-58b, `05` `buscar_perfil_por_nombre`, `028` | ✅ (el equipo puede reabrirla: si prefiere ver el correo completo o quitar el enmascarado) |
| D75a | Aclaración de D75 (2026-11-29, equipo) | La inscripción cierra al inicio **de cada evento por separado**: un autónomo o una actividad según su propio inicio. Un agrupador (feria, simposio) que ya empezó no cierra las actividades que aún no empiezan | `01` RN-31, prueba `022` | ✅ |
| D47 | ¿Se elimina un evento raíz? (2026-11-21, equipo; el equipo puede reabrirla) | No: el ORG solo elimina actividades en borrador sin inscripciones. El raíz viene de una solicitud aprobada y se cancela | `02` fila DELETE | ✅ |

### Por qué se eligió así (resumen)
- **D18 A:** el modelo actual ya hace que inscripción y escaneo «funcionen igual»; una fila oculta duplicaría aforo y reportes.
- **D20 tabla aparte:** la restricción única `(evento_id, perfil_id)` de `asistencias` impide guardar ahí el segundo intento; además deja `asistencias` limpia para reportes.
- **D23 pública:** quien verifica una constancia (escuela, empresa) normalmente no tiene cuenta, y solo se muestran datos mínimos.
- **D24 columnas aparte:** reactivar debe devolver el evento a su estado; con un estado más se perdería.
- **D26:** todos los eventos de v1 ocurren en Yucatán; una columna de zona horaria agrega trabajo sin uso real.
- **D36:** con el nombre único (BD-03), dos personas de la misma institución chocarían si cada una tuviera que crear la organización.
- **D39:** si cualquier ORG de un evento pudiera editarla, cambiaría los datos de toda la institución.
- **D33:** «Visor» comunica escanear QR y es simple a tamaños chicos; un solo tema reduce trabajo y el oscuro es el que está diseñado.
- **D64 A:** es común que el personal de apoyo también participe en otras actividades del mismo evento, y el aforo lo sigue cuidando la BD.
- **D66 A:** inscripciones, asistencias, constancias y la bitácora (inmutable) apuntan al evento; borrarlo rompería ese historial.
- **D67 A:** la descripción no tiene efectos secundarios; el horario avisa a los inscritos y debe caber en el evento, así que lo sigue haciendo el ORG.
- **D69 Netlify:** plan gratuito, HTTPS automático (la cámara lo exige), publica `main` y una vista previa por PR desde GitHub.

## Vacíos de la propuesta original
1. Catálogo de `tipo` de evento → resuelto por BD-04 (D35).
2. `slug` del evento → no se implementa en v1; se usa el `id`.
3. Descripción de actividad → columna `descripcion` de `eventos`.
4. Qué ve un inscrito en un evento `cerrado` → lo ve en solo lectura (RN-05).

## Abiertas
Ninguna. D72–D76 se tomaron el 2026-11-29 (informe de hallazgos) y D77 (sesiones diarias) la aprobó el equipo ese mismo día.

D64–D70 se tomaron el 2026-11-28 con la recomendación de la hoja `revisiones/2026-11-27-decisiones-pendientes` (D69 con Netlify, que eligió el usuario). La hoja se conserva como registro; las tareas del equipo de su sección 3 siguen en `13` (pasos 0 y 13).
