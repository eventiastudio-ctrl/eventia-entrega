import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EtiquetaEstado } from './PantallaMisSolicitudes';

describe('EtiquetaEstado (RNF10: color + ícono + texto)', () => {
  it.each([
    ['pendiente', 'estado--aviso', '◷', 'Pendiente'],
    ['aprobada', 'estado--exito', '✓', 'Aprobada'],
    ['rechazada', 'estado--error', '✕', 'Rechazada'],
  ])('%s', (estado, clase, icono, texto) => {
    const h = renderToStaticMarkup(<EtiquetaEstado estado={estado} />);
    expect(h).toContain(clase);
    expect(h).toMatch(new RegExp(`<svg [^>]*aria-hidden="true"[^>]*data-glifo="${icono}"`));
    expect(h).toContain(texto);
  });
});
