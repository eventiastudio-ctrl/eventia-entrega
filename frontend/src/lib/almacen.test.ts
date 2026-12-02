import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  borrarDatosLocales,
  encolar,
  guardarError,
  leerErrores,
  quitarErrores,
  guardarCredencial,
  guardarPrecarga,
  leerCola,
  leerCredencial,
  leerPrecarga,
  marcarAsistio,
  purgarVencidas,
} from './almacen';
import type { Precarga } from './offline';

const precarga = (id: string, expira: string): Precarga => ({
  evento_id: id,
  descargado_en: '2026-11-22T17:00:00Z',
  evento: {
    id,
    nombre: id,
    inicia_en: '2026-11-22T17:00:00Z',
    termina_en: expira,
    expira_en: expira,
    aforo_maximo: null,
    requiere_inscripcion: true,
    permite_excepcional: false,
    capacidad_disponible: null,
    inscritos_confirmados: 1,
    excepcionales: 0,
  },
  filas: [{ codigo: 'c', perfil_id: 'p1', nombre: 'Ana', correo: 'a@x', inscrito: true, revocada: false, ya_asistio: false }],
});

describe('almacén IndexedDB (06, RNF16, RNF17)', () => {
  it('guarda y lee precarga, credencial y cola; marca asistencia en la precarga', async () => {
    await guardarPrecarga(precarga('e1', '2026-11-22T20:00:00Z'));
    await guardarCredencial({ perfil_id: 'yo', codigo: 'x', nombre: 'Yo', estado: 'activa', cacheado_en: 'ahora' });
    await encolar({ id_cliente: 'i1', evento_id: 'e1', registrado_por: 'yo', tipo: 'inscrito', metodo: 'qr', escaneado_en: 'h', estado_local: 'pendiente', intentos: 0 });
    await marcarAsistio('e1', 'p1');
    expect((await leerPrecarga('e1'))?.filas[0]?.ya_asistio).toBe(true);
    expect((await leerCredencial('yo'))?.codigo).toBe('x');
    expect(await leerCola()).toHaveLength(1);
  });
  it('purga las precargas vencidas (RNF16 c)', async () => {
    await guardarPrecarga(precarga('vieja', '2026-11-20T20:00:00Z'));
    expect(await purgarVencidas(Date.parse('2026-11-22T18:00:00Z'))).toBe(1);
    expect(await leerPrecarga('vieja')).toBeUndefined();
    expect(await leerPrecarga('e1')).toBeDefined();
  });
  it('O10: cerrar sesión borra precarga y credencial, no la cola', async () => {
    await borrarDatosLocales();
    expect(await leerPrecarga('e1')).toBeUndefined();
    expect(await leerCredencial('yo')).toBeUndefined();
    expect(await leerCola()).toHaveLength(1);
  });
});

describe('errores pendientes (RNF21)', () => {
  const error = (n: number) => ({ ruta: `/r${n}`, mensaje: `m${n}`, version_app: '0.1.0', navegador: 'Chrome 140', origen: 'app' as const });
  it('guarda como mucho 50 y descarta los más viejos', async () => {
    for (let n = 1; n <= 55; n++) await guardarError(error(n));
    const lote = await leerErrores(100);
    expect(lote).toHaveLength(50);
    expect(lote[0]?.error.ruta).toBe('/r6');
    await quitarErrores(lote.slice(0, 20).map((x) => x.llave));
    expect((await leerErrores(100))[0]?.error.ruta).toBe('/r26');
    expect(await leerErrores(5)).toHaveLength(5);
  });
  it('cerrar sesión no los borra (no tienen datos personales)', async () => {
    const antes = (await leerErrores(100)).length;
    await borrarDatosLocales();
    expect(await leerErrores(100)).toHaveLength(antes);
  });
});
