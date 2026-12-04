// Capa de datos: cuenta y sesión (Supabase Auth). Cada función lanza el error de Auth si falla, de modo que
// las pantallas tienen un solo camino de error (`catch → traducirErrorAuth`), no dos (`if (error)` y `catch`).
import { supabase } from '../supabase';

export async function iniciarSesion(correo: string, contrasena: string): Promise<void> {
  // Quita espacios y pasa el correo a minúsculas, para que "Ana@Correo.com " y "ana@correo.com" sean lo mismo.
  const { error } = await supabase.auth.signInWithPassword({ email: correo.trim().toLowerCase(), password: contrasena });
  if (error) throw error;
}

/** Crea la cuenta. Devuelve `true` si ya hay sesión (local, sin confirmar correo) o `false` si falta confirmar el correo. */
export async function registrarCuenta(datos: { correo: string; contrasena: string; nombre: string; telefono: string | null }): Promise<boolean> {
  const { data, error } = await supabase.auth.signUp({
    email: datos.correo,
    password: datos.contrasena,
    // El nombre y el teléfono se guardan junto con la cuenta.
    options: { data: { nombre_completo: datos.nombre, telefono: datos.telefono } },
  });
  if (error) throw error;
  // Si Supabase ya abrió sesión, la persona entra de una vez; si no, falta que confirme su correo.
  return data.session !== null;
}

export async function terminarSesion(): Promise<void> {
  await supabase.auth.signOut();
}

/**
 * Pide el correo de recuperación. Un correo sin cuenta (`user_not_found`) NO es error: la pantalla responde
 * igual para no revelar quién tiene cuenta. Los demás (límite, red) sí se lanzan.
 */
export async function pedirRecuperacion(correo: string, redirectTo: string): Promise<void> {
  // "redirectTo" es la dirección a la que lleva el enlace del correo.
  const { error } = await supabase.auth.resetPasswordForEmail(correo, { redirectTo });
  if (error && error.code !== 'user_not_found') throw error;
}

export async function cambiarContrasena(contrasena: string): Promise<void> {
  // Cambia la contraseña de la persona que tiene la sesión abierta.
  const { error } = await supabase.auth.updateUser({ password: contrasena });
  if (error) throw error;
}

/** Inicia el cambio de correo: Auth manda el enlace de verificación (double_confirm_changes). */
export async function pedirCambioCorreo(correo: string, redirectTo: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email: correo }, { emailRedirectTo: redirectTo });
  if (error) throw error;
}
