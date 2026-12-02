// P28 · Bandeja de solicitudes (RF03; 03 §2). Wireframe: lista (solicitante, organización,
// evento, fecha), filtro por estado, «Ver detalle». Las pendientes van de la más antigua a la
// más reciente (se atienden en orden); las resueltas, de la más reciente a la más antigua.
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { formatearDia, formatearFechaHora } from '../../lib/fechas';
import { ESTADOS_SOLICITUD, type EstadoSolicitud } from '../../lib/solicitud';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { EtiquetaEstado } from '../solicitudes/PantallaMisSolicitudes';
import { MenuAdmin } from './MenuAdmin';
import { solicitudesPendientes } from '../../lib/api/solicitudes';

const FILTROS: { estado: EstadoSolicitud; texto: string }[] = [
  { estado: 'pendiente', texto: 'Pendientes' },
  { estado: 'aprobada', texto: 'Aprobadas' },
  { estado: 'rechazada', texto: 'Rechazadas' },
];

export function useBandeja() {
  return useQuery({
    queryKey: ['solicitudes', 'bandeja'],
    queryFn: async () => {
      const data = await solicitudesPendientes();
      return data;
    },
  });
}

export function PantallaBandeja() {
  useTituloDocumento('Solicitudes');
  const [parametros, setParametros] = useSearchParams();
  const estado = (parametros.get('estado') ?? 'pendiente') as EstadoSolicitud;
  const bandeja = useBandeja();
  const filas = (bandeja.data ?? []).filter((s) => s.estado === estado);
  if (estado !== 'pendiente') filas.reverse();

  return (
    <main className="pantalla-app contenedor">
      <MenuAdmin />
      <h1 className="pantalla-app__titulo">Solicitudes</h1>
      <div className="filtros" role="group" aria-label="Filtrar por estado">
        {FILTROS.map((f) => {
          const n = bandeja.data?.filter((s) => s.estado === f.estado).length;
          return (
            <button
              key={f.estado}
              type="button"
              className="filtro"
              aria-pressed={estado === f.estado}
              onClick={() => setParametros(f.estado === 'pendiente' ? {} : { estado: f.estado }, { replace: true })}
            >
              {f.texto}
              {n !== undefined && <span className="filtro__cuenta">{n}</span>}
            </button>
          );
        })}
      </div>

      {bandeja.isPending && <p role="status">Cargando…</p>}
      {bandeja.isError && <AvisoError>{traducirError(bandeja.error)}</AvisoError>}
      {bandeja.data && filas.length === 0 && (
        <div className="tarjeta vacio">
          <p>No hay solicitudes {ESTADOS_SOLICITUD[estado]?.texto.toLowerCase() ?? ''}s.</p>
        </div>
      )}
      {filas.length > 0 && (
        <ul className="lista-tarjetas lista-tarjetas--rejilla">
          {filas.map((s) => (
            <li key={s.id} className="tarjeta solicitud">
              <div className="solicitud__cabeza">
                <h2 className="solicitud__nombre">{s.nombre_evento}</h2>
                <EtiquetaEstado estado={s.estado} />
              </div>
              <dl className="solicitud__datos">
                <div>
                  <dt>Solicitante</dt>
                  <dd>{s.solicitante?.nombre_completo ?? '—'}</dd>
                </div>
                <div>
                  <dt>Organización</dt>
                  <dd>{s.organizaciones?.nombre ?? '—'}</dd>
                </div>
                <div>
                  <dt>Fechas</dt>
                  <dd>
                    {formatearDia(s.fecha_inicio_estimada)}
                    {s.fecha_fin_estimada !== s.fecha_inicio_estimada && ` al ${formatearDia(s.fecha_fin_estimada)}`}
                  </dd>
                </div>
                <div>
                  <dt>{s.revisado_en ? 'Revisión' : 'Recibida'}</dt>
                  <dd>{formatearFechaHora(s.revisado_en ?? s.creado_en)}</dd>
                </div>
              </dl>
              <Link className="boton boton--secundario" to={`/admin/solicitudes/${s.id}`}>
                Ver detalle<span className="solo-lector"> de {s.nombre_evento}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
