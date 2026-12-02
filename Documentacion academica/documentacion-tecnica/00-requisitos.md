# 00 · Requisitos (RF y RNF)

Catálogo de requisitos para implementar. **Fuente:** `fuentes/Eventia_especificación_de_requisitos_del_sistema.pdf` v2.1 (noviembre de 2026), adoptada como fuente de verdad de los requisitos (decisión D31). Donde una decisión de `07-decisiones.md` ajusta el texto de la especificación, se indica con **Ajuste Dxx**; esos ajustes deben llevarse también a la próxima versión del PDF.

Formato de ID: `RF01`, `RNF01` (sin guion). Los números no cambian nunca. Están agrupados por módulo, por eso no son consecutivos.

Prioridad: **A** alta · **M** media · **B** baja. El plan de construcción (`13`) hace primero los de prioridad alta.

## Alcance
Eventia es una PWA para gestionar eventos de cualquier tipo: autorización, publicación, inscripción con aforo, credencial QR personal, asistencia con o sin conexión, gafetes y constancias, reportes, notificaciones, supervisión y auditoría.

**Fuera de alcance v1 (D30):** pagos y cobro de boletos; correo y notificaciones push (salvo los correos de Supabase Auth para recuperar contraseña y verificar cambio de correo); apps nativas; transmisión en línea; registro de salida; lista de espera; jerarquías de más de un nivel.

## Roles
| Rol | Alcance | Cómo se obtiene | Abreviatura en `02` |
|---|---|---|---|
| Público | Sin sesión | — | ANON |
| Usuario / participante | Plataforma | Al crear su cuenta | PART |
| Organizador principal | Evento | Al aprobarse su solicitud | ORG |
| Responsable de actividad | Actividad | Designación (RF21) o código de invitación (RF06) | RESP |
| Personal de apoyo | Evento | Código de invitación | STAFF |
| Administrador general | Plataforma | Asignación interna | ADM |
| Sistema | Interno | — | — |

Los roles de evento no son globales y se combinan: una persona puede ser participante en un evento y organizadora en otro.

## Requisitos funcionales

### Cuentas y perfil
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF01 | A | Crear cuenta e iniciar sesión | Nombre, correo único, teléfono opcional, contraseña. Al registrarse se crean perfil y credencial QR. Tras iniciar sesión se regresa a la acción que la pidió. | RN-40, RN-92 |
| RF16 | M | Recuperar contraseña | «Olvidé mi contraseña» con Supabase Auth. | — |
| RF20 | M | Gestión del perfil | Editar nombre, teléfono y foto; cerrar sesión. Cambio de correo con verificación de Auth. | RN-92 |

### Catálogo público
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF19 | A | Catálogo público | Sin sesión: buscador, filtros por tipo y fecha, detalle con actividades, horarios y cupos. Muestra publicados y cerrados (etiqueta «Inscripciones cerradas») hasta su fin. Sin borradores, cancelados ni suspendidos. **Ajuste D17:** los cancelados los ve el inscrito solo en «Mis inscripciones». | RN-05 |

### Autorización de eventos
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF02 | A | Solicitar autorización | Cualquier usuario con sesión: organización, nombre, tipo, descripción, justificación, fechas estimadas (fin ≥ inicio). Queda `pendiente`. | RN-13, RN-14 |
| RF24 | M | Registrar organización | Alta de organización (nombre, tipo, contacto, sitio web) desde la solicitud. | RN-13 |
| RF26 | M | Seguimiento y reenvío | «Mis solicitudes» con estado; si fue rechazada, ver observaciones, corregir y reenviar la misma solicitud con historial. | RN-10, RN-15 |
| RF03 | A | Aprobar o rechazar | Bandeja con detalle. Aprobar crea el evento en borrador y hace al solicitante organizador principal. Rechazo con observaciones obligatorias. Si ya la resolvió otra persona, se avisa. | RN-10…12 |

