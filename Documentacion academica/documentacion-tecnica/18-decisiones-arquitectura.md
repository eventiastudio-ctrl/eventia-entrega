# 18 · Decisiones de arquitectura (ADR)

Las decisiones que dan forma a la arquitectura de Eventia, en formato ADR (*Architecture Decision Record*). Cada una dice el problema, lo que se eligió, lo que se descartó y lo que cuesta.

**Relación con `07-decisiones.md`:** `07` es el registro de **todas** las decisiones del proyecto (D1–D71), una línea cada una, incluidas las de producto y diseño. Este documento reúne las que tocan la arquitectura y explica su porqué; cita las D-xx en las que se apoya. Si una decisión cambia, se cambia primero en `07` (y en `01` si es regla) y después aquí.

**Estados:** ✅ vigente · 🔁 reemplazada · 🟡 parcial.

| ADR | Decisión | Estado | Se apoya en |
|---|---|---|---|
| [01](#adr-01--supabase-como-backend-sin-servidor-propio) | Supabase como backend, sin servidor propio | ✅ | Propuesta, D14 |
| [02](#adr-02--spa-react-como-pwa-instalable) | SPA React como PWA instalable | ✅ | RNF11, regla 8 |
| [03](#adr-03--las-reglas-de-negocio-viven-en-la-base) | Las reglas de negocio viven en la base | ✅ | Reglas 2 y 4, BD-12 |
| [04](#adr-04--aforo-con-bloqueo-transaccional) | Aforo con bloqueo transaccional | ✅ | RN-35, D1, D28, D53 |
| [05](#adr-05--inscripción-credencial-y-asistencia-separadas) | Inscripción, credencial y asistencia separadas | ✅ | Regla 1, D2 |
| [06](#adr-06--el-qr-lleva-solo-un-código-aleatorio-y-revocable) | El QR lleva solo un código aleatorio y revocable | ✅ | Regla 5, BD-10, D22 |
| [07](#adr-07--sin-conexión-cola-local-idempotente-y-el-servidor-decide) | Sin conexión: cola local idempotente; el servidor decide | ✅ | Regla 6, D20, D21, D56 |
| [08](#adr-08--pdf-gafete-en-el-cliente-constancias-en-una-edge-function) | PDF: gafete en el cliente, constancias en una Edge Function | ✅ | D3, D4, D23, D63 |
| [09](#adr-09--auditoría-inmutable-en-la-misma-transacción) | Auditoría inmutable en la misma transacción | ✅ | D25, RN-100…102 |
| [10](#adr-10--suspensión-como-columnas-heredadas) | Suspensión como columnas, heredada | ✅ | D24, D40, RN-93…95 |
| [11](#adr-11--jerarquía-de-un-nivel-con-roles-heredados-por-función) | Jerarquía de un nivel con roles heredados por función | ✅ | RN-01, RN-24, D6, D18 |
| [12](#adr-12--errores-de-negocio-como-códigos-estables) | Errores de negocio como códigos estables | ✅ | `05` |
| [13](#adr-13--fechas-en-utc-y-zona-fija-americamerida) | Fechas en UTC y zona fija `America/Merida` | ✅ | D26, regla 9 |
| [14](#adr-14--sin-realtime-datos-frescos-por-consulta) | Sin Realtime: datos frescos por consulta | ✅ | `03` §14 |
| [15](#adr-15--privilegios-mínimos-también-por-omisión) | Privilegios mínimos, también por omisión | ✅ | BD-12, auditoría A-01 |
| [16](#adr-16--netlify--github--supabase-en-la-nube) | Netlify + GitHub + Supabase en la nube | ✅ | D68, D69, D70 |
| [17](#adr-17--pantallas-perezosas-y-precache-del-service-worker) | Pantallas perezosas y precache del Service Worker | ✅ | RNF18 |
| [18](#adr-18--interfaz-por-tokens-con-contraste-probado) | Interfaz por tokens, con contraste probado | ✅ | D33 → D71 |
| [19](#adr-19--pruebas-en-la-capa-donde-vive-la-regla) | Pruebas en la capa donde vive la regla | ✅ | `08` |
| [20](#adr-20--documentación-de-la-base-generada) | Documentación de la base generada | ✅ | Auditoría A-04 |

---

## ADR-01 · Supabase como backend, sin servidor propio
**Contexto.** Proyecto académico con un equipo pequeño y un curso de duración fija. Hace falta autenticación, una base relacional con reglas fuertes (aforo, roles por evento), almacenamiento de archivos y generar PDF en el servidor. No hay presupuesto para operar servidores (D14: plan gratuito).

**Decisión.** Supabase (propuesta original): Auth para cuentas y JWT, PostgreSQL con RLS como única fuente de verdad, PostgREST para exponer tablas y funciones, Storage para archivos y una Edge Function solo donde hace falta una llave privilegiada (ADR-08). El cliente habla directo con Supabase.

**Alternativas.**
- Backend propio (Node o Django) con base aparte: más control, pero un servidor más que programar, asegurar y desplegar.
- Firebase: no es relacional, y el aforo con bloqueo (ADR-04) y las reglas entre tablas serían frágiles.

**Consecuencias.**
- ➕ Menos piezas. La seguridad está en un solo lugar, la base (ADR-03), y se prueba con pgTAP.
- ➕ Supabase local en Docker da el mismo entorno que producción (`10`, `15`).
- ➖ La lógica queda en PL/pgSQL, menos conocido que TypeScript para el equipo; lo compensan las pruebas (ADR-19) y `05`.
- ➖ Dependencia del proveedor y de los límites del plan gratuito (revisar antes de la demo, D14).

## ADR-02 · SPA React como PWA instalable
**Contexto.**
- La app la usan participantes en su celular y personal en la entrada de un evento, a veces sin señal.
- RNF11 pide que se pueda instalar.
- La regla 8 deja fuera la app nativa.

**Decisión.** Una SPA con React 19, TypeScript y Vite, y React Router para las rutas. TanStack Query maneja la caché de datos del servidor. `vite-plugin-pwa` (Workbox) genera el Service Worker y el manifiesto.

**Alternativas.**
- App nativa: fuera de alcance.
- Framework con renderizado en servidor (Next.js): necesita un servidor y no ayuda sin conexión.
- Páginas hechas en el servidor: no funcionan sin red.

**Consecuencias.**
- ➕ Un solo código para celular y escritorio, instalable, y funciona sin red (ADR-07).
- ➖ El primer arranque descarga la app; se mitiga con ADR-17.
- ➖ La cámara necesita HTTPS: el escáner solo corre en producción o en `localhost`.

## ADR-03 · Las reglas de negocio viven en la base
**Contexto.** Cualquiera con la llave anónima (pública por diseño) puede llamar a la API sin usar la interfaz. Las reglas de la interfaz no protegen nada.

**Decisión.**
- **RLS activa en todas las tablas** (18), denegar por omisión (regla 4).
- **Privilegios de tabla y de columna mínimos** (BD-12, ADR-15). Por ejemplo, se puede actualizar `eventos.nombre`, pero no `eventos.estado`.
- **Escrituras críticas solo por RPC `SECURITY DEFINER`** (regla 2): inscripción, asistencia, constancias, notificaciones, membresías y resolución de solicitudes.
- Cada RPC empieza con `exigir_usuario_activo()`, valida el rol y el estado, y fija `search_path = ''`.
- Lo simple (editar el perfil, un evento en borrador, plantillas) va directo a la tabla, protegido por RLS y privilegios de columna.

**Alternativas.**
- Validar en el cliente: inseguro.
- Todo por RPC, también las lecturas: más código sin ganar seguridad, porque RLS ya filtra las lecturas.

**Consecuencias.**
- ➕ Una sola fuente de verdad; la interfaz solo es comodidad (`17` §8).
- ➕ Las reglas se prueban por rol en pgTAP (615 aserciones).
- ➖ Una política mal escrita abre o cierra todo; por eso `020_privilegios` vigila el esquema completo (ADR-15).
- ➖ Las vistas con privilegios del dueño (`eventos_publicos`, `bitacora`…) deben filtrar por usuario en su definición (BD-13); el linter de Supabase las marca, y es intencional.

## ADR-04 · Aforo con bloqueo transaccional
**Contexto.** En una inscripción masiva (RNF12: 500 por minuto), dos personas pueden pedir el último lugar al mismo tiempo. Un CHECK no puede contar filas.

**Decisión.**
- `inscribirse` bloquea con `SELECT … FOR UPDATE` primero el evento raíz y luego la actividad, siempre en ese orden para evitar interbloqueos (D53).
- Con los bloqueos tomados, cuenta los inscritos confirmados y valida los dos aforos: el de la actividad y el del evento, que cuenta participantes distintos (D1).
- El aforo de una actividad no puede exceder el de su evento (D28, por trigger).

**Alternativas.**
- Contador con `UPDATE … SET inscritos = inscritos + 1`: hay que mantenerlo coherente con las cancelaciones.
- Nivel de aislamiento `SERIALIZABLE`: obliga a reintentar en el cliente.

**Consecuencias.**
- ➕ El aforo es exacto. Lo comprueban `tests/concurrencia/n1.sh` (N1 real, en paralelo) y la prueba de carga.
- ➖ Las inscripciones al mismo evento se hacen una tras otra; a la escala de una facultad no se nota (C1–C3 en `08`).

## ADR-05 · Inscripción, credencial y asistencia separadas
**Contexto.** Es fácil confundir «estar inscrito», «tener QR» y «haber entrado» (regla 1).

**Decisión.** Tres tablas con ciclos de vida propios (`04`):
- `inscripciones`: la reserva, con su aforo.
- `credenciales`: una por persona y para todos sus eventos (RN-40).
- `asistencias`: el acceso registrado, única por persona y evento.

Un evento de entrada libre registra asistencias sin inscripción (D2).

**Consecuencias.**
- ➕ Cancelar una inscripción no borra la asistencia, y regenerar el QR no toca las inscripciones.
- ➕ Los reportes distinguen inscritos, asistentes y entradas excepcionales (RN-80).
- ➖ Más uniones en reportes y constancias; las resuelven funciones como `reporte_evento` y `elegibilidad_constancia`.

## ADR-06 · El QR lleva solo un código aleatorio y revocable
**Contexto.** El QR se muestra en pantallas, se fotografía y se imprime en el gafete.

**Decisión.** El QR contiene únicamente `credenciales.codigo`: 32 bytes aleatorios en base64url (BD-10, RN-41). No lleva nombre, correo, id ni firma. Regenerarlo reemplaza el código, y el anterior deja de existir (RN-42). El ADM puede revocarlo con motivo (D22). El ADM no ve los códigos.

**Alternativas.**
- QR con un JWT firmado: se valida sin red, pero no se puede revocar antes de que venza y expone datos.
- El id del perfil: es predecible.

**Consecuencias.**
- ➕ Una foto del QR no revela nada, y revocarlo es inmediato en línea.
- ➖ Sin red, el escáner solo reconoce los códigos de su precarga (ADR-07). Para un código que no está en ella (D56): en un evento de entrada libre se registra provisionalmente y se encola; con inscripción, se ofrece la entrada excepcional si está permitida. El servidor decide al sincronizar.

## ADR-07 · Sin conexión: cola local idempotente; el servidor decide
**Contexto.** En la entrada de un evento puede no haber señal (RF12), y el acceso no se puede detener.

**Decisión** (`06-offline.md`):
- **Precarga** por actividad (`snapshot_actividad`): códigos e inscritos con nombre y correo, solo de la actividad elegida (D21).
- Cada escaneo sin red se guarda en la **cola de IndexedDB** con un `id_cliente` (UUID) generado en el dispositivo.
- **Sincronización** en lotes de 50, en orden de escaneo, con espera creciente entre reintentos.
- `sincronizar_asistencias` es **idempotente por `id_cliente`** (regla 6): reenviar no duplica.
- **El servidor decide**: lo que no puede aceptar (ya registrado por otro, credencial revocada, aforo) va a `conflictos_asistencia` y lo resuelve el ORG (D20). «La primera» es la que llegó primero al servidor.

**Alternativas.**
- Bloquear el acceso sin red: inaceptable en la entrada.
- Base local replicada (CRDT): demasiado compleja, y aun así el aforo necesita un árbitro central.

**Consecuencias.**
- ➕ La entrada nunca se detiene, no hay duplicados y el ORG revisa los conflictos.
- ➖ Mientras no hay red, dos escáneres pueden aceptar a la misma persona; el servidor deja una asistencia y manda la otra a conflictos.
- ➖ La precarga guarda datos personales en el dispositivo. Se limita a la actividad (D21) y se borra al cerrar sesión o al perder el rol (O10, RNF16).

## ADR-08 · PDF: gafete en el cliente, constancias en una Edge Function
**Contexto.**
- El gafete es personal y debe poder hacerse sin red.
- Las constancias se emiten en lote, se guardan y se verifican públicamente.

**Decisión** (D4):
- **Gafete**: se arma en el navegador con `pdf-lib`, al vuelo y sin tabla (D3), con la plantilla del evento raíz (D59).
- **Constancias**: la Edge Function `generar_constancias` recibe el JWT del ORG y le pide los datos a `datos_constancias` **como ese usuario**, así que RLS y los permisos aplican. Después usa la `service_role` solo para leer la plantilla y subir cada PDF a Storage.
- La composición es la misma en los dos casos: `supabase/functions/_shared/composicion.ts`.
- La **verificación del folio es pública** (D23), con límite de 30 por minuto por dirección (RN-65).

**Consecuencias.**
- ➕ La `service_role` nunca sale del servidor (regla 7) y la función no decide permisos: los decide la base.
- ➕ Un solo diseño de PDF para los dos documentos (D63).
- ➖ `supabase start` no levanta las Edge Functions; hay que correr `npm run functions:serve` (la E2E de constancias se omite sin ella).
- ➖ En producción hay que configurar el secreto `SITIO_URL` (auditoría A-09).

## ADR-09 · Auditoría inmutable en la misma transacción
**Contexto.** RN-100…102 piden saber quién hizo cada acción sensible, y que ese registro no se pueda alterar.

**Decisión.**
- Tabla `auditoria`, escrita **solo** por `registrar_auditoria()` dentro de la misma transacción que la acción (D25). El actor sale de `auth.uid()`; no se recibe como parámetro.
- El trigger `proteger_auditoria` rechaza `UPDATE`, `DELETE` y `TRUNCATE`, incluso al dueño de la tabla y a la `service_role`.
- La vista `bitacora` la muestra con nombres: el ADM la ve completa y el ORG solo su evento, sin ver quién del ADM actuó (RN-102).

**Consecuencias.**
- ➕ No puede haber una acción sin registro ni un registro sin acción; la prueba U2 lo comprueba.
- ➖ El catálogo de acciones es un CHECK: agregar una acción nueva requiere una migración.

## ADR-10 · Suspensión como columnas heredadas
**Contexto.** El ADM debe poder frenar a una organización, un evento o un usuario sin borrar nada (RN-93).

**Decisión.**
- Las columnas `suspendido_en`, `suspendido_por` y `motivo_suspension` van en `organizaciones`, `eventos` y `perfiles`, no como un estado más (D24).
- La suspensión **se hereda**: organización → evento → actividades (D40, RN-94).
- Un usuario suspendido puede iniciar sesión y leer, pero no escribir, porque toda RPC de escritura empieza con `exigir_usuario_activo()`.

**Consecuencias.**
- ➕ El estado del evento (borrador, publicado…) y la suspensión no se mezclan, y reactivar devuelve todo como estaba.
- ➖ Cada RPC y cada política de escritura debe consultar la suspensión. Funciones auxiliares como `esta_suspendido_evento` y `puede_gestionar_evento` lo centralizan.

## ADR-11 · Jerarquía de un nivel con roles heredados por función
**Contexto.** Una semana cultural tiene actividades, pero la especificación no pide sub-actividades (regla 8: «jerarquías de más de un nivel» fuera de alcance).

**Decisión.**
- `eventos.evento_padre_id` admite un solo nivel (RN-01, por trigger).
- Un evento autónomo es su propia actividad, sin fila hija (D18).
- Los roles del raíz valen para sus actividades (D6, RN-24). Esto se calcula en las funciones `es_miembro` y `es_miembro_en_arbol`, sin copiar filas de membresía.

**Consecuencias.**
- ➕ Cambiar el equipo del raíz cambia el acceso a todas sus actividades al instante.
- ➖ Las políticas consultan al padre, y las funciones evitan la recursión de RLS siendo `SECURITY DEFINER` (`11` §8).

## ADR-12 · Errores de negocio como códigos estables
**Contexto.** El cliente necesita saber **por qué** falló una operación (aforo lleno, fuera de ventana…) para mostrar un mensaje en español, y el texto de Postgres no es estable.

**Decisión.**
- Las RPC lanzan `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CODIGO'`, con los códigos del catálogo de `05`.
- `src/lib/errores.ts` los traduce, y un código desconocido da un mensaje genérico.
- La Edge Function devuelve el mismo código.

**Consecuencias.**
- ➕ Los mensajes se cambian sin tocar la base, y las pruebas comparan códigos, no textos.
- ➖ El catálogo de `05`, la base y `errores.ts` deben ir juntos; `errores.test.ts` lo vigila.

## ADR-13 · Fechas en UTC y zona fija `America/Merida`
**Contexto.** RNF05 pedía la zona del usuario, pero todos los eventos ocurren en Yucatán.

**Decisión.**
- La base guarda `timestamptz` en UTC.
- La interfaz siempre muestra la hora en `America/Merida` (D26, regla 9): `src/lib/fechas.ts` y la vista del catálogo.
- Los días completos de una solicitud se calculan en esa zona (D38).

**Consecuencias.**
- ➕ Quien viaja ve la hora del evento, que es lo que importa.
- ➖ Para usar Eventia en otra región, la zona tendría que ser un dato del evento.

## ADR-14 · Sin Realtime: datos frescos por consulta
**Contexto.** Avisos, contadores de acceso y listas cambian mientras la app está abierta.

**Decisión.**
- TanStack Query con `staleTime` de 30 s.
- Los datos se vuelven a pedir al enfocar la app, y el contador de avisos de la barra, además, cada minuto (`03` §14).
- No se usa Supabase Realtime.

**Alternativas.** Realtime: más conexiones abiertas (límite del plan gratuito, D14) y más casos de reconexión sin red.

**Consecuencias.**
- ➕ Simple y estable sin red.
- ➖ Un aviso puede tardar hasta un minuto en aparecer.

## ADR-15 · Privilegios mínimos, también por omisión
**Contexto.**
- Supabase concede todos los privilegios a `anon` y `authenticated` sobre cada tabla nueva.
- La migración `002` los revocó para las tablas que existían en ese momento, pero una tabla creada después (`conflictos_asistencia`, `017`) nació con todo, incluido `TRUNCATE`, que no pasa por RLS (auditoría A-01).

**Decisión** (migración `023`):
- Se revocan los **privilegios por omisión** del esquema `public` para tablas y secuencias: lo nuevo nace cerrado y cada migración concede lo suyo.
- La prueba `020_privilegios` recorre todo el esquema y comprueba que:
  - `anon` no escribe en nada;
  - nadie tiene `TRUNCATE`;
  - las únicas escrituras de tabla completa son las esperadas;
  - toda función `SECURITY DEFINER` fija `search_path`;
  - toda llave foránea tiene índice.

**Consecuencias.**
- ➕ Olvidar un `revoke` ya no abre nada, y la prueba falla si alguien concede de más.
- ➖ Una migración que olvide su `grant` da `42501` al usarla; se nota en la primera prueba.

## ADR-16 · Netlify + GitHub + Supabase en la nube
**Contexto.** Hay que publicar la app sin costo, con vistas previas para revisar los PR, y con correo para Auth.

**Decisión.**
- **Netlify** publica `main` desde **GitHub**, con vistas previas por PR (D69).
- `netlify.toml` define:
  - el build;
  - `index.html` para toda ruta (SPA);
  - sin caché para el Service Worker e inmutable para `/assets`;
  - las cabeceras de seguridad (A-06).
- **Supabase en la nube** con migraciones por `db push`, sin seed.
- **SMTP** propio para los correos de Auth: Resend con dominio propio, o Gmail sin él (D70).
- GitHub: rama por paso, sin commits directos a `main`, PR con su documentación (D68).

**Consecuencias.**
- ➕ Sin servidores que operar; cada PR tiene su vista previa.
- ➖ Las cuentas son del equipo: el despliegue lo hace el equipo (`13` paso 13).
- ➖ La CSP completa queda por probar en el primer despliegue (A-06).

## ADR-17 · Pantallas perezosas y precache del Service Worker
**Contexto.** RNF18 pide abrir en menos de 4 s en 4G. El JS inicial pesaba 412 KB.

**Decisión.**
- Las pantallas de entrada (catálogo, detalle, cuenta y error) van en el paquete inicial.
- El resto se carga con `React.lazy` al abrirla, y el escáner trae su WASM aparte.
- El Service Worker precachea **todas** las pantallas, así que siguen abriendo sin red.

**Consecuencias.**
- ➕ El JS inicial bajó de 412 KB a unos 184 KB comprimidos, y Lighthouse queda en verde (`08` C4).
- ➖ La primera visita a una pantalla perezosa con red lenta muestra «Cargando…» un momento.

## ADR-18 · Interfaz por tokens, con contraste probado
**Contexto.** El equipo cambió de estilo varias veces: «Cristal y aurora» (D33), 14 estilos (D49, D57, D58) y finalmente «Ticket» con 11 paletas (D71). RNF10 pide contraste AA.

**Decisión.**
- Todo color es un **token CSS**: en `:root` y en los bloques `:root[data-paleta]` de `src/estilos/paletas.css`.
- La estructura (`ticket.css`) no trae colores, y ningún componente `.tsx` usa colores sueltos.
- `styles.test.ts` comprueba que:
  - los tokens coinciden con `14`;
  - no hay colores fuera de los bloques;
  - cada una de las 11 paletas cumple AA en texto, estados, botones y cartulinas.

**Consecuencias.**
- ➕ Cambiar de estilo fue cambiar tokens y una hoja de estructura, sin tocar la lógica de las pantallas.
- ➖ Una paleta nueva debe pasar la prueba de contraste antes de entrar.

## ADR-19 · Pruebas en la capa donde vive la regla
**Contexto.** Las reglas están repartidas: la mayoría en la base, la lógica sin red y los formatos en el cliente, y los flujos atraviesan las dos.

**Decisión** (`08`):

| Capa | Herramienta | Qué prueba |
|---|---|---|
| Base | pgTAP (`supabase/tests/database/`) | Cada RN, la RLS por rol y los privilegios del esquema |
| Concurrencia | `psql` en paralelo | Aforo exacto y folios únicos |
| Dominio del cliente | Vitest, junto a cada módulo de `src/lib` | La lógica pura |
| Flujos de `03` | Playwright, contra `vite preview` con Service Worker | Los flujos completos |
| Rendimiento y accesibilidad | Prueba de carga y Lighthouse | RNF12, RNF18, RNF10 |

Cada prueba se escribe antes que la funcionalidad (W-6).

**Consecuencias.**
- ➕ Una regla de la base se prueba sin navegador, en segundos.
- ➖ Las E2E necesitan la base local reiniciada (`db:reset`) y corren de una en una.

## ADR-20 · Documentación de la base generada
**Contexto.** `11` se escribió a mano al diseñar y quedó atrás de las migraciones: decía «pendiente» de cosas que existían y mostraba 12 tablas cuando había 18 (auditoría A-04).

**Decisión.**
- `11` guarda el **diseño y sus razones**.
- El **diccionario de datos** (`16`) se genera desde el catálogo de Postgres con `npm run db:docs`: columnas, restricciones, índices, políticas, privilegios, triggers, funciones, Storage y el diagrama entidad-relación.
- Se regenera tras cada migración (`10` §En GitHub).

**Consecuencias.**
- ➕ El diccionario no puede contradecir a la base.
- ➖ Las descripciones viven en el script (`PROPOSITO`) y en los `COMMENT` de la base; una tabla nueva necesita su línea en el script.

## ADR-21 · Monorepo con `frontend/` y `backend/`, y repo de despliegue generado
**Estado:** aceptada (2026-12-01, pedida por el usuario) · **Relacionada:** D68, D69, ADR-3 (`17` §Despliegue)

**Contexto.** Todo vivía en la raíz. Netlify solo necesita la PWA; la base de datos se despliega con el CLI de Supabase; el equipo quiere un repositorio que contenga solo el frontend para conectar Netlify.

**Decisión.** Un repositorio completo con `frontend/` (PWA, único artefacto de Netlify), `backend/` (Supabase: migraciones, RLS, RPC, Edge Function, seed, pruebas de BD) y `docs/` + `scripts/` en la raíz. El repositorio de **despliegue** contiene solo el contenido de `frontend/` y se genera con `scripts/publicar-frontend.sh`. El código que comparten la Edge Function y la PWA (`composicion.ts`) tiene su fuente en el backend y una copia generada en el frontend, vigilada por una prueba de contrato.

**Alternativas.** (a) Dos repos independientes: se pierde que una migración y el cambio de pantalla que la usa se revisen juntos. (b) Un solo repo con Netlify con *Base directory* `frontend`: funciona, pero clona docs y migraciones y no cumple lo pedido. (c) `git subtree split`: conserva historial, pero el script con `rsync` es más simple y explícito sobre qué viaja.

**Consecuencias.** Hay que ejecutar `npm run compartido` al cambiar `composicion.ts`. Las pruebas que leen `docs/` o el backend viven en `frontend/tests-contrato/` y no viajan. El CLI de Supabase se instala solo en `backend/`; las E2E lo invocan con `cwd` en `backend/`.

