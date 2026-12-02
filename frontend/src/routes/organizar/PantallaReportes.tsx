// P21 · Reportes (RF14; RN-80…82). Wireframe: filtro de actividad, inscritos, asistentes y
// % de asistencia, gráfica y tabla de detalle, «Exportar». :id es el raíz (ORG: todas sus
// actividades) o una actividad o autónomo (RESP: la suya). La BD decide el alcance
// (reporte_evento); el CSV se arma en el cliente (RN-82).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora, formatearHora } from '../../lib/fechas';
import {
  csvDetalle,
  csvReporte,
  descargarCsv,
  nombreArchivoDetalle,
  nombreArchivoReporte,
  textoPorcentaje,
  tipoDeFila,
  totalesReporte,
  type FilaDetalle,
  type FilaReporte,
} from '../../lib/reportes';
import { AvisoError, CampoSeleccion, useTituloDocumento } from '../cuenta/componentes';
import { textoSesion } from '../../lib/sesiones';
import { Icono } from '../../components/Icono';
import { EstadoEvento } from '../eventos/comunes';
import { rpc } from '../../lib/api/rpc';
import { eventoResumen } from '../../lib/api/eventos';

function useReporte(id: string) {
  return useQuery({
    queryKey: ['reporte', id],
    queryFn: async () => {
      const [evento, filas] = await Promise.all([eventoResumen(id), rpc('reporte_evento', { p_evento_id: id })]);
      return { evento, filas: filas as FilaReporte[] };
    },
  });
}

