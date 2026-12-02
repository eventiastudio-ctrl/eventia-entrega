// 03 §5 Inscripción y §6 Cancelar inscripción (RF07, RF08).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

const limpiar = () => sql(`delete from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}';`);
let desde = '';
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde); // avisos de inscripción confirmada y cancelada (RF15)
});

test('inscribirse, verla en Mis inscripciones y cancelarla', async ({ page }) => {
  await iniciarSesion(page, 'diego');
  await page.goto(`/eventos/${ID.concursoBaile}`);
  const inscripcion = page.getByRole('region', { name: 'Inscripción' });
  await expect(inscripcion.getByText('No inscrito')).toBeVisible();
  await inscripcion.getByRole('button', { name: 'Inscribirme' }).click();
  await expect(inscripcion.getByRole('button', { name: /Cancelar inscripción/ })).toBeVisible();
  expect(sql(`select estado from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('confirmada');

  await page.goto('/mis-inscripciones');
  await expect(page.getByRole('heading', { name: 'Concurso de baile' })).toBeVisible();

  await page.goto(`/eventos/${ID.concursoBaile}`);
  await inscripcion.getByRole('button', { name: /Cancelar inscripción/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(inscripcion.getByRole('button', { name: 'Inscribirme' })).toBeVisible();
  expect(sql(`select estado from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('cancelada');
});
