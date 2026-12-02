import { describe, expect, it } from 'vitest';
import {
  aplicarResultado,
  capacidadLocal,
  esperaReintento,
  loteParaEnviar,
  resumenSincronizacion,
  textoMotivo,
  textoResumen,
  validarLocal,
  vencida,
  type ElementoCola,
  type Precarga,
} from './offline';

const AHORA = Date.parse('2026-11-22T18:00:00Z');
const c = (n: number) => String(n).padStart(43, 'A');

const precarga = (o: Partial<Precarga['evento']> = {}): Precarga => ({
  evento_id: 'e1',
  descargado_en: '2026-11-22T17:00:00Z',
  evento: {
    id: 'e1',
    nombre: 'Taller',
    inicia_en: '2026-11-22T17:30:00Z',
    termina_en: '2026-11-22T20:00:00Z',
    expira_en: '2026-11-22T20:00:00Z',
    aforo_maximo: 3,
    requiere_inscripcion: true,
    permite_excepcional: true,
    capacidad_disponible: 1,
    inscritos_confirmados: 2,
    excepcionales: 0,
    ...o,
  },
  filas: [
    { codigo: c(1), perfil_id: 'p1', nombre: 'Ana', correo: 'ana@x.test', inscrito: true, revocada: false, ya_asistio: false },
    { codigo: c(2), perfil_id: 'p2', nombre: 'Beto', correo: 'beto@x.test', inscrito: true, revocada: false, ya_asistio: true },
    { codigo: c(3), perfil_id: 'p3', nombre: 'Caro', correo: 'caro@x.test', inscrito: false, revocada: false, ya_asistio: false },
    { codigo: c(4), perfil_id: 'p4', nombre: 'Dani', correo: 'dani@x.test', inscrito: true, revocada: true, ya_asistio: false },
  ],
});

const el = (o: Partial<ElementoCola>): ElementoCola => ({
  id_cliente: 'x',
  evento_id: 'e1',
  registrado_por: 'staff',
  tipo: 'inscrito',
  metodo: 'qr',
  escaneado_en: '2026-11-22T17:40:00Z',
  estado_local: 'pendiente',
  intentos: 0,
  ...o,
});

describe('validarLocal (06 §Validación local, D56)', () => {
  it('inscrito → OK con nombre', () => {
    expect(validarLocal(precarga(), [], { codigo: c(1) })).toMatchObject({ resultado: 'OK', perfil_nombre: 'Ana', perfil_id: 'p1' });
  });
  it('ya asistió (precarga) o ya está en la cola → YA_REGISTRADO', () => {
    expect(validarLocal(precarga(), [], { codigo: c(2) }).resultado).toBe('YA_REGISTRADO');
    const r = validarLocal(precarga(), [el({ codigo: c(1), perfil_id: 'p1' })], { codigo: c(1) });
    expect(r).toMatchObject({ resultado: 'YA_REGISTRADO', registrado_en: '2026-11-22T17:40:00Z' });
  });
  it('una rechazada en la cola no cuenta como registrada', () => {
    expect(validarLocal(precarga(), [el({ codigo: c(1), estado_local: 'rechazada' })], { codigo: c(1) }).resultado).toBe('OK');
  });
  it('revocada → CREDENCIAL_REVOCADA', () => {
    expect(validarLocal(precarga(), [], { codigo: c(4) }).resultado).toBe('CREDENCIAL_REVOCADA');
  });
  it('en la precarga sin inscripción → amarillo, excepcional si hay capacidad', () => {
    expect(validarLocal(precarga(), [], { codigo: c(3) })).toMatchObject({ resultado: 'SIN_INSCRIPCION', puede_excepcional: true });
    expect(validarLocal(precarga({ permite_excepcional: false }), [], { codigo: c(3) }).puede_excepcional).toBe(false);
  });
  it('D56: fuera de la precarga con inscripción → amarillo provisional', () => {
    expect(validarLocal(precarga(), [], { codigo: c(9) })).toMatchObject({
      resultado: 'SIN_INSCRIPCION',
      provisional: true,
      puede_excepcional: true,
      perfil_nombre: null,
    });
  });
  it('D56: entrada libre → OK provisional; y no dos veces el mismo código', () => {
    const libre = precarga({ requiere_inscripcion: false });
    expect(validarLocal(libre, [], { codigo: c(9) })).toMatchObject({ resultado: 'OK', provisional: true });
    expect(validarLocal(libre, [el({ codigo: c(9) })], { codigo: c(9) }).resultado).toBe('YA_REGISTRADO');
    expect(validarLocal(libre, [], { codigo: c(3) })).toMatchObject({ resultado: 'OK', provisional: false });
  });
  it('registro manual por perfil_id', () => {
    expect(validarLocal(precarga(), [], { perfil_id: 'p1' })).toMatchObject({ resultado: 'OK', perfil_nombre: 'Ana' });
  });
});

