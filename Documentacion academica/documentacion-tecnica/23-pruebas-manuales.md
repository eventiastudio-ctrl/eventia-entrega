# 23 · Pruebas manuales por función

Guía para probar a mano **cada cosa que se puede hacer en Eventia** (38 bloques, 246 casos). Cada bloque corresponde a una función de `21-documentacion-completa.md` §3 y a un diagrama de `03` o `22`. Las pruebas automáticas (Vitest, pgTAP, Playwright) están en `08-plan-pruebas.md` y `Documentacion academica/03-casos-de-prueba.md`; estas son las que una persona ejecuta y firma.

**El PDF imprimible con casillas** se genera con `python3 scripts/generar-pruebas-manuales.py` (`Documentacion academica/Eventia-Pruebas-Manuales.pdf`). Este archivo y el PDF salen de los mismos datos (`scripts/pruebas-manuales-datos.py`): para agregar o corregir un caso se edita ahí y se vuelve a generar. **No se edita a mano.**

## Preparación
1. `npm run db:start` y luego `npm run db:reset` (las fechas del seed son relativas al día del reset; a las 24 h «Fuera de horario» puede fallar: repite el reset).
2. `npm run dev` y abre `http://localhost:5173`. Para PM-35: `npm run build` y `npm --prefix frontend run preview`.
3. Para PM-27 (PDF de constancias): en otra terminal, `npm --prefix backend run functions:serve`.
4. Correo de pruebas (recuperar contraseña, cambio de correo): Inbucket en `http://127.0.0.1:54324`. Studio: `http://127.0.0.1:54323`.
5. Todas las cuentas del seed usan `Eventia123!` y el dominio `@eventia.test`: `admin`, `organizador`, `organizador2`, `solicitante`, `responsable`, `staff`, `participante`, `lucia`, `diego`, `maria`, `suspendido`.
6. Usa un navegador por rol (o ventanas privadas) para no mezclar sesiones.
7. Las pruebas de este documento **modifican datos**: al terminar, `npm run db:reset` deja todo como al inicio.

## Cómo registrar el resultado
Marca **P** (pasa), **F** (falla) o **N/A** y anota el hallazgo. Un fallo se reporta con: caso, cuenta, pasos, resultado obtenido, captura y hora.

## PM-01 · Cuenta e inicio de sesión

**Funciones:** F01, F02 · **Requisitos:** RF01 · **Cuenta:** Sin sesión, luego `participante@eventia.test`  
**Preparación:** App abierta en `/login`. Correo nuevo para el registro (por ejemplo `prueba1@eventia.test`).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-1.1 | En `/registro` captura nombre, correo nuevo, teléfono de 10 dígitos y contraseña de 8+ con letras y números; envía. | Se crea la cuenta, entras a la app y en Perfil ves tus datos. | ☐ P ☐ F |
| PM-1.2 | Registra otra vez el mismo correo. | Mensaje de error; no se crea una segunda cuenta. | ☐ P ☐ F |
| PM-1.3 | Registro con contraseña de 7 caracteres, y otra solo con letras. | El formulario no deja enviar y explica la regla. | ☐ P ☐ F |
| PM-1.4 | Registro con las dos contraseñas distintas. | Mensaje de que no coinciden. | ☐ P ☐ F |
| PM-1.5 | Inicia sesión con `participante@eventia.test` / `Eventia123!`. | Entras al catálogo. | ☐ P ☐ F |
| PM-1.6 | Inicia sesión con contraseña incorrecta. | «Credenciales incorrectas» sin decir cuál campo falló. | ☐ P ☐ F |
| PM-1.7 | Sin sesión, abre un evento y toca «Inscribirme»; inicia sesión. | Tras entrar regresas al detalle de ese evento (no al inicio). | ☐ P ☐ F |
| PM-1.8 | Sin sesión, escribe `/gafete` en la barra de direcciones. | Te lleva a `/login` (con `?siguiente=`) y, tras iniciar, a `/gafete`. | ☐ P ☐ F |
| PM-1.9 | Inicia sesión con `suspendido@eventia.test`. | Ves el aviso de cuenta suspendida; no puedes inscribirte ni editar tu perfil. | ☐ P ☐ F |
| PM-1.10 | En Perfil, «Cerrar sesión». | Vuelves al inicio de sesión; `/perfil` ya pide iniciar sesión. | ☐ P ☐ F |

## PM-02 · Recuperar contraseña

**Funciones:** F03 · **Requisitos:** RF16 · **Cuenta:** Sin sesión  
**Preparación:** Supabase local en marcha. Los correos llegan a Inbucket: `http://127.0.0.1:54324`.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-2.1 | En `/login`, «¿Olvidaste tu contraseña?»; escribe `participante@eventia.test`. | Mensaje «Si existe una cuenta…» y llega un correo a Inbucket. | ☐ P ☐ F |
| PM-2.2 | Repite con un correo que no existe. | El **mismo** mensaje (no revela si la cuenta existe); no llega correo. | ☐ P ☐ F |
| PM-2.3 | Abre el enlace del correo y escribe una contraseña nueva válida. | Contraseña cambiada y sesión iniciada; el login con la nueva funciona. | ☐ P ☐ F |
| PM-2.4 | Abre de nuevo el mismo enlace (ya usado) o uno vencido. | Aviso de que el enlace no es válido o ya venció, con opción de pedir otro. | ☐ P ☐ F |
| PM-2.5 | En la pantalla de contraseña nueva, escribe una débil (7 caracteres). | No se acepta; se explica la regla. | ☐ P ☐ F |

## PM-03 · Perfil: datos, foto, correo y contraseña

