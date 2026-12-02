// Ayudas de las E2E: sesión con las cuentas del seed y SQL de preparación y limpieza en la BD local.
import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';

/** Carpeta del backend: ahí vive el CLI de Supabase (`npx supabase`). */
const BACKEND = new URL('../../backend', import.meta.url).pathname;

export const CONTRASENA = 'Eventia123!';

/** Identificadores fijos del seed (`backend/supabase/seed.sql`). */
export const ID = {
  semanaCultural: '00000000-0000-4000-c000-000000000001',
  tallerFotografia: '00000000-0000-4000-c000-000000000002',
  concursoBaile: '00000000-0000-4000-c000-000000000003',
  muestraCortos: '00000000-0000-4000-c000-000000000017',
  cicloCine: '00000000-0000-4000-c000-000000000090',
  organizador: '00000000-0000-4000-a000-000000000002',
  staff: '00000000-0000-4000-a000-000000000003',
  participante: '00000000-0000-4000-a000-000000000004',
  diego: '00000000-0000-4000-a000-000000000008',
  admin: '00000000-0000-4000-a000-000000000001',
  solicitante: '00000000-0000-4000-a000-000000000009',
  maria: '00000000-0000-4000-a000-000000000010',
  tallerPython: '00000000-0000-4000-c000-000000000040',
  festivalMuralismo: '00000000-0000-4000-c000-000000000070',
} as const;

/** Variables del Supabase local (`supabase status`): solo las pruebas usan la llave de servicio. */
let entorno: Record<string, string> | null = null;
export function supabaseLocal(): Record<string, string> {
  entorno ??= Object.fromEntries(
    execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], cwd: BACKEND })
      .split('\n')
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map((m) => [m[1], m[2]]),
  );
  return entorno;
}

/** ¿Está `npm run functions:serve` en marcha? Sin él no hay PDF de constancias. */
export async function funcionesActivas(): Promise<boolean> {
  const r = await fetch(`${supabaseLocal().API_URL}/functions/v1/generar_constancias`, { method: 'OPTIONS' }).catch(() => null);
  return r?.ok ?? false;
}

/** Borra archivos de Storage con la API (borrar filas de `storage.objects` deja el archivo). */
export async function borrarArchivos(bucket: string, rutas: string[]) {
  if (rutas.length === 0) return;
  const { API_URL, SERVICE_ROLE_KEY } = supabaseLocal();
  await fetch(`${API_URL}/storage/v1/object/${bucket}`, {
    method: 'DELETE',
    headers: { apikey: SERVICE_ROLE_KEY, authorization: `Bearer ${SERVICE_ROLE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ prefixes: rutas }),
  });
}

/** SQL como `postgres` en el contenedor local. Solo para preparar y limpiar datos de prueba. */
export function sql(consulta: string): string {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_eventia', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tAq'], {
    input: consulta,
    encoding: 'utf8',
  }).trim();
}

export async function iniciarSesion(page: Page, cuenta: string) {
  await page.goto('/login');
  await page.getByLabel('Correo').fill(`${cuenta}@eventia.test`);
  await page.getByLabel('Contraseña').fill(CONTRASENA);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Espera a que el Service Worker controle la página (precache listo para usar sin red). */
export async function esperarServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

/** Hora de la BD, para borrar después lo que una prueba generó (avisos, revisiones). */
export const ahoraBd = () => sql('select now()');

/** Borra los avisos creados desde `desde` (la tabla no tiene otro rastro de la prueba). */
export const borrarAvisosDesde = (desde: string) => sql(`delete from public.notificaciones where creado_en >= '${desde}';`);
