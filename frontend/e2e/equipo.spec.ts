// 03 §4 (generar y revocar código) y §17 Equipo: designar responsable y retirar colaborador (RF06, RF17, RF21; RN-26, RN-27).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

let desde = '';
const limpiar = () =>
  sql(`delete from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}';
       ${desde ? `delete from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}';` : ''}`);
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde);
});

test('designar a un responsable por correo y retirarlo', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/colaboradores`);
  const designar = page.getByRole('form', { name: 'Designar responsable' });
  await designar.getByLabel('Actividad').selectOption({ label: 'Concurso de baile' });

  await designar.getByLabel('Correo').fill('nadie@eventia.test');
  await designar.getByRole('button', { name: 'Designar' }).click();
  await expect(designar.getByText('No hay ninguna cuenta con ese correo.')).toBeVisible();

  await designar.getByLabel('Correo').fill('diego@eventia.test');
  await designar.getByRole('button', { name: 'Designar' }).click();
  const equipo = page.getByRole('region', { name: 'Equipo' });
  const diego = equipo.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Diego Estudiante' }) });
  await expect(diego.getByText(/Responsable · Concurso de baile/)).toBeVisible();
  expect(sql(`select rol from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('responsable_actividad');
  // D50: el responsable recibe un aviso.
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.diego}' and tipo = 'responsable_designado' and creado_en >= '${desde}'`))).toBe(1);

  await diego.getByRole('button', { name: 'Retirar a Diego Estudiante' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, retirar' }).click();
  await expect(equipo.getByRole('heading', { name: 'Diego Estudiante' })).toHaveCount(0);
  expect(sql(`select count(*) from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('0');
  // RN-71: el colaborador retirado recibe un aviso.
  expect(sql(`select mensaje from public.notificaciones where perfil_id = '${ID.diego}' and tipo = 'colaborador_retirado' and creado_en >= '${desde}'`))
    .toBe('Fuiste retirado del equipo de «Concurso de baile». Ya no tienes acceso a las funciones de colaboración de este evento.');
});

test('generar un código y revocarlo', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/colaboradores`);
  const generar = page.getByRole('form', { name: 'Generar código' });
  await generar.getByLabel('Usos máximos (opcional)').fill('3');
  await generar.getByRole('button', { name: 'Generar código' }).click();

  await expect.poll(() => sql(`select count(*) from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}'`)).toBe('1');
  const codigo = sql(`select codigo from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}'`);
  const codigos = page.getByRole('region', { name: 'Códigos' });
  const tarjeta = codigos.getByRole('listitem').filter({ hasText: codigo });
  await expect(tarjeta.getByText(/0\/3 usos/)).toBeVisible();

  await tarjeta.getByRole('button', { name: `Revocar ${codigo}` }).click();
  await expect(tarjeta.getByText('Revocada')).toBeVisible();
  expect(sql(`select estado from public.invitaciones where codigo = '${codigo}'`)).toBe('revocada');
});
