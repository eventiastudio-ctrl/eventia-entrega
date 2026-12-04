// Guarda de rutas con acceso distinto de ANON (05 §Rutas). Sin sesión, manda a P1 con
// ?siguiente= para regresar a esta pantalla después (A4, D42).
// Los permisos por rol (ORG, ADM…) los agrega cada paso al construir su pantalla; la
// RLS de la BD es la que protege los datos de todas formas.
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { rutaConSiguiente } from '../lib/destino';
import { useSesion } from './sesion';

export function RequiereSesion({ children }: { children: ReactNode }) {
  const { sesion, cargando } = useSesion();
  // La dirección donde está la persona ahora (con sus parámetros), para poder regresarla aquí después.
  const { pathname, search } = useLocation();

  // Mientras la app todavía revisa si hay sesión, muestra "Cargando…" en vez de decidir de más.
  if (cargando) return <p className="cargando" role="status">Cargando…</p>;
  // Si ya terminó de revisar y no hay sesión, manda a la pantalla de inicio de sesión
  // y le anota a qué pantalla quería entrar. "replace" evita que el botón "atrás" regrese a esta página bloqueada.
  if (!sesion) return <Navigate to={rutaConSiguiente('/login', pathname + search)} replace />;
  // Si hay sesión, deja ver la pantalla protegida.
  return children;
}