**Funciones:** F04 · **Requisitos:** RF20 · **Cuenta:** `participante@eventia.test`  
**Preparación:** Una imagen JPG o PNG de más de 1 MB y otra pequeña.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-3.1 | En Perfil cambia el nombre y guarda; recarga la página. | El nombre nuevo persiste. | ☐ P ☐ F |
| PM-3.2 | Escribe un teléfono de 9 dígitos y otro con letras. | No se guarda; mensaje de formato. | ☐ P ☐ F |
| PM-3.3 | Sube la imagen grande como foto. | Se reduce (máx. 512 px) y se muestra; en Storage queda un solo archivo `{id}/avatar.jpg`. | ☐ P ☐ F |
| PM-3.4 | Cambia el correo por uno nuevo. | Aviso de que se envió confirmación; el correo **no** cambia hasta abrir el enlace (revisa Inbucket). | ☐ P ☐ F |
| PM-3.5 | Confirma el enlace del correo nuevo y vuelve a entrar. | Inicias con el correo nuevo; el perfil lo muestra. | ☐ P ☐ F |
| PM-3.6 | Cambia la contraseña desde Perfil. | La anterior deja de funcionar; la nueva sí. | ☐ P ☐ F |
| PM-3.7 | Intenta editar el perfil de otra persona o tu rol (consola del navegador, `UPDATE perfiles SET rol_plataforma='administrador'`). | La base lo rechaza (RLS/privilegios). | ☐ P ☐ F |

## PM-04 · Catálogo y detalle de eventos

**Funciones:** F05, F06 · **Requisitos:** RF19 · **Cuenta:** Sin sesión y con sesión  
**Preparación:** Datos de ejemplo cargados (`npm run db:reset`).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-4.1 | En `/eventos` escribe «cultural» y luego «CULTURAL». | Encuentra «Semana Cultural» sin importar mayúsculas. | ☐ P ☐ F |
| PM-4.2 | Busca por una palabra con acento sin escribir el acento (por ejemplo «ingenieria»). | Encuentra el evento aunque el nombre lleve acento. | ☐ P ☐ F |
| PM-4.3 | Busca por lugar y por nombre de organización. | Ambas búsquedas devuelven coincidencias. | ☐ P ☐ F |
| PM-4.4 | Filtra por un tipo (ficha de un toque) y por fecha («Próximos 7 días»); combina. | Los filtros se combinan; quedan en la URL y al recargar se conservan. | ☐ P ☐ F |
| PM-4.5 | Revisa que no aparezcan eventos en borrador (Taller de Python), cancelados (Noche de Baile) ni de organizaciones suspendidas. | No aparecen. | ☐ P ☐ F |
| PM-4.6 | Localiza el evento terminado («Ciclo de Cine Mexicano»). | Marcado «Finalizado» y al final de la lista. | ☐ P ☐ F |
| PM-4.7 | Abre «Congreso de Ingeniería de Software». | Detalle con tipo, organización, fechas **con hora de inicio y fin**, lugar, aforo y la lista de actividades publicadas; sin botón de inscripción en el agrupador. | ☐ P ☐ F |
| PM-4.8 | Abre un evento de varios días con sesiones, sin iniciar sesión. | Se ven las sesiones (día y horario) de un visitante. | ☐ P ☐ F |
| PM-4.9 | Sin sesión, mira el botón de inscripción de una actividad. | Dice «Iniciar sesión»; no hay barra de navegación de usuario. | ☐ P ☐ F |
| PM-4.10 | Prueba a 390 px de ancho (celular) y a 1280 px. | Sin desbordes horizontales; barra inferior en celular, riel lateral en escritorio. | ☐ P ☐ F |

## PM-05 · Solicitar un evento y dar seguimiento

**Funciones:** F07, F08 · **Requisitos:** RF02, RF24, RF26 · **Cuenta:** `participante@eventia.test`; luego `lucia@eventia.test`  
**Preparación:** Sin solicitudes pendientes propias con el mismo nombre.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-5.1 | Perfil → Solicitar evento. Busca una organización existente (≥ 2 letras), elígela; completa nombre, tipo, descripción, justificación y fechas; envía. | La solicitud aparece en «Mis solicitudes» como pendiente. | ☐ P ☐ F |
| PM-5.2 | Solicita otra con una organización **nueva** (nombre, tipo, contacto, sitio web). | Se crea la solicitud y la organización. | ☐ P ☐ F |
| PM-5.3 | Intenta crear una organización con un nombre que ya existe (cambiando mayúsculas). | Mensaje: ya existe, búscala en la lista. | ☐ P ☐ F |
| PM-5.4 | Pon fecha de fin anterior a la de inicio. | No se envía; con fechas iguales sí. | ☐ P ☐ F |
| PM-5.5 | Elige una organización suspendida. | Mensaje de organización suspendida. | ☐ P ☐ F |
| PM-5.6 | Con `lucia@`, abre «Mis solicitudes» → «Concierto en el campus» (rechazada). | Se ven las observaciones del rechazo y «Corregir y reenviar». | ☐ P ☐ F |
| PM-5.7 | Corrige y reenvía. | Queda pendiente; el historial de revisiones suma una; el administrador recibe aviso. | ☐ P ☐ F |
| PM-5.8 | Revisa una solicitud pendiente o aprobada. | No ofrece «Reenviar». | ☐ P ☐ F |

## PM-06 · Resolver solicitudes (administrador)

**Funciones:** F09 · **Requisitos:** RF03 · **Cuenta:** `admin@eventia.test`  
**Preparación:** Solicitudes pendientes («Feria de Ciencias», «Hackathon Mérida»).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-6.1 | Abre `/admin/solicitudes`. | Filtros Pendientes/Aprobadas/Rechazadas con su cantidad, ordenadas por antigüedad. | ☐ P ☐ F |
| PM-6.2 | Abre el detalle de «Feria de Ciencias» y aprueba. | Se crea el evento en **borrador**; el solicitante queda como organizador principal y recibe un aviso. | ☐ P ☐ F |
| PM-6.3 | Comprueba con la cuenta del solicitante. | El evento aparece en Mis eventos. | ☐ P ☐ F |
| PM-6.4 | Rechaza otra sin escribir observaciones. | Error «Escribe el motivo»; no cambia el estado. | ☐ P ☐ F |
| PM-6.5 | Rechaza con observaciones. | Estado rechazada; el solicitante ve las observaciones y recibe aviso. | ☐ P ☐ F |
| PM-6.6 | Abre la misma solicitud en dos pestañas; resuélvela en una y luego en la otra. | La segunda: «Esta solicitud ya fue resuelta». | ☐ P ☐ F |
| PM-6.7 | Como administrador, envía una solicitud propia e intenta resolverla. | Sin permiso (un administrador no resuelve la suya). | ☐ P ☐ F |
| PM-6.8 | Entra como participante a `/admin/solicitudes`. | No autorizado. | ☐ P ☐ F |

