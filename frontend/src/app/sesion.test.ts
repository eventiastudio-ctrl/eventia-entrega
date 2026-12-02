import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {} }));
vi.mock('../lib/almacen', () => ({ borrarDatosLocales: vi.fn(async () => undefined), purgarVencidas: vi.fn() }));
const { limpiarAlSalir } = await import('./sesion');
const { borrarDatosLocales } = await import('../lib/almacen');

describe('limpiarAlSalir (auditoría A-03: equipo compartido)', () => {
  it('al cerrar sesión vacía la caché de consultas y los datos locales', () => {
    const cliente = new QueryClient();
    cliente.setQueryData(['solicitudes', 'bandeja'], [{ id: 'de la persona anterior' }]);
    limpiarAlSalir('SIGNED_OUT', cliente);
    expect(cliente.getQueryData(['solicitudes', 'bandeja'])).toBeUndefined();
    expect(borrarDatosLocales).toHaveBeenCalledTimes(1);
  });
  it('otros eventos no tocan nada', () => {
    const cliente = new QueryClient();
    cliente.setQueryData(['perfil', 'u1'], { nombre: 'Pablo' });
    limpiarAlSalir('TOKEN_REFRESHED', cliente);
    expect(cliente.getQueryData(['perfil', 'u1'])).toEqual({ nombre: 'Pablo' });
  });
});
