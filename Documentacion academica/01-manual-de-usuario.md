# 01 · Manual de usuario de Eventia

Eventia es una aplicación web instalable (PWA) para publicar eventos, inscribirse, mostrar una credencial QR en la puerta, registrar asistencia (también sin conexión), emitir constancias y consultar reportes. Está pensada para usarse desde el teléfono.

> **Tres cosas que no son lo mismo.** **Inscripción** = reservar un lugar. **Credencial (QR)** = tu código personal, sirve para todas tus inscripciones. **Asistencia** = que alguien del personal registró tu entrada en la puerta. La constancia depende de la asistencia, no solo de la inscripción.

## 1. Requisitos e instalación

| Qué | Detalle |
|---|---|
| Para **usar** la app publicada | Un navegador reciente (Chrome, Edge, Safari o Firefox) y conexión a internet. En el teléfono, permiso de cámara solo si vas a escanear. |
| Para **correrla localmente** | Node.js 22.12 o más, Docker Desktop (en Windows, con WSL 2) y, opcional, Git. Guía paso a paso: `documentacion-tecnica/15-ejecutar-en-windows.md` (incluye el script `scripts\preparar-windows.cmd`). |
| Pasos locales (resumen) | `npm install` → `npx supabase start` → `npm run db:reset` (carga los datos de ejemplo) → `npm run dev` → abrir `http://localhost:5173`. |
| Desde el teléfono en la misma red | Abre `http://<IP de la computadora>:5173` (el registro manual sin conexión funciona también por IP). La cámara requiere HTTPS o `localhost`. |
| **Acceso público** | La URL que publique el equipo en Netlify (HTTPS). Se anotará aquí al desplegar: `https://________________` |
| Instalar como app | En el menú del navegador: «Instalar Eventia» o «Añadir a la pantalla de inicio». |

## 2. Cuentas de demostración

Todas usan la contraseña `Eventia123!` (solo para la base local de ejemplo; **no hay credenciales de producción en este documento**).

| Rol | Correo | Qué puede hacer |
|---|---|---|
| Participante | `participante@eventia.test` | Buscar eventos, inscribirse, ver su gafete y constancias |
| Organizador principal | `organizador@eventia.test` | Administrar el evento «Semana Cultural», actividades, sesiones, colaboradores, constancias y reportes |
| Responsable de actividad | `responsable@eventia.test` | Ver inscritos y reportes de su actividad; editar su descripción |
| Personal de apoyo | `staff@eventia.test` | Escanear y registrar asistencia |
| Administrador general | `admin@eventia.test` | Aprobar solicitudes, supervisar, suspender y ver la bitácora |

![Inicio de sesión](capturas/01-inicio-de-sesion.png)

**Mensajes comunes al entrar.** «Credenciales incorrectas» → revisa correo y contraseña. «Cuenta suspendida» → contacta al administrador. ¿Olvidaste la contraseña? Usa «¿Olvidaste tu contraseña?» y sigue el correo que recibes.

---

## 3. Participante

### 3.1 Buscar un evento y consultar fechas
1. En **Eventos** (inicio) escribe en el buscador (nombre, lugar u organización; no importan mayúsculas ni acentos).
2. Filtra por **tipo** y por **fecha** (hoy, próximos 7 o 30 días). Los filtros se combinan.
3. Toca un evento para ver descripción, **cuándo** (día y hora de inicio y fin), dónde, aforo y sus actividades. Si el evento dura varios días y tiene **sesiones**, verás cada día con su horario y las horas totales.

![Catálogo](capturas/02-catalogo.png)
![Detalle de un evento](capturas/03-detalle-evento.png)

### 3.2 Inscribirse
1. Abre el evento o la actividad y toca **Inscribirme** (necesitas sesión iniciada).
2. En una feria o congreso te inscribes **por actividad**; el evento general no tiene botón.
3. Verás tu inscripción en **Inscripciones** y recibirás una notificación.

Reglas que debes saber: la inscripción **cierra cuando empieza la actividad** (si el evento general ya empezó, las actividades que aún no empiezan siguen abiertas); no puedes inscribirte a dos actividades que se traslapan; hay aforo por actividad y general.