## PM-07 · Mis eventos y edición del evento

**Funciones:** F10 · **Requisitos:** RF04 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Una imagen de portada menor y otra mayor de 2 MB.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-7.1 | Abre Organizar (Mis eventos). | Ves tus eventos con su estado. | ☐ P ☐ F |
| PM-7.2 | Edita nombre, descripción, lugar y fechas de «Semana Cultural» y guarda. | Se guardan; los inscritos reciben aviso del cambio. | ☐ P ☐ F |
| PM-7.3 | Sube una portada pequeña. | Se muestra en el catálogo. | ☐ P ☐ F |
| PM-7.4 | Sube una portada de más de 2 MB. | Se rechaza o se reduce según el flujo; no se guarda un archivo fuera de límite. | ☐ P ☐ F |
| PM-7.5 | Abre «Taller de Python» (borrador sin lugar) y publica. | Falla: faltan datos obligatorios (lugar). | ☐ P ☐ F |
| PM-7.6 | Con `participante@`, abre `/organizar/<id>/editar` de un evento ajeno. | Sin permiso. | ☐ P ☐ F |
| PM-7.7 | Evento con aforo: baja el aforo del general por debajo de lo que suman sus actividades. | Error de aforo. | ☐ P ☐ F |

## PM-08 · Actividades

**Funciones:** F11 · **Requisitos:** RF04, RF05 · **Cuenta:** `organizador2@eventia.test` («Congreso de Ingeniería de Software»)  
**Preparación:** Agrupador con 5 actividades.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-8.1 | Crea una actividad dentro de las fechas del congreso. | Se crea en borrador. | ☐ P ☐ F |
| PM-8.2 | Crea otra con fechas fuera del rango del congreso. | Error: las fechas deben estar dentro del evento. | ☐ P ☐ F |
| PM-8.3 | Pon a una actividad un aforo mayor al del evento general. | Error: el aforo no puede superar el del evento. | ☐ P ☐ F |
| PM-8.4 | Edita nombre y horario de una actividad. | Se guarda; sus inscritos reciben aviso. | ☐ P ☐ F |
| PM-8.5 | Elimina una actividad en borrador sin inscripciones. | Se elimina. | ☐ P ☐ F |
| PM-8.6 | Intenta eliminar una actividad con inscripciones. | No se permite. | ☐ P ☐ F |
| PM-8.7 | Con un autónomo, intenta agregarle una actividad. | No se puede: el padre debe ser agrupador. | ☐ P ☐ F |

## PM-09 · Estados del evento (publicar, cerrar, reabrir, cancelar)

**Funciones:** F12 · **Requisitos:** RF04 · **Cuenta:** `organizador2@eventia.test`  
**Preparación:** Congreso con actividades en varios estados.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-9.1 | Publica una actividad cuyo evento padre está en borrador. | Transición no permitida. | ☐ P ☐ F |
| PM-9.2 | Publica el evento completo (con lugar y fechas). | Aparece en el catálogo. | ☐ P ☐ F |
| PM-9.3 | Despublica un evento con inscripciones. | No se permite. | ☐ P ☐ F |
| PM-9.4 | Cierra un evento. | Sin inscripciones nuevas; sigue visible y admite escaneo en su ventana. | ☐ P ☐ F |
| PM-9.5 | Reabre un evento cerrado que no ha terminado. | Vuelve a publicado. | ☐ P ☐ F |
| PM-9.6 | Intenta reabrir uno que ya terminó. | Transición no permitida. | ☐ P ☐ F |
| PM-9.7 | Cancela el agrupador. | Sus actividades se cancelan; los inscritos (por ejemplo `participante@`) reciben aviso. | ☐ P ☐ F |
| PM-9.8 | Intenta editar un evento cancelado. | Solo lectura. | ☐ P ☐ F |

## PM-10 · Configuración de operación

**Funciones:** F13 · **Requisitos:** RF27 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Evento raíz propio.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-10.1 | En Editar evento → «Operación», activa «Permitir entrada excepcional» y guarda. | Se guarda; el escáner ofrecerá el botón de entrada excepcional. | ☐ P ☐ F |
| PM-10.2 | Fija el porcentaje mínimo de asistencia para constancia en 80. | Se guarda. | ☐ P ☐ F |
| PM-10.3 | Prueba con 101 y con −1. | Rechazado: faltan datos o no son válidos. | ☐ P ☐ F |
| PM-10.4 | Revisa la bitácora del evento. | Aparece la acción «evento configurado». | ☐ P ☐ F |

## PM-11 · Sesiones diarias

**Funciones:** F14 · **Requisitos:** D77 · RN-111…114 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Evento autónomo o actividad de varios días.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-11.1 | Abre Sesiones y usa «Una sesión cada día con estas horas». | Se generan sesiones por día. | ☐ P ☐ F |
| PM-11.2 | Guarda. | Se guardan; el detalle público muestra cada día con su horario. | ☐ P ☐ F |
| PM-11.3 | Agrega una sesión fuera de las fechas del evento. | Error: debe quedar dentro del evento. | ☐ P ☐ F |
| PM-11.4 | Agrega dos sesiones que se traslapan. | Error de traslape. | ☐ P ☐ F |
| PM-11.5 | Intenta guardar más de 31 sesiones. | No se permite. | ☐ P ☐ F |
| PM-11.6 | Registra una asistencia en una sesión (PM-21) y luego quítala del listado. | «No se puede quitar una sesión que ya tiene asistencias». | ☐ P ☐ F |
| PM-11.7 | En el escáner, entre dos sesiones (fuera de las 2 h previas). | «Fuera de horario». | ☐ P ☐ F |

## PM-12 · Invitaciones y unirse con código

