// Destino tras iniciar sesión (A4, D42 del 2026-11-21): se regresa a la pantalla que
// pidió la sesión (sin ejecutar la acción); sin destino previo, al catálogo para todos.
// Solo rutas internas: evita redirecciones abiertas con ?siguiente=https://…

const CUENTA = ['/login', '/registro', '/recuperar-contrasena', '/recuperar-contrasena/nueva'];

export function destinoSeguro(siguiente: string | null | undefined): string {
  if (!siguiente || !siguiente.startsWith('/') || siguiente.startsWith('//') || siguiente.includes('\\')) {
    return '/';
  }
  const ruta = siguiente.split(/[?#]/)[0]!;
  if (CUENTA.includes(ruta)) return '/';
  return siguiente;
}

/** `/login` + `?siguiente=` codificado; omite el parámetro si el destino es el catálogo. */
export function rutaConSiguiente(base: string, siguiente: string | null | undefined): string {
  const destino = destinoSeguro(siguiente);
  return destino === '/' ? base : `${base}?siguiente=${encodeURIComponent(destino)}`;
}
