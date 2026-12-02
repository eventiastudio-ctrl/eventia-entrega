// D71 · Estilo único «Ticket» con paletas (PDF del equipo «EJEMPLOS PARA EL CSS»).
// La paleta se guarda en el dispositivo (localStorage) y se aplica como `data-paleta`
// y `data-forma` en <html>; index.html la aplica antes de pintar. Jacaranda es la
// predeterminada (vive en :root, sin atributos). Reemplaza los 14 estilos de D49/D57/D58.
export const CLAVE_PALETA = 'eventia-paleta';

/** Forma del boleto: talón con el tipo en vertical, o talón con código de barras. */
export type Forma = 'talon' | 'barras';

export const PALETAS = [
  { id: 'jacaranda', nombre: 'Jacaranda', forma: 'talon' },
  { id: 'caribe', nombre: 'Mar Caribe', forma: 'talon' },
  { id: 'rosa', nombre: 'Rosa mexicano', forma: 'talon' },
  { id: 'marino', nombre: 'Azul marino y arena', forma: 'talon' },
  { id: 'vino', nombre: 'Vino y champagne', forma: 'talon' },
  { id: 'oro', nombre: 'Oro antiguo', forma: 'talon' },
  { id: 'negro', nombre: 'Negro y oro', forma: 'barras' },
  { id: 'champagne', nombre: 'Champagne suave', forma: 'barras' },
  { id: 'rosaoliva', nombre: 'Rosa antiguo y oliva', forma: 'barras' },
  { id: 'oceano', nombre: 'Océano y menta', forma: 'barras' },
  { id: 'medianoche', nombre: 'Medianoche y oro rosa', forma: 'barras' },
] as const satisfies readonly { id: string; nombre: string; forma: Forma }[];
export type IdPaleta = (typeof PALETAS)[number]['id'];
export const PALETA_PREDETERMINADA: IdPaleta = 'jacaranda';

export const FORMAS: Record<Forma, string> = { talon: 'Talón con el tipo', barras: 'Código de barras' };

type Almacen = { getItem(k: string): string | null; setItem(k: string, v: string): void };

const esPaleta = (v: unknown): v is IdPaleta => PALETAS.some((p) => p.id === v);
export const paleta = (id: IdPaleta) => PALETAS.find((p) => p.id === id)!;

export function leerPaleta(almacen: Almacen = localStorage): IdPaleta {
  try {
    const v = almacen.getItem(CLAVE_PALETA);
    return esPaleta(v) ? v : PALETA_PREDETERMINADA;
  } catch {
    return PALETA_PREDETERMINADA;
  }
}

export function guardarPaleta(id: IdPaleta, almacen: Almacen = localStorage): void {
  try {
    almacen.setItem(CLAVE_PALETA, id);
  } catch {
    // Sin almacenamiento (modo privado): la paleta dura lo que la pestaña.
  }
}

/** Pone la paleta y su forma en <html> y ajusta la barra del sistema (theme-color) a su fondo. */
export function aplicarPaleta(id: IdPaleta): void {
  const html = document.documentElement;
  if (id === PALETA_PREDETERMINADA) delete html.dataset.paleta;
  else html.dataset.paleta = id;
  const forma = paleta(id).forma;
  if (forma === 'talon') delete html.dataset.forma;
  else html.dataset.forma = forma;
  const fondo = getComputedStyle(html).getPropertyValue('--color-fondo').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
}

/** Distancia del punto (x, y) a la esquina más lejana de la ventana: radio final del revelado. */
export function radioRevelado(x: number, y: number, ancho: number, alto: number): number {
  return Math.hypot(Math.max(x, ancho - x), Math.max(y, alto - y));
}

/**
 * Cambia de paleta con un revelado circular que nace en la opción elegida (View Transitions).
 * Sin soporte del navegador o con «reducir movimiento», cambia al instante.
 */
export function cambiarPaleta(id: IdPaleta, origen?: Element | null): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reducir) {
    aplicarPaleta(id);
    return;
  }
  const caja = origen?.getBoundingClientRect();
  const x = caja ? caja.left + caja.width / 2 : window.innerWidth / 2;
  const y = caja ? caja.top + caja.height / 2 : 0;
  const raiz = document.documentElement.style;
  raiz.setProperty('--revela-x', `${x}px`);
  raiz.setProperty('--revela-y', `${y}px`);
  raiz.setProperty('--revela-r', `${radioRevelado(x, y, window.innerWidth, window.innerHeight)}px`);
  doc.startViewTransition(() => aplicarPaleta(id));
}
