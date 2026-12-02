// P23 · Control de acceso (RF10; RN-51, RN-53) · 03 §8. Wireframe: elegir evento y actividad
// e iniciar el escaneo. Arriba las que admiten accesos ahora (desde 2 h antes de empezar
// hasta que terminan); las demás dicen cuándo abren o que ya terminaron.
import { Link, useSearchParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { abreA, estadoVentana, filtrarPorEvento, ordenarParaAcceso } from '../../lib/acceso';
import { diaDe } from '../../lib/inscripcion';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora, formatearHora } from '../../lib/fechas';
import { AvisoError, EnlaceVolver, useTituloDocumento } from '../cuenta/componentes';
import { useUnidadesAcceso } from './comunes';
import { Icono } from '../../components/Icono';
import { useAhora } from '../../lib/ahora';

export function PantallaControlAcceso() {
  useTituloDocumento('Control de acceso');
  const { sesion } = useSesion();
  const unidades = useUnidadesAcceso(sesion!.user.id);
  const ahora = useAhora();
  const [params] = useSearchParams();
  const de = params.get('de');
  const todas = unidades.data ?? [];
  const lista = ordenarParaAcceso(filtrarPorEvento(todas, de), ahora);
  const filtrado = de !== null && lista.length < todas.length;

  return (
    <main className="pantalla-app contenedor">
      <EnlaceVolver porDefecto={{ a: '/organizar', etiqueta: 'Mis eventos' }} />
      <h1 className="pantalla-app__titulo">Control de acceso</h1>
      <p className="pantalla-app__nota">
        Elige la actividad en la que vas a registrar asistencia.{' '}
        {filtrado ? (
          <Link className="enlace" to="/acceso">
            Ver todas mis actividades
          </Link>
        ) : (
          'Aquí salen todas las actividades de los eventos donde eres colaborador; solo se puede registrar en las abiertas.'
        )}
      </p>
      {unidades.isPending && <p role="status">Cargando…</p>}
      {unidades.isError && <AvisoError>{traducirError(unidades.error)}</AvisoError>}
      {unidades.data && lista.length === 0 && (
        <div className="tarjeta vacio">
          <p>No tienes actividades para registrar asistencia.</p>
          <p className="vacio__nota">El organizador te da acceso con un código de colaborador.</p>
        </div>
      )}
      {lista.length > 0 && (
        <ul className="lista-tarjetas">
          {lista.map((u) => {
            const v = u.suspendido_en ? 'no-disponible' : estadoVentana(u, ahora);
            return (
              <li key={u.id} className={`tarjeta solicitud acceso-unidad${v === 'abierta' ? '' : ' acceso-unidad--inactiva'}`}>
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{u.nombre}</h2>
                  {v === 'abierta' && (
                    <span className="estado estado--exito">
                      <Icono glifo="●" /> Abierta
                    </span>
                  )}
                  {v === 'pronto' && (
                    <span className="estado estado--neutro">
                      <Icono glifo="◷" />{' '}
                      {diaDe(abreA(u, ahora).toISOString()) === diaDe(new Date(ahora).toISOString())
                        ? `Abre a las ${formatearHora(abreA(u, ahora))}`
                        : `Abre el ${formatearFechaHora(abreA(u, ahora))}`}
                    </span>
                  )}
                  {v === 'terminada' && (
                    <span className="estado estado--neutro">
                      <Icono glifo="○" /> Terminó
                    </span>
                  )}
                  {v === 'no-disponible' && (
                    <span className="estado estado--error">
                      <Icono glifo="!" /> {u.suspendido_en ? 'Suspendido' : 'No disponible'}
                    </span>
                  )}
                </div>
                <p className="solicitud__meta">
                  {u.padre ? `${u.padre} · ` : ''}
                  {formatearFechaHora(u.inicia_en)}
                  {u.lugar ? ` · ${u.lugar}` : ''}
                  {!u.requiere_inscripcion ? ' · Entrada libre' : ''}
                </p>
                {v === 'abierta' ? (
                  <Link className="boton" to={`/acceso/escaner?evento=${u.id}`}>
                    Escanear
                  </Link>
                ) : (
                  v === 'pronto' && (
                    <p className="pantalla-app__nota">El escáner se habilita 2 horas antes de empezar.</p>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
