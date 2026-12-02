// Logo «Visor» (docs/14 §Logo, D33).
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LogoVisor } from './LogoVisor';

const caminos = (svg: string) => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);

describe('LogoVisor', () => {
  const svg = renderToStaticMarkup(<LogoVisor />);

  it('lienzo 100 × 100, accesible con nombre «Eventia»', () => {
    expect(svg).toContain('viewBox="0 0 100 100"');
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Eventia"');
  });

  it('cuatro esquinas en «L» de 12 a 88, grosor 6, puntas redondeadas', () => {
    const esquinas = caminos(svg).filter((d) => /[VH]/.test(d!));
    expect(esquinas).toHaveLength(4);
    for (const d of esquinas) expect(d).toMatch(/(^|\D)(12|88)(\D|$)/);
    expect(svg).toMatch(/class="logo-visor__esquinas"[^>]*stroke-width="6"/);
    expect(svg).toContain('stroke-linecap="round"');
  });

  it('«e» como arco de radio 20 centrado en (50, 52), grosor 7', () => {
    const arco = caminos(svg).find((d) => d!.includes('A'));
    expect(arco).toMatch(/^M70 52 A20 20 0 1 0 /);
    expect(svg).toMatch(/class="logo-visor__e"[^>]*stroke-width="7"/);
  });

  it('barra de lectura horizontal de 30 a 70, grosor 5', () => {
    expect(svg).toMatch(/<line[^>]*x1="30"[^>]*x2="70"[^>]*stroke-width="5"/);
  });

  it('sin colores sueltos: usa clases con los tokens de 14', () => {
    expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(renderToStaticMarkup(<LogoVisor version="clara" />)).toContain('logo-visor--clara');
  });

  it('fondo opcional y decorativo cuando hay texto al lado', () => {
    expect(svg).not.toContain('<rect');
    expect(renderToStaticMarkup(<LogoVisor conFondo />)).toContain('class="logo-visor__fondo"');
    const deco = renderToStaticMarkup(<LogoVisor decorativo />);
    expect(deco).toContain('aria-hidden="true"');
    expect(deco).not.toContain('role="img"');
  });

  it('public/logo-visor.svg (favicon) tiene la misma geometría', () => {
    const estatico = readFileSync(new URL('../../public/logo-visor.svg', import.meta.url), 'utf8');
    expect(caminos(estatico)).toEqual(caminos(renderToStaticMarkup(<LogoVisor conFondo />)));
    expect(estatico).toMatch(/<line[^>]*x1="30"[^>]*y1="52"[^>]*x2="70"[^>]*y2="52"/);
  });
});
