// Nombre y teléfono.
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { traducirError } from '../../../lib/errores';
import { validarPerfil } from '../../../lib/validacion';
import { AvisoError, AvisoExito, CampoTexto } from '../componentes';
import { type Perfil } from './comunes';
import { actualizarPerfil } from '../../../lib/api/perfiles';

export function FormularioDatos({ perfil }: { perfil: Perfil }) {
  const cliente = useQueryClient();
  const [nombre, setNombre] = useState(perfil.nombre_completo);
  const [telefono, setTelefono] = useState(perfil.telefono ?? '');
  const [errores, setErrores] = useState<{ nombre?: string; telefono?: string }>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const bloqueado = perfil.suspendido_en !== null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    setExito(null);
    const v = validarPerfil({ nombre, telefono });
    setErrores(v.errores);
    if (!v.datos) return;
    setEnviando(true);
    try {
      const data = await actualizarPerfil(perfil.id, { nombre_completo: v.datos.nombre, telefono: v.datos.telefono });
      // La RLS no devuelve error si no actualiza: con la fila propia, solo pasa si está suspendido.
      if (data.length === 0) throw new Error('CUENTA_SUSPENDIDA');
      setExito('Cambios guardados.');
      await cliente.invalidateQueries({ queryKey: ['perfil', perfil.id] });
    } catch (err) {
      setErrorGeneral(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={enviar} noValidate aria-label="Datos personales">
      <CampoTexto
        id="nombre"
        etiqueta="Nombre completo"
        autoComplete="name"
        maxLength={150}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        error={errores.nombre}
        disabled={bloqueado}
        required
      />
      <CampoTexto
        id="telefono"
        etiqueta="Teléfono (opcional)"
        type="tel"
        autoComplete="tel-national"
        inputMode="tel"
        placeholder="999 123 4567"
        ayuda="10 dígitos."
        value={telefono}
        onChange={(e) => setTelefono(e.target.value)}
        error={errores.telefono}
        disabled={bloqueado}
      />
      <AvisoError>{errorGeneral}</AvisoError>
      <AvisoExito>{exito}</AvisoExito>
      <button className="boton" type="submit" disabled={enviando || bloqueado}>
        {enviando ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  );
}