**Funciones:** F15, F16 · **Requisitos:** RF06 · **Cuenta:** `organizador@eventia.test` y una cuenta nueva  
**Preparación:** Una cuenta sin membresía (créala en PM-01).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-12.1 | En Colaboradores genera un código de **personal de apoyo** (1 uso). | Aparece un código de 10 caracteres. | ☐ P ☐ F |
| PM-12.2 | Con la cuenta nueva: Perfil → «Tengo un código de colaborador»; escribe el código en minúsculas y con espacios. | Se une como apoyo; el organizador recibe aviso. | ☐ P ☐ F |
| PM-12.3 | Con otra cuenta usa el mismo código. | Código agotado. | ☐ P ☐ F |
| PM-12.4 | Revoca un código y úsalo. | Código revocado. | ☐ P ☐ F |
| PM-12.5 | Genera uno con vencimiento pasado (o espera a que venza). | Código vencido. | ☐ P ☐ F |
| PM-12.6 | Intenta generar código de apoyo para una actividad. | El apoyo solo se otorga en el evento principal. | ☐ P ☐ F |
| PM-12.7 | Intenta generar un código de organizador. | No existe esa opción. | ☐ P ☐ F |
| PM-12.8 | Quien ya es miembro canjea otra vez. | No consume usos ni avisa. | ☐ P ☐ F |
| PM-12.9 | Une a alguien inscrito en otra actividad que se traslapa con la del evento. | Mensaje de conflicto de horario. | ☐ P ☐ F |

## PM-13 · Designar responsable y retirar colaboradores

**Funciones:** F17, F18 · **Requisitos:** RF21, RF17 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Una actividad sin responsable.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-13.1 | Designa por correo exacto a `responsable@eventia.test` en una actividad. | Queda como responsable. | ☐ P ☐ F |
| PM-13.2 | Usa un correo que no existe. | «No hay ninguna cuenta con ese correo». | ☐ P ☐ F |
| PM-13.3 | Designa responsable sobre un agrupador. | Datos no válidos. | ☐ P ☐ F |
| PM-13.4 | Designa a quien ya es organizador del evento. | «Ya es organizadora principal». | ☐ P ☐ F |
| PM-13.5 | Retira a un colaborador. | Pierde acceso de inmediato y recibe aviso; sus asistencias registradas se conservan. | ☐ P ☐ F |
| PM-13.6 | Intenta retirar al único organizador. | «No puedes retirar al único organizador». | ☐ P ☐ F |

## PM-14 · Editar la descripción de mi actividad

**Funciones:** F19 · **Requisitos:** D67 · **Cuenta:** `responsable@eventia.test`  
**Preparación:** Responsable de «Taller de fotografía».

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-14.1 | Abre Mis actividades → «Editar descripción». | Ves la descripción actual. | ☐ P ☐ F |
| PM-14.2 | Cambia el texto y guarda; ábrela en el catálogo. | El texto nuevo se muestra. | ☐ P ☐ F |
| PM-14.3 | Guarda la descripción vacía. | Se permite. | ☐ P ☐ F |
| PM-14.4 | Busca cómo cambiar horario o lugar. | No hay esa opción para el responsable. | ☐ P ☐ F |
| PM-14.5 | Abre la descripción de una actividad ajena por URL. | Sin permiso. | ☐ P ☐ F |

## PM-15 · Inscribirse (aforo, traslapes, concurrencia)

**Funciones:** F20 · **Requisitos:** RF07, RF08 · **Cuenta:** `participante@eventia.test`, `lucia@`, `diego@`  
**Preparación:** Congreso con actividades: con cupo, llena, cerrada; «Taller de contenedores con Docker» se traslapa con la conferencia magistral.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-15.1 | Abre una actividad con cupo y toca «Inscribirme». | Quedas inscrito; baja el cupo; llega aviso. | ☐ P ☐ F |
| PM-15.2 | Vuelve a abrirla. | Ya no ofrece inscribirse: ofrece «Cancelar». | ☐ P ☐ F |
| PM-15.3 | Intenta inscribirte en una actividad llena («Taller de Git»). | «La actividad ya no tiene cupo». | ☐ P ☐ F |
| PM-15.4 | Inscríbete a la conferencia magistral y luego al taller que se traslapa. | «Ya estás inscrito en otra actividad a esa hora». | ☐ P ☐ F |
| PM-15.5 | Abre un agrupador (congreso). | No tiene botón: te inscribes por actividad. | ☐ P ☐ F |
| PM-15.6 | Abre una actividad cerrada, una de un evento ya terminado y una cuyo evento ya empezó. | No se puede inscribir (cerradas / «En curso»); en una feria empezada, una actividad futura sí admite inscripción. | ☐ P ☐ F |
| PM-15.7 | Cancela y vuelve a inscribirte a la misma. | Se reactiva la misma inscripción, sin duplicar. | ☐ P ☐ F |
| PM-15.8 | Con el evento general lleno, intenta inscribirte a una actividad nueva. | «El evento alcanzó su aforo general» (si ya cuentas en el evento, sí te deja). | ☐ P ☐ F |
| PM-15.9 | **Concurrencia:** actividad con 1 cupo libre; dos navegadores (dos cuentas) pulsan «Inscribirme» a la vez. | Solo una gana; la otra recibe «sin cupo». | ☐ P ☐ F |
| PM-15.10 | Con `suspendido@`, intenta inscribirte. | «Tu cuenta está suspendida». | ☐ P ☐ F |

## PM-16 · Mis inscripciones y calendario

**Funciones:** F21 · **Requisitos:** RF07 · **Cuenta:** `participante@eventia.test`  
**Preparación:** Inscripciones activas y una cancelada.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-16.1 | Abre Inscripciones. | Lista con estado de cada una; la cancelada aparece como tal. | ☐ P ☐ F |
| PM-16.2 | Abre Calendario (día y semana). | Las actividades aparecen en el día y hora correctos de Mérida. | ☐ P ☐ F |
| PM-16.3 | Revisa un evento de varios días. | Muestra hora de inicio y de fin. | ☐ P ☐ F |
| PM-16.4 | Apaga la red y recarga estas pantallas. | Muestran el aviso de falta de conexión. Leerlas sin red es una **implementación futura** (`06`); no se espera que funcione en v1. | ☐ P ☐ F |

