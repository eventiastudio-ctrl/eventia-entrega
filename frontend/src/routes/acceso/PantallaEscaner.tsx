// P24 · Escáner, P25 · Resultado y P26 · Entrada excepcional (RF10, RF11, RF29, RF12, RF23;
// RN-50…58, RN-103; D21, D55, D56) · 03 §8, §8b, §9, §10. Pantalla completa, sin barra (14).
// En línea, cada lectura va a registrar_asistencia. Sin conexión (o si la llamada no llega),
// se valida contra la precarga y se encola con el MISMO id_cliente: si la llamada sí había
// llegado, la sincronización responde DUPLICADO y no se duplica (RN-57, 06). P25: color +
// ícono + texto (RNF10); verde y gris se cierran solos a los 2 s, rojo y amarillo esperan
// «Siguiente escaneo» (D55). La barra de estado muestra conexión, pendientes, precarga y
// última sincronización (RNF20). Sin precarga ni conexión no se escanea (RF23, O11).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Scanner, setZXingModuleOverrides, type IScannerError } from '@yudiel/react-qr-scanner';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import wasmLector from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { useSesion } from '../../app/sesion';
import { AUTOCIERRE_MS, codigoValido, presentarResultado, vibracion, type RespuestaEscaneo } from '../../lib/acceso';
import { encolar, marcarAsistio } from '../../lib/almacen';
import { codigoDeError, traducirError } from '../../lib/errores';
import { formatearHora } from '../../lib/fechas';
import { nuevoIdCliente } from '../../lib/ids';
import { capacidadLocal, sesionActual, validarLocal, yaAsistioAhora, type ElementoCola } from '../../lib/offline';
import { avisarCola, sincronizar } from '../../lib/sincronizacion';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { useCola, useEnLinea } from './comunes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';

// El lector de QR de respaldo (navegadores sin BarcodeDetector) se sirve desde la app, no
// desde un CDN: así funciona sin conexión y no sale ninguna petición a terceros.
setZXingModuleOverrides({ locateFile: (ruta: string, prefijo: string) => (ruta.endsWith('.wasm') ? wasmLector : prefijo + ruta) });

import { useContador, usePrecarga, useUnidad } from './escaner/hooks';
import { Resultado } from './escaner/Resultado';
import { BuscarExcepcional, EntradaExcepcional } from './escaner/EntradaExcepcional';
import { RegistroManual } from './escaner/RegistroManual';
import type { Intento, Mostrado, ParaExcepcional } from './escaner/tipos';

