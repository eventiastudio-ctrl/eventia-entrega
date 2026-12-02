// P22 · Editar descripción de una actividad asignada (D67; 02 fila 15). El responsable solo
// cambia la descripción: horario, lugar y lo demás los cambia el ORG (avisan a los inscritos,
// D46). La BD lo exige con editar_descripcion_actividad (el RESP no tiene UPDATE sobre eventos).
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { estaSuspendido } from '../../lib/evento';
import { AvisoError, AvisoExito, CampoArea, useTituloDocumento } from '../cuenta/componentes';
import { useEvento } from './comunes';
import { rpc } from '../../lib/api/rpc';

export function PantallaDescripcion() {
  const { id = '' } = useParams();
  const cliente = useQueryClient();
  const evento = useEvento(id);
  const e = evento.data;
  useTituloDocumento(e ? `Descripción · ${e.nombre}` : 'Descripción de la actividad');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Se toma el texto del servidor solo cuando cambia el valor guardado (no en cada refetch), para
  // no pisar lo que la persona está escribiendo. Patrón «ajustar estado durante el render».
  const [guardadaVista, setGuardadaVista] = useState<string | null>(null);
  const guardadaServidor = e ? (e.descripcion ?? '') : null;
  if (guardadaServidor !== null && guardadaServidor !== guardadaVista) {
    setGuardadaVista(guardadaServidor);
    setTexto(guardadaServidor);
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setGuardado(false);
    setEnviando(true);
    try {
      await rpc('editar_descripcion_actividad', {
        p_evento_id: id,
        p_descripcion: texto,
      });
      setGuardado(true);
      await cliente.invalidateQueries({ queryKey: ['evento', id] });
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  let contenido;
  if (evento.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError) contenido = <AvisoError>{traducirError(evento.error)}</AvisoError>;
  else if (!e) contenido = <AvisoError>{traducirError({ message: 'SIN_PERMISO' })}</AvisoError>;
  else {
    const bloqueo = estaSuspendido(e)
      ? traducirError({ message: 'EVENTO_SUSPENDIDO' })
      : e.estado === 'cancelado'
        ? traducirError({ message: 'EVENTO_NO_DISPONIBLE' })
        : null;
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">{e.nombre}</h1>
        {bloqueo ? (
          <AvisoError>{bloqueo}</AvisoError>
        ) : (
          <form className="tarjeta formulario" onSubmit={guardar} noValidate>
            <p className="formulario__nota">
              Como responsable puedes cambiar la descripción. Para cambiar el horario o el lugar, pídelo al organizador del
              evento.
            </p>
            <CampoArea
              id="actividad-descripcion"
              etiqueta="Descripción"
              rows={6}
              value={texto}
              onChange={(x) => {
                setTexto(x.target.value);
                setGuardado(false);
              }}
            />
            <AvisoError>{error}</AvisoError>
            {guardado && <AvisoExito>Descripción guardada.</AvisoExito>}
            <div className="acciones">
              <button className="boton" type="submit" disabled={enviando}>
                {enviando ? 'Guardando…' : 'Guardar descripción'}
              </button>
            </div>
          </form>
        )}
      </>
    );
  }

  return (
    <main className="pantalla-app contenedor-formulario">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/mis-actividades">
          ← Mis actividades asignadas
        </Link>
      </p>
      {contenido}
    </main>
  );
}