![Mis inscripciones](capturas/04-mis-inscripciones.png)

### 3.3 Cancelar
En **Inscripciones**, toca **Cancelar** en la actividad. Solo se puede **antes de que empiece** y si todavía no registraron tu asistencia. Después puedes volver a inscribirte si hay cupo.

### 3.4 Credencial QR (gafete)
En **Gafete** está tu QR: es personal, sirve para todas tus inscripciones y funciona **sin conexión**. Muéstralo en la puerta con el brillo alto. «Generar código nuevo» revoca el anterior (úsalo si lo compartiste por error). Puedes **descargar el gafete en PDF**.

![Gafete con QR](capturas/05-gafete-qr.png)

### 3.5 Constancias
En **Constancias** aparecen las que el organizador emitió. Se otorgan si asististe según la regla del evento: en un evento de un día, haber asistido; en uno con **sesiones** o en una feria, el **porcentaje mínimo** de sesiones o actividades atendidas (80 % por defecto). Descarga el PDF; cualquiera puede comprobarla con su folio en **Verificar constancia**.

![Mis constancias](capturas/06-mis-constancias.png)

### 3.6 Calendario, perfil y notificaciones
- **Calendario:** tus inscripciones por día o semana.
- **Perfil:** nombre, teléfono, foto, cambio de contraseña y de correo (el correo nuevo se verifica por mensaje).
- **Notificaciones:** inscripción confirmada o cancelada, cambios de horario y cancelaciones de eventos.

![Calendario](capturas/07-calendario.png)
![Perfil](capturas/08-perfil.png)
![Notificaciones](capturas/09-notificaciones.png)

---

## 4. Organizador principal

### 4.1 Solicitar y administrar un evento
Un evento nuevo se **solicita** (Perfil → Solicitar evento); el administrador lo aprueba y aparece en **Mis eventos** en borrador. Desde ahí: **Editar**, **Actividades**, **Sesiones**, **Colaboradores**, **Inscritos**, **Control de acceso**, **Plantillas**, **Constancias**, **Reportes** y **Bitácora**. Para publicar, el evento necesita lugar y, si es agrupador, al menos una actividad.

![Mis eventos](capturas/10-mis-eventos.png)

### 4.2 Actividades
En un evento agrupador (feria, congreso), **Actividades** crea, edita, publica o cancela cada una; sus fechas deben quedar dentro del evento.

![Actividades](capturas/11-actividades.png)

### 4.3 Sesiones diarias (eventos de varios días)
Si una actividad o evento autónomo dura varios días y quieres **pasar lista cada día**: **Sesiones** → «Una sesión cada día con estas horas» (o «Agregar sesión» una por una) → **Guardar sesiones**. Cada sesión debe quedar dentro del evento y sin traslapes. Una inscripción cubre todas; la constancia usa el porcentaje de sesiones atendidas. No se puede quitar una sesión que ya tiene asistencias.

![Sesiones](capturas/12-sesiones.png)

### 4.4 Colaboradores
En **Colaboradores** generas **códigos de invitación** (para personal de apoyo o responsables) o asignas un responsable por correo. Un colaborador se une en **Tengo un código de colaborador** (Perfil).

### 4.5 Inscritos, plantillas y constancias
- **Inscritos:** lista con nombre, correo y estado.
- **Plantillas:** diseña el gafete y la constancia.
- **Constancias:** «Emitir» genera las constancias de quienes cumplen la regla. Disponible cuando el evento ya pudo empezar.

![Inscritos](capturas/13-inscritos.png)
![Plantillas](capturas/15-plantillas.png)

### 4.6 Reportes
**Reportes** muestra inscritos, asistentes, por QR/manuales/excepcionales y el porcentaje por actividad; **Descargar CSV** exporta las cifras y, por persona, la **lista nominal** (quién asistió, cuándo y cómo; una línea por sesión si hay sesiones).

![Reportes](capturas/14-reportes.png)

---

## 5. Responsable de actividad
Ve **Mis actividades asignadas**: **Inscritos**, **Control de acceso**, **Reportes** de su actividad y **Editar descripción** (el horario, el lugar y lo demás los cambia el organizador).

