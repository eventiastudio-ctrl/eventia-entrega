import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  anchoDisponible,
  componerPdf,
  configuracionPredeterminada,
  fechaLarga,
  formatoDeRuta,
  normalizarConfiguracion,
  QR_MAX,
  rutaConstancia,
  tamanoPagina,
  tamanoQueCabe,
  textoConcepto,
  textoEvento,
  textoSeguro,
  tramosQr,
  TEXTO_MIN,
} from './compartido/composicion';

// PNG de 1 × 1 px
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

describe('tamanoPagina', () => {
  it('constancia carta y gafete de 4 × 6 in', () => {
    expect(tamanoPagina('constancia', 'horizontal')).toEqual([792, 612]);
    expect(tamanoPagina('constancia', 'vertical')).toEqual([612, 792]);
    expect(tamanoPagina('gafete', 'vertical')).toEqual([288, 432]);
  });
});

describe('normalizarConfiguracion (RN-60a)', () => {
  it('sin datos da el diseño predeterminado', () => {
    expect(normalizarConfiguracion(null, 'constancia')).toEqual(configuracionPredeterminada('constancia'));
    expect(normalizarConfiguracion({}, 'gafete').orientacion).toBe('vertical');
  });

  it('limita posiciones y tamaños y descarta colores inválidos', () => {
    const c = normalizarConfiguracion(
      { orientacion: 'vertical', campos: { nombre: { x: 2, y: -1, tam: 500, color: 'rojo' }, qr: { tam: 3 } } },
      'constancia',
    );
    expect(c.orientacion).toBe('vertical');
    expect(c.campos.nombre.x).toBe(1);
    expect(c.campos.nombre.y).toBe(0);
    expect(c.campos.nombre.tam).toBe(72);
    expect(c.campos.nombre.color).toBe(configuracionPredeterminada('constancia', 'vertical').campos.nombre.color);
    expect(c.campos.qr.tam).toBe(QR_MAX);
  });

  it('conserva lo válido', () => {
    const c = normalizarConfiguracion(
      { campos: { evento: { x: 0.2, y: 0.3, tam: 20, color: '#AABBCC', alineacion: 'izquierda', negrita: false, visible: false } } },
      'constancia',
    );
    expect(c.campos.evento).toEqual({
      x: 0.2, y: 0.3, tam: 20, color: '#aabbcc', alineacion: 'izquierda', negrita: false, visible: false,
    });
  });

  it('el gafete no muestra concepto ni folio aunque lo pidan', () => {
    const c = normalizarConfiguracion({ campos: { folio: { visible: true }, concepto: { visible: true } } }, 'gafete');
    expect(c.campos.folio.visible).toBe(false);
    expect(c.campos.concepto.visible).toBe(false);
  });
});

describe('textoSeguro (D63)', () => {
  it('conserva acentos del español y signos comunes', () => {
    expect(textoSeguro('José Ñúñez — «Taller» ¿sí? €')).toBe('José Ñúñez — «Taller» ¿sí? €');
  });
  it('quita el acento a lo que Helvetica no tiene y cambia lo imposible por ?', () => {
    expect(textoSeguro('Łukasz Āna')).toBe('?ukasz Ana');
    expect(textoSeguro('Ana 🎉')).toBe('Ana ?');
  });
  it('junta líneas y espacios', () => {
    expect(textoSeguro('  Semana\n\tCultural  ')).toBe('Semana Cultural');
  });
});

describe('ajuste del texto', () => {
  const c = configuracionPredeterminada('constancia').campos.nombre;
  it('anchoDisponible depende del anclaje', () => {
    expect(anchoDisponible({ ...c, x: 0.5, alineacion: 'centro' }, 1000)).toBeCloseTo(960);
    expect(anchoDisponible({ ...c, x: 0.1, alineacion: 'izquierda' }, 1000)).toBeCloseTo(860);
    expect(anchoDisponible({ ...c, x: 0.9, alineacion: 'derecha' }, 1000)).toBeCloseTo(860);
  });
  it('reduce la letra hasta que cabe, sin bajar del mínimo', () => {
    expect(tamanoQueCabe((t) => t * 10, 30, 200)).toBe(20);
    expect(tamanoQueCabe((t) => t * 10, 30, 1)).toBe(TEXTO_MIN);
    expect(tamanoQueCabe((t) => t * 10, 12, 500)).toBe(12);
  });
});

describe('tramosQr', () => {
  it('agrupa módulos oscuros por fila dentro del lado del QR', () => {
    const { lado, tramos } = tramosQr('EVT-2026-ABCDEF');
    expect(lado).toBeGreaterThanOrEqual(21);
    expect(tramos.length).toBeGreaterThan(0);
    for (const [col, fila, largo] of tramos) {
      expect(col + largo).toBeLessThanOrEqual(lado);
      expect(fila).toBeLessThan(lado);
    }
    // El patrón de posición de arriba a la izquierda empieza con 7 módulos oscuros
    expect(tramos[0]).toEqual([0, 0, 7]);
  });
});

describe('componerPdf', () => {
  const datos = {
    nombre: 'Lucía Pérez',
    evento: 'Semana Cultural',
    fecha: '23 de noviembre de 2026',
    concepto: 'por su participación en',
    folio: 'EVT-2026-ABCDEF',
    qr: 'http://localhost:5173/verificar/EVT-2026-ABCDEF',
  };

  it('diseño de Eventia: un PDF de una página carta horizontal', async () => {
    const bytes = await componerPdf({ tipo: 'constancia', configuracion: configuracionPredeterminada('constancia'), datos });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect([width, height]).toEqual([792, 612]);
    expect(doc.getTitle()).toBe('Constancia');
  });

  it('con plantilla PNG y gafete vertical', async () => {
    const bytes = await componerPdf({
      tipo: 'gafete',
      configuracion: configuracionPredeterminada('gafete'),
      fondo: { bytes: PNG, formato: 'png' },
      datos: { nombre: 'Ana', evento: 'Feria', fecha: '24 nov 2026', qr: 'codigo-de-credencial' },
    });
    const { width, height } = (await PDFDocument.load(bytes)).getPage(0).getSize();
    expect([width, height]).toEqual([288, 432]);
  });

  it('un nombre fuera de Helvetica no rompe el PDF', async () => {
    await expect(
      componerPdf({
        tipo: 'constancia',
        configuracion: configuracionPredeterminada('constancia'),
        datos: { ...datos, nombre: 'Zoë Łaska 李' },
      }),
    ).resolves.toBeInstanceOf(Uint8Array);
  });
});

describe('formatoDeRuta', () => {
  it('reconoce png y jpg', () => {
    expect(formatoDeRuta('a/b.png')).toBe('png');
    expect(formatoDeRuta('a/b.JPG')).toBe('jpg');
    expect(formatoDeRuta('a/b.gif')).toBeNull();
  });
});

describe('textos del documento', () => {
  it('fecha larga en Mérida', () => {
    // 2026-11-24 03:00 UTC es todavía el 23 en Mérida (UTC-6)
    expect(fechaLarga('2026-11-24T03:00:00Z')).toBe('23 de noviembre de 2026');
  });
  it('concepto, evento y ruta', () => {
    expect(textoConcepto('participante')).toBe('por su participación en');
    expect(textoConcepto('responsable')).toBe('por su labor como responsable de');
    expect(textoEvento('Taller A', 'Semana R')).toBe('Taller A · Semana R');
    expect(textoEvento('Charla', null)).toBe('Charla');
    expect(rutaConstancia('e1', 'EVT-2026-ABCDEF')).toBe('e1/EVT-2026-ABCDEF.pdf');
  });
});