describe('capacidadLocal (RN-55 sin conexión)', () => {
  it('capacidad de la precarga menos las excepcionales encoladas después', () => {
    expect(capacidadLocal(precarga(), [])).toBe(1);
    expect(capacidadLocal(precarga(), [el({ tipo: 'excepcional' })])).toBe(0);
    // Antes de la precarga ya estaba contada; rechazada no cuenta
    expect(capacidadLocal(precarga(), [el({ tipo: 'excepcional', escaneado_en: '2026-11-22T16:00:00Z' })])).toBe(1);
    expect(capacidadLocal(precarga(), [el({ tipo: 'excepcional', estado_local: 'rechazada' })])).toBe(1);
    expect(capacidadLocal(precarga({ capacidad_disponible: null }), [el({ tipo: 'excepcional' })])).toBeNull();
  });
  it('sin capacidad, el amarillo no ofrece excepcional', () => {
    expect(validarLocal(precarga(), [el({ tipo: 'excepcional', codigo: c(8) })], { codigo: c(3) }).puede_excepcional).toBe(false);
  });
});

describe('vencida (RNF16): se borra al pasar expira_en', () => {
  it('compara con ahora', () => {
    expect(vencida(precarga(), AHORA)).toBe(false);
    expect(vencida(precarga(), Date.parse('2026-11-22T20:01:00Z'))).toBe(true);
  });
});

describe('loteParaEnviar (06): pendientes del usuario, por hora, máximo 50', () => {
  it('filtra, ordena y respeta el reintento', () => {
    const cola = [
      el({ id_cliente: 'b', escaneado_en: '2026-11-22T17:50:00Z' }),
      el({ id_cliente: 'a', escaneado_en: '2026-11-22T17:45:00Z' }),
      el({ id_cliente: 'otro', registrado_por: 'otra-persona' }),
      el({ id_cliente: 'hecho', estado_local: 'sincronizada' }),
      el({ id_cliente: 'espera', proximo_intento: AHORA + 1000 }),
    ];
    expect(loteParaEnviar(cola, 'staff', AHORA).map((x) => x.id_cliente)).toEqual(['a', 'b']);
    expect(loteParaEnviar(cola, 'staff', AHORA + 5000).map((x) => x.id_cliente)).toEqual(['espera', 'a', 'b']);
    const muchos = Array.from({ length: 60 }, (_, i) => el({ id_cliente: `n${i}` }));
    expect(loteParaEnviar(muchos, 'staff', AHORA)).toHaveLength(50);
  });
  it('lo que quedó «sincronizando» (la app se cerró a mitad) se vuelve a enviar (O6)', () => {
    expect(loteParaEnviar([el({ estado_local: 'sincronizando' })], 'staff', AHORA)).toHaveLength(1);
  });
});

