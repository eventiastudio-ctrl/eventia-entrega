// Validación de formularios de cuenta (RF01, 03 §1). Reglas de D41 (2026-11-21):
// contraseña de 8 o más con letras y números (igual que supabase/config.toml) y
// teléfono opcional de 10 dígitos de México, guardado solo con dígitos.
// La BD vuelve a validar el teléfono con un CHECK (migración 008).

export const CONTRASENA_MIN = 8;
export const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO = /^[0-9]{10}$/;

export type CamposRegistro = {
  nombre: string;
  correo: string;
  telefono: string;
  contrasena: string;
  confirmacion: string;
};

export type DatosRegistro = { nombre: string; correo: string; telefono: string | null; contrasena: string };

type Errores<K extends string> = Partial<Record<K, string>>;

/** Quita separadores comunes (espacios, guiones, puntos, paréntesis). Vacío → null. */
export function normalizarTelefono(valor: string): string | null {
  const limpio = valor.replace(/[\s\-.()]/g, '');
  return limpio === '' ? null : limpio;
}

export function mensajeContrasena(contrasena: string): string | null {
  if (contrasena.length < CONTRASENA_MIN || !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(contrasena) || !/[0-9]/.test(contrasena)) {
    return `Usa al menos ${CONTRASENA_MIN} caracteres, con letras y números.`;
  }
  return null;
}

export function validarRegistro(c: CamposRegistro): {
  errores: Errores<keyof CamposRegistro>;
  datos: DatosRegistro | null;
} {
  const errores: Errores<keyof CamposRegistro> = {};
  const nombre = c.nombre.trim().replace(/\s+/g, ' ');
  const correo = c.correo.trim().toLowerCase();
  const telefono = normalizarTelefono(c.telefono);

  if (nombre === '') errores.nombre = 'Escribe tu nombre completo.';
  else if (nombre.length > 150) errores.nombre = 'El nombre es demasiado largo.';
  if (!CORREO.test(correo)) errores.correo = 'Escribe un correo válido.';
  if (telefono !== null && !TELEFONO.test(telefono)) errores.telefono = 'El teléfono debe tener 10 dígitos.';
  const errorContrasena = mensajeContrasena(c.contrasena);
  if (errorContrasena) errores.contrasena = errorContrasena;
  if (c.confirmacion !== c.contrasena) errores.confirmacion = 'Las contraseñas no coinciden.';

  const ok = Object.keys(errores).length === 0;
  return { errores, datos: ok ? { nombre, correo, telefono, contrasena: c.contrasena } : null };
}

export function validarInicioSesion(c: { correo: string; contrasena: string }): {
  errores: Errores<'correo' | 'contrasena'>;
} {
  const errores: Errores<'correo' | 'contrasena'> = {};
  if (c.correo.trim() === '') errores.correo = 'Escribe tu correo.';
  if (c.contrasena === '') errores.contrasena = 'Escribe tu contraseña.';
  return { errores };
}

/** P3 (RF20): nombre y teléfono editables. El correo cambia aparte (validarCorreoNuevo). */
export function validarPerfil(c: { nombre: string; telefono: string }): {
  errores: Errores<'nombre' | 'telefono'>;
  datos: { nombre: string; telefono: string | null } | null;
} {
  const errores: Errores<'nombre' | 'telefono'> = {};
  const nombre = c.nombre.trim().replace(/\s+/g, ' ');
  const telefono = normalizarTelefono(c.telefono);
  if (nombre === '') errores.nombre = 'Escribe tu nombre completo.';
  else if (nombre.length > 150) errores.nombre = 'El nombre es demasiado largo.';
  if (telefono !== null && !TELEFONO.test(telefono)) errores.telefono = 'El teléfono debe tener 10 dígitos.';
  return { errores, datos: Object.keys(errores).length === 0 ? { nombre, telefono } : null };
}

/** Cambio de correo (RF20, RN-92): lo confirma Supabase Auth por correo. */
export function validarCorreoNuevo(valor: string, actual: string): { error: string | null; correo: string } {
  const correo = valor.trim().toLowerCase();
  if (!CORREO.test(correo)) return { error: 'Escribe un correo válido.', correo };
  if (correo === actual.trim().toLowerCase()) return { error: 'Es igual a tu correo actual.', correo };
  return { error: null, correo };
}
