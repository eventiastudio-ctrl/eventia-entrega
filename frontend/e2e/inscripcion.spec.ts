// 03 §5 Inscripción y §6 Cancelar inscripción (RF07, RF08).
// Herramientas de Playwright y ayudas del proyecto (hora de la base, borrar avisos, ids de prueba, iniciar sesión y SQL).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

// Limpieza: borra la inscripción de Diego al Concurso de baile, para empezar sin estar inscrito.
const limpiar = () => sql(`delete from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}';`);
// Aquí se guarda la hora de inicio, para borrar después los avisos que cree la prueba.
let desde = '';
// Antes de la prueba: limpia y anota la hora.
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
// Al terminar: limpia otra vez y borra los avisos creados.
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde); // avisos de inscripción confirmada y cancelada (RF15)
});

// Prueba: Diego se inscribe a un evento, ve su inscripción en "Mis inscripciones" y luego la cancela.
test('inscribirse, verla en Mis inscripciones y cancelarla', async ({ page }) => {
  // Entra como Diego y abre el evento: al principio debe decir "No inscrito".
  await iniciarSesion(page, 'diego');
  await page.goto(`/eventos/${ID.concursoBaile}`);
  const inscripcion = page.getByRole('region', { name: 'Inscripción' });
  await expect(inscripcion.getByText('No inscrito')).toBeVisible();
  // Pulsa Inscribirme: el botón cambia a "Cancelar inscripción" y en la base la inscripción queda "confirmada".
  await inscripcion.getByRole('button', { name: 'Inscribirme' }).click();
  await expect(inscripcion.getByRole('button', { name: /Cancelar inscripción/ })).toBeVisible();
  expect(sql(`select estado from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('confirmada');

  // Va a "Mis inscripciones" y comprueba que aparece el Concurso de baile.
  await page.goto('/mis-inscripciones');
  await expect(page.getByRole('heading', { name: 'Concurso de baile' })).toBeVisible();

  // Vuelve al evento y cancela la inscripción confirmando en el aviso; el botón regresa a "Inscribirme" y en la base queda "cancelada".
  await page.goto(`/eventos/${ID.concursoBaile}`);
  await inscripcion.getByRole('button', { name: /Cancelar inscripción/ }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(inscripcion.getByRole('button', { name: 'Inscribirme' })).toBeVisible();
  expect(sql(`select estado from public.inscripciones where perfil_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('cancelada');
});
