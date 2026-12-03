// Cancelar un evento (cascada): RN-04, RN-06, D8. Todas sus actividades pasan a cancelado,
// cada inscrito recibe un aviso y el evento sale del catálogo. Al final se restauran los estados.
// Herramientas de Playwright y ayudas del proyecto (hora de la base, borrar avisos, iniciar sesión y ejecutar SQL).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, iniciarSesion, sql } from './ayudas';

// Datos de partida: el id del Congreso y un atajo de SQL que abarca al congreso y a todas sus actividades (su "árbol").
const CONGRESO = '00000000-0000-4000-c000-000000000010';
const ARBOL = `(id = '${CONGRESO}' or evento_padre_id = '${CONGRESO}')`;
// Aquí se guardan la hora de inicio y el estado original de cada evento, para restaurarlos al final.
let desde = '';
let estados: [string, string][] = [];
// Antes de la prueba: anota la hora y guarda el estado actual de todo el árbol de eventos.
test.beforeAll(() => {
  desde = ahoraBd();
  estados = sql(`select id, estado from public.eventos where ${ARBOL} order by id`)
    .split('\n')
    .map((l) => l.split('|') as [string, string]);
});
// Al terminar: devuelve cada evento a su estado original y borra los avisos creados, para no dejar rastro.
test.afterAll(() => {
  sql(estados.map(([id, estado]) => `update public.eventos set estado = '${estado}' where id = '${id}';`).join('\n'));
  borrarAvisosDesde(desde);
});

// Prueba: al cancelar el evento raíz se cancelan sus actividades y se avisa a cada inscrito.
test('cancelar el evento raíz cancela sus actividades y avisa a los inscritos', async ({ page }) => {
  // Cuenta cuántas personas distintas tienen inscripción confirmada en las actividades; debe haber al menos una.
  const inscritos = Number(sql(`select count(distinct i.perfil_id) from public.inscripciones i join public.eventos e on e.id = i.evento_id
                                where e.evento_padre_id = '${CONGRESO}' and i.estado = 'confirmada'`));
  expect(inscritos).toBeGreaterThan(0);

  // Entra como organizador, abre la edición del congreso y pulsa Cancelar. Aparece una confirmación que advierte que las actividades también se cancelan, y se confirma.
  await iniciarSesion(page, 'organizador2');
  await page.goto(`/organizar/${CONGRESO}/editar`);
  const estado = page.getByRole('region', { name: 'Estado' });
  await estado.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const confirmar = page.getByRole('alertdialog');
  await expect(confirmar).toContainText('Sus actividades también se cancelan');
  await confirmar.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(page.getByText('Cancelado').first()).toBeVisible();

  // Resultados esperados en la base: todo el árbol queda "cancelado" y hay un aviso por cada persona inscrita.
  // RN-04 y RN-06: todo el árbol queda cancelado, también la actividad que ya estaba cerrada.
  expect(sql(`select string_agg(distinct estado, ',') from public.eventos where ${ARBOL}`)).toBe('cancelado');
  // D8: un aviso por persona inscrita, ligado al evento raíz.
  expect(Number(sql(`select count(distinct perfil_id) from public.notificaciones where tipo = 'evento_cancelado' and evento_id = '${CONGRESO}' and creado_en >= '${desde}'`))).toBe(inscritos);

  // Por último, en el catálogo público el congreso ya no aparece, y otro evento (Semana Cultural) sí, para confirmar que la página funciona.
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Semana Cultural 2026' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Congreso de Ingeniería de Software 2026' })).toHaveCount(0);
});
