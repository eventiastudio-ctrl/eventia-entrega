import { describe, expect, it } from 'vitest';
import { configuracionPredeterminada } from './compartido/composicion';
import {
  MAX_BYTES_PLANTILLA,
  extensionImagen,
  moverConTeclado,
  orientacionDeImagen,
  posicionDesdePuntero,
  rutaPlantilla,
  tamanoEnPantalla,
  validarImagenPlantilla,
} from './plantillas';

describe('validarImagenPlantilla (D60)', () => {
  it('acepta PNG y JPG de hasta 5 MB', () => {
    expect(validarImagenPlantilla({ type: 'image/png', size: 1000 })).toBeNull();
    expect(validarImagenPlantilla({ type: 'image/jpeg', size: MAX_BYTES_PLANTILLA })).toBeNull();
  });
  it('rechaza otros formatos y archivos grandes', () => {
    expect(validarImagenPlantilla({ type: 'application/pdf', size: 10 })).toMatch(/PNG o JPG/);
    expect(validarImagenPlantilla({ type: 'image/webp', size: 10 })).toMatch(/PNG o JPG/);
    expect(validarImagenPlantilla({ type: 'image/png', size: MAX_BYTES_PLANTILLA + 1 })).toMatch(/5 MB/);
  });
});

describe('rutas y formatos', () => {
  it('extensión por tipo MIME y ruta {evento}/{plantilla}.{ext} (RN-60a)', () => {
    expect(extensionImagen('image/png')).toBe('png');
    expect(extensionImagen('image/jpeg')).toBe('jpg');
    expect(rutaPlantilla('e', 'p', 'jpg')).toBe('e/p.jpg');
  });
  it('orientación por la proporción de la imagen', () => {
    expect(orientacionDeImagen(1100, 850)).toBe('horizontal');
    expect(orientacionDeImagen(850, 1100)).toBe('vertical');
    expect(orientacionDeImagen(500, 500)).toBe('vertical');
  });
});

describe('editor (P19)', () => {
  const caja = { left: 100, top: 50, width: 400, height: 300 };
  it('posicionDesdePuntero: relativa a la vista previa y dentro de 0–1', () => {
    expect(posicionDesdePuntero(300, 200, caja)).toEqual({ x: 0.5, y: 0.5 });
    expect(posicionDesdePuntero(0, 999, caja)).toEqual({ x: 0, y: 1 });
    expect(posicionDesdePuntero(101, 51, caja)).toEqual({ x: 0.003, y: 0.003 });
  });

  it('moverConTeclado: flechas de 1 % (5 % con Mayús), sin salir de la página', () => {
    const c = configuracionPredeterminada('constancia').campos.nombre;
    expect(moverConTeclado(c, 'ArrowRight', false)).toMatchObject({ x: 0.51, y: c.y });
    expect(moverConTeclado(c, 'ArrowUp', true)).toMatchObject({ x: c.x, y: 0.37 });
    expect(moverConTeclado({ ...c, x: 0 }, 'ArrowLeft', false)?.x).toBe(0);
    expect(moverConTeclado(c, 'Enter', false)).toBeNull();
  });

  it('tamanoEnPantalla: los puntos del PDF a píxeles de la vista previa', () => {
    // Constancia horizontal: 792 pt de ancho; a 396 px de ancho, 32 pt → 16 px
    expect(tamanoEnPantalla(32, 396, 'constancia', 'horizontal')).toBe(16);
  });
});
