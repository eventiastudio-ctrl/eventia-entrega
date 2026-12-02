import { describe, expect, it } from 'vitest';
import { barrasDe, grupoTipo, numeroSerie } from './boleto';
import { TIPOS_EVENTO } from './solicitud';

const ID = '00000000-0000-4000-c000-000000000001';

describe('grupoTipo (cartulina por tipo de evento, D71)', () => {
  it('todo tipo cae en un grupo del 1 al 4', () => {
    for (const t of Object.keys(TIPOS_EVENTO)) expect([1, 2, 3, 4]).toContain(grupoTipo(t));
  });
  it('los tipos afines comparten cartulina', () => {
    expect(grupoTipo('congreso')).toBe(grupoTipo('conferencia'));
    expect(grupoTipo('feria')).toBe(grupoTipo('baile'));
    expect(grupoTipo('concurso')).toBe(grupoTipo('taller'));
  });
  it('un tipo desconocido usa el grupo 1', () => expect(grupoTipo('x')).toBe(1));
});

describe('numeroSerie (no cambia al filtrar: sale del id)', () => {
  it('cuatro dígitos con «Nº»', () => expect(numeroSerie(ID)).toMatch(/^Nº \d{4}$/));
  it('el mismo id da siempre el mismo número', () => expect(numeroSerie(ID)).toBe(numeroSerie(ID)));
  it('ids distintos suelen dar números distintos', () =>
    expect(numeroSerie(ID)).not.toBe(numeroSerie('00000000-0000-4000-c000-000000000002')));
});

describe('barrasDe (código de barras decorativo)', () => {
  const b = barrasDe(ID);
  it('es estable y cabe en su caja', () => {
    expect(barrasDe(ID)).toEqual(b);
    const fin = b.at(-1)!;
    expect(fin.x + fin.ancho).toBeLessThanOrEqual(42);
  });
  it('barras de 1 a 3 unidades sin encimarse', () => {
    for (const [i, x] of b.entries()) {
      expect(x.ancho).toBeGreaterThanOrEqual(1);
      expect(x.ancho).toBeLessThanOrEqual(3);
      if (i > 0) expect(x.x).toBeGreaterThan(b[i - 1]!.x + b[i - 1]!.ancho - 0.001);
    }
  });
});