describe('aplicarResultado y resumen (RF12)', () => {
  it('OK y DUPLICADO → sincronizada; CONFLICTO → en revisión; RECHAZADO → rechazada', () => {
    expect(aplicarResultado(el({}), { id_cliente: 'x', resultado: 'OK' }).estado_local).toBe('sincronizada');
    expect(aplicarResultado(el({}), { id_cliente: 'x', resultado: 'DUPLICADO' }).estado_local).toBe('sincronizada');
    expect(aplicarResultado(el({}), { id_cliente: 'x', resultado: 'CONFLICTO', motivo: 'YA_REGISTRADO' })).toMatchObject({
      estado_local: 'en_revision',
      motivo_resultado: 'YA_REGISTRADO',
    });
    expect(aplicarResultado(el({}), { id_cliente: 'x', resultado: 'RECHAZADO', motivo: 'QR_INVALIDO' }).estado_local).toBe('rechazada');
  });
  it('resumen y texto', () => {
    const r = resumenSincronizacion([
      { id_cliente: '1', resultado: 'OK' },
      { id_cliente: '2', resultado: 'DUPLICADO' },
      { id_cliente: '3', resultado: 'CONFLICTO' },
      { id_cliente: '4', resultado: 'RECHAZADO' },
    ]);
    expect(r).toEqual({ sincronizadas: 2, enRevision: 1, rechazadas: 1 });
    expect(textoResumen(r)).toBe('2 sincronizadas, 1 en revisión, 1 rechazada.');
    expect(textoResumen({ sincronizadas: 1, enRevision: 0, rechazadas: 0 })).toBe('1 sincronizada, 0 en revisión, 0 rechazadas.');
  });
});

describe('textoMotivo (P27): por qué quedó en revisión o se rechazó', () => {
  it('textos', () => {
    expect(textoMotivo('YA_REGISTRADO')).toBe('Otro dispositivo lo registró antes');
    expect(textoMotivo('NO_AUTORIZADO')).toBe('Ya no tienes acceso a este evento');
    expect(textoMotivo('RARO')).toBe('RARO');
  });
});

describe('esperaReintento (06): 5 s, 15 s, 45 s, 2 min… hasta 10 min', () => {
  it('crece y se topa', () => {
    expect([1, 2, 3, 4, 5, 9].map(esperaReintento)).toEqual([5_000, 15_000, 45_000, 120_000, 300_000, 600_000]);
  });
});

describe('validarLocal con sesiones diarias (D77)', () => {
  // Sesión 1 ayer, sesión 2 hoy (en AHORA), sesión 3 mañana.
  const SES = [
    { id: 's1', inicia_en: '2026-11-21T15:00:00Z', termina_en: '2026-11-21T19:00:00Z' },
    { id: 's2', inicia_en: '2026-11-22T17:30:00Z', termina_en: '2026-11-22T20:00:00Z' },
    { id: 's3', inicia_en: '2026-11-23T15:00:00Z', termina_en: '2026-11-23T19:00:00Z' },
  ];
  const conSesiones = (asistio: Record<string, string[]> = {}) => {
    const p = precarga({ sesiones: SES });
    p.filas = p.filas.map((f) => ({ ...f, ya_asistio: false, asistio_sesiones: asistio[f.perfil_id] ?? [] }));
    return p;
  };

  it('haber asistido ayer no cuenta como «ya registrado» hoy', () => {
    expect(validarLocal(conSesiones({ p1: ['s1'] }), [], { codigo: c(1) }, AHORA).resultado).toBe('OK');
  });
  it('haber asistido a la sesión de hoy sí', () => {
    expect(validarLocal(conSesiones({ p1: ['s2'] }), [], { codigo: c(1) }, AHORA).resultado).toBe('YA_REGISTRADO');
  });
  it('un escaneo encolado ayer no bloquea el de hoy, pero uno de hoy sí', () => {
    const ayer = el({ codigo: c(1), perfil_id: 'p1', escaneado_en: '2026-11-21T16:00:00Z' });
    const hoy = el({ codigo: c(1), perfil_id: 'p1', escaneado_en: '2026-11-22T17:45:00Z' });
    expect(validarLocal(conSesiones(), [ayer], { codigo: c(1) }, AHORA).resultado).toBe('OK');
    expect(validarLocal(conSesiones(), [hoy], { codigo: c(1) }, AHORA).resultado).toBe('YA_REGISTRADO');
  });
  it('entre sesiones no hay acceso (el servidor lo confirma al sincronizar)', () => {
    expect(validarLocal(conSesiones(), [], { codigo: c(1) }, Date.parse('2026-11-22T03:00:00Z')).resultado).toBe('EVENTO_NO_ACTIVO');
  });
  it('sin sesiones sigue como antes', () => {
    expect(validarLocal(precarga(), [], { codigo: c(2) }, AHORA).resultado).toBe('YA_REGISTRADO');
  });
});
