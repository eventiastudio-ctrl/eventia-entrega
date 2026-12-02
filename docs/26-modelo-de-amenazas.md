# 26 · Modelo de amenazas

Análisis de seguridad de Eventia con el método **STRIDE** (suplantación, manipulación, repudio, divulgación, denegación de servicio, elevación de privilegios). Solo describe controles que **existen** (`17` §8, `02`, `11` §7, reglas `RN-xx`) y deja explícito el **riesgo residual**. Complementa `02-matriz-permisos.md` (quién puede qué) y `17` §8 (capas).

## 1. Qué se protege (activos)
| Activo | Por qué importa | Dónde está |
|---|---|---|
| Cuentas y contraseñas | Acceso a todo lo demás | Supabase Auth |
| Credencial QR (`credenciales.codigo`) | Quien la tenga puede entrar como esa persona | BD |
| Datos personales (nombre, correo, teléfono, foto) | Privacidad (RNF09) | `perfiles`, Storage `avatares` |
| Integridad del aforo y de la asistencia | Cupos justos, constancias válidas | `inscripciones`, `asistencias` |
| Constancias y folios | Validez académica | `constancias`, Storage |
| Bitácora de auditoría | Rendición de cuentas | `auditoria` |
| Llaves (`service_role`, JWT secret) | Saltan toda la seguridad | Solo Supabase |
| Disponibilidad el día del evento | Operación en la puerta | Netlify, Supabase, red del lugar |

## 2. Actores y fronteras
| Actor | Confianza | Qué puede tocar |
|---|---|---|
| Visitante (ANON) | Nula | Catálogo, verificar folio, registro/login |
| Participante | Baja | Lo propio (RLS por persona) |
| Personal de apoyo / responsable | Media, **acotada a su evento** | Escanear y registrar asistencia de su evento |
| Organizador | Media, **acotada a su evento** | Gestión de su evento y equipo |
| Administrador de Eventia | Alta | Plataforma completa; sus acciones se auditan |
| Atacante externo | Ninguna | Internet: sitio, API pública, correo |
| Dispositivo del usuario | **No confiable** | Todo lo que el cliente decide se vuelve a validar en la base |

**Fronteras de confianza:** navegador ↔ Supabase (todo llega con JWT; el servidor no cree nada del cliente), Supabase ↔ Edge Function (usa el JWT de quien invoca), y el dispositivo del personal con su cola local (el servidor decide al sincronizar, `06`).

