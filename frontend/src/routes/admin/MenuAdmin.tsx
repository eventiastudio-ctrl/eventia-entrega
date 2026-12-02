// Navegación entre las pantallas del ADM (pestaña «Admin», D44): Solicitudes (P28),
// Supervisión (P30) y Bitácora (P32).
import { NavLink } from 'react-router';

const DESTINOS = [
  { a: '/admin/solicitudes', texto: 'Solicitudes' },
  { a: '/admin/supervision', texto: 'Supervisión' },
  { a: '/admin/bitacora', texto: 'Bitácora' },
];

export function MenuAdmin() {
  return (
    <nav className="menu-admin" aria-label="Administración">
      <ul>
        {DESTINOS.map((d) => (
          <li key={d.a}>
            <NavLink className="menu-admin__enlace" to={d.a}>
              {d.texto}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
