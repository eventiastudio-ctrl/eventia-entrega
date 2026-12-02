import { describe, expect, it, vi } from 'vitest';
import { copiarTexto } from './portapapeles';

describe('copiarTexto (hallazgo 07): copiar también en http por IP', () => {
  it('usa la API moderna cuando existe', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const clasico = vi.fn(() => false);
    expect(await copiarTexto('hola', { clipboard: { writeText }, copiarClasico: clasico })).toBe(true);
    expect(writeText).toHaveBeenCalledWith('hola');
    expect(clasico).not.toHaveBeenCalled();
  });

  it('sin navigator.clipboard (http) cae al método clásico', async () => {
    const clasico = vi.fn(() => true);
    expect(await copiarTexto('hola', { clipboard: undefined, copiarClasico: clasico })).toBe(true);
    expect(clasico).toHaveBeenCalledWith('hola');
  });

  it('si la API rechaza (permiso), también cae al clásico', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    const clasico = vi.fn(() => true);
    expect(await copiarTexto('x', { clipboard: { writeText }, copiarClasico: clasico })).toBe(true);
  });

  it('si nada funciona devuelve false para que la pantalla lo avise', async () => {
    expect(await copiarTexto('x', { clipboard: undefined, copiarClasico: () => false })).toBe(false);
  });
});
