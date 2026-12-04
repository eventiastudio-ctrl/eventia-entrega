// Logo «Visor» (docs/14 §Logo, D33).
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LogoVisor } from './LogoVisor';

// Saca del dibujo (SVG) las instrucciones de trazo de cada figura: el texto que va
// dentro de d="...". Es la "receta" con la que se dibuja cada línea o curva, y sirve
// para comprobar la forma del logo sin necesidad de verlo.
const caminos = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);

describe('LogoVisor', () => {
  // El logo se dibuja una vez como texto, y todas las pruebas lo revisan.
  const svg = renderToStaticMarkup(<LogoVisor />);

  // El lienzo mide 100 × 100 y tiene nombre para los lectores de pantalla.
  it('lienzo 100 × 100, accesible con nombre «Eventia»', () => {
    expect(svg).toContain('viewBox="0 0 100 100"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Eventia"');
  });

  // Las esquinas del visor (como las de un marco de cámara) son cuatro líneas en forma de "L".
  it('cuatro esquinas en «L» de 12 a 88, grosor 6, puntas redondeadas', () => {
    // Las esquinas son los trazos que usan V o H (líneas vertical y horizontal).
    const esquinas = caminos(svg).filter((d) => /[VH]/.test(d!));
    expect(esquinas).toHaveLength(4);
    // Cada una debe tocar las coordenadas 12 u 88, que son los bordes del marco.
    for (const d of esquinas) expect(d).toMatch(/(^|\D)(12|88)(\D|$)/);
    expect(svg).toMatch(/class="logo-visor__esquinas"[^>]*stroke-width="6"/);
    expect(svg).toContain('stroke-linecap="round"');
  });

  // La letra "e" del centro se dibuja como un arco de círculo.
  it('«e» como arco de radio 20 centrado en (50, 52), grosor 7', () => {
    // Busca el trazo que contiene una "A" (la instrucción de dibujar arcos).
    const arco = caminos(svg).find((d) => d!.includes('A'));
    // Debe empezar en el punto 70,52 (a la derecha del centro) con radio 20.
    expect(arco).toMatch(/^M70 52 A20 20 0 1 0 /);
    expect(svg).toMatch(/class="logo-visor__e"[^>]*stroke-width="7"/);
  });

  // La raya horizontal que cruza la "e", como la línea de un escáner.
  it('barra de lectura horizontal de 30 a 70, grosor 5', () => {
    expect(svg).toMatch(/<line[^>]*x1="30"[^>]*x2="70"[^>]*stroke-width="5"/);
  });

  // Los colores no van escritos en el dibujo: se toman de las clases de estilo,
  // para que cambien junto con el resto del diseño de la app.
  it('sin colores sueltos: usa clases con los tokens de 14', () => {
    // Busca códigos de color tipo #fff o #1a2b3c; no debe haber ninguno.
    expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(renderToStaticMarkup(<LogoVisor version="clara" />)).toContain('logo-visor--clara');
  });

  // Por defecto el logo no lleva fondo; se puede pedir. Y si va junto a un texto
  // que ya dice "Eventia", se marca como decorativo para que el lector no lo repita.
  it('fondo opcional y decorativo cuando hay texto al lado', () => {
    expect(svg).not.toContain('<rect');
    expect(renderToStaticMarkup(<LogoVisor conFondo />)).toContain('class="logo-visor__fondo"');
    const deco = renderToStaticMarkup(<LogoVisor decorativo />);
    expect(deco).toContain('aria-hidden="true"');
    expect(deco).not.toContain('role="img"');
  });

  // El archivo del logo que se usa como ícono de la pestaña del navegador (favicon)
  // debe dibujarse igual que el del componente; así no se desfasan si se cambia uno.
  it('public/logo-visor.svg (favicon) tiene la misma geometría', () => {
    const estatico = readFileSync(new URL('../../public/logo-visor.svg', import.meta.url), 'utf8');
    expect(caminos(estatico)).toEqual(caminos(renderToStaticMarkup(<LogoVisor conFondo />)));
    expect(estatico).toMatch(/<line[^>]*x1="30"[^>]*y1="52"[^>]*x2="70"[^>]*y2="52"/);
  });
});
