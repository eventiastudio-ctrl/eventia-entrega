// D71 · Piezas del boleto del catálogo: cartulina por tipo de evento, número de serie y
// código de barras. El número y las barras son decorativos (aria-hidden) y salen del id del
// evento, para que no cambien al filtrar ni al recargar (antes era un contador por posición).

/** Grupo de cartulina (1–4) por tipo de evento; los tipos afines comparten color. */
const GRUPOS: Record<string, 1 | 2 | 3 | 4> = {
  semana_cultural: 1,
  otro: 1,
  concurso: 2,
  taller: 2,
  congreso: 3,
  conferencia: 3,
  feria: 4,
  baile: 4,
};
export const grupoTipo = (tipo: string): 1 | 2 | 3 | 4 => GRUPOS[tipo] ?? 1;

/** FNV-1a de 32 bits: rápido, estable y suficiente para variar la decoración. */
function huella(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export const numeroSerie = (id: string): string => `Nº ${String(huella(id) % 10000).padStart(4, '0')}`;

export type Barra = { x: number; ancho: number };

/** Barras de 1 a 3 unidades con huecos de 1 a 2, dentro de un ancho de 42 unidades. */
export function barrasDe(id: string, ancho = 42): Barra[] {
  let semilla = huella(id) || 1;
  const azar = () => {
    semilla ^= semilla << 13;
    semilla ^= semilla >>> 17;
    semilla ^= semilla << 5;
    return (semilla >>> 0) / 4294967296;
  };
  const barras: Barra[] = [];
  let x = 0;
  while (true) {
    const b = 1 + Math.floor(azar() * 3);
    if (x + b > ancho) break;
    barras.push({ x, ancho: b });
    x += b + 1 + Math.floor(azar() * 2);
  }
  return barras;
}
