// Cambio de correo con verificación de Auth.
import { useState, type FormEvent } from 'react';
import { traducirErrorAuth } from '../../../lib/erroresAuth';
import { validarCorreoNuevo } from '../../../lib/validacion';
import { CampoTexto } from '../componentes';
import { Icono } from '../../../components/Icono';
import { type Perfil } from './comunes';
import { pedirCambioCorreo } from '../../../lib/api/cuenta';

export function SeccionCorreo({ perfil, correoPendiente }: { perfil: Perfil; correoPendiente: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<string | null>(correoPendiente);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const v = validarCorreoNuevo(nuevo, perfil.correo);
    setError(v.error);
    if (v.error) return;
    setEnviando(true);
    try {
      await pedirCambioCorreo(v.correo, `${window.location.origin}/perfil`);
      setEnviado(v.correo);
      setAbierto(false);
      setNuevo('');
    } catch (err) {
      setError(traducirErrorAuth(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta formulario" aria-labelledby="titulo-correo">
      <h2 id="titulo-correo" className="formulario__titulo">
        Correo
      </h2>
      <p className="perfil-correo">{perfil.correo}</p>
      {enviado && (
        <p className="aviso aviso--neutro" role="status">
          <Icono glifo="◷" />
          <span>
            Cambio pendiente a <strong>{enviado}</strong>. Te enviamos un enlace a tu correo actual y al nuevo:
            confirma en los dos.
          </span>
        </p>
      )}
      {abierto ? (
        <form className="formulario" onSubmit={enviar} noValidate>
          <CampoTexto
            id="correo-nuevo"
            etiqueta="Correo nuevo"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value)}
            error={error ?? undefined}
            required
          />
          <button className="boton" type="submit" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar enlace de confirmación'}
          </button>
          <button className="enlace pantalla-app__accion" type="button" onClick={() => setAbierto(false)}>
            Cancelar
          </button>
        </form>
      ) : (
        <button
          className="boton boton--secundario"
          type="button"
          onClick={() => setAbierto(true)}
          disabled={perfil.suspendido_en !== null}
        >
          Cambiar correo
        </button>
      )}
    </section>
  );
}