### Eventos y actividades
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF04 | A | Gestionar eventos y actividades | Nombre, tipo, descripción, sede, fechas, aforo, portada. Aforo de actividad ≤ aforo del evento. Estados: borrador, publicado, cerrado, cancelado. Un cerrado puede reabrirse. Cancelar notifica a inscritos. | RN-03…07, RN-16, RN-17 |
| RF05 | A | Autónomos y agrupadores | Autónomo (sin hijas) o agrupador con actividades (un nivel). **Ajuste D18:** la «actividad implícita» del autónomo es el propio evento. | RN-01, RN-02 |
| RF27 | A | Configuración de operación | Por evento: entrada excepcional sí/no y porcentaje mínimo de asistencia para constancia (80 % por defecto). En autónomos, asistió sí/no. | RN-54, RN-62 |

### Equipo del evento
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF06 | M | Códigos de invitación | Rol (apoyo o responsable de una actividad concreta), límite de usos, vencimiento. Revocar no quita accesos ya canjeados; se audita. | RN-20…23, RN-25 |
| RF21 | M | Asignar responsable | Designar a un usuario existente como responsable de una actividad. | RN-26 |
| RF17 | M | Retirar colaborador | Eliminar la membresía; pierde acceso de inmediato; sus asistencias registradas se conservan; offline, al sincronizar. | RN-27 |

### Inscripciones
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF07 | A | Inscripción y cancelación | Inscribirse, ver inscripciones y calendario, cancelar, reinscribirse si hay cupo. Sin duplicados. | RN-30, RN-31, RN-36 |
| RF08 | A | Control de aforo | Rechazo al llenarse; cancelar libera; concurrencia: solo una gana el último cupo. | RN-32…35 |

### Credencial QR
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF09 | A | Credencial con QR | Un QR personal, único y reutilizable; identifica a la persona, no a la inscripción. | RN-40, RN-41, RN-43 |
| RF28 | M | Revocar y regenerar QR | El participante regenera; el administrador revoca. El anterior queda inválido; se audita. | RN-42, RN-44 |

### Acceso y asistencia
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF23 | A | Precarga para modo sin conexión | Descargar inscripciones y credenciales antes del evento; mostrar fecha de la última precarga; aviso si no hay datos ni conexión. | `06` |
| RF10 | A | Escaneo y registro | Elegir evento y actividad, escanear; resultados: registrado, sin inscripción, QR inválido o revocado, ya registrado (con hora). Una asistencia por persona y actividad. | RN-50…53, RN-57 |
| RF29 | M | Registro manual de respaldo | Sin cámara: buscar por nombre o correo y registrar; queda marcada `manual` con quién la registró. | RN-58 |
| RF11 | M | Entrada excepcional | Solo si el evento la habilita y hay capacidad. Sin conexión no hay cuotas por dispositivo: se registran y se revisan después. Motivo obligatorio. | RN-54…56 |
| RF12 | A | Asistencias sin conexión | Guardar con `id_cliente`, sincronizar sin duplicados, reintentar sin pérdidas, mostrar pendientes y resumen. | RN-57, `06` |
| RF30 | M | Revisión de conflictos | Lo no aceptable al sincronizar queda en revisión; el organizador acepta o rechaza; se audita. Con dos dispositivos se conserva la primera que llegó al servidor. | RN-59, `06` |

### Gafetes y constancias
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF13 | M | Gafetes y constancias en PDF | Plantillas; emisión de constancias de participante o responsable con folio único; elegibilidad por porcentaje (RF27) o designación; reintento solo de fallidos; se audita y notifica. | RN-60…64 |
| RF25 | M | Descargar gafete y constancias | Gafete PDF desde la inscripción (respaldo offline del QR). Constancias propias con folio y fecha. | RN-64, RN-90 |
| RF31 | B | Verificación de constancias | Por folio: válida o no, con nombre, evento y fecha. **Ajuste D23:** consulta pública, sin sesión. | RN-65 |

### Reportes
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF22 | M | Lista de inscritos | Por evento o actividad, buscador por nombre o correo, estado, total, cupos libres. RESP solo su actividad. | RN-90 |
| RF14 | M | Reportes | Inscritos, asistentes, % por evento y actividad; tabla y CSV; distingue normales, excepcionales y manuales. | RN-80…82 |

