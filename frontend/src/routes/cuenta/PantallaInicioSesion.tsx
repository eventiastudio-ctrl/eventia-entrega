// P1 · Inicio de sesión (RF01, 03 §1, A4). Wireframe: logo, correo, contraseña,
// «Iniciar sesión», «Olvidé mi contraseña», «Crear cuenta».
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { destinoSeguro, rutaConSiguiente } from '../../lib/destino';
import { traducirErrorAuth } from '../../lib/erroresAuth';
import { validarInicioSesion } from '../../lib/validacion';
import { AvisoError, CampoTexto, EncabezadoCuenta, useTituloDocumento } from './componentes';
import { iniciarSesion } from '../../lib/api/cuenta';

export function PantallaInicioSesion() {
  useTituloDocumento('Iniciar sesión');
  const { sesion, cargando } = useSesion();
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  const siguiente = parametros.get('siguiente');

  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errores, setErrores] = useState<{ correo?: string; contrasena?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!cargando && sesion) return <Navigate to={destinoSeguro(siguiente)} replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const v = validarInicioSesion({ correo, contrasena });
    setErrores(v.errores);
    if (Object.keys(v.errores).length > 0) return;

    setEnviando(true);
    try {
      await iniciarSesion(correo, contrasena);
      navegar(destinoSeguro(siguiente), { replace: true });
    } catch (err) {
      setErrorGeneral(traducirErrorAuth(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pantalla-cuenta contenedor-formulario">
      <EncabezadoCuenta />
      <form className="tarjeta formulario" onSubmit={enviar} noValidate aria-labelledby="titulo-p1">
        <h2 id="titulo-p1" className="formulario__titulo">
          Iniciar sesión
        </h2>
        {siguiente && destinoSeguro(siguiente) !== '/' && (
          <p className="formulario__nota">Inicia sesión para continuar.</p>
        )}
        <CampoTexto
          id="correo"
          etiqueta="Correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="correo@ejemplo.com"
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          error={errores.correo}
          required
        />
        <CampoTexto
          id="contrasena"
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          error={errores.contrasena}
          required
        />
        <AvisoError>{errorGeneral}</AvisoError>
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Iniciar sesión'}
        </button>
        <p className="pantalla-cuenta__enlaces">
          <Link className="enlace" to="/recuperar-contrasena">
            ¿Olvidaste tu contraseña?
          </Link>
          <span>
            ¿No tienes cuenta?{' '}
            <Link className="enlace enlace--fuerte" to={rutaConSiguiente('/registro', siguiente)}>
              Crear cuenta
            </Link>
          </span>
        </p>
      </form>
      <p className="pantalla-cuenta__volver">
        <Link className="enlace" to="/">
          Ver eventos sin iniciar sesión
        </Link>
      </p>
    </main>
  );
}
