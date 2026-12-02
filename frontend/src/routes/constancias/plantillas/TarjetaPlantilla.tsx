// Tarjeta de una plantilla: usar, editar, descargar muestra, eliminar.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  
  
  
  
  
  
  
  
  normalizarConfiguracion,
  
  
  
  
  type TipoPlantilla,
} from '../../../lib/compartido/composicion';
import { traducirError } from '../../../lib/errores';
import type { } from '../../../lib/database.types';
import { AvisoError } from '../../cuenta/componentes';
import { Icono } from '../../../components/Icono';
import { TIPOS, type Plantilla } from './comunes';
import { rpc } from '../../../lib/api/rpc';
import { borrarArchivoSiExiste } from '../../../lib/api/almacenamiento';
import { eliminarPlantilla } from '../../../lib/api/plantillas';

export function TarjetaPlantilla({ p, eventoId, alEditar }: { p: Plantilla; eventoId: string; alEditar: (id: string) => void }) {
  const cliente = useQueryClient();
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const orientacion = normalizarConfiguracion(p.configuracion, p.tipo as TipoPlantilla).orientacion;

  async function cambiarUso(activa: boolean) {
    setEnviando(true);
    setError('');
    try {
      await rpc('activar_plantilla', { p_plantilla_id: p.id, p_activa: activa });
    } catch (error) {
      return setError(traducirError(error));
    } finally {
      setEnviando(false);
    }
    await cliente.invalidateQueries({ queryKey: ['plantillas', eventoId] });
  }

  async function eliminar() {
    setEnviando(true);
    setError('');
    try {
      await eliminarPlantilla(p.id);
    } catch (e) {
      setEnviando(false);
      return setError(traducirError(e));
    }
    await borrarArchivoSiExiste('plantillas', p.archivo_url);
    setEnviando(false);
    await cliente.invalidateQueries({ queryKey: ['plantillas', eventoId] });
  }

  return (
    <li className="tarjeta solicitud">
      <div className="solicitud__cabeza">
        <h3 className="solicitud__nombre">{p.nombre}</h3>
        {p.activa ? (
          <span className="estado estado--exito">
            <Icono glifo="✓" /> En uso
          </span>
        ) : (
          <span className="estado estado--neutro">Sin usar</span>
        )}
      </div>
      <p className="solicitud__meta">
        {TIPOS[p.tipo as TipoPlantilla]} · {orientacion === 'horizontal' ? 'horizontal' : 'vertical'}
      </p>
      {error && <AvisoError>{error}</AvisoError>}
      {!confirmar ? (
        <div className="acciones">
          <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => alEditar(p.id)}>
            Editar diseño<span className="solo-lector"> de {p.nombre}</span>
          </button>
          {p.activa ? (
            <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => cambiarUso(false)}>
              Dejar de usar
            </button>
          ) : (
            <button type="button" className="boton" disabled={enviando} onClick={() => cambiarUso(true)}>
              Usar esta<span className="solo-lector"> plantilla: {p.nombre}</span>
            </button>
          )}
          <button type="button" className="enlace pantalla-app__accion" disabled={enviando} onClick={() => setConfirmar(true)}>
            Eliminar<span className="solo-lector"> {p.nombre}</span>
          </button>
        </div>
      ) : (
        <div className="confirmacion" role="alertdialog" aria-labelledby={`eliminar-${p.id}`}>
          <p id={`eliminar-${p.id}`}>
            ¿Eliminar «{p.nombre}»? Las constancias ya generadas no cambian.
            {p.activa ? ' Los documentos nuevos usarán el diseño de Eventia.' : ''}
          </p>
          <div className="acciones">
            <button type="button" className="boton boton--peligro" disabled={enviando} onClick={eliminar}>
              {enviando ? 'Eliminando…' : 'Sí, eliminar'}
            </button>
            <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => setConfirmar(false)}>
              No
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
