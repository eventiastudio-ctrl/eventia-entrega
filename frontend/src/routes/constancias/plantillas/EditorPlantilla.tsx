// Editor de campos sobre la imagen base (arrastre, flechas y números).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import {
  CAMPOS_POR_TIPO,
  NOMBRE_CAMPO,
  QR_MAX,
  QR_MIN,
  TEXTO_MAX,
  TEXTO_MIN,
  
  fechaLarga,
  normalizarConfiguracion,
  tamanoPagina,
  textoConcepto,
  type CampoId,
  type Configuracion,
  type TipoPlantilla,
} from '../../../lib/compartido/composicion';
import { descargarFondo, descargarPdf } from '../../../lib/constancias';
import { traducirError } from '../../../lib/errores';
import {
  
  moverConTeclado,
  
  posicionDesdePuntero,
  
  tamanoEnPantalla,
  
} from '../../../lib/plantillas';
import type { } from '../../../lib/database.types';
import { AvisoError, CampoSeleccion, CampoTexto } from '../../cuenta/componentes';
import { Icono } from '../../../components/Icono';
import { type ObjetoJson, type Plantilla } from './comunes';
import { urlFirmada } from '../../../lib/api/almacenamiento';
import { guardarDisenoPlantilla } from '../../../lib/api/plantillas';

// --- Editor ------------------------------------------------------------------------------

function textoMuestra(id: CampoId, tipo: TipoPlantilla, evento: string): string {
  if (id === 'nombre') return 'Nombre Apellido';
  if (id === 'evento') return evento;
  if (id === 'fecha') return fechaLarga(new Date());
  if (id === 'concepto') return textoConcepto('participante');
  if (id === 'folio') return 'Folio EVT-2026-XXXXXX';
  return tipo === 'gafete' ? 'Código de acceso' : 'Verificación';
}

