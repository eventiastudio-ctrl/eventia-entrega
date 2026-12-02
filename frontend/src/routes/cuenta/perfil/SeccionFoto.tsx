// Foto de perfil: subir, cambiar y quitar.
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ChangeEvent } from 'react';
import { iniciales, prepararAvatar, rutaAvatar, validarImagen } from '../../../lib/avatar';
import { traducirError } from '../../../lib/errores';
import { AvisoError } from '../componentes';
import { type Perfil, useUrlAvatar } from './comunes';
import { borrarArchivo, subirArchivo } from '../../../lib/api/almacenamiento';
import { guardarRutaAvatar } from '../../../lib/api/perfiles';

export function SeccionFoto({ perfil }: { perfil: Perfil }) {
  const cliente = useQueryClient();
  const url = useUrlAvatar(perfil.avatar_url);
  const idArchivo = useId();
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const bloqueado = perfil.suspendido_en !== null || trabajando;

  async function guardarRuta(ruta: string | null) {
    const data = await guardarRutaAvatar(perfil.id, ruta);
    if (data.length === 0) throw new Error('CUENTA_SUSPENDIDA');
    await cliente.invalidateQueries({ queryKey: ['perfil', perfil.id] });
    await cliente.invalidateQueries({ queryKey: ['avatar'] });
  }

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setError(null);
    const invalida = validarImagen(archivo);
    if (invalida) return setError(invalida);
    setTrabajando(true);
    try {
      const blob = await prepararAvatar(archivo);
      const ruta = rutaAvatar(perfil.id);
      await subirArchivo('avatares', ruta, blob, { contentType: 'image/jpeg', reemplazar: true });
      await guardarRuta(ruta);
    } catch (err) {
      setError(err instanceof Error && err.message.startsWith('La imagen') ? err.message : traducirError(err));
    } finally {
      setTrabajando(false);
    }
  }

  async function quitar() {
    if (!perfil.avatar_url) return;
    setError(null);
    setTrabajando(true);
    try {
      await borrarArchivo('avatares', perfil.avatar_url);
      await guardarRuta(null);
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <section className="perfil-foto" aria-label="Foto de perfil">
      <div className="avatar" aria-hidden={url.data ? undefined : true}>
        {url.data ? (
          <img className="avatar__imagen" src={url.data} alt={`Foto de ${perfil.nombre_completo}`} />
        ) : (
          <span className="avatar__iniciales">{iniciales(perfil.nombre_completo)}</span>
        )}
      </div>
      <div className="perfil-foto__acciones">
        <label className={`enlace perfil-foto__elegir${bloqueado ? ' es-inactivo' : ''}`} htmlFor={idArchivo}>
          {trabajando ? 'Subiendo…' : perfil.avatar_url ? 'Cambiar foto' : 'Agregar foto'}
        </label>
        <input
          id={idArchivo}
          className="solo-lector"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={elegir}
          disabled={bloqueado}
        />
        {perfil.avatar_url && (
          <button className="enlace perfil-foto__quitar" type="button" onClick={quitar} disabled={bloqueado}>
            Quitar foto
          </button>
        )}
      </div>
      <AvisoError>{error}</AvisoError>
    </section>
  );
}

