// P26 · Entrada excepcional (con QR y por nombre).
import { rpc } from '../../../lib/api/rpc';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { traducirError } from '../../../lib/errores';
import { AvisoError, CampoArea, CampoTexto } from '../../cuenta/componentes';
import type { ParaExcepcional } from './tipos';

// P26
export function EntradaExcepcional({
  eventoId,
  m,
  enLinea,
  local,
  ocupado,
  alCancelar,
  alAutorizar,
}: {
  eventoId: string;
  m: ParaExcepcional;
  enLinea: boolean;
  local: { permite: boolean; capacidad: number | null } | null;
  ocupado: boolean;
  alCancelar: () => void;
  alAutorizar: (motivo: string) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const capacidad = useQuery({
    queryKey: ['acceso-capacidad', eventoId],
    staleTime: 0,
    retry: false,
    enabled: enLinea,
    queryFn: async () => {
      const data = await rpc('capacidad_actividad', { p_evento_id: eventoId });
      return data as { permite_excepcional: boolean; capacidad_disponible: number | null };
    },
  });
  // Sin conexión (o si la consulta falla): capacidad local estimada (RN-55).
  const usaLocal = !enLinea || (capacidad.isError && local !== null);
  const cap = usaLocal ? local && { permite_excepcional: local.permite, capacidad_disponible: local.capacidad } : capacidad.data;
  const sinLugar = cap ? !cap.permite_excepcional || cap.capacidad_disponible === 0 : true;

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!motivo.trim()) return setError('Escribe el motivo: es obligatorio.');
    alAutorizar(motivo.trim());
  }

  return (
    <div className="escaner__hoja" role="dialog" aria-modal="true" aria-labelledby="exc-titulo">
      <form className="tarjeta escaner__formulario" onSubmit={enviar} noValidate>
        <h2 id="exc-titulo" className="pantalla-app__titulo">
          Entrada excepcional
        </h2>
        <div className="tarjeta escaner__dato">
          <strong>{m.persona?.nombre ?? m.respuesta?.perfil_nombre ?? 'Persona sin verificar'}</strong>
          <small>{m.persona?.correo ?? m.respuesta?.perfil_correo ?? 'Su nombre se conocerá al sincronizar.'}</small>
        </div>
        <p className="escaner__dato tarjeta" role="status">
          {!usaLocal && capacidad.isPending && 'Consultando capacidad…'}
          {!usaLocal && capacidad.isError && traducirError(capacidad.error)}
          {cap && !cap.permite_excepcional && 'Este evento no permite entradas excepcionales.'}
          {cap &&
            cap.permite_excepcional &&
            (cap.capacidad_disponible === null ? (
              <>
                Capacidad: <strong>sin límite</strong>
              </>
            ) : cap.capacidad_disponible === 0 ? (
              'Sin capacidad: ya no hay lugares libres.'
            ) : (
              <>
                Capacidad:{' '}
                <strong>
                  {cap.capacidad_disponible} {cap.capacidad_disponible === 1 ? 'lugar libre' : 'lugares libres'}
                </strong>
              </>
            ))}
          {usaLocal && cap && <small> Estimada sin conexión: se revisa al sincronizar.</small>}
        </p>
        <CampoArea
          id="exc-motivo"
          etiqueta="Motivo (obligatorio)"
          value={motivo}
          error={error}
          placeholder="Por ejemplo: ponente invitado, se inscribió en otra actividad"
          onChange={(e) => {
            setMotivo(e.target.value);
            setError('');
          }}
        />
        <div className="acciones">
          <button type="submit" className="boton" disabled={sinLugar || ocupado}>
            {ocupado ? 'Autorizando…' : 'Autorizar'}
          </button>
          <button type="button" className="boton boton--secundario" disabled={ocupado} onClick={alCancelar}>
            Cancelar
          </button>
        </div>
        <p className="pantalla-app__nota">No crea una inscripción: queda como asistencia excepcional con tu nombre.</p>
      </form>
    </div>
  );
}

// Entrada excepcional sin QR (RN-58b, D78): busca por nombre a quien no está inscrito. Al elegirla se abre
// el mismo formulario de motivo del escaneo (P26). Solo en línea; el servidor limita y enmascara el correo.
export function BuscarExcepcional({
  eventoId,
  uid,
  alElegir,
  alCancelar,
}: {
  eventoId: string;
  uid: string;
  alElegir: (persona: { nombre: string; correo: string }, perfilId: string) => void;
  alCancelar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const resultados = useQuery({
    queryKey: ['acceso-buscar-nombre', eventoId, buscado],
    enabled: buscado !== null,
    retry: false,
    staleTime: 0,
    queryFn: async () => {
      const data = await rpc('buscar_perfil_por_nombre', { p_evento_id: eventoId, p_texto: buscado! });
      return data.filter((x) => x.perfil_id !== uid);
    },
  });

  function buscar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (t.length < 3) return setAviso('Escribe al menos 3 letras del nombre.');
    setAviso('');
    setBuscado(t);
  }

  return (
    <div className="escaner__hoja" role="dialog" aria-modal="true" aria-labelledby="busc-exc-titulo">
      <div className="tarjeta escaner__formulario">
        <h2 id="busc-exc-titulo" className="pantalla-app__titulo">
          Registrar entrada excepcional
        </h2>
        <p className="pantalla-app__nota">
          Busca por nombre a una persona que no está inscrita. Después escribirás el motivo. Para alguien inscrito usa «Registro manual».
        </p>
        <form className="escaner__busqueda" onSubmit={buscar} noValidate>
          <CampoTexto id="exc-nombre" etiqueta="Nombre de la persona" type="search" value={texto} error={aviso} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="boton boton--compacto">
            Buscar
          </button>
        </form>
        {resultados.isFetching && <p role="status">Buscando…</p>}
        {resultados.isError && <AvisoError>{traducirError(resultados.error)}</AvisoError>}
        {resultados.data?.length === 0 && (
          <p className="pantalla-app__nota">
            Nadie coincide, o la persona ya está inscrita (búscala en «Registro manual»).
          </p>
        )}
        {resultados.data && resultados.data.length > 0 && (
          <ul className="lista-tarjetas">
            {resultados.data.map((x) => (
              <li key={x.perfil_id} className="tarjeta solicitud">
                <h3 className="solicitud__nombre">{x.nombre}</h3>
                <p className="solicitud__meta">{x.correo} · No inscrito</p>
                <button type="button" className="boton" onClick={() => alElegir({ nombre: x.nombre, correo: x.correo }, x.perfil_id)}>
                  Elegir<span className="solo-lector"> a {x.nombre}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="acciones">
          <button type="button" className="boton boton--secundario" onClick={alCancelar}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
