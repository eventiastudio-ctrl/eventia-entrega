# 10 · Guía de desarrollo

## Stack (sección 1.9 de la propuesta)
React + TypeScript + Vite · Supabase (PostgreSQL, Auth, Storage) · PWA (Service Worker, Workbox/`vite-plugin-pwa`) · biblioteca de QR (generar y leer) · biblioteca de PDF.

**Bibliotecas (D35)**: `@supabase/supabase-js`, `react-router`, `@tanstack/react-query`, `react-hook-form` + `zod`, `qrcode` (generar), `@yudiel/react-qr-scanner` o `html5-qrcode` (leer), `pdf-lib`, `idb` (IndexedDB), `vite-plugin-pwa`, `vitest`, `@playwright/test`. Elegir una por necesidad y fijar versión.

Elegidas en el paso 8: `qrcode` 1.5.4 (genera; P10 dibuja los módulos en SVG propio) y `@yudiel/react-qr-scanner` 2.6.0 (lee; usa `BarcodeDetector` del navegador y, donde no existe, ZXing en WebAssembly). El `.wasm` de ZXing se sirve desde la app (`zxing-wasm` 3.1.6 como dependencia directa y `setZXingModuleOverrides` en `PantallaEscaner.tsx`), no desde el CDN que la biblioteca usa por defecto: funciona sin conexión y no hay peticiones a terceros. `overrides` de `package.json` fija `barcode-detector` 3.2.3 y `zxing-wasm` 3.1.6 (las últimas con más de dos semanas publicadas al instalarlas).

Elegidas en el paso 9: `idb` 8.0.4 (IndexedDB), `vite-plugin-pwa` 2.0.0 con `workbox-window` 7.4.1 (Service Worker `generateSW`, `autoUpdate`; precachea la app, incluido el `.wasm` del lector) y `fake-indexeddb` 6.2.7 (solo pruebas). `npm audit` marca 4 avisos moderados en `glob`/`minimatch`, que solo usa `workbox-build` al compilar: no llegan al navegador; se aceptan. Revisión del paso 13 (2026-11-27): `npm audit --omit=dev` da 0; los 4 avisos siguen en `glob` 11 y `minimatch` 5/10 bajo `workbox-build` 7.4.1 (sin versión corregida) y la única «solución» que ofrece npm es bajar `vite-plugin-pwa` a 1.1.0 (versión mayor anterior), así que se mantienen aceptados; forzar `glob` 14 con `overrides` arriesga el build del Service Worker. Se vuelve a revisar al actualizar `vite-plugin-pwa`. Paso 13: `@playwright/test` 1.65.1 (E2E) y `lighthouse` 13.6.0 (RNF18, RNF10), solo desarrollo; ninguno agrega avisos a `npm audit`. Las pruebas usan el Chromium del sistema (`CHROME_PATH=/usr/bin/chromium`). En desarrollo (`npm run dev`) el Service Worker está apagado: para probar sin conexión, `npm run build` y `npx vite preview`.

Elegidas en el paso 10: `pdf-lib` 1.17.1 (gafete y vista previa en el navegador; constancias en la Edge Function). La composición vive en `supabase/functions/_shared/composicion.ts`, que importan el cliente (`src/lib/constancias.ts`) y la función (en Deno, por el import map `supabase/functions/generar_constancias/deno.json`). Letra Helvetica del PDF, sin fuentes incrustadas (D63).

## Estructura de carpetas sugerida
```
eventia/
├─ docs/                      ← este directorio (fuente de verdad)
├─ supabase/
│  ├─ migrations/             ← SQL versionado (tablas, triggers, RPC, RLS)
│  ├─ tests/                  ← pgTAP
│  └─ seed.sql                ← datos de trabajo (11 cuentas, 4 organizaciones, eventos en todos los estados)
├─ src/
│  ├─ features/               ← un módulo por funcionalidad
│  │  ├─ auth/  solicitudes/  eventos/  invitaciones/  inscripciones/
│  │  ├─ credencial/  acceso/ (escáner + offline)  constancias/  reportes/  notificaciones/  admin/
│  │  └─ cada una: components/ hooks/ api.ts types.ts
│  ├─ lib/ (supabase client, idb, pdf, qr, errores)
│  ├─ routes/  (según 05-contratos-rpc.md)
│  └─ sw/     (service worker)
└─ e2e/
```

