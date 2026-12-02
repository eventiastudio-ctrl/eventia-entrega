# 02 · Complejidad ciclomática de las funciones principales

**Método.** V(G) = E − N + 2 sobre el grafo de flujo de control de cada función (grafo conectado, un solo punto de entrada). Para código estructurado equivale a **V(G) = P + 1**, con P = número de nodos de decisión simples. Convención: cada `if`, cada operador `&&`, `||`, `??` y cada `?:` cuenta como un predicado; los `return` y `raise exception` son nodos terminales que van al nodo de salida. Las cifras se calcularon a mano sobre el código de la versión entregada (rama `hallazgos-pruebas`) y se contrastaron con el grafo; el número de caminos independientes es V(G) y cada uno tiene un caso de prueba en `03-casos-de-prueba.md`.

| Operación | Función evaluada (código real) | Archivo | P | **V(G)** |
|---|---|---|---|---|
| Alta (inscripción), cliente | `accionInscripcion` | `src/lib/inscripcion.ts:36` | 12 | **13** |
| Alta (inscripción), servidor | `inscribirse` | `supabase/migrations/20261129000024_hallazgos_pruebas.sql:12` | 19 | **20** |
| Baja (cancelación), cliente | `puedeCancelar` | `src/lib/inscripcion.ts:96` | 2 | **3** |
| Baja (cancelación), servidor | `cancelar_inscripcion` | `supabase/migrations/20261122000015_inscripciones.sql:130` | 4 | **5** |
| Búsqueda | `filtrarCatalogo` (con sus filtros en línea) | `src/lib/catalogo.ts:32` | 10 | **11** |

Lectura: V(G) ≤ 10 se considera sencillo; 11–20, moderado. `inscribirse` es la más compleja porque concentra las reglas RN-31…33 y D53/D75 en una sola transacción; se mantiene así a propósito (la base valida con bloqueo, RN-35), y su complejidad queda cubierta por pruebas pgTAP (`012_inscripciones`, `021_hallazgos`, `022_sesiones`).

---

## 1. `accionInscripcion` — V(G) = 13 (cliente, qué botón ofrecer)

Predicados: P1 `es_agrupador` · P2 `!requiere_inscripcion` · P3 `miEstado==='confirmada'` · P4 `inicia_en > ahora` (ternario) · P5 `estado!=='publicado'` · P6 `termina_en <= ahora` (`||`) · P7 `inicia_en <= ahora` · P8 `!sesion` · P9 `cuposLibres(actividad)===0` · P10 `p` (hay padre) · P11 `!p.yoCuento` (`&&`) · P12 `cuposLibres(padre)===0` (`&&`).

```mermaid
flowchart TD
  I([inicio]) --> P1{P1 agrupador?}
  P1 -- sí --> R1[ninguna]
  P1 -- no --> P2{P2 sin inscripción?}
  P2 -- sí --> R2[libre]
  P2 -- no --> P3{P3 ya confirmada?}
  P3 -- sí --> P4{P4 empieza después?}
  P4 -- sí --> R3[cancelar]
  P4 -- no --> R4[inscrito]
  P3 -- no --> P5{P5 no publicado?}
  P5 -- sí --> R5[cerrada]
  P5 -- no --> P6{P6 ya terminó?}
  P6 -- sí --> R5
  P6 -- no --> P7{P7 ya empezó?}
  P7 -- sí --> R6[en-curso]
  P7 -- no --> P8{P8 sin sesión?}
  P8 -- sí --> R7[iniciar-sesion]
  P8 -- no --> P9{P9 sin cupo?}
  P9 -- sí --> R8[sin-cupo]
  P9 -- no --> P10{P10 hay padre?}
  P10 -- no --> R9[inscribirme]
  P10 -- sí --> P11{P11 yo no cuento?}
  P11 -- no --> R9
  P11 -- sí --> P12{P12 padre sin cupo?}
  P12 -- sí --> R10[evento-lleno]
  P12 -- no --> R9
  R1 & R2 & R3 & R4 & R5 & R6 & R7 & R8 & R9 & R10 --> F([fin])
```

**Cálculo.** N = 1 (inicio) + 12 (decisiones) + 10 (retornos distintos) + 1 (fin) = **24**. E = 1 (inicio→P1) + 2·12 (salidas de decisiones) + 10 (retornos→fin) = **35**. V(G) = 35 − 24 + 2 = **13** = P + 1 ✔.

**Caminos independientes (13).** C1 agrupador → `ninguna` · C2 entrada libre → `libre` · C3 confirmada y futura → `cancelar` · C4 confirmada y ya empezó → `inscrito` · C5 no publicado → `cerrada` · C6 publicado y terminado → `cerrada` · C7 ya empezó → `en-curso` · C8 sin sesión → `iniciar-sesion` · C9 sin cupo → `sin-cupo` · C10 sin padre y con cupo → `inscribirme` · C11 con padre y yo ya cuento → `inscribirme` · C12 con padre lleno y no cuento → `evento-lleno` · C13 con padre con cupo → `inscribirme`.

