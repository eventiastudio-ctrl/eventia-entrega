// Tokens de diseño (D71) en src/styles.css. La sincronía con docs/14 está en tests-contrato/.
// Regla de 14: «Ningún componente usa colores sueltos». RNF10: contraste mínimo AA.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const raiz = new URL('..', import.meta.url).pathname;
const css = readFileSync(join(raiz, 'src/styles.css'), 'utf8');

/** Bloque `:root { … }` principal (el primero). */
const bloqueRoot = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';

function valorToken(nombre: string): string | undefined {
  const m = bloqueRoot.match(new RegExp(`${nombre}\\s*:\\s*([^;]+);`));
  return m?.[1]?.trim();
}

function luminancia(hex: string): number {
  const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = canales.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro! + 0.05) / (oscuro! + 0.05);
}

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

describe('tokens de src/styles.css', () => {
  it('no hay colores sueltos fuera de :root', () => {
    const resto = css.replace(/:root\s*\{[^}]*\}/, '');
    expect(resto.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull();
  });

  it('ningún componente usa colores sueltos', () => {
    const conColor = archivos(join(raiz, 'src'))
      .filter((f) => /\.tsx$/.test(f))
      .filter((f) => /#[0-9a-f]{3,8}\b|rgba?\(/i.test(readFileSync(f, 'utf8')));
    expect(conColor).toEqual([]);
  });

  it('el theme-color del manifiesto HTML es el fondo', () => {
    const html = readFileSync(join(raiz, 'index.html'), 'utf8');
    expect(html).toContain(`name="theme-color" content="${valorToken('--color-fondo')}"`);
  });
});

describe('contraste AA (RNF10)', () => {
  const fondo = () => valorToken('--color-fondo')!;
  const opaca = () => valorToken('--vidrio-tarjeta-opaca')!;

  it.each(['--color-texto', '--color-texto-fuerte', '--color-etiqueta', '--color-enlace'])(
    '%s ≥ 4.5:1 sobre el fondo y sobre la tarjeta opaca',
    (token) => {
      expect(contraste(valorToken(token)!, fondo())).toBeGreaterThanOrEqual(4.5);
      expect(contraste(valorToken(token)!, opaca())).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(['--estado-exito', '--estado-aviso', '--estado-error', '--estado-neutro'])(
    'P25: texto --color-fondo sobre %s ≥ 4.5:1',
    (token) => {
      expect(contraste(fondo(), valorToken(token)!)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(['--color-acento-1', '--color-acento-2'])('texto del botón sobre %s ≥ 4.5:1', (token) => {
    expect(contraste(fondo(), valorToken(token)!)).toBeGreaterThanOrEqual(4.5);
  });
});

// D71: las paletas del estilo Ticket viven en src/estilos/paletas.css, cada una en su bloque
// `:root[data-paleta="id"]`, y cumplen el mismo AA que Jacaranda (la de :root). La
// estructura (src/estilos/ticket.css) no trae colores.
const paletasCss = readFileSync(join(raiz, 'src/estilos/paletas.css'), 'utf8');
const ticketCss = readFileSync(join(raiz, 'src/estilos/ticket.css'), 'utf8');
const bloques = [...paletasCss.matchAll(/:root\[data-paleta="([a-z]+)"\]\s*\{([^}]*)\}/g)].map((m) => ({ nombre: m[1]!, bloque: m[2]! }));
const PALETAS_CSS = [{ nombre: 'jacaranda', bloque: bloqueRoot }, ...bloques];

describe('estructura del estilo Ticket', () => {
  it('paletas.css trae las diez paletas además de Jacaranda', () => expect(bloques.map((b) => b.nombre)).toHaveLength(10));
  it('no hay colores sueltos fuera de los bloques de paleta', () => {
    const resto = paletasCss.replace(/:root\[data-paleta="[a-z]+"\]\s*\{[^}]*\}/g, '');
    expect(resto.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull();
  });
  it('ticket.css no trae colores', () => expect(ticketCss.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull());
  it('cada paleta tiene su muestra en :root y su clase en el selector', () => {
    for (const { nombre } of PALETAS_CSS) {
      expect(valorToken(`--muestra-${nombre}-a`), nombre).toMatch(/^#/);
      expect(css).toContain(`.muestra-paleta--${nombre} {`);
    }
  });
});

describe.each(PALETAS_CSS)('paleta $nombre', ({ bloque }) => {
  const tok = (n: string) => bloque.match(new RegExp(`${n}\\s*:\\s*(#[0-9a-f]{6})\\s*;`, 'i'))?.[1];
  const superficies = ['--color-fondo', '--vidrio-tarjeta-opaca', '--color-riel', '--vidrio-campo-relleno'];

  it('define todos sus colores', () => {
    for (const t of [...superficies, '--color-texto', '--color-texto-fuerte', '--color-etiqueta', '--color-enlace', '--color-acento-1', '--color-acento-2', '--color-texto-boton', '--vidrio-tarjeta-borde', '--vidrio-campo-borde'])
      expect(tok(t), t).toMatch(/^#/);
    for (const n of [1, 2, 3, 4])
      for (const t of [`--boleto-${n}`, `--boleto-${n}-tinta`, `--boleto-${n}-serie`, `--talon-${n}`, `--talon-${n}-tinta`]) expect(tok(t), t).toMatch(/^#/);
  });
  it.each(['--color-texto', '--color-texto-fuerte', '--color-etiqueta', '--color-enlace'])('%s ≥ 4.5:1 sobre fondo, tarjeta, riel y campo', (t) => {
    for (const s of superficies) expect(contraste(tok(t)!, tok(s)!), s).toBeGreaterThanOrEqual(4.5);
  });
  it.each(['--estado-exito', '--estado-aviso', '--estado-error', '--estado-neutro'])('%s: legible como texto y con texto encima (P25)', (t) => {
    expect(contraste(tok('--color-fondo')!, tok(t)!)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(tok(t)!, tok('--vidrio-tarjeta-opaca')!)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(['--color-acento-1', '--color-acento-2'])('texto del botón sobre %s ≥ 4.5:1', (t) => {
    expect(contraste(tok('--color-texto-boton')!, tok(t)!)).toBeGreaterThanOrEqual(4.5);
  });
  it('bordes de campos y tarjetas ≥ 3:1 (componentes, RNF10)', () => {
    expect(contraste(tok('--vidrio-campo-borde')!, tok('--vidrio-campo-relleno')!)).toBeGreaterThanOrEqual(3);
    expect(contraste(tok('--vidrio-tarjeta-borde')!, tok('--vidrio-tarjeta-opaca')!)).toBeGreaterThanOrEqual(3);
  });
  it.each([1, 2, 3, 4])('boleto %i: tinta, serie y talón ≥ 4.5:1', (n) => {
    expect(contraste(tok(`--boleto-${n}-tinta`)!, tok(`--boleto-${n}`)!)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(tok(`--boleto-${n}-serie`)!, tok(`--boleto-${n}`)!)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(tok(`--talon-${n}-tinta`)!, tok(`--talon-${n}`)!)).toBeGreaterThanOrEqual(4.5);
  });
});