## Convenciones
- Nombres de BD en **español sin acentos y snake_case** (como el diccionario de datos). Código y componentes en inglés o español, pero consistentes: componentes y archivos en inglés, textos de UI en español (D35).
- IDs de requisitos con el formato de la especificación: `RF01`, `RNF01` (D31).
- Toda regla de negocio vive en la BD (constraints, triggers, RPC). El cliente solo valida para UX y **nunca** es la única barrera.
- Sin `service_role` en el cliente. Solo `anon key` + JWT del usuario.
- Fechas en UTC (`timestamptz`) y mostradas en `America/Merida` (D26).
- Errores: el cliente mapea `MESSAGE` a texto (tabla en `05`). No mostrar mensajes crudos de Postgres.
- Los cambios de esquema solo por migración; nunca editar en el panel sin migración.
- **Nunca `UPDATE` ni `DELETE` sin `WHERE`** en una función de la BD, ni siquiera sobre una tabla temporal: PostgREST corre con la extensión `pg_safeupdate` y lo rechaza con `DELETE requires a WHERE clause` (la app lo muestra como «Ocurrió un error»). `psql` y pgTAP no la cargan, así que esas pruebas no lo ven; lo vigila `023_sin_dml_sin_where` y, para borrar todo, se escribe `where true`.
- Commits pequeños y convencionales (`feat:`, `fix:`, `docs:`). Rama por funcionalidad, PR con checklist de DoD (`08`).

## Variables de entorno
`.env.example` (versionado) y `.env.local` (ignorado):
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
Nunca comitear llaves `service_role` ni `.env.local`. La Edge Function `generar_constancias` recibe `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` del propio Supabase (nunca llegan al navegador) y, opcional, `SITIO_URL` (origen público de la app para el QR de verificación; en producción, `npx supabase secrets set SITIO_URL=https://…`). Sin ella usa el origen del navegador que llama.

## Puesta en marcha
Requisitos: Node ≥ 22.12 (lo exigen Vite 8 y Vitest), Docker en ejecución. La CLI de Supabase va como dependencia de desarrollo de `backend/` (`npx supabase …` desde `backend/`; los `npm run db:*` de la raíz ya lo hacen). En Windows: `15-ejecutar-en-windows.md` y `scripts\preparar-windows.ps1` (comprueba e instala).
```
npm run instalar            # npm ci en frontend/ y backend/
npm run db:start            # Supabase local con Docker (imprime URL y anon key)
cp frontend/.env.example frontend/.env.local  # pegar la llave publicable (PUBLISHABLE_KEY, sb_publishable_…) de `npx supabase status` en VITE_SUPABASE_ANON_KEY
npm run db:reset            # aplica migraciones + seed
npm run db:types            # regenera src/lib/database.types.ts
npm run db:docs             # regenera docs/16-diccionario-de-datos.md desde la base (tras una migración)
npm run dev                 # http://localhost:5173
npm run test                # unitarias (Vitest)
npm run db:test             # pruebas de BD y RLS (pgTAP)
npm run db:test:concurrencia  # N1 (10 inscripciones a un cupo) y K3 (8 emisiones de constancias a la vez); necesita Docker
CHROME_PATH=/usr/bin/chromium npx lighthouse http://localhost:4173/ --only-categories=performance,accessibility  # con `npm run build && npx vite preview`
npm run carga               # prueba de carga de RNF12 (solo Supabase local; ~70 s; crea y borra sus datos)
npm run functions:serve     # Edge Functions locales (generar_constancias): necesario para el PDF de las constancias
npm run e2e                 # E2E (Playwright, `e2e/`): compila, sirve en :4173 y prueba con el Chromium del sistema; necesita `db:reset` reciente
```
Studio local: http://127.0.0.1:54323.

