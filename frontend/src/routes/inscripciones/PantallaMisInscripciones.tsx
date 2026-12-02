// P8 · Mis inscripciones (RF07; RN-05, RN-36, D54). Wireframe: lista (fecha, lugar, estado),
// «Cancelar inscripción», enlace al detalle. Próximas primero; después las pasadas y canceladas.
// Un evento cancelado sigue aquí (RN-05: el inscrito lo ve desde su historial).
import { Link } from 'react-router';
import { rangoFechas } from '../../lib/catalogo';
import { traducirError } from '../../lib/errores';
import { estadoMiInscripcion, puedeCancelar, type EstadoMiInscripcion } from '../../lib/inscripcion';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { BotonCancelarInscripcion, useMisInscripciones, type Inscripcion } from './comunes';
import { Icono } from '../../components/Icono';
import { useAhora } from '../../lib/ahora';

const ETIQUETAS: Record<EstadoMiInscripcion, { clase: string; icono: string; texto: string }> = {
  confirmada: { clase: 'exito', icono: '✓', texto: 'Confirmada' },
  cancelada: { clase: 'neutro', icono: '○', texto: 'Cancelada' },
  'evento-cancelado': { clase: 'error', icono: '✕', texto: 'Evento cancelado' },
  finalizada: { clase: 'neutro', icono: '◷', texto: 'Finalizada' },
};

export function PantallaMisInscripciones() {
  useTituloDocumento('Mis inscripciones');
  const mias = useMisInscripciones();
  const ahora = useAhora();
  const proximas = mias.data?.filter((i) => estadoMiInscripcion(i.estado, { ...i, estado: i.evento_estado }, ahora) === 'confirmada') ?? [];
  const historial = (mias.data?.filter((i) => !proximas.includes(i)) ?? []).reverse();

  return (
    <main className="pantalla-app contenedor">
      <h1 className="pantalla-app__titulo">Mis inscripciones</h1>
      {mias.isPending && <p role="status">Cargando…</p>}
      {mias.isError && <AvisoError>{traducirError(mias.error)}</AvisoError>}
      {mias.data?.length === 0 && (
        <div className="tarjeta vacio">
          <p>Aún no te inscribes a nada.</p>
          <p className="vacio__nota">
            Busca algo en el{' '}
            <Link className="enlace" to="/">
              catálogo
            </Link>{' '}
            y pulsa «Inscribirme».
          </p>
        </div>
      )}
      {proximas.length > 0 && <Lista titulo="Próximas" items={proximas} />}
      {historial.length > 0 && <Lista titulo="Historial" items={historial} />}
    </main>
  );
}

function Lista({ titulo, items }: { titulo: string; items: Inscripcion[] }) {
  const id = `lista-${titulo.toLowerCase()}`;
  return (
    <section className="equipo__seccion" aria-labelledby={id}>
      <h2 id={id} className="equipo__subtitulo">
        {titulo}
      </h2>
      <ul className="lista-tarjetas">
        {items.map((i) => {
          const evento = { estado: i.evento_estado, inicia_en: i.inicia_en, termina_en: i.termina_en };
          const e = ETIQUETAS[estadoMiInscripcion(i.estado, evento)];
          return (
            <li key={i.id} className="tarjeta solicitud">
              <div className="solicitud__cabeza">
                <h3 className="solicitud__nombre">{i.nombre}</h3>
                <span className={`estado estado--${e.clase}`}>
                  <Icono glifo={e.icono} /> {e.texto}
                </span>
              </div>
              {i.padre_nombre && <p className="solicitud__meta">{i.padre_nombre}</p>}
              <p className="solicitud__meta">
                {rangoFechas(i.inicia_en, i.termina_en)}
                {i.lugar && ` · ${i.lugar}`}
              </p>
              <div className="acciones">
                {i.evento_estado !== 'cancelado' && (
                  <Link className="enlace pantalla-app__accion" to={`/eventos/${i.evento_id}`}>
                    Ver detalle<span className="solo-lector"> de {i.nombre}</span>
                  </Link>
                )}
                {puedeCancelar(i.estado, evento) && <BotonCancelarInscripcion eventoId={i.evento_id} nombre={i.nombre} corto />}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
