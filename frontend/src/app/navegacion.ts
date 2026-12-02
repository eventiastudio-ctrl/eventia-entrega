// Barra de pestañas (D43, D44 del 2026-11-21). Base del wireframe para participantes:
// Eventos · Inscrip. · Calendario · Gafete · Perfil. Un miembro de algún evento ve
// «Organizar» en lugar de «Calendario» (que pasa a Perfil); el ADM agrega «Admin».
// Las pantallas sin pestaña propia (solicitudes, notificaciones, constancias) viven en Perfil.

export type Pestana = { etiqueta: string; a: string; prefijos: string[] };

const EVENTOS: Pestana = { etiqueta: 'Eventos', a: '/', prefijos: ['/eventos', '/actividades'] };
const INSCRIP: Pestana = { etiqueta: 'Inscrip.', a: '/mis-inscripciones', prefijos: ['/mis-inscripciones'] };
const CALENDARIO: Pestana = { etiqueta: 'Calendario', a: '/calendario', prefijos: ['/calendario'] };
const ORGANIZAR: Pestana = {
  etiqueta: 'Organizar',
  a: '/organizar',
  prefijos: ['/organizar', '/mis-actividades', '/acceso'],
};
const GAFETE: Pestana = { etiqueta: 'Gafete', a: '/gafete', prefijos: ['/gafete'] };
const ADMIN: Pestana = { etiqueta: 'Admin', a: '/admin/solicitudes', prefijos: ['/admin'] };
const PERFIL: Pestana = {
  etiqueta: 'Perfil',
  a: '/perfil',
  prefijos: ['/perfil', '/mis-solicitudes', '/solicitar-evento', '/notificaciones', '/constancias', '/calendario'],
};

export function pestanas({ esAdmin, esMiembro }: { esAdmin: boolean; esMiembro: boolean }): Pestana[] {
  return [EVENTOS, INSCRIP, esMiembro ? ORGANIZAR : CALENDARIO, GAFETE, ...(esAdmin ? [ADMIN] : []), PERFIL];
}

const coincide = (ruta: string, prefijo: string) => ruta === prefijo || ruta.startsWith(`${prefijo}/`);

/** Pestaña resaltada para la ruta actual. Gana la propia antes que Perfil (p. ej. /calendario). */
export function pestanaActiva(lista: Pestana[], ruta: string): Pestana | undefined {
  if (ruta === '/') return lista.find((p) => p.a === '/');
  return (
    lista.find((p) => p !== PERFIL && p.prefijos.some((x) => coincide(ruta, x))) ??
    lista.find((p) => p.prefijos.some((x) => coincide(ruta, x)))
  );
}