### Notificaciones
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF15 | M | Notificaciones | En la app, leída/no leída: solicitud resuelta, inscripción confirmada o cancelada, evento cancelado o modificado, constancia disponible, asistencias en revisión. | RN-70…72 |

### Administración y auditoría
| ID | P | Requisito | Resumen | Reglas |
|---|---|---|---|---|
| RF18 | B | Supervisión | Listas de organizaciones, eventos y usuarios con buscador y estado. | RN-91 |
| RF32 | B | Suspender y reactivar | Organizaciones, eventos y usuarios, con motivo, sin borrar datos. Evento suspendido sale del catálogo y no admite inscripciones. | RN-93…95 |
| RF33 | M | Bitácora de auditoría | ADM consulta todo; ORG, solo sus eventos. | RN-100…102 |

## Requisitos no funcionales
| ID | Categoría | Requisito | Cómo se cumple |
|---|---|---|---|
| RNF01 | Seguridad | Acceso por rol y evento | Supabase Auth + RLS (`02`, `11` §7) |
| RNF02 | Seguridad | QR seguro | Código aleatorio revocable, sin datos personales, HTTPS (RN-41…44) |
| RNF03 | Rendimiento | Validación rápida | < 3 s p95 en línea; < 1 s con precarga |
| RNF04 | Offline | Escaneo sin conexión | `06` |
| RNF05 | Usabilidad | Interfaz adaptable | Español, móvil y escritorio, PWA. **Ajuste D26:** fechas en `America/Merida` |
| RNF06 | Integridad | Sin duplicados ni datos inválidos | UNIQUE, CHECK, FK (`11`) |
| RNF07 | Compatibilidad | Navegadores | Chrome, Edge, Firefox, Safari recientes |
| RNF08 | Mantenibilidad | Código ordenado | TypeScript modular, pruebas de reglas críticas (`10`) |
| RNF09 | Privacidad | Datos mínimos | RN-90…92; aviso de privacidad (D12) |
| RNF10 | Accesibilidad | Resultado no solo por color | Ícono + texto + color, vibración opcional; WCAG 2.1 AA (`14`) |
| RNF11 | Offline | QR del gafete offline | Credencial en IndexedDB (`06`) |
| RNF12 | Escalabilidad | Picos de uso | Meta: 500 inscripciones/min y 50 dispositivos sincronizando; se ajusta con pruebas de carga |
| RNF13 | Disponibilidad | Servicio y respaldos | Según plan de Supabase (D14); respaldos diarios |
| RNF14 | Auditoría | Acciones sensibles | Tabla `auditoria` (RN-100…102) |
| RNF15 | Seguridad | Protección contra abuso | Límites de Auth para inicio de sesión; límite por escáner en validación de QR (RN-103) |
| RNF16 | Seguridad | Datos locales mínimos | Precarga mínima; se borra al cerrar sesión, al perder el rol o al vencer el evento (`06`) |
| RNF17 | Offline | Persistencia de la cola | IndexedDB sobrevive al cierre (`06`) |
| RNF18 | Rendimiento | Carga ágil | Pantalla principal utilizable < 4 s en 4G |
| RNF19 | Integridad | Idempotencia y concurrencia | `id_cliente` único (RN-57) y bloqueo en inscripción (RN-35) |
| RNF20 | Usabilidad | Estado visible | Indicador de conexión, pendientes, última precarga y sincronización (`06`) |
| RNF21 | Observabilidad | Registro de errores | Errores de app y sincronización registrados (`10`) |

## Reglas transversales de la especificación
- Un solo QR activo por persona; regenerarlo invalida el anterior (RN-42).
- Una inscripción activa y una asistencia por persona y actividad (RN-30, RN-50).
- Los roles de evento solo aplican en su evento o actividad; varios roles combinan permisos (RN-20, RN-24).
- Nadie aprueba su propia solicitud (RN-11).
- Los folios de constancia son únicos y no se reutilizan (RN-61).
