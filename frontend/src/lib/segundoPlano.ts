import { registrarError } from './registroErrores';

/**
 * Tarea que no debe bloquear ni romper la pantalla (copia local, purga, sincronización): si falla,
 * no se lanza al usuario pero tampoco se pierde el rastro; queda en el registro de errores (RNF21),
 * que ya limpia datos personales. Reemplaza los `.catch(() => undefined)` que tragaban el fallo.
 */
export function enSegundoPlano(tarea: Promise<unknown>): void {
  void tarea.catch((e) => registrarError(e));
}

/** Igual que `enSegundoPlano`, pero devuelve `undefined` si falla (para leer sin romper el flujo). */
export function intentar<T>(tarea: Promise<T>): Promise<T | undefined> {
  return tarea.catch((e) => {
    void registrarError(e);
    return undefined;
  });
}