export function PantallaEscaner() {
  const [params] = useSearchParams();
  const eventoId = params.get('evento') ?? '';
  const { sesion } = useSesion();
  const uid = sesion!.user.id;
  const enLinea = useEnLinea();
  const unidad = useUnidad(eventoId);
  const pre = usePrecarga(eventoId);
  const precarga = pre.precarga;
  const requiere = unidad.data?.requiere_inscripcion ?? precarga?.evento.requiere_inscripcion;
  const sesionAhora = precarga && (precarga.evento.sesiones?.length ?? 0) > 0 ? (sesionActual(precarga)?.id ?? null) : undefined;
  const contador = useContador(eventoId, requiere, enLinea, sesionAhora);
  const cola = useCola(uid, eventoId);
  const cliente = useQueryClient();
  const nombre = unidad.data?.nombre ?? precarga?.evento.nombre;
  useTituloDocumento(nombre ? `Escáner · ${nombre}` : 'Escáner');

  const [modo, setModo] = useState<'camara' | 'manual'>('camara');
  const [errorCamara, setErrorCamara] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mostrado, setMostrado] = useState<Mostrado | null>(null);
  const [excepcional, setExcepcional] = useState<ParaExcepcional | null>(null);
  const [buscandoExc, setBuscandoExc] = useState(false);
  const ultimo = useRef<{ codigo: string; hasta: number } | null>(null);
  const persistencia = useRef(false);

  // RN-58b (D78): el botón «Registrar entrada excepcional» solo existe si el evento la permite.
  const permiteExc = useQuery({
    queryKey: ['acceso-permite-excepcional', eventoId],
    enabled: enLinea && eventoId !== '',
    retry: false,
    staleTime: 30_000,
    queryFn: async () => {
      const data = await rpc('capacidad_actividad', { p_evento_id: eventoId });
      return (data as { permite_excepcional: boolean }).permite_excepcional;
    },
  });
  const puedeExcepcional = enLinea && permiteExc.data === true;

  const pendientes = cola.filter((e) => e.estado_local === 'pendiente' || e.estado_local === 'sincronizando').length;

  function mostrar(m: Mostrado) {
    const patron = vibracion(m.p.tono);
    if (patron.length > 0) navigator.vibrate?.(patron);
    setExcepcional(null);
    setMostrado(m);
  }

  /** 06 §Validación local: se valida con la precarga y, si procede, se encola. */
  async function registrarLocal(intento: Intento) {
    if (!precarga) {
      mostrar({
        intento,
        p: { tono: 'error', icono: '✕', titulo: 'Sin conexión', detalle: 'No hay precarga de esta actividad en el dispositivo.', autoCierre: false, excepcional: false },
      });
      return;
    }
    const r = validarLocal(precarga, cola, { codigo: intento.codigo, perfil_id: intento.perfil_id });
    const autorizada = intento.tipo === 'excepcional' && r.resultado === 'SIN_INSCRIPCION';
    if (r.resultado === 'OK' || autorizada) {
      if (autorizada && !r.puede_excepcional) {
        mostrar({ intento, local: true, p: presentarResultado({ ...r, resultado: 'SIN_CAPACIDAD' }) });
        return;
      }
      const perfilId = r.perfil_id ?? intento.perfil_id;
      const elemento: ElementoCola = {
        id_cliente: intento.idCliente,
        evento_id: eventoId,
        evento_nombre: precarga.evento.nombre,
        registrado_por: uid,
        ...(intento.codigo ? { codigo: intento.codigo } : {}),
        ...(perfilId ? { perfil_id: perfilId } : {}),
        nombre: r.perfil_nombre ?? null,
        tipo: autorizada ? 'excepcional' : 'inscrito',
        metodo: intento.metodo,
        ...(intento.motivo ? { motivo: intento.motivo } : {}),
        escaneado_en: new Date().toISOString(),
        estado_local: 'pendiente',
        intentos: 0,
      };
      await encolar(elemento);
      avisarCola();
      mostrar({
        intento,
        local: true,
        respuesta: r,
        p: presentarResultado({ ...r, resultado: 'OK', tipo_registro: elemento.tipo }, { local: true, provisional: r.provisional && !autorizada }),
      });
      return;
    }
    mostrar({ intento, local: true, respuesta: r, p: presentarResultado(r, { local: true, provisional: r.provisional }) });
  }

  async function registrar(intento: Intento) {
    if (!persistencia.current) {
      persistencia.current = true;
      void navigator.storage?.persist?.(); // RNF17
    }
    if (!navigator.onLine) return registrarLocal(intento);
    setOcupado(true);
    let data;
    let error: unknown = null;
    try {
      data = await rpc('registrar_asistencia', {
        p_evento_id: eventoId,
        p_id_cliente: intento.idCliente,
        p_escaneado_en: new Date().toISOString(),
        p_tipo: intento.tipo,
        p_metodo: intento.metodo,
        ...(intento.codigo ? { p_codigo: intento.codigo } : { p_perfil_id: intento.perfil_id! }),
        ...(intento.motivo ? { p_motivo: intento.motivo } : {}),
      });
    } catch (e) {
      error = e;
    }
    setOcupado(false);
    if (error) {
      // No llegó (o no se supo): se resuelve con la precarga y el mismo id_cliente.
      if (codigoDeError(error) === null) return registrarLocal(intento);
      mostrar({
        intento,
        p: { tono: 'error', icono: '✕', titulo: 'No se pudo registrar', detalle: traducirError(error), autoCierre: false, excepcional: false },
      });
      return;
    }
    const respuesta = data as RespuestaEscaneo;
    if (respuesta.resultado === 'OK') {
      void cliente.invalidateQueries({ queryKey: ['acceso-contador', eventoId] });
      void cliente.invalidateQueries({ queryKey: ['acceso-buscar', eventoId] });
      const fila = precarga?.filas.find((f) => (intento.codigo ? f.codigo === intento.codigo : f.perfil_id === intento.perfil_id));
      if (fila) await marcarAsistio(eventoId, fila.perfil_id, precarga ? (sesionActual(precarga)?.id ?? null) : null);
    }
    mostrar({ intento, respuesta, p: presentarResultado(respuesta) });
  }

  function leer(valor: string) {
    if (ocupado || mostrado || excepcional || buscandoExc) return;
    const ahora = Date.now();
    // El mismo QR sigue frente a la cámara al cerrar el resultado: se ignora un momento.
    if (ultimo.current && ultimo.current.codigo === valor && ahora < ultimo.current.hasta) return;
    ultimo.current = { codigo: valor, hasta: ahora + 4000 };
    const codigo = codigoValido(valor);
    const intento: Intento = { codigo: codigo ?? valor, metodo: 'qr', tipo: 'inscrito', idCliente: nuevoIdCliente() };
    if (!codigo) {
      // RN-41: no es un código de Eventia; no gasta llamadas (RN-103).
      mostrar({ intento, p: presentarResultado({ resultado: 'QR_INVALIDO' }) });
      return;
    }
    void registrar(intento);
  }

  function siguiente() {
    if (ultimo.current) ultimo.current.hasta = Date.now() + 1500;
    setMostrado(null);
  }

  // D55: verde y gris se cierran solos.
  useEffect(() => {
    if (!mostrado?.p.autoCierre) return;
    const t = window.setTimeout(siguiente, AUTOCIERRE_MS);
    return () => window.clearTimeout(t);
  }, [mostrado]);

  // Al volver la señal se sincroniza (06); el sincronizador global también lo hace.
  useEffect(() => {
    if (enLinea && pendientes > 0)
      void sincronizar(uid).then(() => cliente.invalidateQueries({ queryKey: ['acceso-contador', eventoId] }));
  }, [enLinea, pendientes, uid, eventoId, cliente]);

  if (!eventoId || (enLinea && unidad.data === null))
    return (
      <main className="escaner escaner--mensaje">
        <AvisoError>No encontramos esa actividad o no tienes acceso a ella.</AvisoError>
        <Link className="boton" to="/acceso">
          Elegir actividad
        </Link>
      </main>
    );

  // RF23, O11: sin conexión y sin precarga no se puede validar nada.
  const bloqueado = !enLinea && precarga === null;
  const padre = unidad.data?.padre?.nombre;
  const c = contador.data;
  const registradosLocal = precarga
    ? precarga.filas.filter((f) => yaAsistioAhora(precarga, f)).length +
      cola.filter(
        (e) =>
          e.estado_local !== 'rechazada' &&
          e.estado_local !== 'en_revision' &&
          !precarga.filas.some((f) => yaAsistioAhora(precarga, f) && f.perfil_id === e.perfil_id),
      ).length
    : null;

  return (
    <main className="escaner">
      <header className="escaner__barra">
        <Link className="escaner__volver" to="/acceso" aria-label="Cambiar actividad">
          <Icono glifo="←" />
        </Link>
        <div className="escaner__titulo">
          <strong>{nombre ?? 'Cargando…'}</strong>
          {padre && <small>{padre}</small>}
        </div>
        <span className={`escaner__red estado ${enLinea ? 'estado--exito' : 'estado--error'}`} role="status">
          <Icono glifo="●" /> {enLinea ? 'En línea' : 'Sin conexión'}
        </span>
      </header>

      <div className="escaner__estado">
        <Link className={`escaner__pendientes${pendientes > 0 ? ' es-pendiente' : ''}`} to="/acceso/cola">
          {pendientes === 1 ? '1 pendiente' : `${pendientes} pendientes`}
        </Link>
        <span>Precarga {pre.estado?.ultima_precarga ? formatearHora(pre.estado.ultima_precarga) : 'ninguna'}</span>
        <span>Sincronizado {pre.estado?.ultima_sincronizacion ? formatearHora(pre.estado.ultima_sincronizacion) : '—'}</span>
        {enLinea && (
          <button type="button" className="enlace escaner__actualizar" disabled={pre.descargando} onClick={() => void pre.descargar()}>
            {pre.descargando ? 'Actualizando…' : 'Actualizar precarga'}
          </button>
        )}
      </div>
      {pre.error && <AvisoError>{pre.error}</AvisoError>}

      {bloqueado ? (
        <section className="escaner__sin-camara" aria-live="assertive">
          <AvisoError>
            Sin conexión y sin precarga de esta actividad: no se puede validar a nadie. Abre esta actividad con conexión antes del
            evento para descargar la lista de inscritos.
          </AvisoError>
          <Link className="boton boton--secundario" to="/acceso">
            Elegir otra actividad
          </Link>
        </section>
      ) : modo === 'camara' ? (
        <section className="escaner__camara" aria-label="Cámara">
          {errorCamara ? (
            <div className="escaner__sin-camara">
              <AvisoError>{errorCamara}</AvisoError>
              <button type="button" className="boton" onClick={() => setModo('manual')}>
                Registrar a mano
              </button>
            </div>
          ) : (
            <Scanner
              onScan={(codigos) => codigos[0] && leer(codigos[0].rawValue)}
              onError={(e: IScannerError) =>
                setErrorCamara(
                  e.kind === 'permission-denied'
                    ? 'No hay permiso para usar la cámara. Actívalo en el navegador o registra a mano.'
                    : e.kind === 'no-camera'
                      ? 'Este dispositivo no tiene cámara. Registra a mano.'
                      : e.kind === 'insecure-context'
                        ? 'La cámara solo funciona con una conexión segura (https). Registra a mano.'
                        : 'No se pudo abrir la cámara. Registra a mano mientras tanto.',
                )
              }
              // Sin mínimos: los de la biblioteca (640 px de alto) dejan fuera webcams de 640×480.
              constraints={{ facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }}
              formats={['qr_code']}
              paused={ocupado || mostrado !== null || excepcional !== null || buscandoExc}
              allowMultiple
              scanDelay={800}
              sound={false}
              components={{ finder: true, torch: true }}
              classNames={{ container: 'escaner__video' }}
            />
          )}
          {ocupado && (
            <p className="escaner__validando" role="status">
              Validando…
            </p>
          )}
        </section>
      ) : (
        <RegistroManual
          eventoId={eventoId}
          enLinea={enLinea}
          precarga={precarga ?? null}
          cola={cola}
          ocupado={ocupado}
          uid={uid}
          alElegir={(perfil_id) => void registrar({ perfil_id, metodo: 'manual', tipo: 'inscrito', idCliente: nuevoIdCliente() })}
        />
      )}

      <footer className="escaner__pie">
        <p className="escaner__contador" aria-live="polite">
          Registrados: <strong>{enLinea && c ? c.registrados : (registradosLocal ?? '…')}</strong>
          {/* Las excepcionales cuentan como registradas, no como inscritas: no es «4 / 3». */}
          {enLinea && c && c.inscritos !== null && <small> · {c.inscritos === 1 ? '1 inscrito' : `${c.inscritos} inscritos`}</small>}
          {!enLinea && precarga?.evento.requiere_inscripcion && <small> · {precarga.evento.inscritos_confirmados} inscritos</small>}
          {requiere === false && <small> · entrada libre</small>}
        </p>
        {!bloqueado && (
          <button type="button" className="boton boton--secundario" onClick={() => setModo(modo === 'camara' ? 'manual' : 'camara')}>
            {modo === 'camara' ? 'Registro manual' : 'Usar la cámara'}
          </button>
        )}
        {!bloqueado && puedeExcepcional && (
          <button type="button" className="boton boton--secundario escaner__excepcional" onClick={() => setBuscandoExc(true)}>
            Registrar entrada excepcional
          </button>
        )}
      </footer>

      {buscandoExc && (
        <BuscarExcepcional
          eventoId={eventoId}
          uid={uid}
          alElegir={(persona, perfil_id) => {
            setBuscandoExc(false);
            setExcepcional({ intento: { perfil_id, metodo: 'manual', tipo: 'excepcional', idCliente: nuevoIdCliente() }, persona });
          }}
          alCancelar={() => setBuscandoExc(false)}
        />
      )}

      {mostrado && (
        <Resultado
          m={mostrado}
          alSeguir={siguiente}
          alExcepcional={() => {
            setExcepcional(mostrado);
            setMostrado(null);
          }}
        />
      )}
      {excepcional && (
        <EntradaExcepcional
          eventoId={eventoId}
          m={excepcional}
          enLinea={enLinea && !excepcional.local}
          local={precarga ? { permite: precarga.evento.permite_excepcional, capacidad: capacidadLocal(precarga, cola) } : null}
          ocupado={ocupado}
          alCancelar={() => setExcepcional(null)}
          alAutorizar={(motivo) =>
            void registrar({ ...excepcional.intento, tipo: 'excepcional', motivo, idCliente: nuevoIdCliente() })
          }
        />
      )}
    </main>
  );
}
