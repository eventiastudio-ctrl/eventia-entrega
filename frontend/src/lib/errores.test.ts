import { describe, expect, it } from 'vitest';
import { codigoDeError, traducirError, MENSAJE_GENERICO } from './errores';

describe('traducirError (05-contratos-rpc.md §Códigos de error)', () => {
  it('traduce un código conocido', () => {
    expect(traducirError('ACTIVIDAD_LLENA')).toBe('La actividad ya no tiene cupo.');
  });

  it('acepta el error de PostgREST con el código en message', () => {
    expect(traducirError({ message: 'YA_INSCRITO', code: 'P0001' })).toBe('Ya estás inscrito.');
  });

  it('nunca muestra mensajes crudos de Postgres', () => {
    const crudo = { message: 'duplicate key value violates unique constraint "x"', code: '23505' };
    expect(traducirError(crudo)).toBe(MENSAJE_GENERICO);
    expect(traducirError(new Error('boom'))).toBe(MENSAJE_GENERICO);
    expect(traducirError(null)).toBe(MENSAJE_GENERICO);
  });

  it('distingue los motivos de invitación', () => {
    expect(traducirError('INVITACION_VENCIDA')).toMatch(/venció/);
  });

  it('el traslape de una colaboración dice que hay conflicto de horario (RN-27a)', () => {
    expect(traducirError('COLABORACION_TRASLAPADA')).toMatch(/conflicto de horario/);
  });

  it('extrae el código solo si es uno del contrato', () => {
    expect(codigoDeError({ message: 'SIN_PERMISO' })).toBe('SIN_PERMISO');
    expect(codigoDeError({ message: 'otra cosa' })).toBeNull();
  });
});
