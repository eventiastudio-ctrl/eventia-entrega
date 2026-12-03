// Informe de hallazgos 2026-11-28, §04: regreso en vistas secundarias y aviso de privacidad.
import { expect, test } from '@playwright/test';
import { iniciarSesion } from './ayudas';

test('el aviso de privacidad regresa a la pantalla de origen', async ({ page }) => {
  // Entra a la app como si fuera una persona del equipo (rol "staff").
  await iniciarSesion(page, 'staff');
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Aviso de privacidad' }).click();
  await expect(page.getByRole('heading', { name: 'Aviso de privacidad' })).toBeVisible();

  // Idea central de la prueba: el botón de regreso debe llevarte a donde estabas
  // (tu perfil), no a una pantalla fija. Por eso se llegó desde /perfil.
  // ".first()" se usa porque puede haber más de un enlace con ese texto en la
  // página (por ejemplo arriba y abajo), y así elegimos el primero.
  await page.getByRole('link', { name: '← Mi perfil' }).first().click();
  // La "$" al final significa "la dirección termina justo en /perfil",
  // para asegurarnos de que no sea otra como /perfil/editar.
  await expect(page).toHaveURL(/\/perfil$/);

  // Enlace directo (sin origen): vuelve al catálogo.
  // Aquí se abre /privacidad escribiendo la dirección, sin venir de ninguna
  // pantalla. Como la app no sabe de dónde vienes, debe ofrecer un regreso
  // por defecto: el catálogo.
  await page.goto('/privacidad');
  await expect(page.getByRole('link', { name: '← Volver al catálogo' }).first()).toBeVisible();
});

test('control de acceso, calendario y unirse tienen regreso', async ({ page }) => {
  await iniciarSesion(page, 'staff');

  // Cada bloque repite el mismo patrón: ir a una pantalla secundaria,
  // pulsar su flecha "←" y comprobar que se regresa a la pantalla correcta.
  await page.goto('/acceso');
  await page.getByRole('link', { name: '← Mis eventos' }).click();
  await expect(page).toHaveURL(/\/organizar$/);

  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Mi calendario' }).click();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);

  // Esta pantalla se abre desde el perfil y también debe regresar al perfil.
  // Se comprueba primero el título para estar seguros de que ya cargó
  // antes de buscar el enlace de regreso.
  await page.getByRole('link', { name: 'Tengo un código de colaborador' }).click();
  await expect(page.getByRole('heading', { name: 'Unirse a un evento' })).toBeVisible();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);
});

test('Mis solicitudes tiene regreso al perfil', async ({ page }) => {
  // Aquí se entra con otro rol ("participante"), porque esta pantalla es de
  // quienes asisten a eventos, no del equipo organizador.
  await iniciarSesion(page, 'participante');
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Mis solicitudes de evento' }).click();
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toBeVisible();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);
});