export function EditorPlantilla({
  plantilla,
  eventoNombre,
  alCerrar,
}: {
  plantilla: Plantilla;
  eventoNombre: string;
  alCerrar: (mensaje?: string) => void;
}) {
  const cliente = useQueryClient();
  const tipo = plantilla.tipo as TipoPlantilla;
  const [config, setConfig] = useState<Configuracion>(() => normalizarConfiguracion(plantilla.configuracion, tipo));
  const [elegido, setElegido] = useState<CampoId>('nombre');
  const [cambios, setCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const lienzo = useRef<HTMLDivElement>(null);
  const arrastre = useRef<{ id: CampoId; dx: number; dy: number } | null>(null);
  const [ancho, setAncho] = useState(0);
  const [W, H] = tamanoPagina(tipo, config.orientacion);
  const campos = CAMPOS_POR_TIPO[tipo];
  const actual = config.campos[elegido];

  const imagen = useQuery({
    queryKey: ['plantilla-imagen', plantilla.archivo_url],
    staleTime: 50 * 60 * 1000,
    queryFn: () => urlFirmada('plantillas', plantilla.archivo_url, 3600),
  });

  useEffect(() => {
    const el = lienzo.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(e?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function cambiarCampo(id: CampoId, parcial: Partial<Configuracion['campos'][CampoId]>) {
    setConfig((c) => ({ ...c, campos: { ...c.campos, [id]: { ...c.campos[id], ...parcial } } }));
    setCambios(true);
  }

  function alPresionar(id: CampoId, ev: PointerEvent<HTMLButtonElement>) {
    const caja = lienzo.current?.getBoundingClientRect();
    if (!caja) return;
    setElegido(id);
    const p = posicionDesdePuntero(ev.clientX, ev.clientY, caja);
    arrastre.current = { id, dx: p.x - config.campos[id].x, dy: p.y - config.campos[id].y };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  }

  function alMover(ev: PointerEvent<HTMLButtonElement>) {
    const a = arrastre.current;
    const caja = lienzo.current?.getBoundingClientRect();
    if (!a || !caja) return;
    const p = posicionDesdePuntero(ev.clientX, ev.clientY, caja);
    const lim = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
    cambiarCampo(a.id, { x: lim(p.x - a.dx), y: lim(p.y - a.dy) });
  }

  function alTeclear(id: CampoId, ev: KeyboardEvent<HTMLButtonElement>) {
    const nuevo = moverConTeclado(config.campos[id], ev.key, ev.shiftKey);
    if (!nuevo) return;
    ev.preventDefault();
    cambiarCampo(id, { x: nuevo.x, y: nuevo.y });
  }

  async function guardar() {
    setGuardando(true);
    setError('');
    try {
      await guardarDisenoPlantilla(plantilla.id, config as unknown as ObjetoJson);
    } catch (e) {
      return setError(traducirError(e));
    } finally {
      setGuardando(false);
    }
    setCambios(false);
    await cliente.invalidateQueries({ queryKey: ['plantillas', plantilla.evento_id] });
    alCerrar(`Diseño de «${plantilla.nombre}» guardado.${plantilla.activa ? '' : ' Usa «Usar esta» para aplicarlo.'}`);
  }

  async function vistaPrevia() {
    setError('');
    try {
      await descargarPdf({
        tipo,
        configuracion: config,
        fondo: await descargarFondo(plantilla.archivo_url),
        datos: {
          nombre: 'Nombre Apellido',
          evento: eventoNombre,
          fecha: fechaLarga(new Date()),
          concepto: textoConcepto('participante'),
          folio: 'EVT-0000-MUESTRA',
          qr: tipo === 'gafete' ? 'codigo-de-muestra' : `${window.location.origin}/verificar/EVT-0000-MUESTRA`,
        },
        archivo: 'vista-previa.pdf',
        titulo: 'Vista previa',
      });
    } catch {
      setError('No se pudo generar la vista previa.');
    }
  }

  function estiloCampo(id: CampoId): CSSProperties {
    const c = config.campos[id];
    if (id === 'qr') {
      const lado = c.tam * ancho;
      return { left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: lado, height: lado, transform: 'translate(-50%, -50%)' };
    }
    const dx = c.alineacion === 'centro' ? '-50%' : c.alineacion === 'derecha' ? '-100%' : '0';
    return {
      left: `${c.x * 100}%`,
      top: `${c.y * 100}%`,
      transform: `translate(${dx}, -50%)`,
      fontSize: tamanoEnPantalla(c.tam, ancho, tipo, config.orientacion),
      fontWeight: c.negrita ? 700 : 400,
      color: c.color,
    };
  }

  const esQr = elegido === 'qr';
  return (
    <>
      <h1 className="pantalla-app__titulo">Diseño de «{plantilla.nombre}»</h1>
      <p className="pantalla-app__nota">
        Arrastra cada dato a su lugar o elígelo y muévelo con las flechas (con Mayús, más rápido). Los textos largos se reducen
        solos para caber.
      </p>
      <div className="editor">
        <div className="editor__vista">
          <div
            ref={lienzo}
            className="editor__lienzo"
            style={{ aspectRatio: `${W} / ${H}` }}
            role="group"
            aria-label={`Vista previa ${config.orientacion === 'horizontal' ? 'horizontal' : 'vertical'} de la plantilla`}
          >
            {imagen.data && <img className="editor__fondo" src={imagen.data} alt="" draggable={false} />}
            {campos
              .filter((id) => config.campos[id].visible)
              .map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`editor__campo${id === 'qr' ? ' editor__campo--qr' : ''}${id === elegido ? ' es-elegido' : ''}`}
                  style={estiloCampo(id)}
                  aria-label={`${NOMBRE_CAMPO[id]}: horizontal ${Math.round(config.campos[id].x * 100)} %, vertical ${Math.round(config.campos[id].y * 100)} %`}
                  aria-pressed={id === elegido}
                  onPointerDown={(ev) => alPresionar(id, ev)}
                  onPointerMove={alMover}
                  onPointerUp={() => (arrastre.current = null)}
                  onPointerCancel={() => (arrastre.current = null)}
                  onFocus={() => setElegido(id)}
                  onKeyDown={(ev) => alTeclear(id, ev)}
                >
                  {id === 'qr' ? <span aria-hidden="true">QR</span> : textoMuestra(id, tipo, eventoNombre)}
                </button>
              ))}
          </div>
          {imagen.isError && <AvisoError>No se pudo cargar la imagen de fondo.</AvisoError>}
        </div>

        <div className="editor__panel tarjeta">
          <fieldset className="formulario__grupo">
            <legend className="formulario__subtitulo">Datos</legend>
            <ul className="editor__lista">
              {campos.map((id) => (
                <li key={id}>
                  <label className="casilla editor__dato">
                    <input
                      className="casilla__entrada"
                      type="checkbox"
                      checked={config.campos[id].visible}
                      onChange={(ev) => {
                        cambiarCampo(id, { visible: ev.target.checked });
                        setElegido(id);
                      }}
                    />
                    <span className="casilla__texto">{NOMBRE_CAMPO[id]}</span>
                  </label>
                  <button
                    type="button"
                    className={`editor__elegir${id === elegido ? ' es-elegido' : ''}`}
                    aria-pressed={id === elegido}
                    onClick={() => setElegido(id)}
                  >
                    Ajustar<span className="solo-lector"> {NOMBRE_CAMPO[id]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset className="formulario__grupo" disabled={!actual.visible}>
            <legend className="formulario__subtitulo">{NOMBRE_CAMPO[elegido]}</legend>
            <div className="formulario__fila editor__numeros">
              <CampoTexto
                id="editor-x"
                etiqueta="Horizontal (%)"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={Math.round(actual.x * 100)}
                onChange={(ev) => cambiarCampo(elegido, { x: Math.min(100, Math.max(0, Number(ev.target.value) || 0)) / 100 })}
              />
              <CampoTexto
                id="editor-y"
                etiqueta="Vertical (%)"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                value={Math.round(actual.y * 100)}
                onChange={(ev) => cambiarCampo(elegido, { y: Math.min(100, Math.max(0, Number(ev.target.value) || 0)) / 100 })}
              />
              <CampoTexto
                id="editor-tam"
                etiqueta={esQr ? 'Lado (% del ancho)' : 'Tamaño (pt)'}
                type="number"
                inputMode="numeric"
                min={esQr ? QR_MIN * 100 : TEXTO_MIN}
                max={esQr ? QR_MAX * 100 : TEXTO_MAX}
                value={esQr ? Math.round(actual.tam * 100) : actual.tam}
                onChange={(ev) => {
                  const n = Number(ev.target.value) || 0;
                  cambiarCampo(elegido, {
                    tam: esQr ? Math.min(QR_MAX, Math.max(QR_MIN, n / 100)) : Math.min(TEXTO_MAX, Math.max(TEXTO_MIN, n)),
                  });
                }}
              />
            </div>
            <div className="formulario__fila">
              <div className="campo">
                <label className="campo__etiqueta" htmlFor="editor-color">
                  Color
                </label>
                <input
                  id="editor-color"
                  className="editor__color"
                  type="color"
                  value={actual.color}
                  onChange={(ev) => cambiarCampo(elegido, { color: ev.target.value })}
                />
              </div>
              {!esQr && (
                <CampoSeleccion
                  id="editor-alineacion"
                  etiqueta="Alineación"
                  opciones={{ izquierda: 'Izquierda', centro: 'Centro', derecha: 'Derecha' }}
                  value={actual.alineacion}
                  onChange={(ev) =>
                    cambiarCampo(elegido, { alineacion: (ev.target.value || 'centro') as Configuracion['campos'][CampoId]['alineacion'] })
                  }
                />
              )}
            </div>
            {!esQr && (
              <label className="casilla">
                <input
                  className="casilla__entrada"
                  type="checkbox"
                  checked={actual.negrita}
                  onChange={(ev) => cambiarCampo(elegido, { negrita: ev.target.checked })}
                />
                <span className="casilla__texto">Negrita</span>
              </label>
            )}
            {esQr && <p className="campo__ayuda">Deja el QR oscuro sobre un fondo claro para que cualquier cámara lo lea.</p>}
          </fieldset>
        </div>
      </div>
      {error && <AvisoError>{error}</AvisoError>}
      {cambios && (
        <p className="estado estado--aviso" role="status">
          <Icono glifo="!" /> Cambios sin guardar
        </p>
      )}
      <div className="acciones">
        <button type="button" className="boton" disabled={guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : 'Guardar diseño'}
        </button>
        <button type="button" className="boton boton--secundario" disabled={guardando} onClick={vistaPrevia}>
          Vista previa en PDF
        </button>
        <button type="button" className="enlace pantalla-app__accion" disabled={guardando} onClick={() => alCerrar()}>
          {cambios ? 'Descartar y volver' : 'Volver a la lista'}
        </button>
      </div>
    </>
  );
}

