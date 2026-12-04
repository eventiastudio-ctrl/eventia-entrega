import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
// Sustituye por versiones de mentira los módulos que hablan con el exterior
// (la conexión a la base de datos y el almacenamiento local), para que la prueba
// no dependa de ellos ni toque datos reales.
vi.mock('../lib/supabase', () => ({ supabase: {} }));
vi.mock('../lib/almacen', () => ({ borrarDatosLocales: vi.fn(async () => undefined), purgarVencidas: vi.fn() }));
// Los módulos se cargan después de preparar los sustitutos de arriba, para que
// el código real ya use las versiones de mentira.
const { limpiarAlSalir } = await import('./sesion');
const { borrarDatosLocales } = await import('../lib/almacen');

describe('limpiarAlSalir (auditoría A-03: equipo compartido)', () => {
  // Si alguien cierra sesión en un equipo compartido, la siguiente persona
  // no debe ver datos de la anterior.
  it('al cerrar sesión vacía la caché de consultas y los datos locales', () => {
    const cliente = new QueryClient();
    // Guarda un dato en la memoria de la app, como si perteneciera a la persona anterior.
    cliente.setQueryData(['solicitudes', 'bandeja'], [{ id: 'de la persona anterior' }]);
    limpiarAlSalir('SIGNED_OUT', cliente);
    // Tras cerrar sesión, ese dato ya no debe existir...
    expect(cliente.getQueryData(['solicitudes', 'bandeja'])).toBeUndefined();
    // ...y se debe haber mandado borrar lo guardado en el dispositivo, una sola vez.
    expect(borrarDatosLocales).toHaveBeenCalledTimes(1);
  });
  // Otros avisos de sesión que no son un cierre (como renovar la sesión
  // automáticamente) no deben borrar nada.
  it('otros eventos no tocan nada', () => {
    const cliente = new QueryClient();
    cliente.setQueryData(['perfil', 'u1'], { nombre: 'Pablo' });
    limpiarAlSalir('TOKEN_REFRESHED', cliente);
    // El dato sigue intacto.
    expect(cliente.getQueryData(['perfil', 'u1'])).toEqual({ nombre: 'Pablo' });
  });
});
