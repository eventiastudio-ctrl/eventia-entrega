// Barra de pestañas (D43, D44). Abajo en móvil; menú lateral de 240 px en ≥ 1024 px (14).
// Se muestra solo con sesión: sin sesión el catálogo ofrece «Iniciar sesión».
import { useQuery } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { LogoVisor } from '../components/LogoVisor';
import { textoContador } from '../lib/notificaciones';
import { pestanaActiva, pestanas } from './navegacion';
import { useSesion } from './sesion';
import { contarMembresias, contarNoLeidas, rolDePlataforma } from '../lib/api/personal';
 
// Los dos datos que definen qué pestañas ve la persona: si es administrador y si pertenece a algún equipo.
export type Roles = { esAdmin: boolean; esMiembro: boolean };
 
/** Rol de plataforma (perfil propio) y si tiene alguna membresía (política `membresias_select_propias`). */
// Pregunta al servidor quién es esta persona: si es admin y si es miembro de algo.
// Solo pregunta cuando ya sabemos su id, y guarda la respuesta 5 minutos para no repetir la consulta.
export function useRoles(uid: string | undefined) {
  return useQuery({
    queryKey: ['roles', uid],
    enabled: uid !== undefined,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Roles> => {
      // Pide las dos cosas al mismo tiempo (rol y membresías) para que sea más rápido.
      const [perfil, membresias] = await Promise.all([rolDePlataforma(uid!), contarMembresias()]);
      // Es admin si su rol es "administrador"; es miembro si tiene al menos una membresía.
      return { esAdmin: perfil.rol_plataforma === 'administrador', esMiembro: membresias > 0 };
    },
  });
}
 
/** Notificaciones sin leer (RF15, 03 §14): se vuelve a pedir al enfocar la app y cada minuto. */
// Pregunta cuántas notificaciones sin leer tiene la persona.
// Se actualiza sola cada minuto (y al volver a la app) para que el número esté al día.
export function useNoLeidas(uid: string | undefined) {
  return useQuery({
    queryKey: ['no-leidas', uid],
    enabled: uid !== undefined,
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      return contarNoLeidas();
    },
  });
}
 
// Íconos de trazo (heredan el color del texto; aria-hidden porque la etiqueta ya lo dice).
// Estilo común de todos los íconos: solo línea, sin relleno, con puntas redondeadas.
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
// Un dibujo por cada pestaña, buscado por el nombre de la pestaña.
const ICONOS: Record<string, ReactElement> = {
  Eventos: <path {...trazo} d="M4 8a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2zM10 6v12" />,
  'Inscrip.': <path {...trazo} d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  Calendario: <path {...trazo} d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  Organizar: <path {...trazo} d="M8 4h8v3H8zM6 5H5v16h14V5h-1M9 12h6M9 16h4" />,
  Gafete: <path {...trazo} d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />,
  Admin: <path {...trazo} d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M9 12l2 2 4-4" />,
  Perfil: <path {...trazo} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />,
};
 
// La barra de navegación en sí. Recibe los roles (para saber qué pestañas mostrar),
// la ruta actual (para marcar la pestaña activa) y cuántas notificaciones hay sin leer.
// Primero calcula la lista de pestañas, cuál es la activa y el texto del contador.
// Luego dibuja: la marca (logo y nombre), y una lista con una pestaña por cada opción.
// Cada pestaña es un enlace con su ícono y su nombre; la activa se marca como "página actual".
// Solo la pestaña Perfil muestra el numerito de notificaciones, y además trae una frase
// escondida (solo-lector) para que quien usa lector de pantalla oiga cuántas hay sin leer.
export function BarraNavegacion({ roles, ruta, noLeidas = 0 }: { roles: Roles; ruta: string; noLeidas?: number }) {
  const lista = pestanas(roles);
  const activa = pestanaActiva(lista, ruta);
  const contador = textoContador(noLeidas);
  return (
    <nav className="barra-nav" aria-label="Principal">
      {/* La marca solo aparece donde el estilo pone la barra arriba o a un lado (D49). */}
      <Link className="barra-nav__marca" to="/" aria-hidden="true" tabIndex={-1}>
        <LogoVisor decorativo tamano={28} />
        <span>Eventia</span>
      </Link>
      <ul className="barra-nav__lista" style={{ gridTemplateColumns: `repeat(${lista.length}, minmax(0, 1fr))` }}>
        {lista.map((p) => (
          <li key={p.etiqueta}>
            <Link
              className={`barra-nav__pestana${p === activa ? ' es-activa' : ''}`}
              to={p.a}
              aria-current={p === activa ? 'page' : undefined}
            >
              <span className="barra-nav__marco">
                <svg className="barra-nav__icono" viewBox="0 0 24 24" aria-hidden="true">
                  {ICONOS[p.etiqueta]}
                </svg>
                {p.etiqueta === 'Perfil' && contador && (
                  <span className="barra-nav__contador" aria-hidden="true">
                    {contador}
                  </span>
                )}
              </span>
              <span>
                {p.etiqueta}
                {p.etiqueta === 'Perfil' && contador && (
                  <span className="solo-lector">
                    , {noLeidas} {noLeidas === 1 ? 'notificación sin leer' : 'notificaciones sin leer'}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
 
/** Envuelve las pantallas de la app: contenido + barra (si hay sesión). */
// Envuelve cada pantalla de la app y le pone la barra de navegación.
// Si no hay sesión iniciada, muestra la pantalla sola, sin barra.
// Si hay sesión, busca los roles y las notificaciones de la persona y dibuja la pantalla junto con la barra.
// Mientras llegan los roles, usa "ni admin ni miembro" y para las notificaciones usa 0.
export function ConNavegacion({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const { pathname } = useLocation();
  const roles = useRoles(sesion?.user.id);
  const noLeidas = useNoLeidas(sesion?.user.id);
  if (!sesion) return <>{children}</>;
  return (
    <div className="con-barra">
      {children}
      <BarraNavegacion roles={roles.data ?? { esAdmin: false, esMiembro: false }} ruta={pathname} noLeidas={noLeidas.data ?? 0} />
    </div>
  );
}
 