### Probar desde el teléfono
1. PC y teléfono en la misma red wifi. `npm run dev` (o `npm run build && npx vite preview`) ya escucha en la red (`host: true`) y muestra la dirección `Network`, p. ej. `http://192.168.1.36:5173`. Ábrela en el teléfono.
2. **`.env.local` no se toca**: `VITE_SUPABASE_URL` sigue en `http://127.0.0.1:54321`. En el teléfono `127.0.0.1` es el propio teléfono, así que `src/lib/redLocal.ts` detecta que la app se abrió desde otro dispositivo y le habla al mismo servidor de Vite, que reenvía `/auth/v1`, `/rest/v1`, `/storage/v1` y `/functions/v1` a Supabase (`vite.config.ts`). Solo hace falta el puerto de Vite. Con Supabase en la nube no cambia nada.
3. Si no abre: el firewall de la PC debe permitir el puerto 5173 (Windows: permitir Node.js en redes privadas; Linux con `firewalld`/`ufw`: abrir 5173/tcp).
4. **Cámara del escáner:** el navegador solo la permite con HTTPS o en `localhost`. En Chrome de Android: `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, agregar `http://<IP de la PC>:5173`, activar y reiniciar Chrome. Todo lo demás (catálogo, sesión, inscripciones, gafete) funciona sin esto.
5. **Contexto no seguro (`http://<IP>`):** además de la cámara, faltan `crypto.randomUUID`, el portapapeles y el Service Worker. El código no debe llamar a `crypto.randomUUID` directamente: usa `nuevoIdCliente()` (`src/lib/ids.ts`). Antes de esto, el registro manual sin conexión no respondía en el teléfono (informe de hallazgos del 2026-11-28, 02a). Para copiar texto usa `copiarTexto()` (`src/lib/portapapeles.ts`): en `http://<IP>` no existe `navigator.clipboard` y copiar fallaba sin avisar (hallazgo 07); ahora cae al método clásico y, si tampoco funciona, la pantalla deja el texto a la vista para copiarlo a mano.
6. Los enlaces de los correos de Auth (recuperar contraseña) apuntan a `localhost:5173`; ábrelos en la PC o en Mailpit (http://127.0.0.1:54324).

### Cuentas y datos de trabajo (`seed.sql`)
Todas con contraseña `Eventia123!` y dominio `@eventia.test`. Las fechas son relativas al día del `db:reset`.

| Cuenta | Nombre | Para probar |
|---|---|---|
| `admin@` | Ana Administradora | ADM: bandeja con 2 pendientes («Feria de Ciencias», «Hackathon Mérida» reenviada), avisos de solicitudes |
| `organizador@` | Olga Organizadora | ORG de «Semana Cultural» (en curso, agrupador), «Concurso de Programación Peninsular» (cerrado), «Taller de Python» (borrador sin lugar: publicar falla, RN-18), «Noche de Baile» (cancelado), «Ciclo de Cine Mexicano» (terminó hace 3 días: «Finalizado», D48), «Congreso de Matemáticas» (terminado hace más de 15 días, ya fuera del catálogo). P17 de «Semana Cultural»: código `APYSEMANA2` activo (apoyo, 5 usos; cualquier cuenta lo canjea en `/unirse/APYSEMANA2`) y `REVCDA2345` revocado |
| `organizador2@` | Omar Organizador | ORG de «Congreso de Ingeniería de Software» (agrupador con aforo general, 5 actividades: publicada, llena, cerrada, borrador y «Taller de contenedores con Docker», que se traslapa con la conferencia magistral: Pablo no puede inscribirse, D53), «Feria de Empleo» (entrada libre) y «Torneo de Ajedrez» (organización suspendida: solo lectura) |
| `staff@` | Saúl Staff | personal de apoyo en «Semana Cultural» y «Concurso de Programación Peninsular». Escáner (paso 8): Organizar → «Control de acceso» → «Muestra de cortometrajes» (siempre en curso tras el reset; 3 inscritos y Lucía ya registrada). Sin cámara, «Registrar a mano». «Semana Cultural» permite entrada excepcional: escanear a alguien no inscrito ofrece autorizarla |
| `responsable@` | Rosa Responsable | responsable de «Taller de fotografía» |
| `solicitante@` | Sofía Solicitante | ORG de «Festival de Muralismo» (borrador recién aprobado, agrupador sin actividades); «Hackathon Mérida» rechazada una vez y reenviada |
| `participante@` | Pablo Participante | inscrito en actividades de «Semana Cultural», del congreso de ingeniería y del terminado; aviso de evento cancelado; «Feria de Ciencias» pendiente |
| `lucia@` | Lucía Estudiante | inscrita (llena «Taller de Git»); «Concierto en el campus» rechazada (corregir y reenviar) |
| `diego@` | Diego Estudiante | inscrito; aviso de evento cancelado |
| `maria@` | María Fernanda López | inscrita; una inscripción cancelada |
| `suspendido@` | Sergio Suspendido | cuenta suspendida (RN-95) |

En el catálogo salen 5 eventos raíz (uno «Finalizado»). Una asistencia (Lucía en «Muestra de cortometrajes», paso 8). Constancias (paso 10, con `npm run functions:serve` en marcha): `organizador@` → «Congreso de Matemáticas» o «Ciclo de Cine Mexicano» → «Constancias» (Pablo y Lucía cumplen en el congreso; en el cine Pablo sí y Lucía no; Rosa es responsable del «Taller de LaTeX»). Sin plantillas: salen con el diseño de Eventia. Pablo las ve en Perfil → «Mis constancias»; cualquiera las verifica en `/verificar`. Gafete en PDF: `participante@` → Gafete → «Gafete para imprimir». Para probar la cámara sin teléfono, Chromium acepta un video falso: `--use-fake-device-for-media-stream --use-file-for-fake-video-capture=qr.y4m` (un `.y4m` hecho con `ffmpeg` desde la imagen del QR). Sin conexión (paso 9): abrir el escáner con red descarga la precarga; después se corta la red (DevTools → Network → Offline) y se sigue registrando; «N pendientes» lleva a la cola (P27). Los conflictos los ve `organizador@` en P14 → «Conflictos». Reportes (paso 11): `organizador@` → «Semana Cultural» → «Reportes» (4 actividades, «Exportar CSV»); `responsable@` → Organizar → «Ver solo mis actividades asignadas» o `/mis-actividades`. Notificaciones: `participante@` tiene 3 sin leer (contador en Perfil). Administración (paso 12): `admin@` → Admin → «Supervisión» (la organización del «Torneo de Ajedrez» ya está suspendida) y «Bitácora»; `organizador@` → P14 → «Bitácora». Las pruebas pgTAP usan sus propios datos; si un cambio al seed rompe alguna, la prueba debe dejar de depender del seed, no al revés.

### Cuentas del equipo y BD limpia para el despliegue (solo local)
Las 6 cuentas ya vienen en `seed.sql` (contraseña `Eventia123!`, como todas las del seed): se obtienen con `npm run db:reset`. Si además se quiere una BD **sin** datos de ejemplo:

`scripts/cuentas-terror.sql` borra **todos** los datos de ejemplo de la BD local (la bitácora, que es inmutable, se conserva) y crea 6 cuentas: administradores `dracula@`, `freddy@` y `pennywise@eventia.test` (Conde Drácula, Freddy Krueger, Pennywise) y participantes `jason@`, `samara@` y `michael@eventia.test` (Jason Voorhees, Samara Morgan, Michael Myers). La contraseña se pasa como variable y no se guarda en el repositorio: `docker exec -i supabase_db_eventia psql -U postgres -v ON_ERROR_STOP=1 -v contrasena='<contraseña>' < scripts/cuentas-terror.sql`. Los roles de organizador, responsable y apoyo no son cuentas: se dan por evento (solicitud aprobada, designación o código). `npm run db:reset` restaura el seed (con las 6 cuentas y las de prueba, que las E2E necesitan). En producción no se usa: ahí no se carga seed (`13`, despliegue paso 3).

## Orden de implementación
Está en `13-plan-construccion.md`, con el estado de cada paso. Ese documento manda.

## Observabilidad (RNF21)
- Cliente (paso 13, `src/lib/registroErrores.ts`): `window.onerror`, `unhandledrejection` y el `errorElement` del router (pantalla «Algo salió mal» con «Recargar») guardan el error en IndexedDB (almacén `errores`, máx. 50) y lo envían en lotes de 20 a `errores_cliente` cuando hay sesión y conexión (al volver la red, al iniciar sesión o con el siguiente error). Sin datos personales: la ruta sin identificadores ni consulta (`/organizar/:id/reportes`), el mensaje sin correos, números largos, uuid ni tokens, la versión de `package.json` y el navegador resumido («Chrome 140»); no guarda quién. El mismo error se manda una vez por minuto. Cerrar sesión no los borra. Se leen en el panel de Supabase (Table editor) o con `select` como ADM; aún no hay pantalla.
- Servidor: los logs de Postgres y de Edge Functions en el panel de Supabase.
- Sincronización offline: `06` §Registro de errores.

## Reglas de trabajo del equipo — acordadas el 2026-11-21
Aplican a cualquier persona que modifique el proyecto.

**W-1 · Corroborar antes de modificar.** Antes de cambiar código o documentos se lee el estado actual: los documentos de `docs/` que tocan el tema, el código afectado y la bitácora (`12-bitacora.md`). No se modifica nada a ciegas ni con base en lo que "se recuerda".

**W-2 · Todo cambio queda documentado.** Cada modificación actualiza en el mismo cambio los documentos afectados (`01`–`11`) y agrega una entrada en `12-bitacora.md`. Un cambio sin documentación no está terminado.

**W-3 · Las decisiones se toman con la hoja de decisiones.** Las dudas se reúnen en `docs/revisiones/` (PDF con casillas). Mientras una decisión no esté marcada, no se programa nada que dependa de ella. Al recibir el PDF marcado se actualizan `07` y los documentos citados.

**W-4 · Se construye según la lista de pasos** de `13-plan-construccion.md`. Cada paso avanza de estado y se comenta con los problemas encontrados y el flujo construido, para que toda modificación quede registrada.

**W-5 · Una funcionalidad por vez.** Citando RF, RN y la sección de secuencia; pruebas primero (criterios de `08`).

**W-6 · Nada nuevo en silencio.** Si alguien propone una regla nueva, la agrega a `01` como `[PROPUESTA]`, no solo al código.

**W-7 · Revisión humana de lo crítico.** Migraciones y RLS se revisan siempre a mano (seguridad y aforo).

### En GitHub (D68)
El repositorio vive en GitHub; Netlify publica desde él (D69).
- Rama por paso del plan: `paso-NN-descripcion` (p. ej. `paso-04-solicitudes`). Nada directo a `main`.
- Commits convencionales (`feat:`, `fix:`, `docs:`, `test:`).
- Antes de abrir el PR: `npm run typecheck`, `npm test`, `npm run db:test` y `npm run e2e` en verde (`17` §11). Si hubo migración: `npm run db:reset`, `npm run db:types` y `npm run db:docs`.
- Cada PR indica el paso del plan, los RF/RN que cubre, los documentos actualizados y la entrada de bitácora; usa el checklist de DoD de `08`.
- Un PR lo aprueba al menos otra persona del equipo antes de fusionarse.
- Netlify publica cada push a `main` en producción y una vista previa por PR (`netlify.toml`).

## Riesgos principales
| Riesgo | Mitigación |
|---|---|
| Sobrecupo por concurrencia | RPC con bloqueo (RN-35) + prueba N1 |
| Fuga de datos por RLS mal escrita | Pruebas por rol (08) y denegar por defecto |
| Duplicados al sincronizar | `id_cliente` único + prueba O4; el reenvío de un conflicto repite su respuesta (O6) |
| Cámara/QR no funciona en algunos navegadores | HTTPS, gesto del usuario, registro manual de respaldo (RF29, RN-58) |
| Reloj del dispositivo incorrecto | Validación en servidor (`06`) |
| PDF masivo bloquea el navegador | Edge Function por lotes de 25 (D4); reintento solo de las fallidas |
| Folio de constancia adivinable | 32^6 por año y la verificación solo muestra datos mínimos (RN-65). Sin límite de intentos en `verificar_folio`: se revisa en el paso 13 |
| Pantallas sin diseño (P31–P35) | Diseñarlas en el paso del plan que las usa, con `14-identidad-visual.md` |
| Alcance excesivo en 12 semanas | Priorizar RF de prioridad Alta; Media/Baja al final |

## Privacidad (RNF09)
Datos personales guardados: nombre, correo, teléfono (opcional), foto (opcional). El QR no contiene datos personales. Los miembros de un evento ven solo nombre, correo y estado de inscritos (RN-90); la precarga offline lleva nombre y correo solo de los inscritos de la actividad y se borra según RNF16. Aviso de privacidad básico publicado en la app; al eliminar la cuenta se borran perfil, credencial y foto (D12).
