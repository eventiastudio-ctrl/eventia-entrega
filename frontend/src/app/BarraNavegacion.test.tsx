import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { BarraNavegacion } from './BarraNavegacion';

// Dibuja la barra de navegación como texto HTML, para poder revisar qué contiene.
// Le pasamos la ruta donde "estamos", si es admin o miembro, y cuántas notificaciones hay sin leer.
const html = (ruta: string, esAdmin = false, esMiembro = false, noLeidas = 0) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <BarraNavegacion roles={{ esAdmin, esMiembro }} ruta={ruta} noLeidas={noLeidas} />
    </MemoryRouter>,
  );

describe('BarraNavegacion (D43, D44)', () => {
  // La barra debe tener un nombre para los lectores de pantalla
  // y solo una pestaña puede estar marcada como la página actual.
  it('es un <nav> con nombre accesible y una pestaña marcada como página actual', () => {
    const h = html('/mis-solicitudes');
    expect(h).toContain('<nav class="barra-nav" aria-label="Principal">');
    expect(h.match(/aria-current="page"/g)).toHaveLength(1);
    // Estando en "/mis-solicitudes", la pestaña marcada es la de Perfil.
    expect(h).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/perfil"|<a[^>]*href="\/perfil"[^>]*aria-current="page"/);
  });
  // Un administrador ve una pestaña más (Admin), así que en total son 6.
  it('el ADM ve 6 pestañas, con Admin', () => {
    const h = html('/', true);
    expect(h.match(/<li>/g)).toHaveLength(6);
    expect(h).toContain('href="/admin/solicitudes"');
  });
  // Los íconos son solo decoración: el lector de pantalla los ignora y lee el texto de cada pestaña.
  it('íconos ocultos al lector (la etiqueta es el texto)', () => {
    expect(html('/')).toMatch(/<svg class="barra-nav__icono" viewBox="0 0 24 24" aria-hidden="true">/);
  });
  // El numerito de notificaciones sin leer aparece en Perfil.
  // Se ve el número, y el lector de pantalla oye una frase completa (en singular o plural).
  // Si no hay notificaciones, el numerito no se muestra.
  it('RF15: el contador de no leídas va en Perfil, con texto para el lector', () => {
    const h = html('/', false, false, 3);
    expect(h).toContain('<span class="barra-nav__contador" aria-hidden="true">3</span>');
    expect(h).toContain('<span class="solo-lector">, 3 notificaciones sin leer</span>');
    expect(html('/', false, false, 1)).toContain(', 1 notificación sin leer');
    expect(html('/')).not.toContain('barra-nav__contador');
  });
});
