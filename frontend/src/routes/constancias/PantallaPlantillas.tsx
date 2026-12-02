// P19 · Plantillas (RF13; RN-60, RN-60a, RN-60b; D59, D60, D61) · 03 §11. Wireframe: tipo,
// nombre, subida de imagen base, vista previa donde se arrastran Nombre · Evento · Folio · QR,
// «Activar plantilla». La imagen es PNG o JPG (D60) y la orientación de la página sigue a la
// de la imagen. Los campos se arrastran o se mueven con las flechas, y también se ajustan con
// números. La de gafete solo existe en el raíz o autónomo (D59). Sin plantilla activa se usa
// el diseño de Eventia (D61). «Usar esta» llama a activar_plantilla (la BD desactiva la anterior).
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  
  
  
  
  
  
  
  
  
  
  
  
  
  type TipoPlantilla,
} from '../../lib/compartido/composicion';
import { traducirError } from '../../lib/errores';
import type { } from '../../lib/database.types';
import { AvisoError, AvisoExito, useTituloDocumento } from '../cuenta/componentes';
import { useEvento } from '../organizar/comunes';
import { EditorPlantilla } from './plantillas/EditorPlantilla';
import { NuevaPlantilla } from './plantillas/NuevaPlantilla';
import { TarjetaPlantilla } from './plantillas/TarjetaPlantilla';
import { usePlantillas, type Plantilla } from './plantillas/comunes';

export function PantallaPlantillas() {
  const { id = '' } = useParams();
  const evento = useEvento(id);
  const plantillas = usePlantillas(id);
  const e = evento.data;
  useTituloDocumento(e ? `Plantillas · ${e.nombre}` : 'Plantillas');
  const [editando, setEditando] = useState<string | null>(null);
  const [exito, setExito] = useState('');

  const tipos: TipoPlantilla[] = e && !e.evento_padre_id ? ['constancia', 'gafete'] : ['constancia'];
  const enEdicion = plantillas.data?.find((p) => p.id === editando);

  let contenido;
  if (evento.isPending || plantillas.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError) contenido = <AvisoError>{traducirError(evento.error)}</AvisoError>;
  else if (plantillas.isError) contenido = <AvisoError>{traducirError(plantillas.error)}</AvisoError>;
  else if (!e) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else if (enEdicion)
    contenido = (
      <EditorPlantilla
        plantilla={enEdicion}
        eventoNombre={e.nombre}
        alCerrar={(m) => {
          setEditando(null);
          setExito(m ?? '');
        }}
      />
    );
  else
    contenido = (
      <>
        <h1 className="pantalla-app__titulo">Plantillas</h1>
        <p className="pantalla-app__nota">
          {e.nombre}. Sube una imagen de fondo y coloca encima los datos de cada persona. Sin plantilla en uso, los documentos
          salen con el diseño de Eventia.
        </p>
        {exito && <AvisoExito>{exito}</AvisoExito>}
        {tipos.map((t) => (
          <SeccionTipo
            key={t}
            tipo={t}
            lista={plantillas.data.filter((p) => p.tipo === t)}
            eventoId={id}
            alEditar={(pid) => {
              setExito('');
              setEditando(pid);
            }}
          />
        ))}
        <NuevaPlantilla eventoId={id} tipos={tipos} alCrear={setEditando} />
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

function SeccionTipo({
  tipo,
  lista,
  eventoId,
  alEditar,
}: {
  tipo: TipoPlantilla;
  lista: Plantilla[];
  eventoId: string;
  alEditar: (id: string) => void;
}) {
  const activa = lista.find((p) => p.activa);
  return (
    <section className="plantillas__seccion" aria-labelledby={`plantillas-${tipo}`}>
      <h2 id={`plantillas-${tipo}`} className="formulario__subtitulo">
        {tipo === 'constancia' ? 'Constancias' : 'Gafete'}
      </h2>
      <p className="pantalla-app__nota">
        En uso: <strong>{activa ? `«${activa.nombre}»` : 'diseño de Eventia'}</strong>
        {tipo === 'gafete' && ' · vale para todas las actividades del evento'}
      </p>
      {lista.length > 0 && (
        <ul className="lista-tarjetas">
          {lista.map((p) => (
            <TarjetaPlantilla key={p.id} p={p} eventoId={eventoId} alEditar={alEditar} />
          ))}
        </ul>
      )}
    </section>
  );
}
