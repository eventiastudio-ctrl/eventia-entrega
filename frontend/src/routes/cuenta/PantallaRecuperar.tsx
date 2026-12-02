// P34 · Recuperar contraseña (RF16). Sin diseño en el PDF: sigue el estilo de P1 (14).
// 1) /recuperar-contrasena: pide el correo y envía el enlace. La respuesta es la misma
//    exista o no la cuenta (no revela qué correos están registrados).
// 2) /recuperar-contrasena/nueva: destino del enlace; Supabase deja una sesión de
//    recuperación y aquí se fija la contraseña nueva (RN-104).
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useSesion } from '../../app/sesion';
import { traducirErrorAuth } from '../../lib/erroresAuth';
import { errorDeEnlace, validarNuevaContrasena } from '../../lib/recuperacion';
import { CONTRASENA_MIN, validarCorreoNuevo } from '../../lib/validacion';
import { AvisoError, AvisoExito, CampoTexto, EncabezadoCuenta, useTituloDocumento } from './componentes';
import { cambiarContrasena, pedirRecuperacion } from '../../lib/api/cuenta';


export function PantallaRecuperar() {
  useTituloDocumento('Recuperar contraseña');
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviadoA, setEnviadoA] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const v = validarCorreoNuevo(correo, '');
    setError(v.error);
    if (v.error) return;
    setEnviando(true);
    try {
      // Solo se muestran los errores que no revelan si la cuenta existe (límite, red).
      await pedirRecuperacion(v.correo, `${window.location.origin}/recuperar-contrasena/nueva`);
      setEnviadoA(v.correo);
    } catch (err) {
      setErrorGeneral(traducirErrorAuth(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pantalla-cuenta contenedor-formulario">
      <EncabezadoCuenta />
      {enviadoA ? (
        <section className="tarjeta formulario" aria-labelledby="titulo-p34">
          <h2 id="titulo-p34" className="formulario__titulo">
            Revisa tu correo
          </h2>
          <AvisoExito>
            Si existe una cuenta con <strong>{enviadoA}</strong>, te enviamos un enlace para crear una contraseña
            nueva. Revisa también la carpeta de spam.
          </AvisoExito>
          <p className="pantalla-cuenta__enlaces">
            <Link className="enlace" to="/login">
              Volver a iniciar sesión
            </Link>
          </p>
        </section>
      ) : (
        <form className="tarjeta formulario" onSubmit={enviar} noValidate aria-labelledby="titulo-p34">
          <h2 id="titulo-p34" className="formulario__titulo">
            Recuperar contraseña
          </h2>
          <p className="formulario__nota">Escribe el correo de tu cuenta y te enviaremos un enlace.</p>
          <CampoTexto
            id="correo"
            etiqueta="Correo"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="correo@ejemplo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            error={error ?? undefined}
            required
          />
          <AvisoError>{errorGeneral}</AvisoError>
          <button className="boton" type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar enlace'}
          </button>
          <p className="pantalla-cuenta__enlaces">
            <Link className="enlace" to="/login">
              Volver a iniciar sesión
            </Link>
          </p>
        </form>
      )}
    </main>
  );
}

export function PantallaNuevaContrasena() {
  useTituloDocumento('Nueva contraseña');
  const { sesion, cargando } = useSesion();
  // El error del enlace llega en el hash (o la búsqueda) al abrir la página.
  const [errorEnlace] = useState(() => errorDeEnlace(window.location.hash) ?? errorDeEnlace(window.location.search));
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [errores, setErrores] = useState<{ contrasena?: string; confirmacion?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const v = validarNuevaContrasena({ contrasena, confirmacion });
    setErrores(v);
    if (Object.keys(v).length > 0) return;
    setEnviando(true);
    try {
      await cambiarContrasena(contrasena);
      setListo(true);
    } catch (err) {
      setErrorGeneral(traducirErrorAuth(err));
    } finally {
      setEnviando(false);
    }
  }

  let contenido;
  if (cargando) {
    contenido = <p role="status">Cargando…</p>;
  } else if (listo) {
    contenido = (
      <>
        <AvisoExito>Listo: tu contraseña se cambió y ya iniciaste sesión.</AvisoExito>
        <Link className="boton" to="/">
          Ir al catálogo
        </Link>
      </>
    );
  } else if (errorEnlace || !sesion) {
    contenido = (
      <>
        <AvisoError>{errorEnlace ?? 'Abre el enlace que te enviamos por correo para crear tu contraseña nueva.'}</AvisoError>
        <Link className="boton" to="/recuperar-contrasena">
          Pedir un enlace nuevo
        </Link>
      </>
    );
  } else {
    contenido = (
      <form className="formulario" onSubmit={enviar} noValidate>
        <p className="formulario__nota">Cuenta: {sesion.user.email}</p>
        <CampoTexto
          id="contrasena"
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          ayuda={`Al menos ${CONTRASENA_MIN} caracteres, con letras y números.`}
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={errores.contrasena}
          required
        />
        <CampoTexto
          id="confirmacion"
          etiqueta="Confirmar contraseña"
          type="password"
          autoComplete="new-password"
          value={confirmacion}
          onChange={(e) => setConfirmacion(e.target.value)}
          error={errores.confirmacion}
          required
        />
        <AvisoError>{errorGeneral}</AvisoError>
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    );
  }

  return (
    <main className="pantalla-cuenta contenedor-formulario">
      <EncabezadoCuenta />
      <section className="tarjeta formulario" aria-labelledby="titulo-p34b">
        <h2 id="titulo-p34b" className="formulario__titulo">
          Nueva contraseña
        </h2>
        {contenido}
      </section>
    </main>
  );
}
