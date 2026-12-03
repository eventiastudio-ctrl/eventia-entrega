// Ayudas de las E2E: sesión con las cuentas del seed y SQL de preparación y limpieza en la BD local.
// Permite ejecutar programas externos (como docker o npx) desde el código.
import { execFileSync } from 'node:child_process';
// Herramientas de Playwright: comprobar resultados y el tipo Page (la página del navegador).
import { expect, type Page } from '@playwright/test';

/** Carpeta del backend: ahí vive el CLI de Supabase (`npx supabase`). */
// Ruta absoluta a la carpeta backend, calculada a partir de la ubicación de este archivo.
const BACKEND = new URL('../../backend', import.meta.url).pathname;

// Contraseña que comparten todas las cuentas de prueba.
export const CONTRASENA = 'Eventia123!';

/** Identificadores fijos del seed (`backend/supabase/seed.sql`). */
// Lista de ids fijos de los datos de prueba, para no escribirlos a mano en cada prueba.
export const ID = {
  // Ids de eventos de prueba.
  semanaCultural: '00000000-0000-4000-c000-000000000001',
  tallerFotografia: '00000000-0000-4000-c000-000000000002',
  concursoBaile: '00000000-0000-4000-c000-000000000003',
  muestraCortos: '00000000-0000-4000-c000-000000000017',
  cicloCine: '00000000-0000-4000-c000-000000000090',
  // Ids de cuentas de prueba (personas).
  organizador: '00000000-0000-4000-a000-000000000002',
  staff: '00000000-0000-4000-a000-000000000003',
  participante: '00000000-0000-4000-a000-000000000004',
  diego: '00000000-0000-4000-a000-000000000008',
  admin: '00000000-0000-4000-a000-000000000001',
  solicitante: '00000000-0000-4000-a000-000000000009',
  maria: '00000000-0000-4000-a000-000000000010',
  // Más eventos de prueba.
  tallerPython: '00000000-0000-4000-c000-000000000040',
  festivalMuralismo: '00000000-0000-4000-c000-000000000070',
// 'as const' deja la lista como solo lectura: nadie puede cambiar estos ids por accidente.
} as const;

/** Variables del Supabase local (`supabase status`): solo las pruebas usan la llave de servicio. */
// Memoria para guardar las variables del Supabase local y no pedirlas cada vez; empieza vacía.
let entorno: Record<string, string> | null = null;
// Devuelve las variables del Supabase local (direcciones y llaves) como un objeto nombre → valor.
export function supabaseLocal(): Record<string, string> {
  // '??=' significa: solo si aún está vacío, lo calcula; si ya tiene datos, reutiliza lo guardado.
  entorno ??= Object.fromEntries(
    // Ejecuta 'npx supabase status -o env' dentro de backend y obtiene su salida como texto.
    execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], cwd: BACKEND })
      // Separa ese texto en líneas, una por variable.
      .split('\n')
      // De cada línea saca el nombre y el valor (formato NOMBRE="valor").
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      // Descarta las líneas que no tienen ese formato.
      .filter((m): m is RegExpMatchArray => m !== null)
      // Deja cada variable como pareja [nombre, valor]; con ellas se arma el objeto.
      .map((m) => [m[1], m[2]]),
  );
  // Entrega el objeto con las variables.
  return entorno;
}

/** ¿Está `npm run functions:serve` en marcha? Sin él no hay PDF de constancias. */
// Comprueba si el servidor local de funciones está encendido.
export async function funcionesActivas(): Promise<boolean> {
  // Hace una consulta de prueba (OPTIONS) a la función de constancias; si falla, r queda vacío.
  const r = await fetch(`${supabaseLocal().API_URL}/functions/v1/generar_constancias`, { method: 'OPTIONS' }).catch(() => null);
  // Responde true si contestó bien; false si no contestó o hubo error.
  return r?.ok ?? false;
}

/** Borra archivos de Storage con la API (borrar filas de `storage.objects` deja el archivo). */
// Borra archivos de un 'bucket' (carpeta de almacenamiento) usando la API de Storage.
export async function borrarArchivos(bucket: string, rutas: string[]) {
  // Si no hay archivos que borrar, termina sin hacer nada.
  if (rutas.length === 0) return;
  // Toma la dirección del servidor y la llave de servicio (permiso total) del Supabase local.
  const { API_URL, SERVICE_ROLE_KEY } = supabaseLocal();
  // Envía la petición de borrado a Storage.
  await fetch(`${API_URL}/storage/v1/object/${bucket}`, {
    // DELETE = borrar.
    method: 'DELETE',
    // Se identifica con la llave de servicio y avisa que envía datos en formato JSON.
    headers: { apikey: SERVICE_ROLE_KEY, authorization: `Bearer ${SERVICE_ROLE_KEY}`, 'content-type': 'application/json' },
    // Lista de rutas de los archivos que se van a borrar.
    body: JSON.stringify({ prefixes: rutas }),
  });
}

/** SQL como `postgres` en el contenedor local. Solo para preparar y limpiar datos de prueba. */
// Ejecuta una consulta SQL dentro de la base de datos local y devuelve el resultado como texto.
export function sql(consulta: string): string {
  // Entra al contenedor de la base con 'docker exec' y usa psql (programa de consultas) como usuario postgres. 'ON_ERROR_STOP=1' detiene todo si hay un error y '-tAq' deja la salida limpia, sin encabezados.
  return execFileSync('docker', ['exec', '-i', 'supabase_db_eventia', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tAq'], {
    // La consulta se envía como entrada del programa.
    input: consulta,
    // Para recibir el resultado como texto.
    encoding: 'utf8',
  }).trim();
}

// Inicia sesión en la app con una cuenta de prueba (por ejemplo 'staff' entra como staff@eventia.test).
export async function iniciarSesion(page: Page, cuenta: string) {
  // Abre la pantalla de login.
  await page.goto('/login');
  // Escribe el correo.
  await page.getByLabel('Correo').fill(`${cuenta}@eventia.test`);
  // Escribe la contraseña.
  await page.getByLabel('Contraseña').fill(CONTRASENA);
  // Pulsa Iniciar sesión.
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  // Confirma que ya salió del login, es decir, que el acceso funcionó.
  await expect(page).not.toHaveURL(/\/login/);
}

/** Espera a que el Service Worker controle la página (precache listo para usar sin red). */
// Espera a que el Service Worker (lo que permite usar la app sin red) esté listo y controlando la página.
export async function esperarServiceWorker(page: Page) {
  // Dentro del navegador, espera a que el Service Worker esté listo.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Si todavía no controla la página, la recarga para que lo haga.
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  // Revisa varias veces hasta confirmar que ya la controla.
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

/** Hora de la BD, para borrar después lo que una prueba generó (avisos, revisiones). */
// Devuelve la hora actual de la base de datos.
export const ahoraBd = () => sql('select now()');

/** Borra los avisos creados desde `desde` (la tabla no tiene otro rastro de la prueba). */
// Borra los avisos (notificaciones) creados desde esa hora.
export const borrarAvisosDesde = (desde: string) => sql(`delete from public.notificaciones where creado_en >= '${desde}';`);