/** RN-83 (D74): quién asistió, cómo y quién lo registró. Se pide al abrir; sin teléfono. */
function AsistenciaPorPersona({ eventoId, nombreEvento, actividad }: { eventoId: string; nombreEvento: string; actividad: string }) {
  const [abierto, setAbierto] = useState(false);
  const detalle = useQuery({
    queryKey: ['reporte-detalle', eventoId, actividad],
    enabled: abierto,
    queryFn: async (): Promise<FilaDetalle[]> => {
      const data = await rpc('reporte_asistencia_detalle', {
        p_evento_id: eventoId,
        ...(actividad ? { p_actividad_id: actividad } : {}),
      });
      return data;
    },
  });
  const filas = detalle.data ?? [];
  return (
    <section aria-labelledby="rep-personas">
      <h2 id="rep-personas" className="reporte__subtitulo">
        Asistencia por persona
      </h2>
      {!abierto ? (
        <button type="button" className="boton boton--secundario" onClick={() => setAbierto(true)}>
          Ver quién asistió
        </button>
      ) : detalle.isPending ? (
        <p role="status">Cargando…</p>
      ) : detalle.isError ? (
        <AvisoError>{traducirError(detalle.error)}</AvisoError>
      ) : filas.length === 0 ? (
        <p className="pantalla-app__nota">Todavía no hay inscritos ni asistentes.</p>
      ) : (
        <>
          <p className="reporte__exportar">
            <button
              type="button"
              className="boton boton--compacto"
              onClick={() => descargarCsv(nombreArchivoDetalle(nombreEvento), csvDetalle(filas))}
            >
              Exportar lista (CSV)
            </button>
          </p>
          <ul className="lista-tarjetas">
            {filas.map((f) => (
              <li key={`${f.actividad_id}-${f.correo}-${f.sesion_id ?? ''}`} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h3 className="solicitud__nombre">{f.nombre}</h3>
                  {f.asistio ? (
                    <span className="estado estado--exito">
                      <Icono glifo="✓" /> Asistió
                    </span>
                  ) : (
                    <span className="estado estado--neutro">
                      <Icono glifo="○" /> No asistió
                    </span>
                  )}
                </div>
                <p className="solicitud__meta">
                  {f.correo} · {tipoDeFila(f)}
                  {f.actividad !== nombreEvento ? ` · ${f.actividad}` : ''}
                  {f.sesion_inicia_en ? ` · sesión ${textoSesion({ inicia_en: f.sesion_inicia_en, termina_en: f.sesion_inicia_en }).split(' · ')[0]}` : ''}
                </p>
                {f.asistio && f.escaneado_en && (
                  <p className="solicitud__meta">
                    {formatearHora(f.escaneado_en)} · {f.metodo_registro === 'manual' ? 'Registro manual' : 'Escaneo de QR'}
                    {f.registrado_por ? ` · registró ${f.registrado_por}` : ''}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Cifra({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="tarjeta reporte__cifra">
      <span className="reporte__etiqueta">{etiqueta}</span>
      <strong className="reporte__valor">{valor}</strong>
      {nota && <span className="reporte__nota">{nota}</span>}
    </div>
  );
}

/** Barra de una sola serie: el número va escrito al lado, la barra solo lo refuerza. */
function BarraAsistencia({ fila }: { fila: FilaReporte }) {
  if (!fila.requiere_inscripcion)
    return <p className="reporte__sin-porcentaje">Entrada libre: sin inscripción previa no hay porcentaje.</p>;
  if (fila.porcentaje === null) return <p className="reporte__sin-porcentaje">Aún no hay inscritos.</p>;
  return (
    <div className="reporte__barra" aria-hidden="true">
      <span style={{ width: `${Math.min(fila.porcentaje, 100)}%` }} />
    </div>
  );
}

export function PantallaReportes() {
  const { id = '' } = useParams();
  const reporte = useReporte(id);
  const evento = reporte.data?.evento;
  useTituloDocumento(evento ? `Reportes · ${evento.nombre}` : 'Reportes');
  const [actividad, setActividad] = useState('');

  const todas = reporte.data?.filas ?? [];
  const filas = actividad ? todas.filter((f) => f.evento_id === actividad) : todas;
  const t = totalesReporte(filas);
  const conVarias = !!evento?.es_agrupador && todas.length > 1;

  let contenido;
  if (reporte.isPending) contenido = <p role="status">Cargando…</p>;
  else if (reporte.isError) contenido = <AvisoError>{traducirError(reporte.error)}</AvisoError>;
  else if (!evento) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else
    contenido = (
      <>
        <div className="pantalla-app__encabezado">
          <h1 className="pantalla-app__titulo">Reportes</h1>
          <button
            type="button"
            className="boton boton--compacto"
            disabled={filas.length === 0}
            onClick={() => descargarCsv(nombreArchivoReporte(evento.nombre), csvReporte(filas))}
          >
            Exportar CSV
          </button>
        </div>
        <p className="pantalla-app__nota">{evento.nombre}</p>
        {conVarias && (
          <CampoSeleccion
            id="rep-actividad"
            etiqueta="Actividad"
            opciones={Object.fromEntries(todas.map((f) => [f.evento_id, f.nombre]))}
            vacia="Todas las actividades"
            value={actividad}
            onChange={(e) => setActividad(e.target.value)}
          />
        )}
        {filas.length === 0 ? (
          <div className="tarjeta vacio">
            <p>Aún no hay actividades que reportar.</p>
          </div>
        ) : (
          <>
            <div className="reporte__cifras" role="group" aria-label="Totales">
              <Cifra etiqueta="Inscritos" valor={String(t.inscritos)} nota="confirmados" />
              <Cifra etiqueta="Asistentes" valor={String(t.asistentes)} nota={`${t.normales} por QR · ${t.manuales} manuales`} />
              <Cifra etiqueta="Asistencia" valor={textoPorcentaje(t.porcentaje)} nota="de los inscritos" />
              <Cifra etiqueta="Excepcionales" valor={String(t.excepcionales)} nota="sin inscripción, aparte" />
            </div>
            <h2 className="reporte__subtitulo">{filas.length === 1 ? 'Detalle' : 'Por actividad'}</h2>
            <ul className="lista-tarjetas">
              {filas.map((f) => (
                <li key={f.evento_id} className="tarjeta reporte__fila">
                  <div className="solicitud__cabeza">
                    <h3 className="solicitud__nombre">{f.nombre}</h3>
                    <EstadoEvento estado={f.estado} termina={f.termina_en} />
                  </div>
                  <p className="solicitud__meta">{formatearFechaHora(f.inicia_en)}</p>
                  <dl className="reporte__datos">
                    <div><dt>Inscritos</dt><dd>{f.inscritos}</dd></div>
                    <div><dt>Asistentes</dt><dd>{f.asistentes}</dd></div>
                    <div><dt>Por QR</dt><dd>{f.normales}</dd></div>
                    <div><dt>Manuales</dt><dd>{f.manuales}</dd></div>
                    <div><dt>Excepcionales</dt><dd>{f.excepcionales}</dd></div>
                    <div><dt>Asistencia</dt><dd>{textoPorcentaje(f.porcentaje)}</dd></div>
                    {f.sesiones > 0 && <div><dt>Sesiones</dt><dd>{f.sesiones}</dd></div>}
                  </dl>
                  <BarraAsistencia fila={f} />
                </li>
              ))}
            </ul>
            <AsistenciaPorPersona eventoId={id} nombreEvento={evento.nombre} actividad={actividad} />
            <p className="pantalla-app__nota">
              Asistencia = asistentes con inscripción ÷ inscritos confirmados. Las entradas excepcionales se cuentan aparte y no
              cambian el porcentaje.
              {todas.some((f) => f.sesiones > 0) &&
                ' En eventos con sesiones, «Asistentes» cuenta personas (con al menos una sesión); «Por QR» y «Manuales» cuentan registros.'}
            </p>
          </>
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
