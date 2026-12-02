// P5 · Catálogo de eventos (RF19, RN-05; D42: inicio para todos). Wireframe: buscador,
// filtros por tipo y fecha, y cada evento como boleto (D71: nombre, fecha, sede, estado y
// «Ver detalle»).
// Solo eventos raíz; las actividades se ven en P6. El aforo disponible llega con las
// inscripciones (paso 7).
import { Link, useSearchParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { CodigoBarras } from '../../components/CodigoBarras';
import { LogoVisor } from '../../components/LogoVisor';
import { SelectorPaleta } from '../../components/SelectorPaleta';
import { grupoTipo, numeroSerie } from '../../lib/boleto';
import { filtrarCatalogo, FILTROS_FECHA, rangoFechas, type FiltrosCatalogo } from '../../lib/catalogo';
import { traducirError } from '../../lib/errores';
import { TIPOS_EVENTO } from '../../lib/solicitud';
import { AvisoError, CampoSeleccion, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { cuandoSesiones } from '../../lib/sesiones';
import { EstadoEvento, tipoEvento, urlPortada, useEventosPublicos, useSesionesPorEvento } from './comunes';

type EventoPublico = NonNullable<ReturnType<typeof useEventosPublicos>['data']>[number];

/**
 * Un evento como boleto de taquilla (D71): cuerpo de cartulina del color de su tipo y
 * talón perforado. El talón lleva el tipo en vertical (forma talón), o código de barras y
 * número (forma barras), o la foto del organizador si la subió. Número y barras son
 * decorativos: salen del id para no cambiar al filtrar.
 */
function Boleto({ e, destacado, sesiones }: { e: EventoPublico; destacado: boolean; sesiones?: { inicia_en: string; termina_en: string }[] }) {
  const foto = urlPortada(e.portada_url);
  const serie = numeroSerie(e.id);
  return (
    <li
      className={`boleto tarjeta-evento${destacado ? ' boleto--destacado' : ''}${foto ? ' boleto--con-foto' : ''}`}
      data-grupo={grupoTipo(e.tipo)}
      data-tipo={e.tipo}
    >
      <div className="boleto__cuerpo">
        <span className="boleto__serie" aria-hidden="true">
          {serie}
        </span>
        <h2 className="boleto__nombre tarjeta-evento__nombre">{e.nombre}</h2>
        {/* Tipo y organización bajo el nombre (no encima, como etiqueta). En la forma talón el
            tipo ya se ve en el talón, así que aquí queda solo para lectores de pantalla. */}
        <p className="boleto__dato boleto__origen">
          <span className="boleto__origen-tipo">
            {tipoEvento(e.tipo)}
            {e.organizacion_nombre && ' · '}
          </span>
          {e.organizacion_nombre}
        </p>
        <p className="boleto__dato">{sesiones && sesiones.length > 0 ? cuandoSesiones(sesiones) : rangoFechas(e.inicia_en, e.termina_en)}</p>
        {e.lugar && <p className="boleto__dato">{e.lugar}</p>}
        {destacado && e.descripcion && <p className="boleto__descripcion">{e.descripcion}</p>}
        <EstadoEvento estado={e.estado} termina={e.termina_en} inicia={e.inicia_en} soloSiCerrado />
        <p className="boleto__accion">
          <Link className="boton" to={`/eventos/${e.id}`}>
            Ver detalle<span className="solo-lector"> de {e.nombre}</span>
          </Link>
        </p>
      </div>
      <div className={`boleto__talon${foto ? ' boleto__talon--foto' : ''}`} aria-hidden="true">
        {foto ? (
          <img src={foto} alt="" loading="lazy" />
        ) : (
          <>
            <span className="boleto__talon-tipo">{tipoEvento(e.tipo)}</span>
            <CodigoBarras id={e.id} className="boleto__barras" />
            <span className="boleto__talon-serie">{serie}</span>
          </>
        )}
      </div>
    </li>
  );
}

export function PantallaCatalogo() {
  useTituloDocumento('Eventos');
  const { sesion } = useSesion();
  const eventos = useEventosPublicos();
  const sesiones = useSesionesPorEvento();
  // Los filtros viven en la URL: se pueden compartir y sobreviven al volver del detalle.
  const [parametros, setParametros] = useSearchParams();
  const filtros: FiltrosCatalogo = {
    texto: parametros.get('q') ?? '',
    tipo: parametros.get('tipo') ?? '',
    fecha: (parametros.get('fecha') ?? '') as FiltrosCatalogo['fecha'],
  };
  const cambiar = (clave: string, valor: string) => {
    const p = new URLSearchParams(parametros);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParametros(p, { replace: true });
  };
  const lista = eventos.data ? filtrarCatalogo(eventos.data, filtros) : [];
  const hayFiltros = filtros.texto || filtros.tipo || filtros.fecha;
  const presentes = new Set(eventos.data?.filter((e) => e.evento_padre_id === null).map((e) => e.tipo));
  if (filtros.tipo) presentes.add(filtros.tipo);
  const tipos = Object.keys(TIPOS_EVENTO).filter((t) => presentes.has(t));

  return (
    <main className="pantalla-app contenedor">
      <header className="catalogo__encabezado">
        <div className="catalogo__marca">
          <LogoVisor decorativo tamano={32} />
          <h1 className="pantalla-app__titulo">Eventos</h1>
        </div>
        <div className="catalogo__herramientas">
          <SelectorPaleta compacto />
        </div>
        {!sesion && (
          <Link className="boton boton--secundario boton--compacto catalogo__sesion" to="/login">
            Iniciar sesión
          </Link>
        )}
      </header>
      <search className="catalogo__filtros" aria-label="Buscar eventos">
        <div className="catalogo__busqueda">
          <CampoTexto
            id="buscar"
            etiqueta="Buscar"
            type="search"
            placeholder="Nombre, lugar u organización"
            value={filtros.texto}
            onChange={(e) => cambiar('q', e.target.value)}
          />
          <CampoSeleccion
            id="fecha"
            etiqueta="Fecha"
            opciones={{ hoy: FILTROS_FECHA.hoy, '7': FILTROS_FECHA['7'], '30': FILTROS_FECHA['30'] }}
            vacia={FILTROS_FECHA['']}
            value={filtros.fecha}
            onChange={(e) => cambiar('fecha', e.target.value)}
          />
        </div>
        {/* Tipo en fichas de un toque (D71). Solo los tipos que hay en el catálogo, más el
            elegido aunque ya no tenga eventos, para no ofrecer filtros que dan cero. */}
        {tipos.length > 1 && (
          <fieldset className="fichas">
            <legend className="solo-lector">Tipo de evento</legend>
            <ul className="fichas__lista">
              {['', ...tipos].map((t) => (
                <li key={t || 'todos'}>
                  <button type="button" className="filtro" aria-pressed={filtros.tipo === t} onClick={() => cambiar('tipo', t)}>
                    {t ? tipoEvento(t) : 'Todos'}
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>
        )}
      </search>

      {eventos.isPending && <p role="status">Cargando eventos…</p>}
      {eventos.isError && <AvisoError>{traducirError(eventos.error)}</AvisoError>}
      <p className="solo-lector" role="status">
        {eventos.data ? `${lista.length} eventos` : ''}
      </p>
      {eventos.data && lista.length === 0 && (
        <div className="tarjeta vacio">
          <p>{hayFiltros ? 'Ningún evento coincide con la búsqueda.' : 'Aún no hay eventos publicados.'}</p>
          {hayFiltros && (
            <button className="enlace pantalla-app__accion" type="button" onClick={() => setParametros({}, { replace: true })}>
              Quitar filtros
            </button>
          )}
        </div>
      )}
      {lista.length > 0 && (
        <ul className="catalogo__lista">
          {lista.map((e, i) => (
            // El primero (el más próximo, o el elegido por la búsqueda) va a todo lo ancho en
            // escritorio cuando hay al menos tres: así la rejilla de dos no deja un hueco.
            <Boleto key={e.id} e={e} destacado={i === 0 && lista.length >= 3} sesiones={sesiones.data?.get(e.id)} />
          ))}
        </ul>
      )}
    </main>
  );
}
