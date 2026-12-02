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
  const { pathname, search } = useLocation();

  if (cargando) return <p className="cargando" role="status">Cargando…</p>;
  if (!sesion) return <Navigate to={rutaConSiguiente('/login', pathname + search)} replace />;
  return children;
}
