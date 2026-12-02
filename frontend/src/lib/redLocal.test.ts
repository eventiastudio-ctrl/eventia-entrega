import { describe, expect, it } from 'vitest';
import { urlSupabase } from './redLocal';

const LOCAL = 'http://127.0.0.1:54321';

describe('urlSupabase (probar desde el teléfono en la red local)', () => {
  it('en la misma PC usa la URL configurada', () => {
    expect(urlSupabase(LOCAL, { hostname: 'localhost', origin: 'http://localhost:5173' })).toBe(LOCAL);
    expect(urlSupabase(LOCAL, { hostname: '127.0.0.1', origin: 'http://127.0.0.1:5173' })).toBe(LOCAL);
  });

  it('desde otro dispositivo, con Supabase local, pasa por el servidor de Vite', () => {
    expect(urlSupabase(LOCAL, { hostname: '192.168.1.40', origin: 'http://192.168.1.40:5173' })).toBe(
      'http://192.168.1.40:5173',
    );
    expect(urlSupabase('http://localhost:54321', { hostname: 'mipc.local', origin: 'http://mipc.local:4173' })).toBe(
      'http://mipc.local:4173',
    );
  });

  it('con Supabase en la nube nunca cambia la URL', () => {
    const nube = 'https://abc.supabase.co';
    expect(urlSupabase(nube, { hostname: '192.168.1.40', origin: 'http://192.168.1.40:5173' })).toBe(nube);
  });

  it('sin ubicación (fuera del navegador) usa la URL configurada', () => {
    expect(urlSupabase(LOCAL, undefined)).toBe(LOCAL);
  });
});
