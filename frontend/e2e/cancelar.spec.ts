// 03 §15 Cancelar un evento (cascada): RN-04, RN-06, D8. Todas sus actividades pasan a cancelado,
// cada inscrito recibe un aviso y el evento sale del catálogo. Al final se restauran los estados.
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, iniciarSesion, sql } from './ayudas';

const CONGRESO = '00000000-0000-4000-c000-000000000010';
const ARBOL = `(id = '${CONGRESO}' or evento_padre_id = '${CONGRESO}')`;
let desde = '';
let estados: [string, string][] = [];
test.beforeAll(() => {
  desde = ahoraBd();
  estados = sql(`select id, estado from public.eventos where ${ARBOL} order by id`)
    .split('\n')
    .map((l) => l.split('|') as [string, string]);
});
test.afterAll(() => {
  sql(estados.map(([id, estado]) => `update public.eventos set estado = '${estado}' where id = '${id}';`).join('\n'));
  borrarAvisosDesde(desde);
});

test('cancelar el evento raíz cancela sus actividades y avisa a los inscritos', async ({ page }) => {
  const inscritos = Number(sql(`select count(distinct i.perfil_id) from public.inscripciones i join public.eventos e on e.id = i.evento_id
                                where e.evento_padre_id = '${CONGRESO}' and i.estado = 'confirmada'`));
  expect(inscritos).toBeGreaterThan(0);

  await iniciarSesion(page, 'organizador2');
  await page.goto(`/organizar/${CONGRESO}/editar`);
  const estado = page.getByRole('region', { name: 'Estado' });
  await estado.getByRole('button', { name: 'Cancelar', exact: true }).click();
  const confirmar = page.getByRole('alertdialog');
  await expect(confirmar).toContainText('Sus actividades también se cancelan');
  await confirmar.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(page.getByText('Cancelado').first()).toBeVisible();

  // RN-04 y RN-06: todo el árbol queda cancelado, también la actividad que ya estaba cerrada.
  expect(sql(`select string_agg(distinct estado, ',') from public.eventos where ${ARBOL}`)).toBe('cancelado');
  // D8: un aviso por persona inscrita, ligado al evento raíz.
  expect(Number(sql(`select count(distinct perfil_id) from public.notificaciones where tipo = 'evento_cancelado' and evento_id = '${CONGRESO}' and creado_en >= '${desde}'`))).toBe(inscritos);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Semana Cultural 2026' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Congreso de Ingeniería de Software 2026' })).toHaveCount(0);
});
