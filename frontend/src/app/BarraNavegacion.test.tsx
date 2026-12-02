import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BarraNavegacion } from './BarraNavegacion';

const html = (ruta: string, esAdmin = false, esMiembro = false, noLeidas = 0) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <BarraNavegacion roles={{ esAdmin, esMiembro }} ruta={ruta} noLeidas={noLeidas} />
    </MemoryRouter>,
  );

describe('BarraNavegacion (D43, D44)', () => {
  it('es un <nav> con nombre accesible y una pestaña marcada como página actual', () => {
    const h = html('/mis-solicitudes');
    expect(h).toContain('<nav class="barra-nav" aria-label="Principal">');
    expect(h.match(/aria-current="page"/g)).toHaveLength(1);
    expect(h).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/perfil"|<a[^>]*href="\/perfil"[^>]*aria-current="page"/);
  });
  it('el ADM ve 6 pestañas, con Admin', () => {
    const h = html('/', true);
    expect(h.match(/<li>/g)).toHaveLength(6);
    expect(h).toContain('href="/admin/solicitudes"');
  });
  it('íconos ocultos al lector (la etiqueta es el texto)', () => {
    expect(html('/')).toMatch(/<svg class="barra-nav__icono" viewBox="0 0 24 24" aria-hidden="true">/);
  });
  it('RF15: el contador de no leídas va en Perfil, con texto para el lector', () => {
    const h = html('/', false, false, 3);
    expect(h).toContain('<span class="barra-nav__contador" aria-hidden="true">3</span>');
    expect(h).toContain('<span class="solo-lector">, 3 notificaciones sin leer</span>');
    expect(html('/', false, false, 1)).toContain(', 1 notificación sin leer');
    expect(html('/')).not.toContain('barra-nav__contador');
  });
});