## 3. Amenazas y controles (STRIDE)
| # | Cat. | Amenaza | Control existente | Riesgo residual |
|---|---|---|---|---|
| T1 | S | Suplantar a otra persona iniciando sesión (contraseña débil o robada) | Contraseña 8+ con letras y números (D41); límites de intentos de Auth; mensaje genérico en el login | Bajo-medio: sin segundo factor (fuera de alcance v1); depende de buenas contraseñas |
| T2 | S | Enumerar cuentas con «Recuperar contraseña» | Respuesta idéntica exista o no la cuenta (RN-108) | Bajo |
| T3 | S | Usar el QR de otra persona (captura o foto) | QR aleatorio y revocable (RN-41…44); la persona puede regenerarlo al instante; el personal ve nombre al escanear | Medio: quien tenga una captura entra hasta que se regenere. Mitigación operativa: el personal compara nombre con identificación |
| T4 | S | El personal se registra a sí mismo o a un cómplice sin control | Sin autorregistro (RN-51a, D72); entrada excepcional exige motivo (RN-55) y queda auditada y marcada en reportes | Bajo-medio: un cómplice del personal puede registrar a otra persona con motivo falso; se detecta en reportes y bitácora |
| T5 | T | Modificar datos de otros saltándose la interfaz (llamar la API directo) | RLS en todas las tablas; privilegios por columna; escrituras de negocio solo por RPC `SECURITY DEFINER` que validan `auth.uid()`, rol y estado | Bajo; probado por rol con pgTAP (672 pruebas) |
| T6 | T | Cambiar el propio rol a administrador | Sin privilegio de `UPDATE` sobre `rol_plataforma`; prueba A3 | Bajo |
| T7 | T | Alterar el aforo con inscripciones simultáneas | Bloqueo transaccional raíz → actividad (RN-35); prueba de carga C1/C2: aforo exacto | Bajo |
| T8 | T | Duplicar o falsificar asistencias al sincronizar sin red | `id_cliente` único e idempotente (RN-57); el servidor decide; lo dudoso va a conflictos (RN-59) | Bajo-medio: un dispositivo manipulado puede mandar escaneos falsos de personas inscritas; el servidor revalida inscripción, horario y capacidad |
| T9 | T | Manipular el reloj del dispositivo para escanear fuera de horario | La ventana (RN-53) la valida el servidor con su hora; en cola se compara contra `escaneado_en` y la ventana del evento | Bajo-medio: sin red la hora local define `escaneado_en`; el servidor lo marca/rechaza si cae fuera de la ventana |
| T10 | R | «Yo no hice eso» (organizador, administrador, personal) | Bitácora inmutable en la misma transacción (RN-100…102); `registrado_por` en cada asistencia; trigger `proteger_auditoria` | Bajo: el administrador de la base (dueño de Supabase) podría alterar con acceso directo; por eso §6 pide pocos propietarios |
| T11 | I | Ver datos personales de otras personas | RLS por persona; listas de inscritos solo con nombre, correo y estado, sin teléfono (RN-90); búsqueda por nombre devuelve correo **enmascarado** (D78) | Bajo-medio: el personal ve nombre y correo de los inscritos de su evento (necesidad operativa) |
| T12 | I | Averiguar folios o datos de constancias | Folio de 32^6 combinaciones por año; la verificación solo muestra datos mínimos (RN-65); 30 consultas/min por dirección | Bajo |
| T13 | I | Leer PDF o fotos de otros | Buckets privados con políticas por ruta; URL firmadas de corta duración | Bajo; `portadas` es público a propósito (imagen del evento) |
| T14 | I | Fuga de llave `service_role` en el cliente | Nunca en el cliente (regla 7); solo la llave publicable en el front; prueba de contrato | Bajo; ver §6 sobre rotación |
| T15 | I | Datos en un celular perdido | Se borran al cerrar sesión (salvo la cola pendiente, que no tiene datos personales más allá de nombre y se envía en cuanto hay red); precarga con expiración | Medio-bajo: un dispositivo desbloqueado expone la sesión abierta |
| T16 | D | Inundar `registrar_asistencia` | 60 llamadas/min por escáner (RN-103) | Bajo |
| T17 | D | Inundar `verificar_folio` o correo de recuperación | 30/min por dirección; límites de Auth; SMTP propio | Bajo-medio: límites del plan gratuito de Supabase |
| T18 | D | Caída de red o de Supabase el día del evento | Modo sin conexión: gafete en caché, precarga, cola y registro manual (RNF04) | Medio: sin precarga previa y sin red no se puede escanear con validación |
| T19 | D | Registro masivo de cuentas falsas | Límites de registro de Auth | Medio: sin captcha en v1 |
| T20 | E | Participante accede a pantallas de organizador o administrador | Doble comprobación: la pantalla oculta y la base rechaza (RLS + RPC) | Bajo |
| T21 | E | Un responsable/personal actúa fuera de su actividad | Funciones `es_miembro`, `puede_gestionar_evento`; RLS 🎯 por evento (`02`) | Bajo |
| T22 | E | Cuenta suspendida sigue operando | `exigir_usuario_activo` en cada RPC (RN-95) | Bajo |
| T23 | E / T | Inyección SQL | Parámetros tipados en RPC (sin SQL dinámico con entrada del usuario); PostgREST | Bajo |
| T24 | T | XSS: texto de evento o perfil que ejecuta script | React escapa por defecto; sin `dangerouslySetInnerHTML` con datos del usuario; CSP en modo «solo informar» (`19` §3) | Bajo-medio: la CSP aún no bloquea; pendiente activarla tras revisar violaciones |
| T25 | T | Clickjacking | `frame-ancestors 'none'` | Bajo |
| T26 | T | Cadena de suministro (dependencias comprometidas) | `package-lock.json`; `npm audit` (0 en producción al 2026-11-28) | Medio: es un riesgo permanente de cualquier proyecto con npm |

## 4. Abusos del negocio (no técnicos)
| Abuso | Control |
|---|---|
| Organizador publica un evento falso o indebido | Todo evento nace de una solicitud que aprueba un administrador (RN-08, RN-10); el administrador puede suspender (RN-93) |
| Acaparar cupos | Una inscripción por persona y actividad; sin traslapes (D53); cancelar libera |
| Inflar asistencias para obtener constancias | Constancia solo con asistencia registrada y % mínimo (RN-62); excepcionales visibles en reportes |
| Emitir constancias a quien no corresponde | Solo el organizador, solo eventos terminados o cerrados (RN-62a); folio único; auditoría |

## 5. Riesgo residual priorizado
1. **QR copiado (T3):** aceptado en v1 por usabilidad; compensar con verificación visual de nombre en la puerta.
2. **CSP sin bloquear (T24):** activar la política completa tras el primer despliegue (`19` §3). *Acción pendiente.*
3. **Sin segundo factor (T1) ni captcha (T19):** fuera de alcance v1; reconsiderar si hay abuso.
4. **Dispositivo del personal manipulado (T8, T9):** el servidor revalida todo; el riesgo es un escaneo «verdadero» hecho por alguien malicioso, que queda auditado con su nombre.
5. **Propietarios de Supabase (T10):** mantener 2 personas, accesos revisados (`25` §2).

## 6. Respuesta ante incidentes
Ver `25-operacion.md` §6 y §7 (rotar llaves, suspender, revisar bitácora y logs). Orden: **contener** (suspender cuenta/evento, rotar llave) → **investigar** (bitácora, `errores_cliente`, logs de Supabase) → **corregir** (migración o cambio de código) → **avisar** a las personas afectadas → **documentar** en `12-bitacora.md`.

## 7. Cómo se verifica
- RLS y privilegios por rol: pgTAP `003`, `020`, y las pruebas de cada migración (`08` §Seguridad/RLS).
- Pruebas manuales: `23-pruebas-manuales.md` PM-37 (seguridad por rol y por API).
- Concurrencia y sincronización: `scripts/carga-rnf12.mjs` (C1–C3).
- Revisar este modelo al agregar una función con datos de otras personas, un permiso nuevo o una integración externa.
