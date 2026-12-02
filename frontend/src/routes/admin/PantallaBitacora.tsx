// P32 · Bitácora (RF33; RN-100…102; 03 §19). Sin diseño en el wireframe. ADM: toda
// (/admin/bitacora); ORG: su raíz y sus actividades (/organizar/:id/bitacora). Lee la vista
// `bitacora`, que filtra igual que la RLS y agrega los nombres. Filtros: acción y rango de días
// (hora de Mérida). De la más reciente a la más antigua, de 50 en 50 («Cargar más»), por
// posición: varias acciones de una transacción comparten la hora y no deben saltarse.
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ETIQUETA_FILTRO, rangoDias, resumenDetalle, textoAccion } from '../../lib/administracion';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora } from '../../lib/fechas';
import { AvisoError, CampoSeleccion, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { MenuAdmin } from './MenuAdmin';
import { nombreDeEvento } from '../../lib/api/eventos';
import { paginaBitacora } from '../../lib/api/administracion';

const PAGINA = 50;

type Filtros = { accion: string; desde: string; hasta: string };

function useBitacora(raizId: string | null, f: Filtros) {
  return useInfiniteQuery({
    queryKey: ['bitacora', raizId, f],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const r = rangoDias(f.desde, f.hasta);
      return paginaBitacora({ raizId, accion: f.accion, desde: r.desde, hasta: r.hasta }, pageParam, PAGINA);
    },
    getNextPageParam: (ultima, todas) => (ultima.length === PAGINA ? todas.length * PAGINA : undefined),
  });
}

function useNombreEvento(id: string | null) {
  return useQuery({
    queryKey: ['evento-nombre', id],
    enabled: id !== null,
    queryFn: async () => {
      const data = await nombreDeEvento(id!);
      return data?.nombre ?? null;
    },
  });
}

export function PantallaBitacora({ ambito }: { ambito: 'admin' | 'evento' }) {
  const { id = '' } = useParams();
  const raizId = ambito === 'evento' ? id : null;
  const nombre = useNombreEvento(raizId);
  useTituloDocumento(nombre.data ? `Bitácora · ${nombre.data}` : 'Bitácora');
  const [filtros, setFiltros] = useState<Filtros>({ accion: '', desde: '', hasta: '' });
  const bitacora = useBitacora(raizId, filtros);
  const filas = bitacora.data?.pages.flat() ?? [];
  const errorRango = filtros.desde && filtros.hasta && filtros.desde > filtros.hasta ? 'Debe ser igual o posterior a «Desde».' : undefined;

  return (
    <main className="pantalla-app contenedor">
      {ambito === 'admin' ? (
        <MenuAdmin />
      ) : (
        <p className="pantalla-app__volver">
          <Link className="enlace" to="/organizar">
            ← Mis eventos
          </Link>
        </p>
      )}
      <h1 className="pantalla-app__titulo">Bitácora</h1>
      <p className="pantalla-app__nota">
        {ambito === 'admin'
          ? 'Todas las acciones registradas en la plataforma. Nadie puede editarlas ni borrarlas.'
          : `Acciones registradas en ${nombre.data ? `«${nombre.data}»` : 'este evento'} y sus actividades. Nadie puede editarlas ni borrarlas.`}
      </p>
      <div className="bitacora__filtros" role="group" aria-label="Filtrar la bitácora">
        <CampoSeleccion
          id="bit-accion"
          etiqueta="Acción"
          opciones={ETIQUETA_FILTRO}
          vacia="Todas"
          value={filtros.accion}
          onChange={(e) => setFiltros({ ...filtros, accion: e.target.value })}
        />
        <CampoTexto id="bit-desde" etiqueta="Desde" type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
        <CampoTexto
          id="bit-hasta"
          etiqueta="Hasta"
          type="date"
          value={filtros.hasta}
          error={errorRango}
          onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })}
        />
      </div>
      {bitacora.isPending && <p role="status">Cargando…</p>}
      {bitacora.isError && <AvisoError>{traducirError(bitacora.error)}</AvisoError>}
      {bitacora.data && filas.length === 0 && (
        <div className="tarjeta vacio">
          <p>{filtros.accion || filtros.desde || filtros.hasta ? 'Nada coincide con los filtros.' : 'Aún no hay acciones registradas.'}</p>
        </div>
      )}
      {filas.length > 0 && (
        <ol className="lista-tarjetas bitacora">
          {filas.map((f) => {
            const detalle = resumenDetalle(f.accion ?? '', f.detalle as Record<string, unknown> | null);
            const evento =
              f.evento_nombre && f.raiz_nombre && f.raiz_nombre !== f.evento_nombre ? `${f.raiz_nombre} › ${f.evento_nombre}` : f.evento_nombre;
            return (
              <li key={f.id} className="tarjeta bitacora__fila">
                <div className="bitacora__cabeza">
                  <h2 className="bitacora__accion">{textoAccion(f.accion ?? '', f.entidad ?? '')}</h2>
                  <time className="bitacora__fecha" dateTime={f.creado_en ?? undefined}>
                    {f.creado_en ? formatearFechaHora(f.creado_en) : ''}
                  </time>
                </div>
                <dl className="solicitud__datos">
                  <div>
                    <dt>Quién</dt>
                    <dd>
                      {f.actor_nombre ?? 'Cuenta eliminada'}
                      {f.actor_correo && <span className="bitacora__correo"> · {f.actor_correo}</span>}
                    </dd>
                  </div>
                  {evento && ambito === 'admin' && (
                    <div>
                      <dt>Evento</dt>
                      <dd>{evento}</dd>
                    </div>
                  )}
                  {evento && ambito === 'evento' && f.raiz_nombre !== f.evento_nombre && (
                    <div>
                      <dt>Actividad</dt>
                      <dd>{f.evento_nombre}</dd>
                    </div>
                  )}
                  {f.afectado_nombre && (
                    <div>
                      <dt>Persona</dt>
                      <dd>
                        {f.afectado_nombre}
                        {f.afectado_correo && <span className="bitacora__correo"> · {f.afectado_correo}</span>}
                      </dd>
                    </div>
                  )}
                  {detalle && (
                    <div>
                      <dt>Detalle</dt>
                      <dd>{detalle}</dd>
                    </div>
                  )}
                </dl>
              </li>
            );
          })}
        </ol>
      )}
      {bitacora.hasNextPage && (
        <button
          type="button"
          className="boton boton--secundario bitacora__mas"
          disabled={bitacora.isFetchingNextPage}
          onClick={() => void bitacora.fetchNextPage()}
        >
          {bitacora.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
        </button>
      )}
    </main>
  );
}
