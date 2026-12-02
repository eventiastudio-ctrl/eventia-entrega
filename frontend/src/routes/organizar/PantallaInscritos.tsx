// P18 · Lista de inscritos (RF22; RN-90). Wireframe: buscador, tabla (nombre, correo, fecha,
// estado), total y cupos libres. :id es el raíz (ORG, STAFF: elige actividad o todas) o una
// actividad o autónomo (RESP solo la suya). La vista inscritos_evento filtra por membresía y
// solo trae nombre, correo y estado. Exportar a CSV está en Reportes (P21, paso 11).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora } from '../../lib/fechas';
import { buscarInscritos, cuposLibres } from '../../lib/inscripcion';
import { AvisoError, CampoSeleccion, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { eventoConActividades, inscritosDe } from '../../lib/api/eventos';

function useEventoYActividades(id: string) {
  return useQuery({
    queryKey: ['inscritos-eventos', id],
    queryFn: async () => {
      const data = await eventoConActividades(id);
      return { evento: data.find((e) => e.id === id), actividades: data.filter((e) => e.evento_padre_id === id) };
    },
  });
}

function useInscritos(ids: string[]) {
  return useQuery({
    queryKey: ['inscritos', ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const data = await inscritosDe(ids);
      return data.map((x) => ({ ...x, nombre: x.nombre ?? '', correo: x.correo ?? '' }));
    },
  });
}

export function PantallaInscritos() {
  const { id = '' } = useParams();
  const datos = useEventoYActividades(id);
  const evento = datos.data?.evento;
  useTituloDocumento(evento ? `Inscritos · ${evento.nombre}` : 'Inscritos');
  const [actividad, setActividad] = useState('');
  const [texto, setTexto] = useState('');
  const [verCanceladas, setVerCanceladas] = useState(false);

  const actividades = datos.data?.actividades ?? [];
  const elegida = actividades.find((a) => a.id === actividad);
  const ids = evento?.es_agrupador ? (elegida ? [elegida.id] : actividades.map((a) => a.id)) : evento ? [evento.id] : [];
  const inscritos = useInscritos(ids);

  const confirmados = inscritos.data?.filter((x) => x.estado === 'confirmada') ?? [];
  const base = verCanceladas ? (inscritos.data ?? []) : confirmados;
  const lista = buscarInscritos(base, texto);
  const aforo = evento?.es_agrupador ? (elegida?.aforo_maximo ?? null) : (evento?.aforo_maximo ?? null);
  // Agrupador sin actividad elegida: total de participantes distintos (RN-33).
  const total = elegida || !evento?.es_agrupador ? confirmados.length : new Set(confirmados.map((x) => x.perfil_id)).size;
  const libres = elegida || !evento?.es_agrupador ? cuposLibres(aforo, total) : cuposLibres(evento.aforo_maximo, total);

  let contenido;
  if (datos.isPending) contenido = <p role="status">Cargando…</p>;
  else if (datos.isError) contenido = <AvisoError>{traducirError(datos.error)}</AvisoError>;
  else if (!evento) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">Inscritos</h1>
        <p className="pantalla-app__nota">{evento.nombre}</p>
        {evento.es_agrupador && (
          <CampoSeleccion
            id="insc-actividad"
            etiqueta="Actividad"
            opciones={Object.fromEntries(actividades.map((a) => [a.id, a.nombre]))}
            vacia="Todas las actividades"
            value={actividad}
            onChange={(e) => setActividad(e.target.value)}
          />
        )}
        <p className="inscritos__resumen" role="status">
          <span>
            <strong>{total}</strong> {evento.es_agrupador && !elegida ? 'participantes' : 'inscritos'}
          </span>
          {libres !== null && (
            <span>
              <strong>{libres}</strong> lugares libres
            </span>
          )}
        </p>
        <CampoTexto id="insc-buscar" etiqueta="Buscar" type="search" placeholder="Nombre o correo" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <label className="casilla">
          <input className="casilla__entrada" type="checkbox" checked={verCanceladas} onChange={(e) => setVerCanceladas(e.target.checked)} />
          <span className="casilla__texto">Mostrar también las canceladas</span>
        </label>
        {inscritos.isPending && ids.length > 0 && <p role="status">Cargando…</p>}
        {inscritos.isError && <AvisoError>{traducirError(inscritos.error)}</AvisoError>}
        {inscritos.data && lista.length === 0 && (
          <p className="pantalla-app__nota">{texto ? 'Nadie coincide con la búsqueda.' : 'Aún no hay inscritos.'}</p>
        )}
        {lista.length > 0 && (
          <ul className="lista-tarjetas">
            {lista.map((x) => (
              <li key={x.inscripcion_id} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{x.nombre}</h2>
                  {x.estado === 'confirmada' ? (
                    <span className="estado estado--exito">
                      <Icono glifo="✓" /> Confirmada
                    </span>
                  ) : (
                    <span className="estado estado--neutro">
                      <Icono glifo="○" /> Cancelada
                    </span>
                  )}
                </div>
                <p className="solicitud__meta equipo__correo">{x.correo}</p>
                <p className="solicitud__meta">
                  {evento.es_agrupador && !elegida && `${x.evento_nombre} · `}
                  inscrito el {x.inscrita_en ? formatearFechaHora(x.inscrita_en) : '—'}
                </p>
              </li>
            ))}
          </ul>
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
