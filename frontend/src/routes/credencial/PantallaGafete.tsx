// P10 · Mi gafete (RF09, RF28; RN-40…44) · 03 §7. Wireframe: QR grande, nombre, «Descargar
// gafete en PDF», aviso de que funciona sin conexión. El QR se genera en el dispositivo a
// partir de credenciales.codigo y no lleva nada más (RN-41). «Generar código nuevo» (RN-42)
// invalida el anterior. Sin conexión se muestra la última copia guardada en IndexedDB (06,
// RNF11); se borra al cerrar sesión (RNF16). Gafete en PDF (paso 10, RN-64, D59): uno por
// evento raíz o autónomo con inscripción, con la plantilla de gafete del evento o el diseño
// de Eventia (D61); se compone en el dispositivo (D4) y necesita conexión para la plantilla.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { create as crearQR } from 'qrcode';
import { useMemo, useState } from 'react';
import { useSesion } from '../../app/sesion';
import { guardarCredencial, leerCredencial } from '../../lib/almacen';
import { codigoDeError, traducirError } from '../../lib/errores';
import { rangoFechas } from '../../lib/catalogo';
import { descargarFondo, descargarPdf, nombreArchivo } from '../../lib/constancias';
import { formatearFechaHora } from '../../lib/fechas';
import { AvisoError, AvisoExito, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { useEnLinea } from '../acceso/comunes';
import { rpc } from '../../lib/api/rpc';
import { enSegundoPlano, intentar } from '../../lib/segundoPlano';
import { credencialPropia, nombreDePerfil } from '../../lib/api/perfiles';

function useCredencial(uid: string) {
  return useQuery({
    queryKey: ['credencial', uid],
    networkMode: 'always',
    retry: false,
    queryFn: async () => {
      try {
        const vivo = await consultarCredencial(uid);
        enSegundoPlano(guardarCredencial({ perfil_id: uid, ...vivo, cacheado_en: new Date().toISOString() }));
        return { ...vivo, copia: null as string | null };
      } catch (error) {
        // Solo un fallo de red cae a la copia local; un error del servidor se muestra.
        if (codigoDeError(error) !== null) throw error;
        const copia = await intentar(leerCredencial(uid));
        if (!copia) throw error;
        return {
          codigo: copia.codigo,
          estado: copia.estado,
          nombre: copia.nombre,
          emitida_en: null,
          revocada_en: null,
          motivo_revocacion: null,
          copia: copia.cacheado_en,
        };
      }
    },
  });
}

async function consultarCredencial(uid: string) {
      const [c, p] = await Promise.all([credencialPropia(uid), nombreDePerfil(uid)]);
      return { ...c, nombre: p.nombre_completo };
}

/** QR como SVG de módulos: el color lo pone la hoja de estilos (14: sin colores sueltos). */
export function CodigoQR({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const { n, d } = useMemo(() => {
    const qr = crearQR(valor, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(x, y)) d += `M${x} ${y}h1v1h-1z`;
    return { n, d };
  }, [valor]);
  const m = 4; // zona de silencio
  return (
    <svg className="qr" viewBox={`${-m} ${-m} ${n + 2 * m} ${n + 2 * m}`} role="img" aria-label={etiqueta} shapeRendering="crispEdges">
      <rect className="qr__fondo" x={-m} y={-m} width={n + 2 * m} height={n + 2 * m} />
      <path className="qr__modulos" d={d} />
    </svg>
  );
}

export function PantallaGafete() {
  useTituloDocumento('Mi gafete');
  const { sesion } = useSesion();
  const uid = sesion!.user.id;
  const credencial = useCredencial(uid);
  const cliente = useQueryClient();
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  async function regenerar() {
    setEnviando(true);
    setError('');
    try {
      await rpc('regenerar_credencial');
    } catch (error) {
      return setError(traducirError(error));
    } finally {
      setEnviando(false);
    }
    setConfirmar(false);
    setExito('Listo: este es tu código nuevo. El anterior ya no sirve.');
    await cliente.invalidateQueries({ queryKey: ['credencial', uid] });
  }

  const c = credencial.data;
  return (
    <main className="pantalla-app contenedor gafete">
      <h1 className="pantalla-app__titulo">Mi gafete</h1>
      {credencial.isPending && <p role="status">Cargando…</p>}
      {credencial.isError && <AvisoError>{traducirError(credencial.error)}</AvisoError>}
      {c && (
        <>
          {c.estado === 'revocada' ? (
            <div className="tarjeta gafete__revocada">
              <p className="estado estado--error">
                <Icono glifo="✕" /> Credencial revocada
              </p>
              <p>
                El administrador la revocó{c.revocada_en ? ` el ${formatearFechaHora(c.revocada_en)}` : ''}
                {c.motivo_revocacion ? `. Motivo: ${c.motivo_revocacion}` : ''}.
              </p>
              <p className="pantalla-app__nota">Genera un código nuevo para volver a registrar tu acceso.</p>
            </div>
          ) : (
            <figure className="gafete__tarjeta">
              <CodigoQR valor={c.codigo} etiqueta={`Código QR de acceso de ${c.nombre}`} />
              <figcaption className="gafete__nombre gafete__talon">{c.nombre}</figcaption>
            </figure>
          )}
          {c.copia && (
            <p className="aviso aviso--aviso" role="status">
              <Icono glifo="●" />
              <span>Sin conexión: es la copia guardada el {formatearFechaHora(c.copia)}. Funciona igual en la entrada.</span>
            </p>
          )}
          {c.estado !== 'revocada' && (
            <p className="pantalla-app__nota gafete__nota">
              Muestra este código en la entrada de cada actividad. Es tuyo y sirve para todas tus inscripciones; sube el
              brillo de la pantalla si no lo leen a la primera. Funciona sin conexión.
            </p>
          )}
          {c.estado !== 'revocada' && <GafetesPdf uid={uid} codigo={c.codigo} nombre={c.nombre} />}
          {exito && <AvisoExito>{exito}</AvisoExito>}
          {error && <AvisoError>{error}</AvisoError>}
          {!confirmar ? (
            <button
              type="button"
              className={c.estado === 'revocada' ? 'boton' : 'boton boton--secundario'}
              onClick={() => {
                setExito('');
                setConfirmar(true);
              }}
            >
              Generar código nuevo
            </button>
          ) : (
            <div className="confirmacion" role="alertdialog" aria-labelledby="gafete-confirmar">
              <p id="gafete-confirmar">
                El código actual dejará de servir de inmediato. Úsalo si crees que alguien más tiene una foto de tu QR.
              </p>
              <div className="acciones">
                <button type="button" className="boton" disabled={enviando} onClick={regenerar}>
                  {enviando ? 'Generando…' : 'Sí, generar'}
                </button>
                <button type="button" className="boton boton--secundario" disabled={enviando} onClick={() => setConfirmar(false)}>
                  No, conservarlo
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}

/** RN-64, D59: un PDF por evento raíz o autónomo con inscripción confirmada. */
function GafetesPdf({ uid, codigo, nombre }: { uid: string; codigo: string; nombre: string }) {
  const enLinea = useEnLinea();
  const gafetes = useQuery({
    queryKey: ['gafetes', uid],
    enabled: enLinea,
    queryFn: async () => {
      const data = await rpc('gafetes_disponibles');
      return data;
    },
  });
  const [generando, setGenerando] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function descargar(g: NonNullable<typeof gafetes.data>[number]) {
    setGenerando(g.evento_id);
    setError('');
    try {
      await descargarPdf({
        tipo: 'gafete',
        configuracion: g.plantilla_configuracion,
        fondo: await descargarFondo(g.plantilla_archivo),
        datos: { nombre, evento: g.nombre, fecha: rangoFechas(g.inicia_en, g.termina_en), qr: codigo },
        archivo: nombreArchivo('gafete', g.nombre),
        titulo: `Gafete · ${g.nombre}`,
      });
    } catch {
      setError('No se pudo generar el gafete. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setGenerando(null);
    }
  }

  return (
    <section className="gafete__pdf" aria-labelledby="gafete-pdf-titulo">
      <h2 id="gafete-pdf-titulo" className="formulario__subtitulo">
        Gafete para imprimir
      </h2>
      {!enLinea && <p className="pantalla-app__nota">Necesitas conexión para descargar el gafete en PDF. El QR de arriba sí funciona sin ella.</p>}
      {enLinea && gafetes.isPending && <p role="status">Cargando…</p>}
      {gafetes.isError && <AvisoError>{traducirError(gafetes.error)}</AvisoError>}
      {gafetes.data?.length === 0 && (
        <p className="pantalla-app__nota">Cuando te inscribas a un evento podrás descargar aquí su gafete en PDF.</p>
      )}
      {gafetes.data && gafetes.data.length > 0 && (
        <ul className="lista-tarjetas">
          {gafetes.data.map((g) => (
            <li key={g.evento_id} className="tarjeta gafete__evento">
              <div className="gafete__evento-texto">
                <p className="solicitud__nombre">{g.nombre}</p>
                <p className="solicitud__meta">{rangoFechas(g.inicia_en, g.termina_en)}</p>
              </div>
              <button
                type="button"
                className="boton boton--secundario boton--compacto"
                disabled={generando !== null || !enLinea}
                onClick={() => descargar(g)}
              >
                {generando === g.evento_id ? 'Generando…' : 'Descargar PDF'}
                <span className="solo-lector"> del gafete de {g.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <AvisoError>{error}</AvisoError>}
    </section>
  );
}
