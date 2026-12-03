// 03 §3 Crear actividades y publicar (RF04, RF05; RN-02, RN-07, RN-18).
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Borra la actividad de prueba (si existe) antes y después, para que no queden
// restos en la base de datos entre una ejecución y otra.
const NOMBRE = 'Taller E2E de murales';
const limpiar = () => sql(`delete from public.eventos where evento_padre_id = '${ID.festivalMuralismo}' and nombre = '${NOMBRE}';`);
test.beforeAll(limpiar);
test.afterAll(limpiar);

test('crear una actividad en borrador y eliminarla', async ({ page }) => {
  await iniciarSesion(page, 'solicitante');
  await page.goto(`/organizar/${ID.festivalMuralismo}/actividades`);
  // Al inicio el festival no tiene actividades.
  await expect(page.getByText('Este evento aún no tiene actividades.')).toBeVisible();
  await page.getByRole('button', { name: 'Nueva actividad' }).click();

  // Llena el formulario con los datos mínimos y lo envía.
  const form = page.getByRole('form', { name: 'Nueva actividad' });
  await form.getByLabel('Nombre').fill(NOMBRE);
  await form.getByLabel('Tipo').selectOption({ label: 'Taller' });
  await form.getByLabel('Lugar').fill('Patio central');
  await form.getByRole('button', { name: 'Crear actividad' }).click();

  // La actividad aparece en la lista marcada como borrador (aún no publicada).
  await expect(page.getByText('Actividad creada en borrador.')).toBeVisible();
  const tarjeta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: NOMBRE }) });
  await expect(tarjeta.getByText('Borrador')).toBeVisible();
  // RN-09: la organización la pone el trigger desde el padre.
  // Consulta directa a la base: la actividad quedó con la misma organización
  // que el festival al que pertenece (la asigna la base sola, no el formulario).
  expect(sql(`select e.organizacion_id = p.organizacion_id from public.eventos e join public.eventos p on p.id = e.evento_padre_id where e.nombre = '${NOMBRE}'`)).toBe('t');

  // Luego la elimina, confirma el aviso y verifica que ya no existe en la base.
  await tarjeta.getByRole('button', { name: `Eliminar ${NOMBRE}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Sí, eliminar' }).click();
  await expect(page.getByText(`Se eliminó «${NOMBRE}».`)).toBeVisible();
  expect(sql(`select count(*) from public.eventos where nombre = '${NOMBRE}'`)).toBe('0');
});

test('una actividad con fechas fuera del evento no se guarda (RN-07)', async ({ page }) => {
  await iniciarSesion(page, 'solicitante');
  await page.goto(`/organizar/${ID.festivalMuralismo}/actividades`);
  await page.getByRole('button', { name: 'Nueva actividad' }).click();
  const form = page.getByRole('form', { name: 'Nueva actividad' });
  await form.getByLabel('Nombre').fill(NOMBRE);
  await form.getByLabel('Tipo').selectOption({ label: 'Taller' });
  // Pone fechas que caen fuera de las del festival.
  await form.getByLabel('Inicio').fill('2027-03-01T10:00');
  await form.getByLabel('Término').fill('2027-03-01T12:00');
  await form.getByRole('button', { name: 'Crear actividad' }).click();
  // Debe salir un mensaje de error y no guardarse nada.
  await expect(form.getByText(/dentro de las fechas|fuera de/i).first()).toBeVisible();
  expect(sql(`select count(*) from public.eventos where nombre = '${NOMBRE}'`)).toBe('0');
});

test('publicar sin lugar falla y el evento sigue en borrador (RN-18)', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.tallerPython}/editar`);
  const estado = page.getByRole('region', { name: 'Estado' });
  // Intenta publicar un evento al que le falta el lugar.
  await estado.getByRole('button', { name: 'Publicar' }).click();
  // Debe avisar del problema y el evento sigue como borrador en la base.
  await expect(estado.getByRole('alert')).toBeVisible();
  expect(sql(`select estado from public.eventos where id = '${ID.tallerPython}'`)).toBe('borrador');
});
