// P2 · Registro (RF01, 03 §1, A1, A2). Wireframe: nombre, correo, teléfono (opcional),
// contraseña, confirmar, «Crear cuenta», volver a iniciar sesión.
// Al registrarse, los triggers crean perfil y credencial QR (migración 003).
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { destinoSeguro, rutaConSiguiente } from '../../lib/destino';
import { traducirErrorAuth } from '../../lib/erroresAuth';
import { CONTRASENA_MIN, validarRegistro, type CamposRegistro } from '../../lib/validacion';
import { AvisoError, CampoTexto, EncabezadoCuenta, useTituloDocumento } from './componentes';
import { registrarCuenta } from '../../lib/api/cuenta';

const VACIO: CamposRegistro = { nombre: '', correo: '', telefono: '', contrasena: '', confirmacion: '' };

export function PantallaRegistro() {
  useTituloDocumento('Crear cuenta');
  const { sesion, cargando } = useSesion();
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  const siguiente = parametros.get('siguiente');

  const [campos, setCampos] = useState<CamposRegistro>(VACIO);
  const [errores, setErrores] = useState<Partial<Record<keyof CamposRegistro, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [revisarCorreo, setRevisarCorreo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  if (!cargando && sesion) return <Navigate to={destinoSeguro(siguiente)} replace />;

  const cambiar = (campo: keyof CamposRegistro) => (e: { target: { value: string } }) =>
    setCampos((c) => ({ ...c, [campo]: e.target.value }));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const v = validarRegistro(campos);
    setErrores(v.errores);
    if (!v.datos) return;

    setEnviando(true);
    try {
      const conSesion = await registrarCuenta(v.datos);
      // Local: sin confirmación de correo → hay sesión y se entra directo (03 §1).
      // Si un entorno exige confirmar el correo, no hay sesión todavía.
      if (!conSesion) {
        setRevisarCorreo(true);
        return;
      }
      navegar(destinoSeguro(siguiente), { replace: true });
    } catch (err) {
      setErrorGeneral(traducirErrorAuth(err));
    } finally {
      setEnviando(false);
    }
  }

  if (revisarCorreo) {
    return (
      <main className="pantalla-cuenta contenedor-formulario">
        <EncabezadoCuenta />
        <section className="tarjeta formulario" aria-live="polite">
          <h2 className="formulario__titulo">Revisa tu correo</h2>
          <p>Te enviamos un enlace a {campos.correo.trim()} para confirmar tu cuenta.</p>
          <Link className="enlace" to={rutaConSiguiente('/login', siguiente)}>
            Ir a iniciar sesión
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="pantalla-cuenta contenedor-formulario">
      <EncabezadoCuenta />
      <form className="tarjeta formulario" onSubmit={enviar} noValidate aria-labelledby="titulo-p2">
        <h2 id="titulo-p2" className="formulario__titulo">
          Crear cuenta
        </h2>
        <CampoTexto
          id="nombre"
          etiqueta="Nombre completo"
          autoComplete="name"
          placeholder="Nombre Apellido"
          maxLength={150}
          value={campos.nombre}
          onChange={cambiar('nombre')}
          error={errores.nombre}
          required
        />
        <CampoTexto
          id="correo"
          etiqueta="Correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="correo@ejemplo.com"
          value={campos.correo}
          onChange={cambiar('correo')}
          error={errores.correo}
          required
        />
        <CampoTexto
          id="telefono"
          etiqueta="Teléfono (opcional)"
          type="tel"
          autoComplete="tel-national"
          inputMode="tel"
          placeholder="999 123 4567"
          ayuda="10 dígitos."
          value={campos.telefono}
          onChange={cambiar('telefono')}
          error={errores.telefono}
        />
        <CampoTexto
          id="contrasena"
          etiqueta="Contraseña"
          type="password"
          autoComplete="new-password"
          ayuda={`Al menos ${CONTRASENA_MIN} caracteres, con letras y números.`}
          value={campos.contrasena}
          onChange={cambiar('contrasena')}
          error={errores.contrasena}
          required
        />
        <CampoTexto
          id="confirmacion"
          etiqueta="Confirmar contraseña"
          type="password"
          autoComplete="new-password"
          value={campos.confirmacion}
          onChange={cambiar('confirmacion')}
          error={errores.confirmacion}
          required
        />
        <AvisoError>{errorGeneral}</AvisoError>
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
        <p className="pantalla-app__nota">
          Al crear tu cuenta aceptas el{' '}
          <Link className="enlace" to="/privacidad" state={{ desde: '/registro' }}>
            aviso de privacidad
          </Link>
          .
        </p>
        <p className="pantalla-cuenta__enlaces">
          <span>
            ¿Ya tienes cuenta?{' '}
            <Link className="enlace enlace--fuerte" to={rutaConSiguiente('/login', siguiente)}>
              Iniciar sesión
            </Link>
          </span>
        </p>
      </form>
    </main>
  );
}