## PM-17 · Cancelar una inscripción

**Funciones:** F22 · **Requisitos:** RF07 · **Cuenta:** `participante@eventia.test`  
**Preparación:** Inscripción en una actividad futura y otra ya iniciada.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-17.1 | Cancela una inscripción de actividad futura. | Pasa a cancelada; se libera el cupo; llega aviso. | ☐ P ☐ F |
| PM-17.2 | Revisa una actividad que ya empezó. | No se ofrece cancelar («La actividad ya empezó»). | ☐ P ☐ F |
| PM-17.3 | Cancela algo que ya cancelaste (dos pestañas). | No falla ni duplica. | ☐ P ☐ F |
| PM-17.4 | Cancela una inscripción donde ya hay asistencia registrada. | «No puedes cancelar: ya registraste asistencia». | ☐ P ☐ F |

## PM-18 · Gafete con QR

**Funciones:** F23 · **Requisitos:** RF09, RF25 · **Cuenta:** `participante@eventia.test`  
**Preparación:** Al menos una inscripción confirmada.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-18.1 | Abre Gafete. | Ves tu QR dentro de un boleto con tu nombre. | ☐ P ☐ F |
| PM-18.2 | Descarga el gafete en PDF. | El PDF trae el QR y los datos del evento. | ☐ P ☐ F |
| PM-18.3 | Lee el QR con otra app de escaneo. | Contiene únicamente un código aleatorio (no nombre, correo ni id). | ☐ P ☐ F |
| PM-18.4 | Abre el gafete con conexión, apaga la red y recarga. | El QR se sigue mostrando sin conexión. | ☐ P ☐ F |
| PM-18.5 | Cuenta sin inscripciones abre Gafete. | Mensaje de que no hay gafetes. | ☐ P ☐ F |

## PM-19 · Regenerar y revocar el QR

**Funciones:** F24, F25 · **Requisitos:** RF28 · **Cuenta:** `participante@`, `staff@` y `admin@eventia.test`  
**Preparación:** Guarda una captura del QR actual.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-19.1 | En Gafete toca «Generar código nuevo». | El QR cambia. | ☐ P ☐ F |
| PM-19.2 | Escanea el QR **anterior** (PM-21). | «Credencial revocada» (rojo). | ☐ P ☐ F |
| PM-19.3 | El QR nuevo se escanea bien. | Acceso registrado. | ☐ P ☐ F |
| PM-19.4 | Como administrador, revoca la credencial de una persona con motivo. | Se revoca; la persona recibe aviso; queda en la bitácora. | ☐ P ☐ F |
| PM-19.5 | Intenta revocar sin motivo. | «Escribe el motivo». | ☐ P ☐ F |

## PM-20 · Lista de inscritos

**Funciones:** F26 · **Requisitos:** RF22 · **Cuenta:** `organizador@`, `responsable@`, `staff@`, `participante@`  
**Preparación:** Actividad con inscritos.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-20.1 | El organizador abre Inscritos. | Nombre, correo y estado; total y cupos libres; **sin teléfono**. | ☐ P ☐ F |
| PM-20.2 | Busca por nombre y por correo. | Filtra la lista. | ☐ P ☐ F |
| PM-20.3 | El responsable abre Inscritos. | Solo ve su actividad. | ☐ P ☐ F |
| PM-20.4 | El participante abre `/organizar/<id>/inscritos`. | Sin permiso. | ☐ P ☐ F |

## PM-21 · Escaneo de asistencia en línea

**Funciones:** F27 · **Requisitos:** RF10 · **Cuenta:** `staff@eventia.test`; QR de `participante@`, `lucia@`, `diego@`  
**Preparación:** «Muestra de cortometrajes» (siempre en curso tras el reset: 3 inscritos, Lucía ya registrada). Cámara o QR en otra pantalla.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-21.1 | Control de acceso → «Muestra de cortometrajes» → Escanear. | Se abre el escáner con conexión. | ☐ P ☐ F |
| PM-21.2 | Escanea el QR de un inscrito sin asistencia. | **Verde** «Acceso registrado» (ícono + texto). | ☐ P ☐ F |
| PM-21.3 | Escanea el mismo QR otra vez. | **Gris** «Ya registrado» con la hora del primer registro. | ☐ P ☐ F |
| PM-21.4 | Escanea el QR de alguien no inscrito. | **Amarillo** «Sin inscripción» (con opción de entrada excepcional si el evento lo permite). | ☐ P ☐ F |
| PM-21.5 | Escanea un QR revocado (PM-19). | **Rojo** «Credencial revocada». | ☐ P ☐ F |
| PM-21.6 | Escanea un código cualquiera (QR de otra app). | **Rojo** QR inválido. | ☐ P ☐ F |
| PM-21.7 | Intenta escanear en un evento fuera de horario (más de 2 h antes o ya terminado). | «Fuera de horario». | ☐ P ☐ F |
| PM-21.8 | El personal escanea **su propio** QR. | «No puedes registrarte tú» (sin autorregistro). | ☐ P ☐ F |
| PM-21.9 | Con `participante@` abre `/acceso/escaner`. | Sin permiso. | ☐ P ☐ F |
| PM-21.10 | Escanea más de 60 veces en un minuto (script o repetición rápida). | Aparece «Demasiados intentos». | ☐ P ☐ F |
| PM-21.11 | Deja el resultado en pantalla. | Se cierra solo a los ~2 s y queda listo para el siguiente. | ☐ P ☐ F |

## PM-22 · Registro manual de respaldo

