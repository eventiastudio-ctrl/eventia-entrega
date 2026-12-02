import { describe, expect, it } from 'vitest';
import { CLAVE_PALETA, guardarPaleta, leerPaleta, PALETAS, radioRevelado } from './estilo';

function almacen(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return {
    getItem: (k: string) => datos[k] ?? null,
    setItem: (k: string, v: string) => void (datos[k] = v),
    datos,
  };
}

describe('paletas del estilo Ticket (D71)', () => {
  it('las once del PDF del equipo, Jacaranda primero', () => {
    expect(PALETAS).toHaveLength(11);
    expect(PALETAS[0].id).toBe('jacaranda');
  });
  it('seis con talón y cinco con código de barras', () => {
    expect(PALETAS.filter((p) => p.forma === 'talon')).toHaveLength(6);
    expect(PALETAS.filter((p) => p.forma === 'barras')).toHaveLength(5);
  });
  it('sin nada guardado: Jacaranda', () => expect(leerPaleta(almacen())).toBe('jacaranda'));
  it('lee la guardada', () => expect(leerPaleta(almacen({ [CLAVE_PALETA]: 'oceano' }))).toBe('oceano'));
  it('un valor desconocido (o un estilo viejo, «7») vuelve a Jacaranda', () => {
    expect(leerPaleta(almacen({ [CLAVE_PALETA]: 'x' }))).toBe('jacaranda');
    expect(leerPaleta(almacen({ [CLAVE_PALETA]: '7' }))).toBe('jacaranda');
  });
  it('sin almacenamiento (modo privado) no falla', () => {
    const roto = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } };
    expect(leerPaleta(roto)).toBe('jacaranda');
    expect(() => guardarPaleta('negro', roto)).not.toThrow();
  });
  it('guarda', () => {
    const a = almacen();
    guardarPaleta('vino', a);
    expect(a.datos[CLAVE_PALETA]).toBe('vino');
  });
  it('index.html conoce las mismas paletas con código de barras', async () => {
    const { readFileSync } = await import('node:fs');
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    for (const p of PALETAS) expect(html).toContain(p.forma === 'barras' ? `${p.id}:1` : `${p.id}:0`);
  });
});

describe('radioRevelado (transición entre paletas)', () => {
  it('llega a la esquina más lejana', () => expect(radioRevelado(0, 0, 300, 400)).toBe(500));
  it('desde el centro, media diagonal', () => expect(radioRevelado(150, 200, 300, 400)).toBe(250));
  it('desde la esquina inferior derecha', () => expect(radioRevelado(300, 400, 300, 400)).toBe(500));
});
