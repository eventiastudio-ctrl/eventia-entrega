// Pantallas de ADM (P28–P30, P32): la RLS protege los datos, pero sin esto un no ADM
// vería la pantalla con solo sus propias filas. Muestra «sin permiso» en su lugar.
import type { ReactNode } from 'react';
import { MENSAJES_ERROR } from '../lib/errores';
import { useRoles } from './BarraNavegacion';
import { useSesion } from './sesion';
import { Icono } from '../components/Icono';

export function SoloAdmin({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  // Consulta los roles de la persona que tiene la sesión abierta.
  const roles = useRoles(sesion?.user.id);
  // Mientras todavía no llega la respuesta, muestra "Cargando…" para no mostrar
  // un aviso de "sin permiso" por error cuando solo falta esperar.
  if (roles.isPending) return <p className="pantalla-app contenedor" role="status">Cargando…</p>;
  // Si ya llegó la respuesta y la persona no es administradora, no le deja ver la
  // pantalla y en su lugar muestra un aviso de error.
  if (!roles.data?.esAdmin) {
    return (
      <main className="pantalla-app contenedor">
        {/* role="alert" hace que el lector de pantalla lo anuncie de inmediato. */}
        <p className="aviso aviso--error" role="alert">
          <Icono glifo="✕" />
          <span>{MENSAJES_ERROR.SIN_PERMISO}</span>
        </p>
      </main>
    );
  }
  // Si es administradora, deja ver la pantalla protegida.
  return <>{children}</>;
}
