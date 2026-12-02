// Designar responsable de una actividad.
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  
  
  
  
  validarDesignacion,
  
  
  
  
} from '../../../lib/equipo';
import { traducirError } from '../../../lib/errores';
import { AvisoError, AvisoExito, CampoSeleccion, CampoTexto } from '../../cuenta/componentes';
import { type Evento } from '../comunes';
import { rpc } from '../../../lib/api/rpc';

export function DesignarResponsable({ evento, destinos }: { evento: Evento; destinos: Record<string, string> }) {
  const cliente = useQueryClient();
  const inicial = evento.es_agrupador ? '' : evento.id;
  const [actividadId, setActividadId] = useState(inicial);
  const [correo, setCorreo] = useState('');
  const [errores, setErrores] = useState<Partial<Record<'actividad' | 'correo', string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function designar(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setAviso(null);
    const v = validarDesignacion({ actividadId, correo });
    setErrores(v.errores);
    if (!v.datos) return;
    setEnviando(true);
    try {
      await rpc('asignar_responsable', v.datos);
      setAviso(`${v.datos.p_correo} es responsable de «${destinos[v.datos.p_actividad_id] ?? evento.nombre}».`);
      setCorreo('');
      setActividadId(inicial);
      await cliente.invalidateQueries({ queryKey: ['equipo', evento.id] });
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={designar} noValidate aria-labelledby="des-titulo">
      <h2 id="des-titulo" className="formulario__titulo">
        Designar responsable
      </h2>
      <p className="formulario__nota">Para alguien que ya tiene cuenta: escribe su correo exacto.</p>
      {evento.es_agrupador && (
        <CampoSeleccion
          id="des-actividad"
          etiqueta="Actividad"
          opciones={destinos}
          vacia={Object.keys(destinos).length ? 'Elige una actividad' : 'El evento no tiene actividades'}
          value={actividadId}
          onChange={(e) => setActividadId(e.target.value)}
          error={errores.actividad}
          required
        />
      )}
      <CampoTexto id="des-correo" etiqueta="Correo" type="email" autoComplete="off" value={correo} onChange={(e) => setCorreo(e.target.value)} error={errores.correo} required />
      <AvisoError>{error}</AvisoError>
      <AvisoExito>{aviso}</AvisoExito>
      <div className="acciones">
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Designando…' : 'Designar'}
        </button>
      </div>
    </form>
  );
}

