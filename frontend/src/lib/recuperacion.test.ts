import { describe, expect, it } from 'vitest';
import { errorDeEnlace, validarNuevaContrasena } from './recuperacion';

describe('errorDeEnlace (P34)', () => {
  it('sin error en la URL → null', () => {
    expect(errorDeEnlace('')).toBeNull();
    expect(errorDeEnlace('#access_token=x&type=recovery')).toBeNull();
  });
  it('enlace vencido o inválido → mensaje en español, sin texto crudo', () => {
    const vencido = '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired';
    expect(errorDeEnlace(vencido)).toBe('El enlace no es válido o ya venció. Pide uno nuevo.');
    expect(errorDeEnlace('?error=server_error&error_code=unexpected_failure')).toBe(
      'El enlace no es válido o ya venció. Pide uno nuevo.',
    );
  });
});

describe('validarNuevaContrasena (P34, RN-104)', () => {
  it('aplica RN-104 y exige que coincidan', () => {
    expect(validarNuevaContrasena({ contrasena: 'nueva1234', confirmacion: 'nueva1234' })).toEqual({});
    expect(validarNuevaContrasena({ contrasena: 'corta', confirmacion: 'corta' }).contrasena).toMatch(/8 caracteres/);
    expect(validarNuevaContrasena({ contrasena: 'nueva1234', confirmacion: 'otra1234' }).confirmacion).toMatch(
      /no coinciden/,
    );
  });
});
