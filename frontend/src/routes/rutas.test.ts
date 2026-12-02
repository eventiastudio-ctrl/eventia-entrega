import { describe, expect, it } from 'vitest';
import { RUTAS } from './rutas';

describe('RUTAS (05-contratos-rpc.md §Rutas)', () => {
  it('no repite paths', () => {
    const paths = RUTAS.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('cubre las 35 pantallas P1…P35', () => {
    const cubiertas = new Set<number>();
    for (const r of RUTAS) {
      const m = r.pantalla.match(/^P(\d+)(?:–P(\d+))?$/);
      if (!m) continue;
      const desde = Number(m[1]);
      const hasta = Number(m[2] ?? m[1]);
      for (let i = desde; i <= hasta; i++) cubiertas.add(i);
    }
    expect([...cubiertas].sort((a, b) => a - b)).toEqual(Array.from({ length: 35 }, (_, i) => i + 1));
  });
});
