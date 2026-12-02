// Piezas compartidas del catálogo (P5), el detalle (P6) y organizar (P14–P16).
import { useQuery } from '@tanstack/react-query';
import { grupoTipo } from '../../lib/boleto';
import { estadoVisible } from '../../lib/catalogo';
import { TIPOS_EVENTO } from '../../lib/solicitud';
import { Icono } from '../../components/Icono';
import { urlPublica } from '../../lib/api/almacenamiento';
import { sesionesPublicasDe, sesionesPublicas, eventosPublicos } from '../../lib/api/eventos';

export const tipoEvento = (t: string) => TIPOS_EVENTO[t as keyof typeof TIPOS_EVENTO] ?? t;

/** URL pública de la portada (bucket público `portadas`; la columna guarda la ruta). */
export function urlPortada(ruta: string | null, version?: string): string | null {
  if (!ruta) return null;
  const url = urlPublica('portadas', ruta);
  return version ? `${url}?v=${encodeURIComponent(version)}` : url;
}

export function Portada({ ruta, tipo, version, grande = false }: { ruta: string | null; tipo: string; version?: string; grande?: boolean }) {
  const url = urlPortada(ruta, version);
  return (
    <div className={`portada${grande ? ' portada--grande' : ''}${url ? ' portada--imagen' : ''}`} data-tipo={tipo} data-grupo={grupoTipo(tipo)}>
      {url ? <img src={url} alt="" loading="lazy" /> : <span className="portada__tipo" aria-hidden="true">{tipoEvento(tipo)}</span>}
    </div>
  );
}

/** «Inscripciones cerradas» (RN-05), «Finalizado» (D48) o estados internos para P14–P16. RNF10: ícono + texto. */
const ESTADOS_EVENTO: Record<string, { texto: string; icono: string; clase: string }> = {
  borrador: { texto: 'Borrador', icono: '✎', clase: 'neutro' },
  publicado: { texto: 'Publicado', icono: '✓', clase: 'exito' },
  cerrado: { texto: 'Inscripciones cerradas', icono: '■', clase: 'aviso' },
  cancelado: { texto: 'Cancelado', icono: '✕', clase: 'error' },
  finalizado: { texto: 'Finalizado', icono: '◷', clase: 'neutro' },
  'en-curso': { texto: 'En curso', icono: '●', clase: 'exito' },
};

/** Con `termina`, un publicado o cerrado ya terminado se muestra «Finalizado». `soloSiCerrado`
 *  (catálogo): no muestra «Publicado», que es lo normal ahí. */
export function EstadoEvento({ estado, termina, inicia, soloSiCerrado = false }: { estado: string; termina?: string; inicia?: string; soloSiCerrado?: boolean }) {
  const visible = termina ? estadoVisible(estado, termina, new Date(), inicia) : estado;
  const e = ESTADOS_EVENTO[visible];
  if (!e || (soloSiCerrado && visible === 'publicado')) return null;
  return (
    <span className={`estado estado--${e.clase}`}>
      <Icono glifo={e.icono} /> {e.texto}
    </span>
  );
}

/** D77: las sesiones diarias de un evento (vista `sesiones_publicas`: sirve también sin sesión). */
export function useSesionesEvento(eventoId: string | undefined) {
  return useQuery({
    queryKey: ['sesiones-publicas', eventoId],
    enabled: !!eventoId,
    staleTime: 60_000,
    queryFn: async () => {
      const data = await sesionesPublicasDe(eventoId!);
      return data.flatMap((s) => (s.id && s.inicia_en && s.termina_en ? [{ id: s.id, inicia_en: s.inicia_en, termina_en: s.termina_en }] : []));
    },
  });
}

/** D77: las sesiones de todos los eventos del catálogo, por evento (para mostrar «Del 10 al 12 dic»). */
export function useSesionesPorEvento() {
  return useQuery({
    queryKey: ['sesiones-publicas', 'todas'],
    staleTime: 60_000,
    queryFn: async () => {
      const data = await sesionesPublicas();
      const porEvento = new Map<string, { id: string; inicia_en: string; termina_en: string }[]>();
      for (const s of data) {
        if (!s.id || !s.evento_id || !s.inicia_en || !s.termina_en) continue;
        const l = porEvento.get(s.evento_id) ?? [];
        l.push({ id: s.id, inicia_en: s.inicia_en, termina_en: s.termina_en });
        porEvento.set(s.evento_id, l);
      }
      return porEvento;
    },
  });
}

export function useEventosPublicos() {
  return useQuery({
    queryKey: ['eventos-publicos'],
    staleTime: 60_000,
    queryFn: async () => {
      const data = await eventosPublicos();
      // La vista devuelve columnas anulables en los tipos generados; id, nombre, fechas y tipo nunca lo son.
      return data.map((e) => ({
        ...e,
        id: e.id!,
        nombre: e.nombre!,
        tipo: e.tipo!,
        inicia_en: e.inicia_en!,
        termina_en: e.termina_en!,
        estado: e.estado!,
        descripcion: e.descripcion ?? '',
        inscritos: e.inscritos ?? 0,
        es_agrupador: e.es_agrupador ?? false,
        requiere_inscripcion: e.requiere_inscripcion ?? true,
      }));
    },
  });
}
