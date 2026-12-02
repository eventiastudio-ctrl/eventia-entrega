import { describe, expect, it } from 'vitest';
import { MENSAJE_GENERICO } from './errores';
import { traducirErrorAuth } from './erroresAuth';

describe('traducirErrorAuth (03 §1)', () => {
  it('credenciales inválidas: mensaje genérico que no revela qué campo falló', () => {
    const texto = traducirErrorAuth({ code: 'invalid_credentials', message: 'Invalid login credentials' });
    expect(texto).toBe('Correo o contraseña incorrectos.');
  });

  it('A2: correo ya registrado', () => {
    expect(traducirErrorAuth({ code: 'user_already_exists' })).toMatch(/Ya existe una cuenta/);
    expect(traducirErrorAuth({ code: 'email_exists' })).toMatch(/Ya existe una cuenta/);
  });

  it('límites de Auth (RN-103) usan el texto de DEMASIADOS_INTENTOS', () => {
    expect(traducirErrorAuth({ code: 'over_request_rate_limit' })).toBe('Demasiados intentos. Espera un momento.');
  });

  it('contraseña débil', () => {
    expect(traducirErrorAuth({ code: 'weak_password' })).toMatch(/8 caracteres/);
  });

  it('P34: la contraseña nueva debe ser distinta', () => {
    expect(traducirErrorAuth({ code: 'same_password' })).toMatch(/distinta/);
  });

  it('P34: enlace vencido', () => {
    expect(traducirErrorAuth({ code: 'otp_expired' })).toMatch(/venció/);
  });

  it('sin conexión', () => {
    expect(traducirErrorAuth(new TypeError('Failed to fetch'))).toMatch(/conexión/);
  });

  it('nunca muestra el mensaje crudo', () => {
    expect(traducirErrorAuth({ code: 'otra_cosa', message: 'Database error saving new user' })).toBe(MENSAJE_GENERICO);
    expect(traducirErrorAuth(null)).toBe(MENSAJE_GENERICO);
  });
});
