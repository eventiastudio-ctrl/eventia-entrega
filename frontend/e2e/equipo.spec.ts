// 03 §4 (generar y revocar código) y §17 Equipo: designar responsable y retirar colaborador (RF06, RF17, RF21; RN-26, RN-27).
// Herramientas de Playwright y ayudas del proyecto (hora de la base, borrar avisos, ids de prueba, iniciar sesión y SQL).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

// Aquí se guarda la hora de inicio, para borrar después solo lo que la prueba creó.
let desde = '';
// Limpieza: quita a Diego del equipo del Concurso de baile y borra las invitaciones (códigos) creadas durante la prueba.
const limpiar = () =>
  sql(`delete from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}';
       ${desde ? `delete from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}';` : ''}`);
// Antes de todo: limpia y anota la hora de inicio.
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
// Al terminar: limpia otra vez y borra los avisos creados.
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde);
});

// Prueba 1: designar a un responsable por correo y luego retirarlo del equipo.
test('designar a un responsable por correo y retirarlo', async ({ page }) => {
  // Entra como organizador, abre la pantalla de colaboradores y elige la actividad "Concurso de baile" en el formulario de designar.
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/colaboradores`);
  const designar = page.getByRole('form', { name: 'Designar responsable' });
  await designar.getByLabel('Actividad').selectOption({ label: 'Concurso de baile' });

  // Con un correo que no existe, debe avisar que no hay ninguna cuenta con ese correo.
  await designar.getByLabel('Correo').fill('nadie@eventia.test');
  await designar.getByRole('button', { name: 'Designar' }).click();
  await expect(designar.getByText('No hay ninguna cuenta con ese correo.')).toBeVisible();

  // Con el correo de Diego sí lo designa: aparece en el equipo como "Responsable · Concurso de baile".
  await designar.getByLabel('Correo').fill('diego@eventia.test');
  await designar.getByRole('button', { name: 'Designar' }).click();
  const equipo = page.getByRole('region', { name: 'Equipo' });
  const diego = equipo.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Diego Estudiante' }) });
  await expect(diego.getByText(/Responsable · Concurso de baile/)).toBeVisible();
  // En la base, el rol de Diego queda como responsable de actividad y, como indica el comentario siguiente, recibe un aviso.
  expect(sql(`select rol from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('responsable_actividad');
  // D50: el responsable recibe un aviso.
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.diego}' and tipo = 'responsable_designado' and creado_en >= '${desde}'`))).toBe(1);

  // Ahora lo retira: pulsa Retirar, confirma, y Diego desaparece de la lista del equipo.
  await diego.getByRole('button', { name: 'Retirar a Diego Estudiante' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, retirar' }).click();
  await expect(equipo.getByRole('heading', { name: 'Diego Estudiante' })).toHaveCount(0);
  // En la base ya no queda ninguna membresía de Diego en esa actividad.
  expect(sql(`select count(*) from public.membresias_evento where usuario_id = '${ID.diego}' and evento_id = '${ID.concursoBaile}'`)).toBe('0');
  // RN-71: el colaborador retirado recibe un aviso.
  // Se comprueba el texto exacto del aviso que recibe Diego al ser retirado.
  expect(sql(`select mensaje from public.notificaciones where perfil_id = '${ID.diego}' and tipo = 'colaborador_retirado' and creado_en >= '${desde}'`))
    .toBe('Fuiste retirado del equipo de «Concurso de baile». Ya no tienes acceso a las funciones de colaboración de este evento.');
});

// Prueba 2: generar un código de invitación y luego revocarlo.
test('generar un código y revocarlo', async ({ page }) => {
  // Entra como organizador y abre la pantalla de colaboradores.
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/colaboradores`);
  // Genera un código con un máximo de 3 usos.
  const generar = page.getByRole('form', { name: 'Generar código' });
  await generar.getByLabel('Usos máximos (opcional)').fill('3');
  await generar.getByRole('button', { name: 'Generar código' }).click();

  // Espera a que en la base exista exactamente un código nuevo y lo lee.
  await expect.poll(() => sql(`select count(*) from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}'`)).toBe('1');
  const codigo = sql(`select codigo from public.invitaciones where evento_id = '${ID.semanaCultural}' and creado_en >= '${desde}'`);
  // Busca en la pantalla la tarjeta de ese código: debe mostrar "0/3 usos".
  const codigos = page.getByRole('region', { name: 'Códigos' });
  const tarjeta = codigos.getByRole('listitem').filter({ hasText: codigo });
  await expect(tarjeta.getByText(/0\/3 usos/)).toBeVisible();

  // Pulsa Revocar: la tarjeta pasa a "Revocada" y en la base el código queda con estado revocada.
  await tarjeta.getByRole('button', { name: `Revocar ${codigo}` }).click();
  await expect(tarjeta.getByText('Revocada')).toBeVisible();
  expect(sql(`select estado from public.invitaciones where codigo = '${codigo}'`)).toBe('revocada');
});
