// Canje de invitación (RF06; RN-22; 03 §4; D52). Con el enlace /unirse/:codigo el código
// viene escrito y la persona confirma (canjear sin confirmar dejaría que un enlace abierto
// por error sume a alguien a un equipo). Sin código, lo teclea (se llega desde Perfil).
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { normalizarCodigo, ROLES_EQUIPO } from '../../lib/equipo';
import { traducirError } from '../../lib/errores';
import { AvisoError, CampoTexto, EnlaceVolver, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';

type Resultado = {
  evento_id: string;
  evento_nombre: string;
  rol: keyof typeof ROLES_EQUIPO;
};

export function PantallaUnirse() {
  const { codigo: delEnlace = '' } = useParams();
  const { sesion } = useSesion();
  const cliente = useQueryClient();
  const [codigo, setCodigo] = useState(normalizarCodigo(delEnlace));
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [unido, setUnido] = useState<Resultado | null>(null);
  useTituloDocumento('Unirse a un evento');

  async function canjear(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    const limpio = normalizarCodigo(codigo);
    setErrorCampo(limpio ? undefined : 'Escribe el código.');
    if (!limpio) return;
    setEnviando(true);
    try {
      const data = await rpc('canjear_invitacion', {
        p_codigo: limpio,
      });
      setUnido(data as Resultado);
      // La pestaña «Organizar» aparece al tener una membresía (D44).
      await cliente.invalidateQueries({ queryKey: ['roles', sesion?.user.id] });
      await cliente.invalidateQueries({ queryKey: ['mis-eventos'] });
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="pantalla-app contenedor-formulario">
      <EnlaceVolver porDefecto={{ a: '/perfil', etiqueta: 'Mi perfil' }} />
      <h1 className="pantalla-app__titulo">Unirse a un evento</h1>
      {unido ? (
        <div className="tarjeta formulario" role="status">
          <p className="aviso aviso--exito">
            <Icono glifo="✓" />
            <span>
              Ya eres {ROLES_EQUIPO[unido.rol]?.toLowerCase() ?? unido.rol} de «{unido.evento_nombre}».
            </span>
          </p>
          <p className="formulario__nota">Lo encuentras en la pestaña «Organizar».</p>
          <div className="acciones">
            <Link className="boton" to="/organizar">
              Ir a mis eventos
            </Link>
          </div>
        </div>
      ) : (
        <form className="tarjeta formulario" onSubmit={canjear} noValidate>
          <p className="formulario__nota">
            {delEnlace
              ? 'Te invitaron a colaborar en un evento. Confirma para unirte al equipo.'
              : 'Escribe el código que te compartió el organizador del evento.'}
          </p>
          <div className="unirse__campo">
            <CampoTexto
              id="unirse-codigo"
              etiqueta="Código"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              error={errorCampo}
              required
            />
          </div>
          <AvisoError>{error}</AvisoError>
          <div className="acciones">
            <button className="boton" type="submit" disabled={enviando}>
              {enviando ? 'Uniéndote…' : 'Unirme al equipo'}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
