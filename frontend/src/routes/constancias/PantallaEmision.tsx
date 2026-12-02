// P20 · Emisión de constancias (RF13; RN-61…63, RN-62a; D4, D19, D61, D62) · 03 §11.
// Wireframe: tipo y plantilla, destinatarios («todos» o «solo quienes asistieron»), vista
// previa, «Generar» y lista de emitidos con folio. Un agrupador emite la constancia general
// (por porcentaje) o la de cada actividad. Solo al terminar o cerrado (D62). Emitir es
// idempotente (RN-63): quien ya tiene constancia no se vuelve a emitir. Los PDF los genera la
// Edge Function por lotes; las fallidas se reintentan con «Generar PDF pendientes».
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { textoEvento } from '../../lib/compartido/composicion';
import { AvisoError, CampoSeleccion, useTituloDocumento } from '../cuenta/componentes';
import { useEvento } from '../organizar/comunes';
import { Emision } from './emision/Emision';
import { type Concepto, type Filtro, useActividades } from './emision/comunes';

export function PantallaEmision() {
  const { id = '' } = useParams();
  const evento = useEvento(id);
  const e = evento.data;
  useTituloDocumento(e ? `Constancias · ${e.nombre}` : 'Emisión de constancias');
  const actividades = useActividades(id, !!e?.es_agrupador);
  const [objetivo, setObjetivo] = useState(id);
  const [concepto, setConcepto] = useState<Concepto>('participante');
  const [filtro, setFiltro] = useState<Filtro>('asistieron');

  const opciones = useMemo(() => {
    if (!e) return {};
    const o: Record<string, string> = { [e.id]: e.es_agrupador ? `${e.nombre} (constancia general)` : e.nombre };
    for (const a of actividades.data ?? []) o[a.id] = `Actividad: ${a.nombre}`;
    return o;
  }, [e, actividades.data]);
  const actividad = actividades.data?.find((a) => a.id === objetivo);
  const meta = actividad ?? e;

  let contenido;
  if (evento.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError) contenido = <AvisoError>{traducirError(evento.error)}</AvisoError>;
  else if (!e) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">Emisión de constancias</h1>
        <p className="pantalla-app__nota">
          {e.nombre}.{' '}
          {e.es_agrupador
            ? `La constancia general pide asistir al ${e.porcentaje_minimo_constancia} % de las actividades.`
            : 'Reciben constancia quienes asistieron.'}
        </p>
        <div className="formulario__fila">
          {e.es_agrupador && (
            <CampoSeleccion
              id="emision-objetivo"
              etiqueta="Constancia de"
                opciones={opciones}
              value={objetivo}
              onChange={(ev) => setObjetivo(ev.target.value || id)}
            />
          )}
          <CampoSeleccion
            id="emision-concepto"
            etiqueta="Tipo"
            opciones={{ participante: 'Participante', responsable: 'Responsable de actividad' }}
            value={concepto}
            onChange={(ev) => setConcepto((ev.target.value || 'participante') as Concepto)}
          />
          {concepto === 'participante' && (
            <CampoSeleccion
              id="emision-filtro"
              etiqueta="Mostrar"
                opciones={{ asistieron: 'Solo quienes cumplen', todos: 'Todos los inscritos y asistentes' }}
              value={filtro}
              onChange={(ev) => setFiltro((ev.target.value || 'asistieron') as Filtro)}
            />
          )}
        </div>
        {meta && (
          <Emision
            key={`${objetivo}-${concepto}-${filtro}`}
            raiz={id}
            objetivo={objetivo}
            nombre={actividad ? textoEvento(actividad.nombre, e.nombre) : e.nombre}
            esAgrupador={!actividad && e.es_agrupador}
            estado={meta.estado}
            terminaEn={meta.termina_en}
            concepto={concepto}
            filtro={concepto === 'responsable' ? 'todos' : filtro}
          />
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
