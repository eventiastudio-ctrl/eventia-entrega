import { describe, expect, it } from 'vitest';
import { destinoSeguro, rutaConSiguiente } from './destino';

describe('destinoSeguro (A4, D42)', () => {
  it('sin destino previo → catálogo', () => {
    expect(destinoSeguro(null)).toBe('/');
    expect(destinoSeguro('')).toBe('/');
  });

  it('regresa a la ruta interna que pidió sesión, con su búsqueda', () => {
    expect(destinoSeguro('/actividades/abc?vista=detalle')).toBe('/actividades/abc?vista=detalle');
  });

  it('rechaza destinos externos (redirección abierta)', () => {
    for (const malo of ['https://malo.test', '//malo.test', '/\\malo.test', 'javascript:alert(1)', 'actividades/x']) {
      expect(destinoSeguro(malo)).toBe('/');
    }
  });

  it('no regresa a las pantallas de cuenta', () => {
    expect(destinoSeguro('/login')).toBe('/');
    expect(destinoSeguro('/registro?siguiente=/perfil')).toBe('/');
  });
});

describe('rutaConSiguiente', () => {
  it('codifica el destino en ?siguiente=', () => {
    expect(rutaConSiguiente('/login', '/actividades/1?x=2')).toBe('/login?siguiente=%2Factividades%2F1%3Fx%3D2');
    expect(rutaConSiguiente('/registro', null)).toBe('/registro');
    expect(rutaConSiguiente('/registro', '/')).toBe('/registro');
  });
});
