// Emisión de constancias para un objetivo (evento o actividad) y su lista de emitidos.
import { rpc } from '../../../lib/api/rpc';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { estadoEmision, generarPdfs, textoErrorPdf, resumirDestinatarios, textoAsistencia, descargarFondo, descargarPdf } from '../../../lib/constancias';
import { traducirError } from '../../../lib/errores';
import { formatearFechaHora } from '../../../lib/fechas';
import { fechaLarga, textoConcepto } from '../../../lib/compartido/composicion';
import { AvisoError, AvisoExito } from '../../cuenta/componentes';
import { Icono } from '../../../components/Icono';
import { type Concepto, type Filtro, useDestinatarios, usePlantillaEnUso } from './comunes';

export function Emision(p: {
  raiz: string;
  objetivo: string;
  nombre: string;
  esAgrupador: boolean;
  estado: string;
  terminaEn: string;
  concepto: Concepto;
  filtro: Filtro;
}) {
  const cliente = useQueryClient();
  const disponible = estadoEmision({ estado: p.estado, termina_en: p.terminaEn });
  const destinatarios = useDestinatarios(p.objetivo, p.filtro, p.concepto, disponible === 'disponible');
  const plantilla = usePlantillaEnUso(p.objetivo, p.raiz);
  const lista = useMemo(() => destinatarios.data ?? [], [destinatarios.data]);
  const resumen = resumirDestinatarios(lista);
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [trabajando, setTrabajando] = useState('');
  const [exito, setExito] = useState('');
  const [error, setError] = useState('');

  // Al cargar, quedan marcados todos los que cumplen y aún no tienen constancia.
  const [listaVista, setListaVista] = useState<typeof lista | null>(null);
  if (lista !== listaVista) {
    setListaVista(lista);
    setElegidos(new Set(lista.filter((d) => d.elegible && !d.folio).map((d) => d.perfil_id)));
  }

  const marcables = lista.filter((d) => d.elegible && !d.folio);
  const pendientesPdf = lista.filter((d) => d.folio && !d.archivo_listo).map((d) => d.folio!);

  /** Causas distintas de los fallos, para que no quede un «inténtalo más tarde» sin explicación. */
  function motivos(fallidas: { error: string }[]) {
    return [...new Set(fallidas.map((f) => textoErrorPdf(f.error)))].join('; ');
  }

  async function refrescar() {
    await cliente.invalidateQueries({ queryKey: ['destinatarios', p.objetivo] });
  }

  async function generar(folios: string[]) {
    const r = await generarPdfs(p.objetivo, folios, (hechos, total) => setTrabajando(`Generando PDF: ${hechos} de ${total}…`));
    return r;
  }

  async function emitir() {
    setError('');
    setExito('');
    setTrabajando('Emitiendo…');
    let data;
    try {
      data = await rpc('emitir_constancias', {
        p_evento_id: p.objetivo,
        p_plantilla_id: null,
        p_perfil_ids: [...elegidos],
        p_concepto: p.concepto,
      });
    } catch (e) {
      setTrabajando('');
      return setError(traducirError(e));
    }
    const nuevas = data.filter((r) => r.resultado === 'EMITIDA' && r.folio).map((r) => r.folio!);
    const r = nuevas.length ? await generar(nuevas) : { generadas: [], fallidas: [] };
    setTrabajando('');
    await refrescar();
    const partes = [`Se emitieron ${nuevas.length} ${nuevas.length === 1 ? 'constancia' : 'constancias'}.`];
    if (r.generadas.length) partes.push(`${r.generadas.length} PDF listos.`);
    if (r.fallidas.length) setError(`${r.fallidas.length} PDF no se generaron (${motivos(r.fallidas)}). Usa «Generar PDF pendientes» para reintentar.`);
    setExito(partes.join(' '));
  }

  async function reintentar() {
    setError('');
    setExito('');
    const r = await generar(pendientesPdf);
    setTrabajando('');
    await refrescar();
    if (r.generadas.length) setExito(`${r.generadas.length} PDF listos.`);
    if (r.fallidas.length) setError(`${r.fallidas.length} PDF siguen sin generarse (${motivos(r.fallidas)}).`);
  }

  async function vistaPrevia() {
    setError('');
    const muestra = lista.find((d) => elegidos.has(d.perfil_id)) ?? lista[0];
    try {
      await descargarPdf({
        tipo: 'constancia',
        configuracion: plantilla.data?.configuracion ?? null,
        fondo: await descargarFondo(plantilla.data?.archivo_url),
        datos: {
          nombre: muestra?.nombre ?? 'Nombre Apellido',
          evento: p.nombre,
          fecha: fechaLarga(new Date()),
          concepto: textoConcepto(p.concepto),
          folio: 'EVT-0000-MUESTRA',
          qr: `${window.location.origin}/verificar/EVT-0000-MUESTRA`,
        },
        archivo: 'vista-previa-constancia.pdf',
        titulo: 'Vista previa',
      });
    } catch {
      setError('No se pudo generar la vista previa.');
    }
  }

  function alternar(perfil: string) {
    setElegidos((s) => {
      const n = new Set(s);
      if (n.has(perfil)) n.delete(perfil);
      else n.add(perfil);
      return n;
    });
  }

  if (disponible !== 'disponible') {
    return (
      <p className="aviso aviso--neutro" role="status">
        <Icono glifo="◷" />
        <span>
          {disponible === 'cancelado'
            ? 'Este evento fue cancelado: no emite constancias.'
            : `Podrás emitir constancias cuando termine (${formatearFechaHora(p.terminaEn)}) o cuando lo cierres.`}
        </span>
      </p>
    );
  }

  return (
    <section className="emision" aria-label="Destinatarios">
      <p className="emision__plantilla">
        Diseño:{' '}
        <strong>{plantilla.data ? `«${plantilla.data.nombre}»` : 'Eventia (predeterminado)'}</strong>{' '}
        <Link className="enlace" to={`/organizar/${p.raiz}/plantillas`}>
          Cambiar en Plantillas
        </Link>
      </p>
      {destinatarios.isPending && <p role="status">Cargando…</p>}
      {destinatarios.isError && <AvisoError>{traducirError(destinatarios.error)}</AvisoError>}
      {destinatarios.data && (
        <>
          <p className="inscritos__resumen" role="status">
            <span>
              <strong>{resumen.porEmitir}</strong> por emitir
            </span>
            <span>
              <strong>{resumen.emitidas}</strong> {resumen.emitidas === 1 ? 'emitida' : 'emitidas'}
            </span>
            {resumen.pdfPendientes > 0 && (
              <span>
                <strong>{resumen.pdfPendientes}</strong> sin PDF
              </span>
            )}
            {p.filtro === 'todos' && p.concepto === 'participante' && (
              <span>
                <strong>{resumen.noElegibles}</strong> no cumplen
              </span>
            )}
          </p>
          {lista.length === 0 ? (
            <p className="pantalla-app__nota">
              {p.concepto === 'responsable'
                ? 'No hay responsables de actividad.'
                : p.filtro === 'asistieron'
                  ? 'Nadie cumple todavía con la asistencia mínima.'
                  : 'No hay inscritos ni asistentes.'}
            </p>
          ) : (
            <>
              {marcables.length > 1 && (
                <label className="casilla">
                  <input
                    className="casilla__entrada"
                    type="checkbox"
                    checked={elegidos.size === marcables.length}
                    onChange={(ev) => setElegidos(new Set(ev.target.checked ? marcables.map((d) => d.perfil_id) : []))}
                  />
                  <span className="casilla__texto">Elegir a todos los que faltan ({marcables.length})</span>
                </label>
              )}
              <ul className="lista-tarjetas emision__lista">
                {lista.map((d) => {
                  const marcable = d.elegible && !d.folio;
                  return (
                    <li key={d.perfil_id} className={`tarjeta destinatario${marcable ? '' : ' destinatario--fija'}`}>
                      <label className="destinatario__fila">
                        <input
                          className="casilla__entrada"
                          type="checkbox"
                          checked={marcable ? elegidos.has(d.perfil_id) : !!d.folio}
                          disabled={!marcable || !!trabajando}
                          onChange={() => alternar(d.perfil_id)}
                        />
                        <span className="destinatario__texto">
                          <span className="destinatario__nombre">{d.nombre}</span>
                          <span className="solicitud__meta equipo__correo">{d.correo}</span>
                          <span className="solicitud__meta">{textoAsistencia(d, p.esAgrupador, p.concepto)}</span>
                        </span>
                      </label>
                      {d.folio ? (
                        <p className={`estado ${d.archivo_listo ? 'estado--exito' : 'estado--aviso'} destinatario__estado`}>
                          <Icono glifo={d.archivo_listo ? '✓' : '!'} />
                          <span translate="no">{d.folio}</span>
                          {d.archivo_listo ? '' : ' · sin PDF'}
                        </p>
                      ) : !d.elegible ? (
                        <p className="estado estado--neutro destinatario__estado">
                          <Icono glifo="✕" /> No cumple
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {trabajando && <p role="status" className="emision__progreso">{trabajando}</p>}
          {exito && <AvisoExito>{exito}</AvisoExito>}
          {error && <AvisoError>{error}</AvisoError>}
          <div className="acciones">
            <button type="button" className="boton" disabled={elegidos.size === 0 || !!trabajando} onClick={emitir}>
              {elegidos.size > 0 ? `Emitir ${elegidos.size} ${elegidos.size === 1 ? 'constancia' : 'constancias'}` : 'Emitir'}
            </button>
            {pendientesPdf.length > 0 && (
              <button type="button" className="boton boton--secundario" disabled={!!trabajando} onClick={reintentar}>
                Generar PDF pendientes ({pendientesPdf.length})
              </button>
            )}
            <button type="button" className="boton boton--secundario" disabled={!!trabajando} onClick={vistaPrevia}>
              Vista previa
            </button>
          </div>
          <p className="pantalla-app__nota">
            Cada persona recibe un aviso con su folio. Emitir otra vez a alguien no crea otra constancia.
          </p>
        </>
      )}
    </section>
  );
}
