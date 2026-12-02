// P29 · Detalle de solicitud (RF03; RN-10…12, RN-12a; 03 §2). Wireframe: solicitante,
// organización, descripción y justificación, fechas, observaciones, «Aprobar», «Rechazar».
// Rechazar exige observaciones (RN-12). Nunca la propia (RN-11). Si otro ADM ya la resolvió,
// SOLICITUD_YA_RESUELTA y se recargan los datos.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { codigoDeError, traducirError } from '../../lib/errores';
import { formatearDia, formatearFechaHora } from '../../lib/fechas';
import {
  motivoNoResolver,
  TIPOS_EVENTO,
  TIPOS_ORGANIZACION,
  validarResolucion,
  type Decision,
} from '../../lib/solicitud';
import { AvisoError, AvisoExito, CampoArea, useTituloDocumento } from '../cuenta/componentes';
import { EtiquetaEstado } from '../solicitudes/PantallaMisSolicitudes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';
import { solicitudDetalle } from '../../lib/api/solicitudes';

function useSolicitud(id: string) {
  return useQuery({
    queryKey: ['solicitud', id],
    queryFn: async () => {
      const data = await solicitudDetalle(id);
      return data;
    },
  });
}

const tipoOrg = (t: string) => TIPOS_ORGANIZACION[t as keyof typeof TIPOS_ORGANIZACION] ?? t;

export function PantallaDetalleSolicitud() {
  const { id = '' } = useParams();
  const solicitud = useSolicitud(id);
  useTituloDocumento(solicitud.data ? `Solicitud · ${solicitud.data.nombre_evento}` : 'Solicitud');

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/admin/solicitudes">
          ← Solicitudes
        </Link>
      </p>
      {solicitud.isPending && <p role="status">Cargando…</p>}
      {solicitud.isError && <AvisoError>{traducirError(solicitud.error)}</AvisoError>}
      {solicitud.isSuccess && !solicitud.data && <AvisoError>No encontramos esta solicitud.</AvisoError>}
      {solicitud.data && <Detalle s={solicitud.data} />}
    </main>
  );
}

type Solicitud = NonNullable<ReturnType<typeof useSolicitud>['data']>;

function Detalle({ s }: { s: Solicitud }) {
  const { sesion } = useSesion();
  const cliente = useQueryClient();
  const [observaciones, setObservaciones] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<Decision | null>(null);
  const motivo = motivoNoResolver(s, sesion!.user.id);
  const revisiones = [...s.revisiones_solicitud].sort((a, b) => b.numero - a.numero);

  async function resolver(decision: Decision) {
    setErrorGeneral(null);
    const v = validarResolucion(decision, observaciones);
    setError(v.error);
    if (v.error) return;
    setEnviando(decision);
    try {
      await rpc('resolver_solicitud', {
        p_solicitud_id: s.id,
        p_decision: decision,
        ...(v.observaciones ? { p_observaciones: v.observaciones } : {}),
      });
      setExito(
        decision === 'aprobar'
          ? 'Solicitud aprobada. Se creó el evento en borrador y el solicitante ya es su organizador.'
          : 'Solicitud rechazada. El solicitante puede corregirla y reenviarla.',
      );
    } catch (err) {
      setErrorGeneral(traducirError(err));
      // RN-11: si otro ADM la resolvió antes, se recarga para mostrar el estado real.
      if (codigoDeError(err) !== 'SOLICITUD_YA_RESUELTA') return;
    } finally {
      setEnviando(null);
    }
    await cliente.invalidateQueries({ queryKey: ['solicitud', s.id] });
    await cliente.invalidateQueries({ queryKey: ['solicitudes'] });
  }

  return (
    <>
      <div className="solicitud__cabeza">
        <h1 className="pantalla-app__titulo">{s.nombre_evento}</h1>
        <EtiquetaEstado estado={s.estado} />
      </div>
      <AvisoExito>{exito}</AvisoExito>

      <div className="detalle-rejilla">
        <section className="tarjeta detalle">
          <h2 className="detalle__titulo">Solicitante</h2>
          <p>{s.solicitante?.nombre_completo ?? '—'}</p>
          <p className="detalle__secundario">{s.solicitante?.correo}</p>
        </section>
        <section className="tarjeta detalle">
          <h2 className="detalle__titulo">Organización</h2>
          <p>
            {s.organizaciones?.nombre} · {s.organizaciones && tipoOrg(s.organizaciones.tipo)}
          </p>
          <p className="detalle__secundario">{s.organizaciones?.correo_contacto}</p>
          {s.organizaciones?.sitio_web && (
            <p className="detalle__secundario">
              <a className="enlace" href={s.organizaciones.sitio_web} target="_blank" rel="noreferrer noopener">
                {s.organizaciones.sitio_web}
              </a>
            </p>
          )}
        </section>
      </div>

      <section className="tarjeta detalle">
        <dl className="solicitud__datos">
          <div>
            <dt>Tipo</dt>
            <dd>{TIPOS_EVENTO[s.tipo_evento as keyof typeof TIPOS_EVENTO] ?? s.tipo_evento}</dd>
          </div>
          <div>
            <dt>Fechas estimadas</dt>
            <dd>
              {formatearDia(s.fecha_inicio_estimada)}
              {s.fecha_fin_estimada !== s.fecha_inicio_estimada && ` al ${formatearDia(s.fecha_fin_estimada)}`}
            </dd>
          </div>
          <div>
            <dt>Recibida</dt>
            <dd>{formatearFechaHora(s.creado_en)}</dd>
          </div>
          <div>
            <dt>Descripción</dt>
            <dd>{s.descripcion}</dd>
          </div>
          <div>
            <dt>Justificación</dt>
            <dd>{s.justificacion}</dd>
          </div>
          {s.revisado_en && (
            <>
              <div>
                <dt>Revisión</dt>
                <dd>
                  {formatearFechaHora(s.revisado_en)}
                  {s.revisor && ` · ${s.revisor.nombre_completo}`}
                </dd>
              </div>
              <div>
                <dt>Observaciones</dt>
                <dd>{s.observaciones || '—'}</dd>
              </div>
            </>
          )}
        </dl>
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
      </section>

      {s.estado === 'aprobada' && s.evento_id && (
        <p className="detalle__secundario">El evento quedó en borrador; su organizador lo configura antes de publicarlo.</p>
      )}

      {s.estado === 'pendiente' && motivo && (
        <p className="aviso aviso--aviso" role="note">
          <Icono glifo="!" />
          <span>{motivo}</span>
        </p>
      )}
      {s.estado === 'pendiente' && !motivo && (
        <section className="tarjeta formulario" aria-label="Resolver solicitud">
          <CampoArea
            id="observaciones"
            etiqueta="Observaciones"
            ayuda="Obligatorias si rechazas. El solicitante las verá."
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            error={error ?? undefined}
          />
          <AvisoError>{errorGeneral}</AvisoError>
          <div className="acciones">
            <button className="boton" type="button" disabled={enviando !== null} onClick={() => resolver('aprobar')}>
              {enviando === 'aprobar' ? 'Aprobando…' : 'Aprobar'}
            </button>
            <button
              className="boton boton--peligro"
              type="button"
              disabled={enviando !== null}
              onClick={() => resolver('rechazar')}
            >
              {enviando === 'rechazar' ? 'Rechazando…' : 'Rechazar'}
            </button>
          </div>
        </section>
      )}
      {s.estado !== 'pendiente' && errorGeneral && <AvisoError>{errorGeneral}</AvisoError>}
    </>
  );
}
