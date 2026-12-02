// Códigos de invitación vigentes y revocación.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  
  estadoInvitacion,
  ROLES_EQUIPO,
  
  
  
  
  
  
} from '../../../lib/equipo';
import { traducirError } from '../../../lib/errores';
import { formatearFecha } from '../../../lib/fechas';
import { rpc } from '../../../lib/api/rpc';
import { AvisoError } from '../../cuenta/componentes';
import { type Evento } from '../comunes';
import { Icono } from '../../../components/Icono';
import { ESTADOS, useInvitaciones } from './comunes';

export function ListaCodigos({ evento, bloqueado }: { evento: Evento; bloqueado: boolean }) {
  const invitaciones = useInvitaciones(evento.id);
  return (
    <section className="equipo__seccion" aria-labelledby="codigos-titulo">
      <h2 id="codigos-titulo" className="equipo__subtitulo">
        Códigos
      </h2>
      {invitaciones.isPending && <p role="status">Cargando…</p>}
      {invitaciones.isError && <AvisoError>{traducirError(invitaciones.error)}</AvisoError>}
      {invitaciones.data?.length === 0 && <p className="pantalla-app__nota">Aún no hay códigos.</p>}
      {invitaciones.data && invitaciones.data.length > 0 && (
        <ul className="lista-tarjetas">
          {invitaciones.data.map((i) => {
            const estado = ESTADOS[estadoInvitacion(i)];
            return (
              <li key={i.id} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <p className="equipo__codigo">{i.codigo}</p>
                  <span className={`estado estado--${estado.clase}`}>
                    <Icono glifo={estado.icono} /> {estado.texto}
                  </span>
                </div>
                <p className="solicitud__meta">
                  {ROLES_EQUIPO[i.rol_otorgado as keyof typeof ROLES_EQUIPO] ?? i.rol_otorgado}
                  {i.evento_id !== evento.id && ` · ${i.evento_nombre}`}
                  {` · ${i.usos}/${i.usos_maximos ?? '∞'} usos`}
                  {i.expira_en && ` · vence ${formatearFecha(i.expira_en)}`}
                </p>
                {i.estado === 'activa' && !bloqueado && <BotonRevocar id={i.id} codigo={i.codigo} eventoId={evento.id} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function BotonRevocar({ id, codigo, eventoId }: { id: string; codigo: string; eventoId: string }) {
  const cliente = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  async function revocar() {
    setError(null);
    setTrabajando(true);
    try {
      await rpc('revocar_invitacion', { p_invitacion_id: id });
    } catch (e) {
      return setError(traducirError(e));
    } finally {
      setTrabajando(false);
    }
    await cliente.invalidateQueries({ queryKey: ['invitaciones', eventoId] });
  }
  return (
    <div className="acciones">
      <button className="boton boton--secundario" type="button" disabled={trabajando} onClick={revocar}>
        {trabajando ? 'Revocando…' : 'Revocar'}
        <span className="solo-lector"> {codigo}</span>
      </button>
      <p className="campo__ayuda">Quienes ya lo usaron siguen en el equipo.</p>
      <AvisoError>{error}</AvisoError>
    </div>
  );
}

