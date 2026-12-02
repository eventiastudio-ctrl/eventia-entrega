// Tipos compartidos por el escáner (P24) y sus subpantallas.
import type { Presentacion, RespuestaEscaneo } from '../../../lib/acceso';

export type Persona = { codigo?: string; perfil_id?: string; metodo: 'qr' | 'manual' };
export type Intento = Persona & { tipo: 'inscrito' | 'excepcional'; motivo?: string; idCliente: string };
export type Mostrado = { p: Presentacion; respuesta?: RespuestaEscaneo; intento: Intento; local?: boolean };
/** Lo que necesita el formulario de entrada excepcional: viene de un resultado (QR o manual) o de la búsqueda por nombre. */
export type ParaExcepcional = Omit<Mostrado, 'p'> & { persona?: { nombre: string; correo: string } };