**Funciones:** F28 · **Requisitos:** RF29 · **Cuenta:** `staff@eventia.test`  
**Preparación:** Escáner abierto.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-22.1 | Registro manual: busca por nombre a un inscrito. | Aparece con su estado. | ☐ P ☐ F |
| PM-22.2 | Busca por correo. | Aparece. | ☐ P ☐ F |
| PM-22.3 | Toca «Registrar entrada» y confirma «Sí, registrar». | Asistencia marcada como método **manual**. | ☐ P ☐ F |
| PM-22.4 | Registra otra vez a la misma persona. | «Ya registrado». | ☐ P ☐ F |
| PM-22.5 | Busca a alguien cancelado. | Aparece con estado cancelada y no se registra como inscrito. | ☐ P ☐ F |
| PM-22.6 | El personal busca su propio nombre y lo registra. | No se permite. | ☐ P ☐ F |

## PM-23 · Entrada excepcional

**Funciones:** F29 · **Requisitos:** RF11 · **Cuenta:** `staff@eventia.test`  
**Preparación:** «Semana Cultural» (permite excepcional) y un evento que no la permite.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-23.1 | Escanea a alguien no inscrito en un evento que la permite. | Amarillo con botón «Entrada excepcional». | ☐ P ☐ F |
| PM-23.2 | Autoriza sin escribir motivo. | «Escribe el motivo»: es obligatorio. | ☐ P ☐ F |
| PM-23.3 | Autoriza con motivo. | Asistencia tipo excepcional. | ☐ P ☐ F |
| PM-23.4 | Botón «Registrar entrada excepcional»: busca por nombre con 2 letras y luego con 3+. | Con 2 no busca; con 3+ muestra hasta 8 con correo enmascarado (`ab***@dominio`). | ☐ P ☐ F |
| PM-23.5 | Busca por correo completo. | Una coincidencia o ninguna. | ☐ P ☐ F |
| PM-23.6 | En un evento que no permite excepcional. | No aparece el botón; las búsquedas vacías. | ☐ P ☐ F |
| PM-23.7 | Con la actividad sin capacidad (aforo lleno). | No se ofrece la entrada excepcional. | ☐ P ☐ F |
| PM-23.8 | Revisa Reportes. | Esa asistencia cuenta como excepcional. | ☐ P ☐ F |

## PM-24 · Escaneo sin conexión y sincronización

**Funciones:** F30 · **Requisitos:** RF12, RF23 · **Cuenta:** `staff@eventia.test`  
**Preparación:** Chrome con DevTools (pestaña Network → «Offline»).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-24.1 | Con conexión abre el escáner de una actividad (precarga). | Barra de estado con la última precarga. | ☐ P ☐ F |
| PM-24.2 | Pon Offline y escanea a un inscrito. | Acceso registrado localmente; contador «1 pendiente». | ☐ P ☐ F |
| PM-24.3 | Escanea a un no inscrito (si permite excepcional). | Se ofrece excepcional con capacidad local estimada. | ☐ P ☐ F |
| PM-24.4 | Registro manual sin red. | Solo busca entre los inscritos precargados. | ☐ P ☐ F |
| PM-24.5 | Abre la cola (`/acceso/cola`). | Lista de pendientes con su estado. | ☐ P ☐ F |
| PM-24.6 | Quita Offline. | Se sincroniza solo; pendientes 0; las asistencias aparecen en el servidor. | ☐ P ☐ F |
| PM-24.7 | Fuerza reintentar el mismo lote (recarga a medio sincronizar). | Sin duplicados (idempotencia por `id_cliente`). | ☐ P ☐ F |
| PM-24.8 | Cierra sesión con pendientes. | Se borran precarga y credencial; la **cola se conserva** y solo la sincroniza la misma cuenta. | ☐ P ☐ F |
| PM-24.9 | Escanea sin haber hecho precarga y sin red. | Aviso de que falta la precarga. | ☐ P ☐ F |

## PM-25 · Revisión de conflictos

**Funciones:** F31 · **Requisitos:** RF30 · **Cuenta:** `staff@` y `organizador@eventia.test`  
**Preparación:** Generar un conflicto: sin red escanea a alguien que otra persona cancela o revoca, o repite un registro; luego sincroniza.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-25.1 | Tras sincronizar, entra como organizador a Conflictos. | Aparece el conflicto con quién, cuándo y por qué. | ☐ P ☐ F |
| PM-25.2 | «Aceptar». | Se crea la asistencia (excepcional si no tenía inscripción). | ☐ P ☐ F |
| PM-25.3 | Otro conflicto: «Rechazar» con nota. | Queda resuelto sin asistencia. | ☐ P ☐ F |
| PM-25.4 | Resuelve uno ya resuelto (dos pestañas). | «Este conflicto ya fue resuelto». | ☐ P ☐ F |

## PM-26 · Plantillas de gafete y constancia

**Funciones:** F32 · **Requisitos:** RF13 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Imágenes PNG/JPG (≤ 5 MB), una de más de 5 MB y un PDF.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-26.1 | Crea una plantilla de constancia con imagen de fondo. | Se guarda. | ☐ P ☐ F |
| PM-26.2 | Mueve los campos (nombre, evento, fecha, concepto, folio, QR) en el editor y guarda. | La vista previa conserva las posiciones. | ☐ P ☐ F |
| PM-26.3 | Sube una imagen de más de 5 MB y un PDF. | Se rechazan. | ☐ P ☐ F |
| PM-26.4 | Activa una plantilla y luego otra del mismo tipo. | Solo una queda activa. | ☐ P ☐ F |
| PM-26.5 | Desactiva la activa. | Se vuelve al diseño de Eventia. | ☐ P ☐ F |
| PM-26.6 | Intenta crear plantilla de gafete en una actividad. | El gafete solo existe en el evento raíz. | ☐ P ☐ F |

## PM-27 · Emitir constancias