## 2. `inscribirse` (RPC) — V(G) = 20 (servidor)

Predicados: P1 evento no existe · P2 tiene padre · P3 suspendido · P4 no publicado · P5 ya empezó · P6 es agrupador · P7 no requiere inscripción · P8 hay raíz · P9 raíz no publicada · P10 hay inscripción previa · P11 previa confirmada · P12 traslape de horario (D53) · P13 actividad con aforo · P14 actividad llena · P15 raíz con aforo · P16 no cuenta ya en el raíz · P17 raíz llena · P18 reactivar inscripción previa (D7) · P19 `case` de cupos restantes.

Salidas: `SIN_PERMISO`, `EVENTO_SUSPENDIDO`, `INSCRIPCION_CERRADA` (P4–P9), `YA_INSCRITO`, `HORARIO_TRASLAPADO`, `ACTIVIDAD_LLENA`, `EVENTO_LLENO`, éxito nuevo, éxito reactivando. **N = 1 + 19 + 9 + 1 = 30**, **E = 1 + 38 + 9 = 48** → V(G) = 48 − 30 + 2 = **20** ✔ (P + 1).

Caminos principales: éxito (inscripción nueva) · éxito (reactiva una cancelada, D7) · evento inexistente · suspendido · cerrado por estado · cerrado por ya empezado (D75) · agrupador · sin inscripción · raíz no publicada · duplicado · traslape · actividad llena · evento general lleno · aforo nulo (sin límite) · cupos restantes con y sin aforo; el resto son las combinaciones de los operadores `or`/`and` de P4–P9 y P15–P17.

## 3. `puedeCancelar` — V(G) = 3 (cliente)

`return estado==='confirmada' && evento.estado!=='cancelado' && inicia_en > ahora` → dos operadores `&&` (P = 2). Grafo: nodos inicio, a, b, c, retorno, fin (N = 6); aristas inicio→a, a→b, a→ret, b→c, b→ret, c→ret, ret→fin (E = 7). V(G) = 7 − 6 + 2 = **3** ✔. Caminos: no confirmada · evento cancelado · ya empezó (los tres devuelven `false`) · y el camino que devuelve `true` es el mismo recorrido completo; se prueban los cuatro resultados para cubrir cada operando.

## 4. `cancelar_inscripcion` (RPC) — V(G) = 5 (servidor)

Predicados: P1 no hay inscripción · P2 ya cancelada · P3 ya asistió (la consulta `exists` mira por inscripción **o** por evento y perfil: el `or` filtra datos, no cambia el flujo, pero se prueba con ambos datos) · P4 el evento ya empezó.

```mermaid
flowchart TD
  I([inicio]) --> P1{P1 existe mi inscripción?}
  P1 -- no --> E1[SIN_PERMISO]
  P1 -- sí --> P2{P2 ya cancelada?}
  P2 -- sí --> R1[retorno sin cambios]
  P2 -- no --> P3{P3 ya asistió?}
  P3 -- sí --> E2[YA_ASISTIO]
  P3 -- no --> P4{P4 evento ya empezó?}
  P4 -- sí --> E3[CANCELACION_CERRADA]
  P4 -- no --> OK[cancelar y notificar]
  E1 & R1 & E2 & E3 & OK --> F([fin])
```

N = 1 + 4 + 5 + 1 = **11**; E = 1 + 8 + 5 = **14**; V(G) = 14 − 11 + 2 = **5** ✔. Caminos: sin inscripción · ya cancelada · ya asistió · ya empezó · cancelación válida.

## 5. `filtrarCatalogo` — V(G) = 11 (búsqueda)

Predicados del cuerpo: P1 `if (f.fecha)` · P2 `fecha==='hoy' ? 1 : …` (ternario). Filtros en línea: P3 `||` del filtro de tipo (`!f.tipo || e.tipo===f.tipo`) · P4 `||` del filtro de texto (`!texto || …includes`) · P5 y P6 los dos `??` (lugar y organización) · P7 `&&` del filtro de fechas (traslape). Ordenamiento: P8 `if (fa !== fb)` · P9 `fa ? 1 : -1` · P10 `fa ? … : …`. Total P = 10 → **V(G) = 11**. Es una cadena sin retornos tempranos: E − N + 2 coincide con P + 1; cada predicado es un bloque «si → acción» que se reúne con el siguiente.

Caminos clave: sin filtros · solo fecha `hoy` · fecha 7 o 30 días · solo tipo · solo texto (con y sin acentos) · evento sin lugar ni organización (`??`) · combinación texto+tipo+fecha · sin resultados · ordenamiento con finalizados al final · dos finalizados entre sí.

`normalizar` tiene V(G) = 1 (sin decisiones).

---
**Nota de honestidad.** Estas cifras son un cálculo manual con la convención indicada, no la salida de una herramienta automática (el proyecto no incluye ESLint). Si el profesor exige una herramienta, la regla `complexity` de ESLint las confirma para el código TypeScript; para SQL no existe herramienta estándar y se cuenta a mano.
