// P27 · Cola sin conexión (RF12, RNF17, RNF20; 06) · 03 §10. Lo que este usuario registró sin
// conexión en este dispositivo: pendientes, sincronizadas, en revisión (las resuelve el ORG en
// P31) y rechazadas, con su motivo. «Sincronizar ahora» manda lo pendiente y muestra el
// resumen «n sincronizadas, m en revisión, k rechazadas». Las rechazadas se quitan a mano.
import { useState } from 'react';
import { Link } from 'react-router';
import { useSesion } from '../../app/sesion';
import { quitarDeCola } from '../../lib/almacen';
import { formatearFechaHora } from '../../lib/fechas';
import { textoMotivo, textoResumen, type ElementoCola, type EstadoLocal } from '../../lib/offline';
import { avisarCola, sincronizar } from '../../lib/sincronizacion';
import { AvisoError, AvisoExito, useTituloDocumento } from '../cuenta/componentes';
import { useCola, useEnLinea } from './comunes';
import { Icono } from '../../components/Icono';

const ESTADOS: Record<EstadoLocal, { clase: string; icono: string; texto: string }> = {
  pendiente: { clase: 'estado--aviso', icono: '◷', texto: 'Pendiente' },
  sincronizando: { clase: 'estado--aviso', icono: '↻', texto: 'Enviando' },
  sincronizada: { clase: 'estado--exito', icono: '✓', texto: 'Sincronizada' },
  en_revision: { clase: 'estado--neutro', icono: '!', texto: 'En revisión' },
  rechazada: { clase: 'estado--error', icono: '✕', texto: 'Rechazada' },
};

const ORDEN: Record<EstadoLocal, number> = { rechazada: 0, en_revision: 1, pendiente: 2, sincronizando: 2, sincronizada: 3 };

export function PantallaCola() {
  useTituloDocumento('Cola sin conexión');
  const { sesion } = useSesion();
  const uid = sesion!.user.id;
  const cola = useCola(uid);
  const enLinea = useEnLinea();
  const [enviando, setEnviando] = useState(false);
  const [resumen, setResumen] = useState('');
  const [error, setError] = useState('');

  const pendientes = cola.filter((e) => e.estado_local === 'pendiente' || e.estado_local === 'sincronizando').length;
  const lista = [...cola].sort((a, b) => ORDEN[a.estado_local] - ORDEN[b.estado_local]);

  async function enviar() {
    setEnviando(true);
    setResumen('');
    setError('');
    const r = await sincronizar(uid);
    setEnviando(false);
    if (r.enviadas > 0) setResumen(textoResumen(r.resumen));
    if (r.error) setError(`Quedaron pendientes: ${r.error} Se reintentará solo.`);
    else if (r.enviadas === 0) setResumen('No había nada pendiente.');
  }

  async function quitar(e: ElementoCola) {
    await quitarDeCola(e.id_cliente);
    avisarCola();
  }

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/acceso">
          ← Control de acceso
        </Link>
      </p>
      <h1 className="pantalla-app__titulo">Cola sin conexión</h1>
      <p className="pantalla-app__nota">
        Registros hechos sin señal en este dispositivo. Se envían solos al volver la conexión; el servidor decide cada uno.
      </p>
      <p className="inscritos__resumen" role="status">
        <span>
          <strong>{pendientes}</strong> {pendientes === 1 ? 'pendiente' : 'pendientes'}
        </span>
        <span className={`estado ${enLinea ? 'estado--exito' : 'estado--error'}`}>
          <Icono glifo="●" /> {enLinea ? 'En línea' : 'Sin conexión'}
        </span>
      </p>
      <div className="acciones">
        <button type="button" className="boton" disabled={!enLinea || enviando || pendientes === 0} onClick={() => void enviar()}>
          {enviando ? 'Sincronizando…' : 'Sincronizar ahora'}
        </button>
      </div>
      {resumen && <AvisoExito>{resumen}</AvisoExito>}
      {error && <AvisoError>{error}</AvisoError>}
      {lista.length === 0 ? (
        <p className="pantalla-app__nota">No hay registros sin conexión en este dispositivo.</p>
      ) : (
        <ul className="lista-tarjetas">
          {lista.map((e) => {
            const est = ESTADOS[e.estado_local];
            return (
              <li key={e.id_cliente} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{e.nombre ?? 'Persona sin verificar'}</h2>
                  <span className={`estado ${est.clase}`}>
                    <Icono glifo={est.icono} /> {est.texto}
                  </span>
                </div>
                <p className="solicitud__meta">
                  {e.evento_nombre ?? 'Actividad'} · {formatearFechaHora(e.escaneado_en)}
                  {e.tipo === 'excepcional' && ' · excepcional'}
                  {e.metodo === 'manual' && ' · manual'}
                </p>
                {e.motivo_resultado && (
                  <p className="solicitud__meta">
                    {textoMotivo(e.motivo_resultado)}
                    {e.detalle ? ` (${e.detalle})` : ''}
                    {e.estado_local === 'en_revision' && '. Lo revisa el organizador.'}
                  </p>
                )}
                {e.estado_local === 'rechazada' && (
                  <button type="button" className="boton boton--secundario" onClick={() => void quitar(e)}>
                    Quitar<span className="solo-lector"> el registro de {e.nombre ?? 'esta persona'}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
