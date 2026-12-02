// P34 · Recuperar contraseña (RF16). El enlace del correo de Supabase abre
// /recuperar-contrasena/nueva con una sesión de recuperación (flujo implicit) o,
// si venció, con ?error=…/#error=… en la URL.
import { mensajeContrasena } from './validacion';

export const MENSAJE_ENLACE_INVALIDO = 'El enlace no es válido o ya venció. Pide uno nuevo.';

/** Lee el error que Supabase Auth deja en el hash o la búsqueda. Nunca muestra el texto crudo. */
export function errorDeEnlace(fragmento: string): string | null {
  const parametros = new URLSearchParams(fragmento.replace(/^[#?]/, ''));
  return parametros.has('error') || parametros.has('error_code') ? MENSAJE_ENLACE_INVALIDO : null;
}

export function validarNuevaContrasena(c: { contrasena: string; confirmacion: string }): {
  contrasena?: string;
  confirmacion?: string;
} {
  const errores: { contrasena?: string; confirmacion?: string } = {};
  const e = mensajeContrasena(c.contrasena);
  if (e) errores.contrasena = e;
  if (c.confirmacion !== c.contrasena) errores.confirmacion = 'Las contraseñas no coinciden.';
  return errores;
}
