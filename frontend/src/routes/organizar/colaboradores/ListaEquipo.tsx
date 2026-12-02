// Equipo del evento y retiro de miembros.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  
  
  ROLES_EQUIPO,
  
  
  
  
  
  
} from '../../../lib/equipo';
import { traducirError } from '../../../lib/errores';
import { rpc } from '../../../lib/api/rpc';
import { AvisoError } from '../../cuenta/componentes';
import { type Evento } from '../comunes';
import { useEquipo } from './comunes';

export function ListaEquipo({ evento, bloqueado }: { evento: Evento; bloqueado: boolean }) {
  const equipo = useEquipo(evento.id);
  return (
    <section className="equipo__seccion" aria-labelledby="equipo-titulo">
      <h2 id="equipo-titulo" className="equipo__subtitulo">
        Equipo
      </h2>
      {equipo.isPending && <p role="status">Cargando…</p>}
      {equipo.isError && <AvisoError>{traducirError(equipo.error)}</AvisoError>}
      {equipo.data && (
        <ul className="lista-tarjetas">
          {equipo.data.map((m) => (
            <li key={m.membresia_id} className="tarjeta solicitud">
              <div className="solicitud__cabeza">
                <h3 className="solicitud__nombre">{m.nombre}</h3>
              </div>
              <p className="solicitud__meta equipo__correo">{m.correo}</p>
              <p className="solicitud__meta">
                {ROLES_EQUIPO[m.rol as keyof typeof ROLES_EQUIPO] ?? m.rol}
                {m.evento_id !== evento.id && ` · ${m.evento_nombre}`}
                {m.codigo_invitacion
                  ? ` · código ${m.codigo_invitacion}`
                  : m.rol === 'responsable_actividad' && ' · designado'}
              </p>
              {m.rol !== 'organizador_principal' && !bloqueado && (
                <BotonRetirar id={m.membresia_id} nombre={m.nombre} eventoId={evento.id} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BotonRetirar({ id, nombre, eventoId }: { id: string; nombre: string; eventoId: string }) {
  const cliente = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function retirar() {
    setError(null);
    setTrabajando(true);
    try {
      await rpc('retirar_miembro', { p_membresia_id: id });
    } catch (e) {
      return setError(traducirError(e));
    } finally {
      setTrabajando(false);
    }
    setConfirmando(false);
    await Promise.all([
      cliente.invalidateQueries({ queryKey: ['equipo', eventoId] }),
      cliente.invalidateQueries({ queryKey: ['invitaciones', eventoId] }),
    ]);
  }

  if (!confirmando)
    return (
      <div className="acciones">
        <button className="boton boton--peligro" type="button" onClick={() => setConfirmando(true)}>
          Retirar<span className="solo-lector"> a {nombre}</span>
        </button>
      </div>
    );
  return (
    <div className="confirmacion" role="alertdialog" aria-labelledby={`ret-${id}`}>
      <p id={`ret-${id}`}>
        ¿Retirar a {nombre}? Pierde el acceso de inmediato; las asistencias que registró se conservan.
      </p>
      <div className="acciones">
        <button className="boton boton--peligro" type="button" disabled={trabajando} onClick={retirar}>
          {trabajando ? 'Retirando…' : 'Sí, retirar'}
        </button>
        <button className="boton boton--secundario" type="button" disabled={trabajando} onClick={() => setConfirmando(false)}>
          No
        </button>
      </div>
      <AvisoError>{error}</AvisoError>
    </div>
  );
}
