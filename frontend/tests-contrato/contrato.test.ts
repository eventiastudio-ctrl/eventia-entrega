// Pruebas de contrato: comparan el frontend con los documentos y el backend del repo completo
// (docs/, backend/). Necesitan el repo completo, por eso NO viajan al repo de despliegue
// (scripts/publicar-frontend.sh excluye esta carpeta).  Ejecutar: npm run test:contrato
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codigoDeError } from '../src/lib/errores';
import { RUTAS } from '../src/routes/rutas';
import { ESTADOS_SOLICITUD, TIPOS_EVENTO, TIPOS_ORGANIZACION } from '../src/lib/solicitud';

const leer = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const doc05 = leer('docs/05-contratos-rpc.md');

describe('sincronía con docs/05-contratos-rpc.md', () => {
  it('todo código de la tabla de 05 tiene texto en MENSAJES_ERROR', () => {
    const seccion = doc05.split('## Códigos de error')[1]?.split('\n## ')[0] ?? '';
    const codigos = seccion
      .split('\n')
      .filter((l) => l.startsWith('| `'))
      .flatMap((fila) => {
        const tokens = [...(fila.split('|')[1] ?? '').matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]!);
        const prefijo = tokens[0]!.split('_')[0];
        // `INVITACION_NO_EXISTE` / `_REVOCADA` → INVITACION_REVOCADA
        return tokens.map((t) => (t.startsWith('_') ? prefijo + t : t));
      });
    expect(codigos.length).toBeGreaterThan(20);
    expect(codigos.filter((c) => codigoDeError(c) === null)).toEqual([]);
  });

  it('toda ruta de la tabla de 05 existe en RUTAS', () => {
    const seccion = doc05.split('## Rutas de la PWA')[1] ?? '';
    const enDoc = seccion
      .split('\n')
      .filter((l) => l.startsWith('| `'))
      .flatMap((fila) => [...(fila.split('|')[1] ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]!.trim()));
    expect(enDoc.length).toBeGreaterThan(30);
    const paths = new Set(RUTAS.map((r) => r.path));
    expect(enDoc.filter((p) => !paths.has(p))).toEqual([]);
  });
});

describe('catálogos en sincronía con los CHECK de la BD', () => {
  const sql = leer('backend/supabase/migrations/20261119000002_esquema.sql');
  const valores = (ck: string) =>
    [...sql.match(new RegExp(`${ck} check \\(\\w+ in \\(([^)]*)\\)`))![1]!.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  it('tipo_evento', () => expect(Object.keys(TIPOS_EVENTO)).toEqual(valores('solicitudes_tipo_ck')));
  it('tipo de organización', () => expect(Object.keys(TIPOS_ORGANIZACION)).toEqual(valores('organizaciones_tipo_ck')));
  it('estados de solicitud', () => expect(Object.keys(ESTADOS_SOLICITUD)).toEqual(['pendiente', 'aprobada', 'rechazada']));
});

describe('tokens de docs/14-identidad-visual.md en src/styles.css', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const bloqueRoot = css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
  const tokens = [...leer('docs/14-identidad-visual.md').matchAll(/^\| `(--[a-z0-9-]+)` \| `([^`]+)` \|/gm)].map((m) => ({
    nombre: m[1]!,
    valor: m[2]!,
  }));
  it('lee los tokens de las tablas de 14', () => expect(tokens.length).toBeGreaterThanOrEqual(13));
  it.each(tokens)('$nombre = $valor', ({ nombre, valor }) => {
    const v = bloqueRoot.match(new RegExp(`${nombre}\\s*:\\s*([^;]+);`))?.[1]?.trim();
    expect(v?.toLowerCase()).toBe(valor.toLowerCase());
  });
});

describe('código compartido con el backend', () => {
  it('la copia del frontend es idéntica al original (npm run compartido)', () => {
    const original = leer('backend/supabase/functions/_shared/composicion.ts');
    const copia = readFileSync(new URL('../src/lib/compartido/composicion.ts', import.meta.url), 'utf8');
    expect(copia.endsWith(original)).toBe(true);
  });
});
