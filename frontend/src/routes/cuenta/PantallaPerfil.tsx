// P3 · Mi perfil (RF20, RN-92, RN-95). Wireframe: foto, nombre, correo, teléfono,
// «Guardar cambios», «Cerrar sesión». El correo cambia con verificación de Auth
// (enlace a ambos correos: double_confirm_changes); un trigger lo copia a perfiles.
import { terminarSesion } from '../../lib/api/cuenta';
import { SelectorPaleta } from '../../components/SelectorPaleta';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useNoLeidas, useRoles } from '../../app/BarraNavegacion';
import { useSesion } from '../../app/sesion';
import { leerCola } from '../../lib/almacen';
import { MENSAJES_ERROR, traducirError } from '../../lib/errores';
import { AvisoError, useTituloDocumento } from './componentes';
import { Icono } from '../../components/Icono';
import { SeccionFoto } from './perfil/SeccionFoto';
import { FormularioDatos } from './perfil/FormularioDatos';
import { SeccionCorreo } from './perfil/SeccionCorreo';
import { usePerfil } from './perfil/comunes';

export function PantallaPerfil() {
  useTituloDocumento('Mi perfil');
  const { sesion } = useSesion();
  const uid = sesion!.user.id;
  const perfil = usePerfil(uid);
  const roles = useRoles(uid);
  const noLeidas = useNoLeidas(uid).data ?? 0;
  const navegar = useNavigate();

  // O10: antes de salir se avisa si quedan registros sin conexión de este usuario.
  const [avisoPendientes, setAvisoPendientes] = useState(0);
  async function cerrarSesion(confirmado = false) {
    if (!confirmado) {
      const cola = await leerCola().catch(() => []);
      const n = cola.filter((e) => e.registrado_por === uid && (e.estado_local === 'pendiente' || e.estado_local === 'sincronizando')).length;
      if (n > 0) return setAvisoPendientes(n);
    }
    // Primero al catálogo (ruta sin sesión): si se cierra antes, RequiereSesion de /perfil gana la
    // carrera y manda a /login?siguiente=/perfil (lo encontró la E2E, paso 13).
    navegar('/', { replace: true });
    await terminarSesion();
  }

  return (
    <main className="pantalla-app contenedor-formulario">
      <h1 className="pantalla-app__titulo">Mi perfil</h1>

      {perfil.isPending && <p role="status">Cargando…</p>}
      {perfil.isError && <AvisoError>{traducirError(perfil.error)}</AvisoError>}
      {perfil.data && (
        <>
          {perfil.data.suspendido_en && (
            <p className="aviso aviso--aviso" role="status">
              <Icono glifo="!" />
              <span>{MENSAJES_ERROR.CUENTA_SUSPENDIDA} Puedes ver tus datos, pero no cambiarlos.</span>
            </p>
          )}
          <SeccionFoto perfil={perfil.data} />
          <FormularioDatos key={perfil.data.nombre_completo + perfil.data.telefono} perfil={perfil.data} />
          <SeccionCorreo perfil={perfil.data} correoPendiente={sesion!.user.new_email ?? null} />
        </>
      )}

      <div className="tarjeta">
        <SelectorPaleta />
      </div>

      <nav className="tarjeta menu-perfil" aria-label="Más opciones">
        <ul>
          {/* D43: lo que no cabe en la barra vive aquí. Calendario, si la pestaña es «Organizar» (D44). */}
          {roles.data?.esMiembro && (
            <li>
              <Link to="/calendario" state={{ desde: '/perfil' }}>Mi calendario</Link>
            </li>
          )}
          <li>
            <Link to="/mis-solicitudes">Mis solicitudes de evento</Link>
          </li>
          <li>
            <Link to="/notificaciones">
              Notificaciones
              {noLeidas > 0 && <span className="menu-perfil__contador">{noLeidas > 99 ? '99+' : noLeidas} sin leer</span>}
            </Link>
          </li>
          <li>
            <Link to="/constancias">Mis constancias</Link>
          </li>
          <li>
            {/* D52: canje de invitación tecleando el código. */}
            <Link to="/unirse" state={{ desde: '/perfil' }}>Tengo un código de colaborador</Link>
          </li>
          <li>
            <Link to="/privacidad" state={{ desde: '/perfil' }}>Aviso de privacidad</Link>
          </li>
        </ul>
      </nav>

      {avisoPendientes > 0 ? (
        <div className="confirmacion" role="alertdialog" aria-labelledby="perfil-pendientes">
          <p id="perfil-pendientes">
            {avisoPendientes === 1 ? 'Tienes 1 registro de asistencia' : `Tienes ${avisoPendientes} registros de asistencia`} sin
            sincronizar en este dispositivo. Se conservan y se enviarán cuando vuelvas a entrar con tu cuenta y haya conexión.
          </p>
          <div className="acciones">
            <button type="button" className="boton" onClick={() => void cerrarSesion(true)}>
              Cerrar sesión igual
            </button>
            <button type="button" className="boton boton--secundario" onClick={() => setAvisoPendientes(0)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button className="boton boton--secundario" type="button" onClick={() => void cerrarSesion()}>
          Cerrar sesión
        </button>
      )}
    </main>
  );
}
