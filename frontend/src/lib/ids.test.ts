import { describe, expect, it } from 'vitest';
import { nuevoIdCliente } from './ids';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('nuevoIdCliente (id_cliente de RN-57)', () => {
  it('usa crypto.randomUUID cuando existe (https o localhost)', () => {
    const c = { randomUUID: () => '11111111-1111-4111-8111-111111111111', getRandomValues: () => { throw new Error('no'); } };
    expect(nuevoIdCliente(c as unknown as Crypto)).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('sin randomUUID (http por IP en el teléfono) arma un UUID v4 con getRandomValues', () => {
    const c = { getRandomValues: (a: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(a) };
    const id = nuevoIdCliente(c as unknown as Crypto);
    expect(id).toMatch(UUID_V4);
  });

  it('no repite identificadores', () => {
    const c = { getRandomValues: (a: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(a) } as unknown as Crypto;
    const ids = new Set(Array.from({ length: 500 }, () => nuevoIdCliente(c)));
    expect(ids.size).toBe(500);
  });
});