## 6. Personal de apoyo

### 6.1 Seleccionar la actividad y escanear
1. **Control de acceso** muestra las actividades de tus eventos con su estado (abierta, pronto, terminada). Con sesiones, la acción se abre **2 horas antes** de cada sesión y se cierra al terminar.
2. Toca **Escanear** en la actividad (hazlo **con conexión**: descarga la lista de inscritos para poder trabajar sin red).
3. Si el escáner está en registro manual, toca **Usar la cámara** y apunta al QR. Resultados: **verde** acceso registrado; **gris** «ya registrado» (con la hora); **amarillo** no está inscrito (puedes autorizar **Entrada excepcional** si el evento lo permite, con motivo); **rojo** credencial revocada, evento no activo o sin permiso.

![Control de acceso](capturas/16-control-de-acceso.png)

### 6.2 Registro manual
Si no se puede leer el QR: **Registro manual**, busca por nombre o correo entre los inscritos, toca **Registrar entrada** y confirma **Sí, registrar**. Para una entrada excepcional de alguien no inscrito (si el evento lo permite y hay conexión), toca **Registrar entrada excepcional**, busca a la persona por **nombre** (mínimo 3 letras), elígela, escribe el **motivo** (obligatorio) y confirma; también sirve el correo completo en «Registro manual». No puedes registrar tu propia asistencia.

### 6.3 Sin conexión
Sin red, el escáner sigue funcionando con la lista descargada: los registros quedan **pendientes** (contador «n pendientes») y se envían solos al volver la red. El servidor decide al final; los casos dudosos pasan a **Conflictos** para revisión del organizador.

![Cola sin conexión](capturas/17-cola-sin-conexion.png)

---

## 7. Administrador general
- **Solicitudes:** revisa y aprueba o rechaza (con motivo) las solicitudes de eventos y organizaciones.
- **Supervisión:** suspende o reactiva organizaciones o eventos (con motivo; se audita).
- **Bitácora:** historial de acciones relevantes de la plataforma.

![Solicitudes](capturas/18-solicitudes.png)
![Supervisión](capturas/19-supervision.png)
![Bitácora](capturas/20-bitacora.png)

---

## 8. Mensajes de error y soluciones

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| «Las inscripciones están cerradas.» | El evento no está publicado, ya empezó o ya terminó | Si ya empezó, pide al personal una entrada excepcional |
| «La actividad ya no tiene cupo.» / «El evento alcanzó su aforo general.» | Aforo lleno | Elige otra actividad o inténtalo si alguien cancela |
| «Ya estás inscrito.» | Tienes una inscripción vigente | Consúltala en Inscripciones |
| «Ya estás inscrito en otra actividad a esa hora.» | Traslape de horarios | Cancela una de las dos |
| «La actividad ya empezó: ya no puedes cancelar.» | La cancelación cierra al iniciar | Contacta al organizador |
| «No puedes cancelar: ya registraste asistencia.» | Ya pasaste por la puerta | — |
| «No tienes permiso para esta acción.» | Tu rol no permite esa acción | Entra con la cuenta correcta |
| «Este evento está suspendido.» | El administrador lo suspendió | Espera su reactivación |
| «Fuera de horario» (escáner) | La puerta abre 2 h antes del inicio (o de la sesión) y cierra al terminar | Vuelve en horario |
| «Credencial revocada» | El participante generó un código nuevo | Que abra su gafete actual |
| «No puedes registrarte tú» | Intentaste registrar tu propia asistencia | Pide a otro compañero del personal |
| «Sin conexión» (barra del escáner) | No hay red | Sigue escaneando; se sincroniza al volver |
| Cámara no disponible | Falta permiso o HTTPS | Da permiso a la cámara, usa HTTPS o el registro manual |

## 9. Soporte y datos
Eventia guarda solo lo necesario (nombre, correo, teléfono opcional y foto opcional); consulta el **Aviso de privacidad** en la app. Si algo falla, anota la pantalla, la hora y el mensaje y repórtalo al equipo.
