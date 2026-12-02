// P6 · Detalle del evento (RF19, RF05) y P7 · Detalle de actividad (RF07, RF08). Wireframe:
// portada, nombre, descripción, sede, fechas, aforo, lista de actividades; en una actividad
// (o un evento autónomo), cupos, mi inscripción e «Inscribirme» / «Cancelar». Un agrupador
// no tiene botón: se inscribe por actividad (RN-31, pregunta del wireframe).
// Lee de `eventos_publicos`: lo que no está en el catálogo no se muestra aquí.
import { Link, useParams } from 'react-router';
import { rangoFechas } from '../../lib/catalogo';
import { traducirError } from '../../lib/errores';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { BloqueInscripcion, textoCupos } from '../inscripciones/comunes';
import { agenda, cuandoSesiones, horasEfectivas } from '../../lib/sesiones';
import { EstadoEvento, Portada, tipoEvento, useEventosPublicos, useSesionesEvento } from './comunes';
import { Icono } from '../../components/Icono';

export function PantallaDetalleEvento() {
  const { id } = useParams();
  const eventos = useEventosPublicos();
  const evento = eventos.data?.find((e) => e.id === id);
  const actividades = eventos.data?.filter((e) => e.evento_padre_id === id) ?? [];
  const padre = evento?.evento_padre_id ? eventos.data?.find((e) => e.id === evento.evento_padre_id) : undefined;
  useTituloDocumento(evento?.nombre ?? 'Evento');
  const sesiones = useSesionesEvento(evento && !evento.es_agrupador ? evento.id : undefined);
  const dias = agenda(sesiones.data ?? []);

  return (
    <main className="pantalla-app contenedor-lectura">
      <p className="pantalla-app__volver">
        <Link className="enlace" to={padre ? `/eventos/${padre.id}` : '/'}>
          ← {padre ? padre.nombre : 'Eventos'}
        </Link>
      </p>
      {eventos.isPending && <p role="status">Cargando…</p>}
      {eventos.isError && <AvisoError>{traducirError(eventos.error)}</AvisoError>}
      {eventos.data && !evento && (
        <div className="tarjeta vacio">
          <p>Este evento no está disponible.</p>
          <p className="vacio__nota">Puede que aún no se publique, que ya haya terminado o que se haya cancelado.</p>
        </div>
      )}
      {evento && (
        <article className="detalle-evento">
          <Portada ruta={evento.portada_url} tipo={evento.tipo} grande />
          <p className="tarjeta-evento__tipo">
            {tipoEvento(evento.tipo)}
            {evento.organizacion_nombre && ` · ${evento.organizacion_nombre}`}
          </p>
          <h1 className="pantalla-app__titulo">{evento.nombre}</h1>
          <EstadoEvento estado={evento.estado} termina={evento.termina_en} inicia={evento.inicia_en} soloSiCerrado />
          <dl className="solicitud__datos">
            <div>
              <dt>Cuándo</dt>
              <dd>{dias.length > 0 ? cuandoSesiones(dias) : rangoFechas(evento.inicia_en, evento.termina_en)}</dd>
            </div>
            {evento.lugar && (
              <div>
                <dt>Dónde</dt>
                <dd>{evento.lugar}</dd>
              </div>
            )}
            <div>
              <dt>Aforo</dt>
              <dd>
                {evento.aforo_maximo ? `${evento.aforo_maximo} personas` : 'Sin límite'}
                {evento.es_agrupador && evento.aforo_maximo && ` (${textoCupos(evento.aforo_maximo, evento.inscritos)?.toLowerCase()})`}
              </dd>
            </div>
            {!evento.requiere_inscripcion && (
              <div>
                <dt>Entrada</dt>
                <dd>Libre, sin inscripción</dd>
              </div>
            )}
          </dl>
          {dias.length > 0 && (
            <section aria-labelledby="titulo-sesiones" className="detalle-evento__actividades">
              <h2 id="titulo-sesiones" className="formulario__subtitulo">
                Sesiones
              </h2>
              <ul className="lista-simple">
                {dias.map((s) => (
                  <li key={s.id}>{s.texto}</li>
                ))}
              </ul>
              <p className="pantalla-app__nota">
                {dias.length} sesiones · {horasEfectivas(dias)} h en total. Se pasa lista en cada una; la constancia depende de las
                sesiones a las que asistas.
              </p>
            </section>
          )}
          <BloqueInscripcion evento={evento} padre={padre} />
          {evento.descripcion && <p className="detalle-evento__descripcion">{evento.descripcion}</p>}

          {evento.es_agrupador && (
            <section aria-labelledby="titulo-actividades" className="detalle-evento__actividades">
              <h2 id="titulo-actividades" className="formulario__subtitulo">
                Actividades
              </h2>
              {actividades.length === 0 ? (
                <p className="vacio__nota">Aún no hay actividades publicadas.</p>
              ) : (
                <ul className="lista-tarjetas">
                  {actividades.map((a) => (
                    <li key={a.id}>
                      <Link className="tarjeta fila-actividad" to={`/eventos/${a.id}`}>
                        <span className="fila-actividad__texto">
                          <strong>{a.nombre}</strong>
                          <small>
                            {rangoFechas(a.inicia_en, a.termina_en)}
                            {a.lugar && ` · ${a.lugar}`}
                            {a.requiere_inscripcion
                              ? a.aforo_maximo && ` · ${textoCupos(a.aforo_maximo, a.inscritos)}`
                              : ' · entrada libre'}
                          </small>
                          <EstadoEvento estado={a.estado} termina={a.termina_en} inicia={a.inicia_en} soloSiCerrado />
                        </span>
                        <Icono glifo="›" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </article>
      )}
    </main>
  );
}
