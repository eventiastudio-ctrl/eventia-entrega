import { describe, expect, it } from 'vitest';
import { estadoVisible, filtrarCatalogo, normalizar, rangoFechas, type EventoCatalogo } from './catalogo';

const ev = (o: Partial<EventoCatalogo>): EventoCatalogo => ({
  id: 'x',
  evento_padre_id: null,
  nombre: 'Evento',
  tipo: 'feria',
  lugar: 'Aula Magna',
  organizacion_nombre: 'Facultad de Matemáticas',
  inicia_en: '2026-12-10T16:00:00Z',
  termina_en: '2026-12-10T20:00:00Z',
  ...o,
});
// 2026-12-01 09:00 en Mérida (UTC-6)
const AHORA = new Date('2026-12-01T15:00:00Z');

describe('normalizar', () => {
  it('ignora mayúsculas y acentos', () => expect(normalizar('  Matemáticas ')).toBe('matematicas'));
});

describe('filtrarCatalogo (P5, RF19)', () => {
  const lista = [
    ev({ id: 'a', nombre: 'Semana Cultural', tipo: 'semana_cultural', inicia_en: '2026-12-01T14:00:00Z', termina_en: '2026-12-05T23:00:00Z' }),
    ev({ id: 'b', nombre: 'Feria Tecnológica', tipo: 'feria', inicia_en: '2026-12-20T15:00:00Z', termina_en: '2026-12-20T22:00:00Z' }),
    ev({ id: 'c', nombre: 'Taller de danza', tipo: 'taller', evento_padre_id: 'a' }),
    ev({ id: 'd', nombre: 'Congreso', tipo: 'congreso', lugar: 'Centro de Convenciones', inicia_en: '2027-02-01T15:00:00Z', termina_en: '2027-02-02T22:00:00Z' }),
  ];
  const ids = (f: Parameters<typeof filtrarCatalogo>[1]) => filtrarCatalogo(lista, f, AHORA).map((e) => e.id);

  it('solo eventos raíz, ordenados por inicio (las actividades van en P6)', () =>
    expect(ids({ texto: '', tipo: '', fecha: '' })).toEqual(['a', 'b', 'd']));
  it('busca en nombre, lugar y organización sin acentos', () => {
    expect(ids({ texto: 'tecnologica', tipo: '', fecha: '' })).toEqual(['b']);
    expect(ids({ texto: 'convenciones', tipo: '', fecha: '' })).toEqual(['d']);
    expect(ids({ texto: 'MATEMATICAS', tipo: '', fecha: '' })).toEqual(['a', 'b', 'd']);
  });
  it('sin coincidencias, lista vacía', () => expect(ids({ texto: 'inexistente', tipo: '', fecha: '' })).toEqual([]));
  it('combina texto, tipo y fecha (intersección)', () => {
    expect(ids({ texto: 'matematicas', tipo: 'feria', fecha: '30' })).toEqual(['b']);
    expect(ids({ texto: 'matematicas', tipo: 'feria', fecha: 'hoy' })).toEqual([]);
  });
  it('filtra por tipo', () => expect(ids({ texto: '', tipo: 'feria', fecha: '' })).toEqual(['b']));
  it('fecha: hoy (en Mérida), próximos 7 y 30 días, por traslape', () => {
    expect(ids({ texto: '', tipo: '', fecha: 'hoy' })).toEqual(['a']);
    expect(ids({ texto: '', tipo: '', fecha: '7' })).toEqual(['a']);
    expect(ids({ texto: '', tipo: '', fecha: '30' })).toEqual(['a', 'b']);
  });
});

describe('rangoFechas (America/Merida)', () => {
  it('mismo día: fecha y horas', () =>
    expect(rangoFechas('2026-12-10T16:00:00Z', '2026-12-10T20:00:00Z')).toBe('10 dic 2026, 10:00–14:00'));
  it('varios días: de un día a otro', () =>
    expect(rangoFechas('2026-12-01T14:00:00Z', '2026-12-05T23:00:00Z')).toBe('Del 1 dic 2026, 08:00 al 5 dic 2026, 17:00'));
  it('usa el día de Mérida, no el de UTC', () =>
    expect(rangoFechas('2026-12-11T03:00:00Z', '2026-12-11T05:00:00Z')).toBe('10 dic 2026, 21:00–23:00'));
});

describe('Finalizado (D48)', () => {
  it('estadoVisible con inicio (D75): empezado y sin terminar → en-curso', () => {
    expect(estadoVisible('publicado', '2026-12-30T00:00:00Z', AHORA, '2026-11-01T00:00:00Z')).toBe('en-curso');
    expect(estadoVisible('publicado', '2026-12-30T00:00:00Z', AHORA, '2026-12-05T00:00:00Z')).toBe('publicado');
    expect(estadoVisible('borrador', '2026-12-30T00:00:00Z', AHORA, '2026-11-01T00:00:00Z')).toBe('borrador');
  });
  it('estadoVisible: publicado o cerrado ya terminado → finalizado', () => {
    expect(estadoVisible('publicado', '2026-11-30T00:00:00Z', AHORA)).toBe('finalizado');
    expect(estadoVisible('cerrado', '2026-11-30T00:00:00Z', AHORA)).toBe('finalizado');
    expect(estadoVisible('cerrado', '2026-12-30T00:00:00Z', AHORA)).toBe('cerrado');
  });
  it('borrador y cancelado no cambian', () => {
    expect(estadoVisible('borrador', '2026-11-30T00:00:00Z', AHORA)).toBe('borrador');
    expect(estadoVisible('cancelado', '2026-11-30T00:00:00Z', AHORA)).toBe('cancelado');
  });
  it('los finalizados van al final, el más reciente primero', () => {
    const lista = [
      ev({ id: 'viejo', inicia_en: '2026-11-18T15:00:00Z', termina_en: '2026-11-19T00:00:00Z' }),
      ev({ id: 'futuro', inicia_en: '2026-12-10T15:00:00Z', termina_en: '2026-12-10T20:00:00Z' }),
      ev({ id: 'reciente', inicia_en: '2026-11-28T15:00:00Z', termina_en: '2026-11-29T00:00:00Z' }),
      ev({ id: 'en_curso', inicia_en: '2026-11-25T15:00:00Z', termina_en: '2026-12-03T00:00:00Z' }),
    ];
    expect(filtrarCatalogo(lista, { texto: '', tipo: '', fecha: '' }, AHORA).map((e) => e.id)).toEqual([
      'en_curso',
      'futuro',
      'reciente',
      'viejo',
    ]);
  });
});