**Funciones:** F33 · **Requisitos:** RF13 · **Cuenta:** `organizador@eventia.test`  
**Preparación:** Evento terminado o cerrado con asistentes (por ejemplo «Ciclo de Cine Mexicano»). Para PDF: `npm run functions:serve` en otra terminal.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-27.1 | Abre Emisión del evento terminado. | Lista de destinatarios con elegibilidad (asistió / porcentaje). | ☐ P ☐ F |
| PM-27.2 | Filtra «solo los que asistieron». | Muestra solo elegibles. | ☐ P ☐ F |
| PM-27.3 | Emite. | Cada persona recibe folio `EVT-AAAA-XXXXXX` y su PDF queda listo. | ☐ P ☐ F |
| PM-27.4 | Emite de nuevo a los mismos. | Idempotente: devuelve las existentes. | ☐ P ☐ F |
| PM-27.5 | Prueba en un evento en curso y en uno en borrador. | «Las constancias se emiten cuando el evento termina o se cierra». | ☐ P ☐ F |
| PM-27.6 | Prueba en un evento cancelado. | Evento no disponible. | ☐ P ☐ F |
| PM-27.7 | Emite constancias de responsable. | Solo a quienes son responsables de actividad. | ☐ P ☐ F |
| PM-27.8 | Con porcentaje mínimo 80 y un asistente de 1 de 5 sesiones. | No es elegible. | ☐ P ☐ F |
| PM-27.9 | El destinatario abre sus avisos. | Llegó «constancia emitida». | ☐ P ☐ F |

## PM-28 · Mis constancias

**Funciones:** F34 · **Requisitos:** RF25 · **Cuenta:** `participante@eventia.test` (con constancia emitida)  
**Preparación:** PM-27 hecho.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-28.1 | Abre Constancias. | Lista con folio, concepto y fecha. | ☐ P ☐ F |
| PM-28.2 | Descarga el PDF. | Se descarga (URL firmada); trae folio, nombre y evento. | ☐ P ☐ F |
| PM-28.3 | Otra cuenta intenta abrir el PDF por la URL. | No accede (privado). | ☐ P ☐ F |

## PM-29 · Verificar constancia por folio

**Funciones:** F35 · **Requisitos:** RF31 · **Cuenta:** Sin sesión  
**Preparación:** Un folio válido de PM-27.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-29.1 | Abre `/verificar` y escribe el folio (en minúsculas y con espacios). | «Válida» con nombre, evento, concepto y fecha. | ☐ P ☐ F |
| PM-29.2 | Revisa lo que se muestra. | No aparece correo ni teléfono. | ☐ P ☐ F |
| PM-29.3 | Escribe un folio inventado. | «No válida». | ☐ P ☐ F |
| PM-29.4 | Abre `/verificar/<folio>` desde el QR del PDF. | Muestra el resultado directamente. | ☐ P ☐ F |
| PM-29.5 | Más de 30 intentos en un minuto. | «Demasiados intentos». | ☐ P ☐ F |

## PM-30 · Reportes y CSV

**Funciones:** F36 · **Requisitos:** RF14 · **Cuenta:** `organizador@` y `responsable@eventia.test`  
**Preparación:** Actividad con inscritos y asistencias.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-30.1 | Abre Reportes. | Por actividad: inscritos, asistentes, por QR, manuales, excepcionales y porcentaje. | ☐ P ☐ F |
| PM-30.2 | Compara con la lista de inscritos y con asistencias registradas en PM-21 a PM-23. | Las cifras coinciden. | ☐ P ☐ F |
| PM-30.3 | Descarga el CSV. | Trae las cifras y la lista nominal (una línea por sesión si hay sesiones). | ☐ P ☐ F |
| PM-30.4 | El responsable abre Reportes. | Solo su actividad. | ☐ P ☐ F |
| PM-30.5 | Con sesiones: una persona asiste a 2 sesiones. | Cuenta una sola persona en «asistentes». | ☐ P ☐ F |

## PM-31 · Notificaciones

**Funciones:** F37 · **Requisitos:** RF15 · **Cuenta:** `participante@eventia.test`  
**Preparación:** Avisos pendientes.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-31.1 | Observa la barra de navegación. | Contador de avisos sin leer. | ☐ P ☐ F |
| PM-31.2 | Abre Notificaciones y marca una como leída. | El contador baja en 1. | ☐ P ☐ F |
| PM-31.3 | «Marcar todas como leídas». | Contador en 0. | ☐ P ☐ F |
| PM-31.4 | Dispara un aviso (inscribirte, cancelar, que cancelen un evento). | Aparece el aviso correspondiente. | ☐ P ☐ F |
| PM-31.5 | Comprueba que solo ves tus avisos. | No aparecen los de otras cuentas. | ☐ P ☐ F |
| PM-31.6 | Con `suspendido@`, marca un aviso. | «Tu cuenta está suspendida». | ☐ P ☐ F |

## PM-32 · Supervisión, suspender y reactivar

**Funciones:** F38, F39 · **Requisitos:** RF18, RF32 · **Cuenta:** `admin@eventia.test`  
**Preparación:** Organizaciones, eventos y usuarios de ejemplo.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-32.1 | Abre Supervisión: pestañas Organizaciones · Eventos · Usuarios. | Listas con buscador y «N resultados». | ☐ P ☐ F |
| PM-32.2 | Suspende un evento con motivo. | Desaparece del catálogo; no admite inscripciones ni escaneo; se avisa al equipo. | ☐ P ☐ F |
| PM-32.3 | Reactívalo. | Vuelve a la normalidad. | ☐ P ☐ F |
| PM-32.4 | Suspende una organización. | Sus eventos quedan como suspendidos (heredan). | ☐ P ☐ F |
| PM-32.5 | Suspende un usuario. | Esa persona ve «Cuenta suspendida» y no puede operar. | ☐ P ☐ F |
| PM-32.6 | Intenta suspender sin motivo. | «Escribe el motivo». | ☐ P ☐ F |
| PM-32.7 | Intenta suspenderte a ti mismo. | Sin permiso. | ☐ P ☐ F |
| PM-32.8 | Suspender algo ya suspendido. | No cambia nada ni duplica la bitácora. | ☐ P ☐ F |
| PM-32.9 | Un no administrador abre `/admin/supervision`. | No autorizado. | ☐ P ☐ F |

## PM-33 · Bitácora de auditoría

