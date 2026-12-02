// P35 · Sesiones diarias de un evento autónomo o una actividad (D77; RN-111…114). El ORG define
// el día y las horas de cada sesión; cada una tiene su lista de asistencia, y la constancia se
// calcula con el porcentaje de sesiones atendidas (RN-62). Sin sesiones, el evento es una sola
// ventana. La BD decide (guardar_sesiones): rango, traslapes y sesiones con asistencias.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { estaSuspendido } from '../../lib/evento';
import { rangoFechas } from '../../lib/catalogo';
import {
  horasEfectivas,
  instanteMerida,
  MENSAJES_SESIONES,
  partesMerida,
  sesionesCadaDia,
  validarSesiones,
  type SesionEditable,
} from '../../lib/sesiones';
import { AvisoError, AvisoExito, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { useEvento } from './comunes';
import { rpc } from '../../lib/api/rpc';
import { sesionesDe } from '../../lib/api/eventos';

type Fila = { clave: number; id?: string; dia: string; inicio: string; fin: string };
let consecutivo = 0;

const aFila = (s: SesionEditable): Fila => {
  const i = partesMerida(s.inicia_en);
  const f = partesMerida(s.termina_en);
  return { clave: ++consecutivo, ...(s.id ? { id: s.id } : {}), dia: i.dia, inicio: i.hora, fin: f.hora };
};
const aSesion = (f: Fila): SesionEditable => ({
  ...(f.id ? { id: f.id } : {}),
  inicia_en: f.dia && f.inicio ? instanteMerida(f.dia, f.inicio) : '',
  termina_en: f.dia && f.fin ? instanteMerida(f.dia, f.fin) : '',
});

function useSesiones(eventoId: string) {
  return useQuery({
    queryKey: ['sesiones', eventoId],
    queryFn: async () => {
      const data = await sesionesDe(eventoId);
      return data.flatMap((s) => (s.id && s.inicia_en && s.termina_en ? [{ id: s.id, inicia_en: s.inicia_en, termina_en: s.termina_en }] : []));
    },
  });
}

export function PantallaSesiones() {
  const { id = '' } = useParams();
  const cliente = useQueryClient();
  const evento = useEvento(id);
  const guardadas = useSesiones(id);
  const e = evento.data;
  useTituloDocumento(e ? `Sesiones · ${e.nombre}` : 'Sesiones');
  const [filas, setFilas] = useState<Fila[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [horaIni, setHoraIni] = useState('09:00');
  const [horaFin, setHoraFin] = useState('13:00');

  // Las filas editables se toman del servidor cuando llegan datos nuevos (React Query conserva la
  // misma referencia si no cambiaron), sin efecto: patrón «ajustar estado durante el render».
  const [datosVistos, setDatosVistos] = useState<typeof guardadas.data>(undefined);
  if (guardadas.data && guardadas.data !== datosVistos) {
    setDatosVistos(guardadas.data);
    setFilas(guardadas.data.map(aFila));
  }

  const cambiar = (clave: number, campo: 'dia' | 'inicio' | 'fin', valor: string) => {
    setFilas((l) => l.map((f) => (f.clave === clave ? { ...f, [campo]: valor } : f)));
    setOk(null);
  };

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    if (!e) return;
    setError(null);
    setOk(null);
    const lista = filas.map(aSesion);
    const mala = validarSesiones(lista, e);
    if (mala) return setError(MENSAJES_SESIONES[mala]);
    setEnviando(true);
    try {
      await rpc('guardar_sesiones', { p_evento_id: id, p_sesiones: lista });
      setOk(lista.length === 0 ? 'Sin sesiones: el evento es una sola ventana.' : `Sesiones guardadas (${lista.length}).`);
      await Promise.all([
        cliente.invalidateQueries({ queryKey: ['sesiones', id] }),
        cliente.invalidateQueries({ queryKey: ['sesiones-publicas'] }),
        cliente.invalidateQueries({ queryKey: ['acceso-unidades'] }),
      ]);
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  let contenido;
  if (evento.isPending || guardadas.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError || guardadas.isError) contenido = <AvisoError>{traducirError(evento.error ?? guardadas.error)}</AvisoError>;
  else if (!e) contenido = <AvisoError>{traducirError({ message: 'SIN_PERMISO' })}</AvisoError>;
  else if (e.es_agrupador)
    contenido = <AvisoError>Un evento agrupador no tiene sesiones: se definen en cada actividad.</AvisoError>;
  else {
    const bloqueo = estaSuspendido(e)
      ? traducirError({ message: 'EVENTO_SUSPENDIDO' })
      : e.estado === 'cancelado'
        ? traducirError({ message: 'EVENTO_NO_DISPONIBLE' })
        : null;
    const horas = horasEfectivas(filas.map(aSesion).filter((s) => s.inicia_en && s.termina_en && Date.parse(s.termina_en) > Date.parse(s.inicia_en)));
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">Sesiones</h1>
        <p className="pantalla-app__nota">
          {e.nombre} · {rangoFechas(e.inicia_en, e.termina_en)}
        </p>
        {bloqueo ? (
          <AvisoError>{bloqueo}</AvisoError>
        ) : (
          <form className="tarjeta formulario" onSubmit={guardar} noValidate>
            <p className="formulario__nota">
              Si el evento dura varios días, define aquí cada día y su horario. Se pasa lista en cada sesión; una inscripción
              cubre todas, y la constancia pide el porcentaje de sesiones atendidas (RN-62). Sin sesiones, el evento es una sola
              ventana y una sola asistencia.
            </p>
            <div className="formulario__dos">
              <CampoTexto id="ses-ini" etiqueta="Hora de inicio" type="time" value={horaIni} onChange={(x) => setHoraIni(x.target.value)} />
              <CampoTexto id="ses-fin" etiqueta="Hora de fin" type="time" value={horaFin} onChange={(x) => setHoraFin(x.target.value)} />
            </div>
            <div className="acciones acciones--apiladas">
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => {
                  setFilas(sesionesCadaDia(e, horaIni, horaFin).map(aFila));
                  setOk(null);
                }}
              >
                Una sesión cada día con estas horas
              </button>
            </div>
            {filas.length === 0 && <p className="vacio__nota">Sin sesiones.</p>}
            {filas.map((f, n) => (
              <fieldset key={f.clave} className="formulario__grupo">
                <legend>Sesión {n + 1}</legend>
                <CampoTexto id={`ses-dia-${f.clave}`} etiqueta="Día" type="date" value={f.dia} onChange={(x) => cambiar(f.clave, 'dia', x.target.value)} />
                <CampoTexto id={`ses-i-${f.clave}`} etiqueta="Inicio" type="time" value={f.inicio} onChange={(x) => cambiar(f.clave, 'inicio', x.target.value)} />
                <CampoTexto id={`ses-f-${f.clave}`} etiqueta="Fin" type="time" value={f.fin} onChange={(x) => cambiar(f.clave, 'fin', x.target.value)} />
                <button type="button" className="boton boton--secundario boton--compacto" onClick={() => setFilas((l) => l.filter((y) => y.clave !== f.clave))}>
                  Quitar<span className="solo-lector"> la sesión {n + 1}</span>
                </button>
              </fieldset>
            ))}
            <div className="acciones acciones--apiladas">
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() =>
                  setFilas((l) => [...l, { clave: ++consecutivo, dia: partesMerida(e.inicia_en).dia, inicio: horaIni, fin: horaFin }])
                }
              >
                Agregar sesión
              </button>
            </div>
            {filas.length > 0 && (
              <p className="pantalla-app__nota">
                {filas.length} {filas.length === 1 ? 'sesión' : 'sesiones'} · {horas} h en total
              </p>
            )}
            <AvisoError>{error}</AvisoError>
            {ok && <AvisoExito>{ok}</AvisoExito>}
            <div className="acciones">
              <button className="boton" type="submit" disabled={enviando}>
                {enviando ? 'Guardando…' : 'Guardar sesiones'}
              </button>
            </div>
          </form>
        )}
      </>
    );
  }

  return (
    <main className="pantalla-app contenedor-formulario">
      <p className="pantalla-app__volver">
        <Link className="enlace" to={e?.evento_padre_id ? `/organizar/${e.evento_padre_id}/actividades` : '/organizar'}>
          ← {e?.evento_padre_id ? 'Actividades' : 'Mis eventos'}
        </Link>
      </p>
      {contenido}
    </main>
  );
}
