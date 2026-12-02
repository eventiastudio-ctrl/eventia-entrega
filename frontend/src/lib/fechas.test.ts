import { describe, expect, it } from 'vitest';
import { formatearDia, formatearFechaHora, formatearHora, ZONA_HORARIA } from './fechas';

describe('fechas (CONTRIBUTING.md regla 9: UTC en BD, mostrar America/Merida)', () => {
  it('usa la zona de Mérida', () => {
    expect(ZONA_HORARIA).toBe('America/Merida');
  });

  it('convierte UTC a hora de Mérida (UTC−6)', () => {
    expect(formatearHora('2026-12-10T18:00:00Z')).toBe('12:00');
  });

  it('formatea fecha y hora en español', () => {
    const texto = formatearFechaHora('2026-12-10T18:00:00Z');
    expect(texto).toMatch(/10/);
    expect(texto).toMatch(/dic/i);
    expect(texto).toMatch(/12:00/);
  });
});

describe('formatearDia (fechas de día, sin hora: RN-14)', () => {
  it('no se corre de día por la zona horaria', () => {
    expect(formatearDia('2026-12-01')).toBe('1 dic 2026');
    expect(formatearDia('2026-01-31')).toBe('31 ene 2026');
  });
});
