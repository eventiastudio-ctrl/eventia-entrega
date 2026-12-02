// P9 · Mi calendario (RF07). Wireframe: vista día/semana, bloques con nombre, hora y lugar.
// Solo inscripciones confirmadas de eventos no cancelados. Días y horas de Mérida (regla 9).
// Exportar a .ics quedó fuera de alcance (pregunta del wireframe).
import { useState } from 'react';
import { Link } from 'react-router';
import { traducirError } from '../../lib/errores';
import { formatearHora } from '../../lib/fechas';
import { agruparPorDia, diaDe, diasDeVista, sumarDias } from '../../lib/inscripcion';
import { AvisoError, EnlaceVolver, useTituloDocumento } from '../cuenta/componentes';
import { useMisInscripciones } from './comunes';
import { useAhora } from '../../lib/ahora';

const formatoDia = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const nombreDia = (d: string) => formatoDia.format(new Date(`${d}T12:00:00Z`));
// Solo la primera letra en mayúscula: «Lunes, 30 de noviembre» (no «De Noviembre»).
const conMayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function PantallaCalendario() {
  useTituloDocumento('Mi calendario');
  const mias = useMisInscripciones();
  const hoy = diaDe(useAhora());
  const [vista, setVista] = useState<'dia' | 'semana'>('semana');
  const [dia, setDia] = useState(hoy);
  const dias = diasDeVista(vista, dia);
  const porDia = agruparPorDia(
    mias.data?.filter((i) => i.estado === 'confirmada' && i.evento_estado !== 'cancelado') ?? [],
  );
  const paso = vista === 'dia' ? 1 : 7;
  const titulo = conMayuscula(vista === 'dia' ? nombreDia(dia) : `${nombreDia(dias[0]!)} – ${nombreDia(dias[6]!)}`);

  return (
    <main className="pantalla-app contenedor">
      <EnlaceVolver />
      <div className="pantalla-app__encabezado">
        <h1 className="pantalla-app__titulo">Mi calendario</h1>
        <div className="filtros" role="group" aria-label="Vista">
          {(['dia', 'semana'] as const).map((v) => (
            <button key={v} type="button" className="filtro" aria-pressed={vista === v} onClick={() => setVista(v)}>
              {v === 'dia' ? 'Día' : 'Semana'}
            </button>
          ))}
        </div>
      </div>
      <div className="calendario__navegacion">
        <button className="boton boton--secundario boton--compacto" type="button" onClick={() => setDia(sumarDias(dia, -paso))}>
          ‹<span className="solo-lector"> {vista === 'dia' ? 'Día anterior' : 'Semana anterior'}</span>
        </button>
        <p className="calendario__rango" aria-live="polite">
          {titulo}
        </p>
        <button className="boton boton--secundario boton--compacto" type="button" onClick={() => setDia(sumarDias(dia, paso))}>
          ›<span className="solo-lector"> {vista === 'dia' ? 'Día siguiente' : 'Semana siguiente'}</span>
        </button>
      </div>
      {dia !== hoy && !dias.includes(hoy) && (
        <button className="enlace pantalla-app__accion" type="button" onClick={() => setDia(hoy)}>
          Volver a hoy
        </button>
      )}
      {mias.isPending && <p role="status">Cargando…</p>}
      {mias.isError && <AvisoError>{traducirError(mias.error)}</AvisoError>}
      {mias.data && (
        <ol className="calendario">
          {dias.map((d) => {
            const items = porDia.get(d) ?? [];
            if (vista === 'semana' && items.length === 0) return null;
            return (
              <li key={d} className="calendario__dia">
                <h2 className={`calendario__fecha${d === hoy ? ' es-hoy' : ''}`}>
                  {conMayuscula(nombreDia(d))}
                  {d === hoy && <span className="calendario__hoy"> · hoy</span>}
                </h2>
                {items.length === 0 ? (
                  <p className="vacio__nota">Nada este día.</p>
                ) : (
                  <ul className="lista-tarjetas">
                    {items.map((i) => (
                      <li key={i.id}>
                        <Link className="tarjeta calendario__bloque" to={`/eventos/${i.evento_id}`}>
                          <span className="calendario__hora">
                            {formatearHora(i.inicia_en)}–{formatearHora(i.termina_en)}
                          </span>
                          <span className="fila-actividad__texto">
                            <strong>{i.nombre}</strong>
                            <small>{[i.padre_nombre, i.lugar].filter(Boolean).join(' · ')}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          {vista === 'semana' && dias.every((d) => !porDia.has(d)) && (
            <li className="tarjeta vacio">
              <p>Nada esta semana.</p>
              <p className="vacio__nota">Tus inscripciones confirmadas aparecen aquí por día.</p>
            </li>
          )}
        </ol>
      )}
    </main>
  );
}
