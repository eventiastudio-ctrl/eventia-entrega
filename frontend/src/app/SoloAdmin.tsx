// Pantallas de ADM (P28–P30, P32): la RLS protege los datos, pero sin esto un no ADM
// vería la pantalla con solo sus propias filas. Muestra «sin permiso» en su lugar.
import type { ReactNode } from 'react';
import { MENSAJES_ERROR } from '../lib/errores';
import { useRoles } from './BarraNavegacion';
import { useSesion } from './sesion';
import { Icono } from '../components/Icono';

export function SoloAdmin({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const roles = useRoles(sesion?.user.id);
  if (roles.isPending) return <p className="pantalla-app contenedor" role="status">Cargando…</p>;
  if (!roles.data?.esAdmin) {
    return (
      <main className="pantalla-app contenedor">
        <p className="aviso aviso--error" role="alert">
          <Icono glifo="✕" />
          <span>{MENSAJES_ERROR.SIN_PERMISO}</span>
        </p>
      </main>
    );
  }
  return <>{children}</>;
}
