// Generar código de invitación (RN-25…): destino, rol y vigencia.
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  enlaceInvitacion,
  
  
  ROLES_INVITACION,
  
  validarInvitacion,
  type ErroresInvitacion,
  
  type FormularioInvitacion,
} from '../../../lib/equipo';
import { traducirError } from '../../../lib/errores';
import { copiarTexto } from '../../../lib/portapapeles';
import { AvisoError, CampoSeleccion, CampoTexto } from '../../cuenta/componentes';
import { type Evento } from '../comunes';
import { rpc } from '../../../lib/api/rpc';

export function GenerarCodigo({ evento, destinos }: { evento: Evento; destinos: Record<string, string> }) {
  const cliente = useQueryClient();
  const vacio: FormularioInvitacion = { rol: 'personal_apoyo', eventoId: evento.id, usos: '', vence: '' };
  const [f, setF] = useState(vacio);
  const [errores, setErrores] = useState<ErroresInvitacion>({});
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [nuevo, setNuevo] = useState<string | null>(null);
  const elegirActividad = f.rol === 'responsable_actividad' && evento.es_agrupador;

  function cambiarRol(rol: string) {
    // Apoyo: siempre el raíz. Responsable: la actividad elegida (o el autónomo).
    const eventoId = rol === 'responsable_actividad' && evento.es_agrupador ? '' : evento.id;
    setF({ ...f, rol, eventoId });
  }

  async function generar(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    setNuevo(null);
    const v = validarInvitacion(f);
    setErrores(v.errores);
    if (!v.datos) return;
    setEnviando(true);
    try {
      const data = await rpc('crear_invitacion', {
        p_evento_id: v.datos.p_evento_id,
        p_rol: v.datos.p_rol,
        ...(v.datos.p_usos_maximos !== null ? { p_usos_maximos: v.datos.p_usos_maximos } : {}),
        ...(v.datos.p_expira_en !== null ? { p_expira_en: v.datos.p_expira_en } : {}),
      });
      setNuevo(data);
      setF(vacio);
      await cliente.invalidateQueries({ queryKey: ['invitaciones', evento.id] });
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={generar} noValidate aria-labelledby="gen-titulo">
      <h2 id="gen-titulo" className="formulario__titulo">
        Generar código
      </h2>
      <CampoSeleccion id="gen-rol" etiqueta="Rol" opciones={ROLES_INVITACION} vacia="Elige un rol" value={f.rol} onChange={(e) => cambiarRol(e.target.value)} error={errores.rol} required />
      {elegirActividad && (
        <CampoSeleccion
          id="gen-actividad"
          etiqueta="Actividad"
          opciones={destinos}
          vacia={Object.keys(destinos).length ? 'Elige una actividad' : 'El evento no tiene actividades'}
          value={f.eventoId}
          onChange={(e) => setF({ ...f, eventoId: e.target.value })}
          error={errores.evento}
          required
        />
      )}
      <div className="formulario__fila">
        <CampoTexto id="gen-usos" etiqueta="Usos máximos (opcional)" type="number" inputMode="numeric" min={1} step={1} ayuda="Vacío = sin límite." value={f.usos} onChange={(e) => setF({ ...f, usos: e.target.value })} error={errores.usos} />
        <CampoTexto id="gen-vence" etiqueta="Vence el (opcional)" type="date" ayuda="Sirve hasta el final de ese día." value={f.vence} onChange={(e) => setF({ ...f, vence: e.target.value })} error={errores.vence} />
      </div>
      <AvisoError>{error}</AvisoError>
      {nuevo && <CodigoNuevo codigo={nuevo} />}
      <div className="acciones">
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Generando…' : 'Generar código'}
        </button>
      </div>
    </form>
  );
}

function CodigoNuevo({ codigo }: { codigo: string }) {
  const enlace = enlaceInvitacion(window.location.origin, codigo);
  const [copiado, setCopiado] = useState<boolean | null>(null);
  async function copiar() {
    setCopiado(await copiarTexto(enlace));
  }
  return (
    <div className="codigo-nuevo" role="status">
      <p className="codigo-nuevo__etiqueta">Código listo. Compártelo fuera de la app:</p>
      <p className="codigo-nuevo__codigo">{codigo}</p>
      <p className="codigo-nuevo__enlace" style={{ userSelect: 'all' }}>{enlace}</p>
      <button className="boton boton--secundario boton--compacto" type="button" onClick={copiar}>
        {copiado ? '✓ Enlace copiado' : 'Copiar enlace'}
      </button>
      {copiado === false && (
        <p className="codigo-nuevo__etiqueta">No se pudo copiar solo. Mantén pulsado el enlace de arriba para seleccionarlo y cópialo, o comparte el código.</p>
      )}
    </div>
  );
}