**Funciones:** F40 · **Requisitos:** RF33 · **Cuenta:** `admin@` y `organizador@eventia.test`  
**Preparación:** Haber hecho acciones de PM-06, PM-10, PM-19 y PM-32.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-33.1 | El administrador abre `/admin/bitacora`. | Ve todas las acciones con fecha, quién, evento y detalle. | ☐ P ☐ F |
| PM-33.2 | Filtra por acción y por rango de fechas. | El filtro funciona. | ☐ P ☐ F |
| PM-33.3 | El organizador abre la bitácora de su evento. | Solo ve su evento y sus actividades. | ☐ P ☐ F |
| PM-33.4 | El organizador intenta ver la de otro evento. | Sin permiso. | ☐ P ☐ F |
| PM-33.5 | Busca cómo editar o borrar una entrada. | No existe; la tabla es inmutable (también por SQL). | ☐ P ☐ F |

## PM-34 · Paletas de color

**Funciones:** F41 · **Requisitos:** D71 · **Cuenta:** Cualquiera  
**Preparación:** Catálogo o Perfil.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-34.1 | Cambia por las 11 paletas con el selector. | Cambian fondo, acento y cartulinas del boleto al instante. | ☐ P ☐ F |
| PM-34.2 | Recarga la página. | Se conserva la paleta elegida. | ☐ P ☐ F |
| PM-34.3 | Revisa las paletas oscuras (Negro y oro, Medianoche). | Todo el texto es legible. | ☐ P ☐ F |
| PM-34.4 | Compara paletas de talón y de código de barras. | El boleto cambia de forma. | ☐ P ☐ F |
| PM-34.5 | Bloquea el almacenamiento del navegador (ventana privada estricta). | La app sigue funcionando con la paleta predeterminada. | ☐ P ☐ F |
| PM-34.6 | Activa «reducir movimiento» en el sistema. | Las animaciones se omiten. | ☐ P ☐ F |

## PM-35 · Instalar la PWA y usar sin red

**Funciones:** F42 · **Requisitos:** RNF04, RNF05, RNF11 · **Cuenta:** Chrome o Edge con HTTPS o `localhost`  
**Preparación:** App servida con `npm run build` + `npm --prefix frontend run preview` (el Service Worker no corre en `dev`).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-35.1 | Usa «Instalar Eventia» del navegador. | Se instala con el nombre y logo de Eventia. | ☐ P ☐ F |
| PM-35.2 | Con la app abierta apaga la red y recarga. | La app abre desde el caché. | ☐ P ☐ F |
| PM-35.3 | Sin red entra a una pantalla que necesita servidor (inscribirse). | «No hay conexión. Revisa tu internet e inténtalo de nuevo.». | ☐ P ☐ F |
| PM-35.4 | Publica una versión nueva y vuelve a abrir con red. | Se actualiza sola. | ☐ P ☐ F |
| PM-35.5 | Lighthouse móvil sobre el catálogo. | Interactivo en menos de 4 s en 4G simulado; accesibilidad alta. | ☐ P ☐ F |

## PM-36 · Privacidad, errores y páginas de error

**Funciones:** F43, F44 · **Requisitos:** RNF09, RNF21 · **Cuenta:** Cualquiera  
**Preparación:** —

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-36.1 | Abre `/privacidad` sin sesión. | Texto con cinco secciones; enlace de regreso. | ☐ P ☐ F |
| PM-36.2 | Abre una ruta que no existe. | Página «Página no encontrada» con botones «Recargar» e «Ir al catálogo». | ☐ P ☐ F |
| PM-36.3 | Provoca un error en la app (por ejemplo corta Supabase y navega). | Se muestra «Algo salió mal» sin datos técnicos. | ☐ P ☐ F |
| PM-36.4 | Con sesión y red, revisa la tabla `errores_cliente` (Studio, `http://127.0.0.1:54323`). | Hay una fila con ruta normalizada, versión y navegador; sin correos, teléfonos ni identificadores. | ☐ P ☐ F |

## PM-37 · Seguridad por rol y por API

**Funciones:** Todas · **Requisitos:** RNF01, RNF02, RNF06, RNF09 · **Cuenta:** Todas  
**Preparación:** Llave `anon` (de `npx supabase status`).

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-37.1 | Con `curl` y solo la llave `anon`, pide `GET /rest/v1/inscripciones`. | Sin datos (RLS). | ☐ P ☐ F |
| PM-37.2 | Con el JWT de un participante, intenta `POST /rest/v1/asistencias` o `/inscripciones`. | Denegado: solo por RPC. | ☐ P ☐ F |
| PM-37.3 | Con el JWT de un participante, llama `rpc/resolver_solicitud`. | Sin permiso. | ☐ P ☐ F |
| PM-37.4 | Con un participante, `select` a `perfiles` de otra persona. | Solo ve el propio. | ☐ P ☐ F |
| PM-37.5 | Con el JWT, intenta leer `credenciales.codigo` de otra persona. | No se puede. | ☐ P ☐ F |
| PM-37.6 | Revisa el JavaScript publicado y `.env.local`. | Solo llave publicable; ninguna `service_role`. | ☐ P ☐ F |
| PM-37.7 | Recorre las rutas de cada rol entrando con otro rol. | Cada pantalla niega lo que no corresponde **y** la base lo rechaza. | ☐ P ☐ F |

## PM-38 · Responsivo y accesibilidad

**Funciones:** Todas · **Requisitos:** RNF05, RNF10 · **Cuenta:** Cualquiera  
**Preparación:** DevTools con 390 px y 1280 px; lector de pantalla opcional.

| Caso | Pasos | Resultado esperado | Resultado |
|---|---|---|---|
| PM-38.1 | Recorre catálogo, detalle, gafete y escáner a 390 px. | Sin desbordes; objetivos táctiles ≥ 44 px. | ☐ P ☐ F |
| PM-38.2 | Navega solo con teclado (Tab, Enter, Esc). | Foco visible y orden lógico; los modales se cierran con Esc. | ☐ P ☐ F |
| PM-38.3 | Revisa los estados del escáner. | Siempre color + ícono + texto, no solo color. | ☐ P ☐ F |
| PM-38.4 | Ejecuta axe o Lighthouse de accesibilidad. | Sin errores críticos. | ☐ P ☐ F |
| PM-38.5 | Aumenta el tamaño de letra del navegador al 200 %. | El contenido sigue legible y utilizable. | ☐ P ☐ F |

