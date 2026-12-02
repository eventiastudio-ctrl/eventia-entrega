// Piezas de las pantallas de organizar (P14, P15, P16, P33).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSesion } from '../../app/sesion';
import { traducirError } from '../../lib/errores';
import { accionesEstado, aEntradaLocal, estaSuspendido, type ErroresEvento, type FormularioEvento } from '../../lib/evento';
import { TIPOS_EVENTO } from '../../lib/solicitud';
import { AvisoError, CampoArea, CampoCasilla, CampoSeleccion, CampoTexto } from '../cuenta/componentes';
import { useAhora } from '../../lib/ahora';
import { rpc } from '../../lib/api/rpc';
import { eventoPorId } from '../../lib/api/eventos';
import { esOrganizadorPrincipal } from '../../lib/api/eventos';

export function useEvento(id: string) {
  return useQuery({
    queryKey: ['evento', id],
    queryFn: async () => {
      const data = await eventoPorId(id);
      return data;
    },
  });
}
export type Evento = NonNullable<ReturnType<typeof useEvento>['data']>;

/** ¿El usuario es organizador principal de este evento raíz? (la BD lo vuelve a exigir). */
export function useEsOrganizador(eventoId: string) {
  const { sesion } = useSesion();
  return useQuery({
    queryKey: ['es-organizador', eventoId, sesion?.user.id],
    queryFn: () => esOrganizadorPrincipal(eventoId),
  });
}

export function aFormulario(e?: Partial<Evento>): FormularioEvento {
  return {
    nombre: e?.nombre ?? '',
    tipo: e?.tipo ?? '',
    descripcion: e?.descripcion ?? '',
    lugar: e?.lugar ?? '',
    inicio: e?.inicia_en ? aEntradaLocal(e.inicia_en) : '',
    termino: e?.termina_en ? aEntradaLocal(e.termina_en) : '',
    aforo: e?.aforo_maximo ? String(e.aforo_maximo) : '',
    requiereInscripcion: e?.requiere_inscripcion ?? true,
    esAgrupador: e?.es_agrupador ?? false,
  };
}

/** Campos de evento (P15) o actividad (P16: sin «Es agrupador»). */
export function CamposEvento({
  prefijo,
  f,
  setF,
  errores,
  esActividad,
  bloqueado,
}: {
  prefijo: string;
  f: FormularioEvento;
  setF: (f: FormularioEvento) => void;
  errores: ErroresEvento;
  esActividad: boolean;
  bloqueado: boolean;
}) {
  const id = (c: string) => `${prefijo}-${c}`;
  return (
    <fieldset className="formulario__grupo" disabled={bloqueado}>
      <CampoTexto id={id('nombre')} etiqueta="Nombre" maxLength={150} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} error={errores.nombre} required />
      <CampoSeleccion id={id('tipo')} etiqueta="Tipo" opciones={TIPOS_EVENTO} vacia="Elige un tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} error={errores.tipo} required />
      <CampoArea id={id('descripcion')} etiqueta="Descripción (opcional)" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} />
      <CampoTexto id={id('lugar')} etiqueta="Lugar" maxLength={200} ayuda="Obligatorio para publicar." value={f.lugar} onChange={(e) => setF({ ...f, lugar: e.target.value })} error={errores.lugar} />
      <div className="formulario__fila">
        <CampoTexto id={id('inicio')} etiqueta="Inicio" type="datetime-local" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} error={errores.inicio} required />
        <CampoTexto id={id('termino')} etiqueta="Término" type="datetime-local" min={f.inicio || undefined} value={f.termino} onChange={(e) => setF({ ...f, termino: e.target.value })} error={errores.termino} required />
      </div>
      <CampoTexto
        id={id('aforo')}
        etiqueta="Aforo máximo (opcional)"
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        ayuda={esActividad ? 'Vacío = sin límite propio; no puede superar el del evento.' : 'Vacío = sin límite.'}
        value={f.aforo}
        onChange={(e) => setF({ ...f, aforo: e.target.value })}
        error={errores.aforo}
      />
      <CampoCasilla id={id('inscripcion')} etiqueta="Requiere inscripción" ayuda="Si no, la entrada es libre." checked={f.requiereInscripcion} onChange={(e) => setF({ ...f, requiereInscripcion: e.target.checked })} />
      {!esActividad && (
        <CampoCasilla
          id={id('agrupador')}
          etiqueta="Es agrupador (tiene actividades)"
          ayuda="Un agrupador se publica con al menos una actividad. No se puede quitar si ya tiene actividades."
          checked={f.esAgrupador}
          onChange={(e) => setF({ ...f, esAgrupador: e.target.checked })}
        />
      )}
    </fieldset>
  );
}

/** Botones de cambio de estado (cambiar_estado_evento). Cancelar pide confirmación (03 §15). */
export function AccionesEstado({
  evento,
  padreEstado,
  alCambiar,
}: {
  evento: Pick<Evento, 'id' | 'nombre' | 'estado' | 'termina_en' | 'suspendido_en' | 'organizacion'>;
  padreEstado?: string;
  alCambiar?: () => void;
}) {
  const cliente = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ahora = useAhora();
  if (estaSuspendido(evento)) return null;
  const acciones = accionesEstado(evento.estado, {
    ...(padreEstado !== undefined ? { padreEstado } : {}),
    terminado: Date.parse(evento.termina_en) <= ahora,
  });
  if (acciones.length === 0) return null;

  async function cambiar(destino: string) {
    setError(null);
    setTrabajando(true);
    try {
      await rpc('cambiar_estado_evento', { p_evento_id: evento.id, p_nuevo_estado: destino });
      setConfirmando(false);
      await Promise.all(
        [['evento'], ['actividades'], ['mis-eventos'], ['eventos-publicos']].map((k) => cliente.invalidateQueries({ queryKey: k })),
      );
      alCambiar?.();
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="acciones-estado">
      {confirmando ? (
        <div className="confirmacion" role="alertdialog" aria-labelledby={`conf-${evento.id}`}>
          <p id={`conf-${evento.id}`}>
            ¿Cancelar «{evento.nombre}»? Sus actividades también se cancelan y se avisa a los inscritos. No se puede deshacer.
          </p>
          <div className="acciones">
            <button className="boton boton--peligro" type="button" disabled={trabajando} onClick={() => cambiar('cancelado')}>
              {trabajando ? 'Cancelando…' : 'Sí, cancelar'}
            </button>
            <button className="boton boton--secundario" type="button" disabled={trabajando} onClick={() => setConfirmando(false)}>
              No
            </button>
          </div>
        </div>
      ) : (
        <div className="acciones">
          {acciones.map((a) => (
            <button
              key={a.destino}
              className={`boton ${a.peligro ? 'boton--peligro' : a.destino === 'publicado' ? '' : 'boton--secundario'}`}
              type="button"
              disabled={trabajando}
              onClick={() => (a.confirmar ? setConfirmando(true) : cambiar(a.destino))}
            >
              {a.etiqueta}
            </button>
          ))}
        </div>
      )}
      <AvisoError>{error}</AvisoError>
    </div>
  );
}
