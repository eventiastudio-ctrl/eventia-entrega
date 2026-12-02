# 19 · Despliegue

Guía para publicar Eventia con la estructura `frontend/` + `backend/` (ADR-21, `18`). Complementa el paso 13 de `13-plan-construccion.md` y las decisiones D14, D68, D69 y D70 de `07`. **El despliegue es manual**: los pasos de este documento los hace el equipo con sus cuentas, a nombre de una cuenta del equipo.

## 1. Dos repositorios

| Repositorio | Contenido | Para qué |
|---|---|---|
| **Completo** (este) | `frontend/`, `backend/`, `docs/`, `scripts/` | Trabajo diario, revisiones, historial de migraciones y pruebas |
| **De despliegue** | Solo lo que hay dentro de `frontend/` | Lo lee Netlify. No lleva docs, migraciones ni pruebas de BD |

El repo de despliegue **se genera**, no se edita a mano:

```bash
npm run publicar:frontend            # crea o actualiza ../eventia-despliegue
cd ../eventia-despliegue
git init                             # solo la primera vez
git add -A && git status             # revisa que no haya .env.local ni node_modules
```

El script (`scripts/publicar-frontend.sh`): (1) regenera la copia del código compartido con la Edge Function (`npm run compartido`); (2) copia `frontend/` con `rsync --delete`, sin `node_modules`, `dist`, `.env.local` ni `tests-contrato/`; (3) quita de `package.json` y `tsconfig.json` lo que solo existe en el repo completo; (4) escribe un `README.md` del repo de despliegue. **No hace push**: el equipo publica en GitHub a mano.

### Por qué `tests-contrato/` no viaja
Esas pruebas comparan el frontend con `docs/` y con las migraciones (códigos de error de `05`, rutas, catálogos contra los `CHECK`, tokens de `14`). Necesitan el repo completo. Corren aquí con `npm --prefix frontend run test:contrato`.

### Código compartido
`composicion.ts` (compone el PDF de constancias y gafetes) lo usan la Edge Function (Deno) y la PWA. **La fuente es** `backend/supabase/functions/_shared/composicion.ts`; el frontend lleva una copia generada en `frontend/src/lib/compartido/` (con cabecera «GENERADO»). Si cambias el original: `npm run compartido`. Una prueba de contrato falla si difieren.

## 2. Supabase (backend)
Desde `backend/`:

```bash
npx supabase login
npx supabase link --project-ref <ref>
npm run db:push                       # aplica backend/supabase/migrations (el seed NO se carga en producción)
npx supabase secrets set SITIO_URL=https://<sitio>.netlify.app
npm run functions:deploy              # Edge Function generar_constancias (lee verify_jwt = false de config.toml, D79)
```

**Si los PDF de constancias se quedan en «PDF en preparación»:** (1) confirma que la función está desplegada (*Dashboard → Edge Functions*) y que se volvió a desplegar tras el último cambio; (2) en P20, «Generar PDF pendientes» muestra el motivo: «rechazó tu sesión» = `verify_jwt` sigue en `true` en la nube; «no está desplegada» = falta `functions:deploy`; «error interno del servidor» = la service_role no tiene permiso sobre `constancias` en la nube: falta aplicar la migración `029` (`npm run db:push`; comprueba con `select has_table_privilege('service_role','public.constancias','update')`, debe dar `true`); (3) *Edge Functions → generar_constancias → Logs* para ver `ERROR_PDF`/`ERROR_STORAGE`. Define `SITIO_URL` con `npx supabase secrets set`.

- Los buckets `avatares`, `portadas`, `plantillas` y `constancias` los crean las migraciones.
- **`config.toml` solo rige en local.** En la nube, estos valores se configuran en el panel (Authentication):
  - *URL Configuration*: *Site URL* `https://<sitio>.netlify.app`; *Redirect URLs* `https://<sitio>.netlify.app/**` y `https://deploy-preview-*--<sitio>.netlify.app/**`.
  - *Sign In / Providers → Email*: longitud mínima de contraseña 8 y «letras y dígitos» (igual que `config.toml`); confirmación de correo: en local está desactivada (`enable_confirmations = false`); decide el valor de producción junto con el SMTP (D70).
  - *Emails → SMTP Settings* (D70): Gmail del equipo o Resend; el correo integrado solo permite 2 por hora (RN-103).
- **Primer administrador:** no hay pantalla para crearlo (`02` §Reglas transversales 3). Regístrate en la app y, en el *SQL Editor*: `update public.perfiles set rol_plataforma = 'administrador' where correo = '<correo>';`.
- **No cargar** `seed.sql` ni `backend/scripts/cuentas-terror.sql` en la nube (cuentas de prueba con contraseña conocida).
- Llaves: en el cliente solo la **publicable**. La *secret*/`service_role` nunca sale de Supabase (CONTRIBUTING.md regla 7).

## 3. Netlify (frontend)
1. *Add new site → Import an existing project → GitHub*, elegir el **repo de despliegue** y la rama `main`. Netlify lee `netlify.toml` (build `npm run build`, publica `dist`).
2. Variables (*Site configuration → Environment variables*): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (la publicable), `VITE_CORREO_CONTACTO`.
3. Si prefieres conectar el repo **completo**, pon *Base directory* = `frontend`; el resultado es el mismo, pero Netlify clonaría también `docs/` y `backend/`.

### CSP
`netlify.toml` aplica `frame-ancestors 'none'` y una CSP completa en **`Content-Security-Policy-Report-Only`**: no bloquea, solo anota violaciones en la consola del navegador. Tras el primer despliegue, recorre catálogo, login, credencial, escáner (cámara), constancias y reportes con la consola abierta. Si no hay violaciones, renombra el encabezado a `Content-Security-Policy` (auditoría A-06). Si las hay, añade el origen a la directiva que corresponda.

## 4. Verificación en producción
Registrarse; recuperar contraseña (llega el correo); escanear un QR con la cámara (HTTPS); recargar una ruta profunda (`/mis-inscripciones`); instalar la PWA y usarla sin red; descargar una constancia; revisar que `/sw.js` responda `Cache-Control: no-cache`. Repetir carga y Lighthouse (`08` C1–C4) apuntando al sitio real.

## 5. Antes de cada despliegue (lista)
```bash
npm run instalar && npm run db:start && npm run db:reset
npm --prefix frontend run lint && npm run typecheck && npm test
npm --prefix frontend run test:contrato
npm run db:test
npm run e2e                           # la de constancias necesita antes: npm --prefix backend run functions:serve
npm run compartido && npm run build
npm run publicar:frontend
```
