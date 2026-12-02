// P13 · Estado de mis solicitudes (RF02, RF26; RN-10, RN-15; 03 §2). Wireframe: lista con
// estado, observaciones y fecha de revisión. Una rechazada se corrige y reenvía en P12;
// una aprobada lleva a su evento (borrador, P15). El historial sale de revisiones_solicitud.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useSesion } from '../../app/sesion';
import { traducirError } from '../../lib/errores';
import { formatearDia, formatearFechaHora } from '../../lib/fechas';
import { ESTADOS_SOLICITUD, TIPOS_EVENTO, type EstadoSolicitud } from '../../lib/solicitud';
import { AvisoError, AvisoExito, EnlaceVolver, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { misSolicitudes } from '../../lib/api/solicitudes';

function useMisSolicitudes(uid: string) {
  return useQuery({
    queryKey: ['solicitudes', 'propias', uid],
    queryFn: async () => {
      const data = await misSolicitudes(uid);
      return data;
    },
  });
}

export function EtiquetaEstado({ estado }: { estado: string }) {
  const e = ESTADOS_SOLICITUD[estado as EstadoSolicitud];
  if (!e) return <span className="estado estado--neutro">{estado}</span>;
  return (
    <span className={`estado estado--${e.clase}`}>
      <Icono glifo={e.icono} /> {e.texto}
    </span>
  );
}

export function PantallaMisSolicitudes() {
  useTituloDocumento('Mis solicitudes');
  const { sesion } = useSesion();
  const solicitudes = useMisSolicitudes(sesion!.user.id);
  // El aviso llega por el estado de la navegación (desde P12); se guarda y se borra del
  // historial para que no reaparezca al recargar.
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const [aviso] = useState(() => (ubicacion.state as { aviso?: string } | null)?.aviso ?? null);
  useEffect(() => {
    if (ubicacion.state) navegar(ubicacion.pathname, { replace: true, state: null });
  }, [ubicacion.state, ubicacion.pathname, navegar]);

  return (
    <main className="pantalla-app contenedor">
      <EnlaceVolver porDefecto={{ a: '/perfil', etiqueta: 'Mi perfil' }} />
      <div className="pantalla-app__encabezado">
        <h1 className="pantalla-app__titulo">Mis solicitudes</h1>
        <Link className="boton boton--compacto" to="/solicitar-evento">
          Solicitar evento
        </Link>
      </div>
      <AvisoExito>{aviso}</AvisoExito>
      {solicitudes.isPending && <p role="status">Cargando…</p>}
      {solicitudes.isError && <AvisoError>{traducirError(solicitudes.error)}</AvisoError>}
      {solicitudes.data?.length === 0 && (
        <div className="tarjeta vacio">
          <p>Aún no has solicitado ningún evento.</p>
          <p className="vacio__nota">
            Para organizar un evento en Eventia, primero pide autorización a un administrador.
          </p>
        </div>
      )}
      {solicitudes.data && solicitudes.data.length > 0 && (
        <ul className="lista-tarjetas">
          {solicitudes.data.map((s) => {
            const revisiones = [...s.revisiones_solicitud].sort((a, b) => b.numero - a.numero);
            return (
              <li key={s.id} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{s.nombre_evento}</h2>
                  <EtiquetaEstado estado={s.estado} />
                </div>
                <p className="solicitud__meta">
                  {TIPOS_EVENTO[s.tipo_evento as keyof typeof TIPOS_EVENTO] ?? s.tipo_evento} ·{' '}
                  {s.organizaciones?.nombre} · {formatearDia(s.fecha_inicio_estimada)}
                  {s.fecha_fin_estimada !== s.fecha_inicio_estimada && ` al ${formatearDia(s.fecha_fin_estimada)}`}
                </p>
                <dl className="solicitud__datos">
                  <div>
                    <dt>Observaciones</dt>
                    <dd>{s.observaciones || '—'}</dd>
                  </div>
                  <div>
                    <dt>Revisión</dt>
                    <dd>{s.revisado_en ? formatearFechaHora(s.revisado_en) : 'Pendiente'}</dd>
                  </div>
                </dl>
                {s.estado === 'rechazada' && (
                  <Link className="boton boton--secundario" to={`/solicitar-evento?reenviar=${s.id}`}>
                    Corregir y reenviar
                  </Link>
                )}
                {s.estado === 'aprobada' && s.evento_id && (
                  <Link className="boton boton--secundario" to={`/organizar/${s.evento_id}/editar`}>
                    Configurar mi evento
                  </Link>
                )}
                {revisiones.length > 0 && (
                  <details className="solicitud__historial">
                    <summary>Revisiones anteriores ({revisiones.length})</summary>
                    <ol>
                      {revisiones.map((r) => (
                        <li key={r.numero}>
                          <span className="estado estado--error">
                            <Icono glifo="✕" /> Rechazada
                          </span>{' '}
                          {formatearFechaHora(r.revisado_en)}: {r.observaciones}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
