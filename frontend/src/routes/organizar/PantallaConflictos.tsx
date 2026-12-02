// P31 · Revisión de conflictos (RF30; RN-57; 06 §Conflictos; D56) · 03 §16. Sin diseño en
// las fuentes (P31–P34): se arma con las piezas de P18. :id es el evento raíz (o autónomo); se
// listan los conflictos del evento y de sus actividades, pendientes primero. El ORG acepta
// (crea la asistencia; si excede el aforo queda auditado) o rechaza, con nota opcional. La BD
// vuelve a exigir el rol (resolver_conflicto_asistencia).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora } from '../../lib/fechas';
import { textoMotivo } from '../../lib/offline';
import { AvisoError, AvisoExito, CampoArea, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';
import { conflictosDe, eventoResumen } from '../../lib/api/eventos';

function useConflictos(id: string) {
  return useQuery({
    queryKey: ['conflictos', id],
    queryFn: async () => {
      const [evento, conflictos] = await Promise.all([eventoResumen(id), conflictosDe(id)]);
      const orden = (e: string) => (e === 'pendiente' ? 0 : 1);
      return { evento, conflictos: [...conflictos].sort((a, b) => orden(a.estado) - orden(b.estado)) };
    },
  });
}
type Conflicto = NonNullable<ReturnType<typeof useConflictos>['data']>['conflictos'][number];

export function PantallaConflictos() {
  const { id = '' } = useParams();
  const datos = useConflictos(id);
  const evento = datos.data?.evento;
  useTituloDocumento(evento ? `Conflictos · ${evento.nombre}` : 'Conflictos');
  const [verResueltos, setVerResueltos] = useState(false);
  const [exito, setExito] = useState('');

  const todos = datos.data?.conflictos ?? [];
  const pendientes = todos.filter((c) => c.estado === 'pendiente');
  const lista = verResueltos ? todos : pendientes;

  let contenido;
  if (datos.isPending) contenido = <p role="status">Cargando…</p>;
  else if (datos.isError) contenido = <AvisoError>{traducirError(datos.error)}</AvisoError>;
  else if (!evento) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">Conflictos de asistencia</h1>
        <p className="pantalla-app__nota">
          {evento.nombre}. Registros hechos sin conexión que el servidor no pudo aceptar solo. Decide cada uno.
        </p>
        <p className="inscritos__resumen" role="status">
          <span>
            <strong>{pendientes.length}</strong> {pendientes.length === 1 ? 'pendiente' : 'pendientes'}
          </span>
          <span>
            <strong>{todos.length - pendientes.length}</strong> resueltos
          </span>
        </p>
        <label className="casilla">
          <input className="casilla__entrada" type="checkbox" checked={verResueltos} onChange={(e) => setVerResueltos(e.target.checked)} />
          <span className="casilla__texto">Mostrar también los resueltos</span>
        </label>
        {exito && <AvisoExito>{exito}</AvisoExito>}
        {lista.length === 0 ? (
          <p className="pantalla-app__nota">{verResueltos ? 'No hay conflictos.' : 'No hay conflictos pendientes.'}</p>
        ) : (
          <ul className="lista-tarjetas">
            {lista.map((c) => (
              <TarjetaConflicto key={c.id} c={c} eventoId={id} alResolver={setExito} />
            ))}
          </ul>
        )}
      </>
    );

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/organizar">
          ← Mis eventos
        </Link>
      </p>
      {contenido}
    </main>
  );
}

function TarjetaConflicto({ c, eventoId, alResolver }: { c: Conflicto; eventoId: string; alResolver: (m: string) => void }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function resolver(decision: 'aceptar' | 'rechazar') {
    setEnviando(true);
    setError('');
    try {
      await rpc('resolver_conflicto_asistencia', {
      p_conflicto_id: c.id,
      p_decision: decision,
      ...(nota.trim() ? { p_nota: nota.trim() } : {}),
    });
    } catch (error) {
      return setError(traducirError(error));
    } finally {
      setEnviando(false);
    }
    alResolver(decision === 'aceptar' ? `Aceptado: ${c.nombre} queda con asistencia.` : `Rechazado: ${c.nombre} no queda con asistencia.`);
    await cliente.invalidateQueries({ queryKey: ['conflictos', eventoId] });
  }

  return (
    <li className="tarjeta solicitud">
      <div className="solicitud__cabeza">
        <h2 className="solicitud__nombre">{c.nombre}</h2>
        {c.estado === 'pendiente' ? (
          <span className="estado estado--aviso">
            <Icono glifo="!" /> Pendiente
          </span>
        ) : c.estado === 'aceptado' ? (
          <span className="estado estado--exito">
            <Icono glifo="✓" /> Aceptado
          </span>
        ) : (
          <span className="estado estado--neutro">
            <Icono glifo="✕" /> Rechazado
          </span>
        )}
      </div>
      <p className="solicitud__meta equipo__correo">{c.correo}</p>
      <p className="solicitud__meta">
        <strong>{textoMotivo(c.motivo)}</strong>
        {c.detalle ? ` · ${c.detalle}` : ''}
      </p>
      <p className="solicitud__meta">
        {c.evento_nombre} · escaneado el {formatearFechaHora(c.escaneado_en)} por {c.registrado_por_nombre ?? '—'}
        {c.tipo_registro === 'excepcional' && ' · excepcional'}
        {c.metodo_registro === 'manual' && ' · manual'}
      </p>
      {c.motivo_excepcion && <p className="solicitud__meta">Motivo de la excepcional: {c.motivo_excepcion}</p>}
      {c.estado !== 'pendiente' && (
        <p className="solicitud__meta">
          Resuelto el {c.resuelto_en ? formatearFechaHora(c.resuelto_en) : '—'}
          {c.nota ? ` · ${c.nota}` : ''}
        </p>
      )}
      {error && <AvisoError>{error}</AvisoError>}
      {c.estado === 'pendiente' &&
        (abierto ? (
          <>
            <CampoArea id={`nota-${c.id}`} etiqueta="Nota (opcional)" value={nota} onChange={(e) => setNota(e.target.value)} />
            <div className="acciones">
              <button type="button" className="boton" disabled={enviando} onClick={() => void resolver('aceptar')}>
                Aceptar asistencia
              </button>
              <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => void resolver('rechazar')}>
                Rechazar
              </button>
              <button type="button" className="enlace" disabled={enviando} onClick={() => setAbierto(false)}>
                Cancelar
              </button>
            </div>
            {c.motivo === 'SIN_CAPACIDAD' && (
              <p className="pantalla-app__nota">Aceptarla deja la actividad por encima del aforo; queda en la auditoría.</p>
            )}
          </>
        ) : (
          <button type="button" className="boton boton--secundario" onClick={() => setAbierto(true)}>
            Decidir<span className="solo-lector"> sobre {c.nombre}</span>
          </button>
        ))}
    </li>
  );
}
