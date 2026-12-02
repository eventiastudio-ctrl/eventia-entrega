// P14–P16 · Organizar eventos (RF04, RF05). La BD vuelve a validar todo (CHECK, triggers,
// cambiar_estado_evento); esto da los mensajes antes de enviar y decide qué botones ofrecer.
import { partesMeridaDe } from './fechas';
import { TIPOS_EVENTO } from './solicitud';

// ----- Fecha y hora en Mérida para <input type="datetime-local"> --------------------------
// Mérida está en UTC−6 todo el año (Yucatán no usa horario de verano).
const OFFSET_MERIDA = '-06:00';

/** '2026-12-10T16:00:00Z' → '2026-12-10T10:00' (hora de Mérida). */
export function aEntradaLocal(iso: string): string {
  const p = partesMeridaDe(iso);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** '2026-12-10T10:00' (Mérida) → ISO en UTC, o null si no es válido. */
export function deEntradaLocal(valor: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}:00${OFFSET_MERIDA}`);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

// ----- Formulario de evento o actividad ------------------------------------------------
export type FormularioEvento = {
  nombre: string;
  tipo: string;
  descripcion: string;
  lugar: string;
  inicio: string; // datetime-local en Mérida
  termino: string;
  aforo: string;
  requiereInscripcion: boolean;
  esAgrupador: boolean;
};

export type DatosEvento = {
  nombre: string;
  tipo: string;
  descripcion: string;
  lugar: string | null;
  inicia_en: string;
  termina_en: string;
  aforo_maximo: number | null;
  requiere_inscripcion: boolean;
  es_agrupador?: boolean;
};

export type ErroresEvento = Partial<Record<'nombre' | 'tipo' | 'lugar' | 'inicio' | 'termino' | 'aforo', string>>;

type Padre = { inicia_en: string; termina_en: string; aforo_maximo: number | null };

/** Sin `padre`: evento raíz (P15). Con `padre`: actividad (P16), RN-07 y RN-17. */
export function validarEvento(f: FormularioEvento, padre?: Padre): { errores: ErroresEvento; datos: DatosEvento | null } {
  const e: ErroresEvento = {};
  const nombre = f.nombre.trim();
  const lugar = f.lugar.trim();
  const inicia = deEntradaLocal(f.inicio);
  const termina = deEntradaLocal(f.termino);
  const aforoTexto = f.aforo.trim();
  const aforo = aforoTexto === '' ? null : Number(aforoTexto);

  if (!nombre) e.nombre = 'Escribe el nombre.';
  else if (nombre.length > 150) e.nombre = 'Máximo 150 caracteres.';
  if (!(f.tipo in TIPOS_EVENTO)) e.tipo = 'Elige el tipo.';
  if (lugar.length > 200) e.lugar = 'Máximo 200 caracteres.';
  if (!inicia) e.inicio = 'Elige la fecha y hora de inicio.';
  if (!termina) e.termino = 'Elige la fecha y hora de término.';
  else if (inicia && termina <= inicia) e.termino = 'El término debe ser después del inicio.';
  if (aforo !== null && !(Number.isInteger(aforo) && aforo > 0)) e.aforo = 'Escribe un número entero mayor que 0, o déjalo vacío.';

  if (padre) {
    // Se comparan instantes, no textos: la BD devuelve '…+00:00' y aquí se arma '…Z'.
    if (inicia && termina && !e.termino && (Date.parse(inicia) < Date.parse(padre.inicia_en) || Date.parse(termina) > Date.parse(padre.termina_en))) {
      e.termino = 'La actividad debe quedar dentro de las fechas del evento.';
    }
    if (!e.aforo && aforo !== null && padre.aforo_maximo !== null && aforo > padre.aforo_maximo) {
      e.aforo = `No puede superar el aforo del evento (${padre.aforo_maximo}).`;
    }
  }

  if (Object.keys(e).length > 0) return { errores: e, datos: null };
  return {
    errores: {},
    datos: {
      nombre,
      tipo: f.tipo,
      descripcion: f.descripcion.trim(),
      lugar: lugar || null,
      inicia_en: inicia!,
      termina_en: termina!,
      aforo_maximo: aforo,
      requiere_inscripcion: f.requiereInscripcion,
      ...(padre ? {} : { es_agrupador: f.esAgrupador }),
    },
  };
}

// ----- Acciones de estado (RN-04, RN-06, RN-16) ----------------------------------------
export type AccionEstado = { destino: string; etiqueta: string; peligro?: boolean; confirmar?: boolean };

export function accionesEstado(
  estado: string,
  { padreEstado, terminado = false }: { padreEstado?: string; terminado?: boolean },
): AccionEstado[] {
  const padreListo = padreEstado === undefined || padreEstado === 'publicado';
  const cancelar: AccionEstado = { destino: 'cancelado', etiqueta: 'Cancelar', peligro: true, confirmar: true };
  switch (estado) {
    case 'borrador':
      return [...(padreListo ? [{ destino: 'publicado', etiqueta: 'Publicar' }] : []), cancelar];
    case 'publicado':
      return [
        { destino: 'cerrado', etiqueta: 'Cerrar inscripciones' },
        { destino: 'borrador', etiqueta: 'Volver a borrador' },
        cancelar,
      ];
    case 'cerrado':
      return [...(padreListo && !terminado ? [{ destino: 'publicado', etiqueta: 'Reabrir' }] : []), cancelar];
    default:
      return [];
  }
}

// ----- Suspensión heredada (RN-93, D40) -----------------------------------------------
// La BD la calcula en esta_suspendido_evento (interna); aquí se repite con lo que el
// miembro puede leer, para no ofrecer acciones que la BD rechazaría (EVENTO_SUSPENDIDO).
type Marca = { suspendido_en: string | null } | null | undefined;
export function estaSuspendido(e: { suspendido_en: string | null; organizacion?: Marca; padre?: Marca }): boolean {
  return e.suspendido_en !== null || !!e.organizacion?.suspendido_en || !!e.padre?.suspendido_en;
}
