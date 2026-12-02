import { describe, expect, it } from 'vitest';
import { AVATAR_LADO_MAX, AVATAR_MAX_BYTES, dimensionesAjustadas, iniciales, rutaAvatar, validarImagen } from './avatar';

describe('avatar (RF20, 11 §8)', () => {
  it('ruta fija por usuario: {perfil_id}/avatar.jpg', () => {
    expect(rutaAvatar('abc')).toBe('abc/avatar.jpg');
  });

  it('acepta JPG, PNG y WebP hasta el límite del bucket', () => {
    expect(validarImagen({ type: 'image/png', size: 1000 })).toBeNull();
    expect(validarImagen({ type: 'image/gif', size: 1000 })).toMatch(/JPG, PNG o WebP/);
    expect(validarImagen({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 })).toMatch(/10 MB/);
  });

  it(`reduce a ${AVATAR_LADO_MAX} px por el lado mayor sin agrandar`, () => {
    expect(dimensionesAjustadas(2000, 1000)).toEqual({ ancho: AVATAR_LADO_MAX, alto: AVATAR_LADO_MAX / 2 });
    expect(dimensionesAjustadas(300, 600)).toEqual({ ancho: 256, alto: 512 });
    expect(dimensionesAjustadas(200, 100)).toEqual({ ancho: 200, alto: 100 });
  });

  it('el archivo subido cabe en el bucket', () => {
    expect(AVATAR_MAX_BYTES).toBe(1024 * 1024);
  });

  it('iniciales para la foto por defecto', () => {
    expect(iniciales('Ana María López')).toBe('AL');
    expect(iniciales('pablo')).toBe('P');
    expect(iniciales('  ')).toBe('?');
  });
});
