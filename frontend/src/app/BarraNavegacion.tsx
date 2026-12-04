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

export type Roles = { esAdmin: boolean; esMiembro: boolean };

/** Rol de plataforma (perfil propio) y si tiene alguna membresía (política `membresias_select_propias`). */
export function useRoles(uid: string | undefined) {
  return useQuery({
    // La "llave" identifica este dato en la memoria de la app; incluye al usuario
    // para no mezclar los roles de una persona con los de otra.
    queryKey: ['roles', uid],
    // No pregunta nada hasta que se sabe quién es el usuario (hasta que hay sesión).
    enabled: uid !== undefined,
    // Durante 5 minutos reutiliza la respuesta guardada en vez de volver a pedirla.
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Roles> => {
      // Pide a la vez el rol y la cantidad de membresías, para no esperar uno y luego el otro.
      const [perfil, membresias] = await Promise.all([rolDePlataforma(uid!), contarMembresias()]);
      // Es admin si su rol es "administrador"; es miembro si pertenece al menos a un equipo.
      return { esAdmin: perfil.rol_plataforma === 'administrador', esMiembro: membresias > 0 };
    },
  });
}

/** Notificaciones sin leer (RF15, 03 §14): se vuelve a pedir al enfocar la app y cada minuto. */
export function useNoLeidas(uid: string | undefined) {
  return useQuery({
    queryKey: ['no-leidas', uid],
    enabled: uid !== undefined,
    // Tras 30 segundos el dato se considera "viejo" y se refresca al volver a la app;
    // además se vuelve a consultar solo, cada minuto.
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async () => {
      return contarNoLeidas();
    },
  });
}

// Íconos de trazo (heredan el color del texto; aria-hidden porque la etiqueta ya lo dice).
// Cada ícono es un dibujo hecho con líneas; el texto largo de cada uno son las
// instrucciones de trazo del dibujo (no hace falta leerlas).
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
// Un ícono por pestaña, buscado por el nombre de la pestaña.
const ICONOS: Record<string, ReactElement> = {
  Eventos: <path {...trazo} d="M4 8a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2zM10 6v12" />,
  'Inscrip.': <path {...trazo} d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  Calendario: <path {...trazo} d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  Organizar: <path {...trazo} d="M8 4h8v3H8zM6 5H5v16h14V5h-1M9 12h6M9 16h4" />,
  Gafete: <path {...trazo} d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />,
  Admin: <path {...trazo} d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z M9 12l2 2 4-4" />,
  Perfil: <path {...trazo} d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" />,
};

export function BarraNavegacion({ roles, ruta, noLeidas = 0 }: { roles: Roles; ruta: string; noLeidas?: number }) {
  // Las pestañas que le tocan a esta persona según sus roles (el admin ve una más).
  const lista = pestanas(roles);
  // La pestaña que corresponde a la pantalla donde está ahora.
  const activa = pestanaActiva(lista, ruta);
  // El texto del numerito de notificaciones (vacío si no hay ninguna).
  const contador = textoContador(noLeidas);
  return (
    <nav className="barra-nav" aria-label="Principal">
      {/* La marca solo aparece donde el estilo pone la barra arriba o a un lado (D49). */}
      {/* Es decorativa: se oculta al lector y no recibe foco con el teclado. */}
      <Link className="barra-nav__marca" to="/" aria-hidden="true" tabIndex={-1}>
        <LogoVisor decorativo tamano={28} />
        <span>Eventia</span>
      </Link>
      {/* Reparte el ancho en partes iguales: una columna por cada pestaña. */}
      <ul className="barra-nav__lista" style={{ gridTemplateColumns: `repeat(${lista.length}, minmax(0, 1fr))` }}>
        {lista.map((p) => (
          <li key={p.etiqueta}>
            {/* Marca la pestaña actual con un estilo y con "página actual" para el lector de pantalla. */}
            <Link
              className={`barra-nav__pestana${p === activa ? ' es-activa' : ''}`}
              to={p.a}
              aria-current={p === activa ? 'page' : undefined}
            >
              <span className="barra-nav__marco">
                <svg className="barra-nav__icono" viewBox="0 0 24 24" aria-hidden="true">
                  {ICONOS[p.etiqueta]}
                </svg>
                {/* El numerito rojo solo sale en Perfil y solo si hay notificaciones. */}
                {p.etiqueta === 'Perfil' && contador && (
                  <span className="barra-nav__contador" aria-hidden="true">
                    {contador}
                  </span>
                )}
              </span>
              <span>
                {p.etiqueta}
                {/* Texto oculto a la vista que solo lee el lector de pantalla,
                    con la frase completa en singular o plural. */}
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
export function ConNavegacion({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  // La dirección actual, para saber qué pestaña resaltar.
  const { pathname } = useLocation();
  const roles = useRoles(sesion?.user.id);
  const noLeidas = useNoLeidas(sesion?.user.id);
  // Sin sesión, muestra solo la pantalla, sin barra.
  if (!sesion) return <>{children}</>;
  return (
    <div className="con-barra">
      {children}
      {/* Mientras los roles y las notificaciones cargan, usa valores seguros
          (sin permisos especiales y sin notificaciones) para no mostrar de más. */}
      <BarraNavegacion roles={roles.data ?? { esAdmin: false, esMiembro: false }} ruta={pathname} noLeidas={noLeidas.data ?? 0} />
    </div>
  );
}
