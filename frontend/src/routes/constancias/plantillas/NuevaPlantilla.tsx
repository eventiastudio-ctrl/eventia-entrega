// Alta de plantilla: nombre, tipo e imagen base (D60).
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  
  
  
  
  
  
  configuracionPredeterminada,
  
  
  
  
  
  
  type TipoPlantilla,
} from '../../../lib/compartido/composicion';
import { traducirError } from '../../../lib/errores';
import {
  extensionImagen,
  
  orientacionDeImagen,
  
  rutaPlantilla,
  
  validarImagenPlantilla,
} from '../../../lib/plantillas';
import type { } from '../../../lib/database.types';
import { AvisoError, CampoSeleccion, CampoTexto } from '../../cuenta/componentes';
import { nuevoIdCliente } from '../../../lib/ids';
import { medirImagen, TIPOS, type ObjetoJson } from './comunes';
import { borrarArchivoSiExiste, subirArchivo } from '../../../lib/api/almacenamiento';
import { crearPlantilla } from '../../../lib/api/plantillas';

export function NuevaPlantilla({ eventoId, tipos, alCrear }: { eventoId: string; tipos: TipoPlantilla[]; alCrear: (id: string) => void }) {
  const cliente = useQueryClient();
  const [tipo, setTipo] = useState<TipoPlantilla>('constancia');
  const [nombre, setNombre] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errores, setErrores] = useState<{ nombre?: string; archivo?: string }>({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function crear(ev: FormEvent) {
    ev.preventDefault();
    const e: typeof errores = {};
    if (!nombre.trim()) e.nombre = 'Escribe un nombre.';
    else if (nombre.trim().length > 100) e.nombre = 'Máximo 100 caracteres.';
    if (!archivo) e.archivo = 'Elige una imagen PNG o JPG.';
    else {
      const m = validarImagenPlantilla(archivo);
      if (m) e.archivo = m;
    }
    setErrores(e);
    if (e.nombre || e.archivo || !archivo) return;

    setEnviando(true);
    setError('');
    try {
      const { ancho, alto } = await medirImagen(archivo);
      const id = nuevoIdCliente();
      const ruta = rutaPlantilla(eventoId, id, extensionImagen(archivo.type));
      await subirArchivo('plantillas', ruta, archivo, { contentType: archivo.type });
      const configuracion = configuracionPredeterminada(tipo, orientacionDeImagen(ancho, alto));
      try {
        await crearPlantilla({
          id,
          evento_id: eventoId,
          tipo,
          nombre: nombre.trim(),
          archivo_url: ruta,
          configuracion: configuracion as unknown as ObjetoJson,
        });
      } catch (e) {
        await borrarArchivoSiExiste('plantillas', ruta);
        throw e;
      }
      await cliente.invalidateQueries({ queryKey: ['plantillas', eventoId] });
      setNombre('');
      setArchivo(null);
      alCrear(id);
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={crear} noValidate aria-labelledby="nueva-plantilla">
      <h2 id="nueva-plantilla" className="formulario__subtitulo">
        Nueva plantilla
      </h2>
      <div className="formulario__fila">
        {tipos.length > 1 && (
          <CampoSeleccion
            id="plantilla-tipo"
            etiqueta="Tipo"
            opciones={TIPOS}
            value={tipo}
            onChange={(ev) => setTipo((ev.target.value || 'constancia') as TipoPlantilla)}
          />
        )}
        <CampoTexto
          id="plantilla-nombre"
          etiqueta="Nombre"
          placeholder="Formato 2026"
          maxLength={100}
          value={nombre}
          error={errores.nombre}
          onChange={(ev) => setNombre(ev.target.value)}
        />
      </div>
      <CampoTexto
        id="plantilla-archivo"
        etiqueta="Imagen de fondo"
        type="file"
        accept="image/png,image/jpeg"
        ayuda={
          tipo === 'constancia'
            ? 'PNG o JPG de hasta 5 MB, tamaño carta (horizontal o vertical). Deja espacio libre para el nombre y los datos.'
            : 'PNG o JPG de hasta 5 MB, proporción 4 × 6 (vertical u horizontal). Deja espacio libre para el nombre y el QR.'
        }
        error={errores.archivo}
        onChange={(ev) => setArchivo(ev.target.files?.[0] ?? null)}
      />
      {error && <AvisoError>{error}</AvisoError>}
      <button type="submit" className="boton" disabled={enviando}>
        {enviando ? 'Subiendo…' : 'Subir y diseñar'}
      </button>
    </form>
  );
}
