# 15 · Ejecutar Eventia en Windows

Guía para correr la app en una computadora con Windows 10 (22H2) o Windows 11, desde cero. Todo es local: Supabase corre en Docker en tu máquina y no se conecta a la nube.

## Resumen rápido

1. Instala **Node.js LTS** (22.12 o más), **Docker Desktop** (con WSL 2) y, opcional, **Git**.
2. Abre Docker Desktop y espera a que diga *Engine running*.
3. En la carpeta del proyecto, haz doble clic en `scripts\preparar-windows.cmd` (o córrelo desde la terminal, ver abajo).
4. Cuando el resumen diga **Todo listo**, ejecuta `npm run dev` y abre http://localhost:5173.

## 1. Requisitos

| Programa | Versión | Para qué | Instalar con winget |
|---|---|---|---|
| Node.js | 22.12 o más (LTS) | Vite, pruebas y la CLI de Supabase | `winget install OpenJS.NodeJS.LTS` |
| Docker Desktop | reciente, con WSL 2 | Supabase local (PostgreSQL, Auth, Storage) | `winget install Docker.DockerDesktop` |
| Git | cualquiera | clonar y versionar (opcional para solo correr la app) | `winget install Git.Git` |

Notas:
- **WSL 2:** Docker Desktop lo necesita. Si no lo tienes, abre PowerShell **como administrador**, ejecuta `wsl --install` y reinicia.
- **Memoria:** Supabase local usa varios contenedores; se recomienda 8 GB de RAM o más.
- La **CLI de Supabase** no se instala aparte: viene en `backend/` (`npx supabase …` desde esa carpeta).
- Después de instalar Node o Docker, **cierra y abre la terminal** para que se actualice el `PATH`.

## 2. Obtener el proyecto

Con Git:

```powershell
git clone <url-del-repositorio> eventia
cd eventia
```

Recomendado antes de clonar: `git config --global core.autocrlf input`. Así los archivos conservan sus fines de línea. Los scripts `.cmd` y `.ps1` ya están marcados en `.gitattributes` para usar CRLF.

Evita rutas dentro de OneDrive o con caracteres especiales: `node_modules` tiene miles de archivos y OneDrive puede bloquearlos.

## 3. Script de preparación y comprobación

`scripts\preparar-windows.ps1` revisa y prepara todo en orden:

| Paso | Qué revisa | Qué hace si falta |
|---|---|---|
| 1 | Node.js ≥ 22.12 y npm | Ofrece instalarlo con winget |
| 2 | Git y `core.autocrlf` | Solo avisa (no es obligatorio) |
| 3 | Docker instalado y corriendo, WSL | Ofrece instalarlo; si está cerrado, abre Docker Desktop y espera |
| 4 | `node_modules` al día con `package-lock.json` en `frontend/` y `backend/` | `npm run instalar` (`npm ci` en cada carpeta) |
| 5 | Supabase local | `npx supabase start` (la primera vez aplica migraciones y datos de prueba) |
| 6 | `frontend\.env.local` | Lo crea con la URL local y la **llave publicable**; si ya existe, comprueba que no tenga la llave secreta |
| 7 | Puerto 5173 libre | Avisa si está ocupado |
| 8 | (opcional) pruebas y build | `npm run test`, `npm run db:test`, `npm run build` |

Al final muestra un resumen con `OK`, `AVISO` o `FALTA` por punto, y devuelve código 0 solo si no falta nada.

### Cómo ejecutarlo

Doble clic en `scripts\preparar-windows.cmd`. O desde PowerShell, en la carpeta del proyecto:

```powershell
# preparar todo (pregunta antes de instalar programas)
powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1

# solo comprobar, sin cambiar nada
powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1 -SoloComprobar

# instalar Node y Docker sin preguntar, y correr pruebas al final
powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1 -Instalar -Pruebas

# volver a cargar migraciones y datos de prueba (BORRA la base local)
powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1 -ReiniciarBD
```

`-ExecutionPolicy Bypass` solo afecta a esa ejecución; no cambia la configuración de Windows. Las opciones también funcionan con el `.cmd` (`scripts\preparar-windows.cmd -SoloComprobar`).

## 4. Pasos manuales (sin el script)

En PowerShell, dentro de la carpeta del proyecto:

```powershell
npm run instalar                         # npm ci en frontend\ y backend\
npm run db:start                         # Supabase local; la primera vez tarda (descarga imágenes)
cd backend; npx supabase status; cd ..  # copia API_URL y PUBLISHABLE_KEY
Copy-Item frontend\.env.example frontend\.env.local   # y pega la llave en VITE_SUPABASE_ANON_KEY
npm run dev                              # http://localhost:5173
```

`.env.local` queda así (la llave es la **publicable**, empieza con `sb_publishable_`):

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

Nunca pongas la llave `sb_secret_…` ni la `service_role` en `.env.local`, y no subas ese archivo a git.

## 5. Uso diario

| Acción | Comando |
|---|---|
| Arrancar la app | `npm run dev` → http://localhost:5173 |
| Arrancar / detener Supabase | `npm run db:start` / `npm run db:stop` |
| Volver a los datos de prueba | `npm run db:reset` (borra la base local y cierra sesiones) |
| Panel de la base (Studio) | http://127.0.0.1:54323 |
| Correos de Auth (Mailpit) | http://127.0.0.1:54324 |
| Pruebas | `npm run test` (Vitest) · `npm run db:test` (pgTAP) |
| Compilar | `npm run build` |

Para probar en el celular dentro de la misma red: `npm run dev` y abre en el celular la dirección `Network` que muestra Vite (por ejemplo `http://192.168.1.20:5173`). Si no abre, permite Node.js en el Firewall de Windows (redes privadas). **No cambies `.env.local`**: deja `http://127.0.0.1:54321`; Vite reenvía a Supabase lo que pide el celular (`10` §Probar desde el teléfono). La cámara del escáner QR solo funciona en `localhost` o con HTTPS; ahí mismo se explica cómo habilitarla.

Cuentas de prueba (contraseña `Eventia123!`): `admin@eventia.test`, `organizador@eventia.test`, `participante@eventia.test` y más; la lista completa está en `10-guia-desarrollo.md` §Cuentas y datos de trabajo.

## 6. Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| `npm` o `npx` «no se puede cargar porque la ejecución de scripts está deshabilitada» | Política de PowerShell. Usa `npm.cmd` / `npx.cmd`, el `.cmd` del script, o `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| `supabase start` dice que Docker no responde | Abre Docker Desktop y espera *Engine running*. Revisa que use WSL 2 (Settings → General). |
| `port is already allocated` (54321–54324, 54322) | Otro Supabase u otro programa ocupa el puerto: `npx supabase stop --all` o cierra el programa. `netstat -ano \| findstr 5432` muestra quién lo usa. |
| La app abre pero no carga eventos / «Failed to fetch» | `.env.local` falta o tiene otra URL/llave. Corre el script con `-SoloComprobar` y reinicia `npm run dev` después de editar `.env.local`. |
| No puedo iniciar sesión con las cuentas de prueba | La base no tiene los datos de prueba: `npm run db:reset`. |
| `npm ci` falla con `EPERM` o archivos bloqueados | Cierra el editor y el antivirus sobre la carpeta, o mueve el proyecto fuera de OneDrive. |
| Fechas u horas corridas | La app siempre muestra hora de Mérida (`America/Merida`), sin importar la zona de Windows. Es lo esperado. |
| Rutas muy largas al instalar | `git config --global core.longpaths true` y habilita rutas largas en Windows. |
