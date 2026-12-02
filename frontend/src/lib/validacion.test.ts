import { describe, expect, it } from 'vitest';
import {
  CONTRASENA_MIN,
  normalizarTelefono,
  validarCorreoNuevo,
  validarInicioSesion,
  validarPerfil,
  validarRegistro,
} from './validacion';

const valido = {
  nombre: '  Ana López ',
  correo: ' Ana@Correo.MX ',
  telefono: '999 123-4567',
  contrasena: 'secreta12',
  confirmacion: 'secreta12',
};

describe('validarRegistro (RF01, D41)', () => {
  it('acepta datos válidos y los normaliza', () => {
    const r = validarRegistro(valido);
    expect(r.errores).toEqual({});
    expect(r.datos).toEqual({
      nombre: 'Ana López',
      correo: 'ana@correo.mx',
      telefono: '9991234567',
      contrasena: 'secreta12',
    });
  });

  it('el teléfono es opcional', () => {
    expect(validarRegistro({ ...valido, telefono: '  ' }).datos?.telefono).toBeNull();
  });

  it('exige nombre y correo con formato', () => {
    const r = validarRegistro({ ...valido, nombre: ' ', correo: 'ana@' });
    expect(Object.keys(r.errores).sort()).toEqual(['correo', 'nombre']);
    expect(r.datos).toBeNull();
  });

  it(`contraseña de ${CONTRASENA_MIN}+ con letras y números`, () => {
    expect(validarRegistro({ ...valido, contrasena: 'abc123', confirmacion: 'abc123' }).errores.contrasena).toBeTruthy();
    expect(validarRegistro({ ...valido, contrasena: 'solotexto', confirmacion: 'solotexto' }).errores.contrasena).toBeTruthy();
    expect(validarRegistro({ ...valido, contrasena: '12345678', confirmacion: '12345678' }).errores.contrasena).toBeTruthy();
  });

  it('las contraseñas deben coincidir (03 §1)', () => {
    expect(validarRegistro({ ...valido, confirmacion: 'otra1234' }).errores.confirmacion).toBeTruthy();
  });

  it('teléfono de 10 dígitos', () => {
    expect(validarRegistro({ ...valido, telefono: '99912345' }).errores.telefono).toBeTruthy();
    expect(validarRegistro({ ...valido, telefono: '+52 999 123 4567' }).errores.telefono).toBeTruthy();
  });
});

describe('normalizarTelefono', () => {
  it('quita espacios, guiones, puntos y paréntesis', () => {
    expect(normalizarTelefono('(999) 123-45.67')).toBe('9991234567');
    expect(normalizarTelefono('')).toBeNull();
  });
  it('deja intacto lo que no es separador para que la validación lo rechace', () => {
    expect(normalizarTelefono('999abc4567')).toBe('999abc4567');
  });
});

describe('validarInicioSesion', () => {
  it('exige correo y contraseña, sin revelar reglas de la contraseña', () => {
    expect(validarInicioSesion({ correo: '', contrasena: '' }).errores).toEqual({
      correo: 'Escribe tu correo.',
      contrasena: 'Escribe tu contraseña.',
    });
    expect(validarInicioSesion({ correo: 'a@b.mx', contrasena: 'x' }).errores).toEqual({});
  });
});

describe('validarPerfil (P3, RF20)', () => {
  it('normaliza nombre y teléfono', () => {
    expect(validarPerfil({ nombre: ' Ana  López ', telefono: '(999) 123-4567' })).toEqual({
      errores: {},
      datos: { nombre: 'Ana López', telefono: '9991234567' },
    });
  });
  it('teléfono vacío → null; nombre obligatorio; teléfono de 10 dígitos', () => {
    expect(validarPerfil({ nombre: 'Ana', telefono: '' }).datos?.telefono).toBeNull();
    const r = validarPerfil({ nombre: ' ', telefono: '123' });
    expect(Object.keys(r.errores).sort()).toEqual(['nombre', 'telefono']);
    expect(r.datos).toBeNull();
  });
});

describe('validarCorreoNuevo (RF20, RN-92)', () => {
  it('exige formato y que sea distinto del actual', () => {
    expect(validarCorreoNuevo(' Nuevo@Correo.mx ', 'ana@correo.mx')).toEqual({ error: null, correo: 'nuevo@correo.mx' });
    expect(validarCorreoNuevo('ana@correo.mx', 'ANA@correo.mx').error).toMatch(/igual/);
    expect(validarCorreoNuevo('ana@', 'ana@correo.mx').error).toMatch(/válido/);
  });
});
