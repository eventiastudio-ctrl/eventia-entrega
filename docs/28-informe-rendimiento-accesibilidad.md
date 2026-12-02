# 28 · Informe de rendimiento, carga y accesibilidad

Reúne en un solo lugar las mediciones que antes estaban repartidas en `08` (C1–C4), `09` (RNF03, RNF12, RNF18) y `13` (paso 13). **No hay mediciones nuevas aquí**: son las del 2026-11-27 en el equipo de desarrollo, con su alcance y sus límites. Las cifras de producción faltan y se piden abajo.

## 1. Resumen
| Requisito | Meta | Resultado medido | Estado |
|---|---|---|---|
| RNF03 Validar un acceso | < 3 s (< 1 s con precarga) | p95 de 29–31 ms en la base local (C1) | ✅ en local · repetir en producción |
| RNF12 Escalabilidad | 500 inscripciones/min; 50 dispositivos sincronizando | Aforo exacto, 0 duplicados, 10 de 10 comprobaciones (C1–C3) | ✅ en local · repetir en producción |
| RNF18 Carga en 4G | interactiva < 4 s | 2,7–3,6 s (Lighthouse móvil, 4G simulada, CPU 4× más lenta) | ✅ |
| RNF10 Accesibilidad | WCAG AA | Lighthouse 100 en las tres pantallas de entrada; contraste AA de las 11 paletas por prueba automática | ✅ |
| RNF04 Sin conexión | Gafete, precarga, cola | Verificado en E2E (`acceso`, `camara`, `gafete`) y manual (`23` PM-24, PM-35) | ✅ |

## 2. Carga (`npm --prefix backend run carga`, 2026-11-27)
Script `backend/scripts/carga-rnf12.mjs`: solo contra el Supabase **local**; crea 551 usuarios de prueba (prefijo `99000000-`) y los borra al final; firma sus tokens con el secreto local, por lo que no pasa por los límites de Auth.

| Prueba | Qué hace | Resultado |
|---|---|---|
| C1 | 500 inscripciones en 1 minuto a una actividad de aforo 400 | Exactamente 400 confirmadas, el resto `ACTIVIDAD_LLENA`; **p95 29–31 ms** |
| C2 | Ráfaga de 300 inscripciones (50 en paralelo) a aforo 100 | Exactamente 100 confirmadas, sin otros errores; total 1,3–1,9 s, p95 0,55–0,76 s |
| C3 | 50 dispositivos sincronizan 50 escaneos cada uno, con personas repetidas | 0 fallidos; una asistencia por persona; repetidos como `CONFLICTO (YA_REGISTRADO)`; 2,9–3,3 s los 50 lotes (p95 por lote 2,8–3,1 s); reenvío idempotente (p95 0,3–0,4 s) |

**Límite de esta medición:** equipo de desarrollo, sin red real y sin el plan de Supabase elegido (D14). La sincronización corre en segundo plano, fuera de la meta RNF03.

## 3. Carga de la app (Lighthouse 13.6.0, móvil, 4G simulada, CPU 4× más lenta, contra `vite preview`)
| Página | Interactiva | Accesibilidad | Buenas prácticas | JS inicial |
|---|---|---|---|---|
| `/` (catálogo) | 2,9–3,6 s | 100 | 100 | 191–194 KB |
| `/login` | 2,9–3,1 s | 100 | 100 | ≈ 192 KB |
| `/verificar` | 2,7–2,8 s (antes 3,5 s) | 100 | 100 | ≈ 191 KB |

- El JS inicial bajó de 412 KB a ~184 KB comprimido con carga diferida por ruta (`React.lazy`); la librería de PDF (188 KB) solo se descarga en pantallas que generan PDF.
- Lo que queda de bloqueo (TBT 0,3–1,4 s) es evaluar React, React Router y TanStack Query; sin recorte fácil.
- Las pantallas con sesión **no** se midieron con Lighthouse; su accesibilidad se revisó en la E2E de cada paso.

## 4. Accesibilidad
| Medida | Cómo se verifica |
|---|---|
| Contraste AA de texto, estados, botones y bordes en las 11 paletas | `styles.test.ts` (automática) |
| Estado nunca solo por color (ícono + texto, vibración opcional en el escáner) | `14` §Estados; `23` PM-38.3 |
| Objetivos táctiles ≥ 44 px | `14`; `23` PM-38.1 |
| Teclado, foco visible, modales con Esc | `23` PM-38.2 |
| Movimiento reducido | `prefers-reduced-motion` en `ticket.css`; `23` PM-34.6 |
| Lectores de pantalla (decoración `aria-hidden`, etiquetas) | Revisión manual; `23` PM-38 |

## 5. Pendiente
1. **Repetir C1–C4 contra producción** (`19` §4), con el plan real de Supabase. Para C1–C3 usar datos de prueba y no el script actual (se niega a correr fuera de local).
2. Medir con Lighthouse las **pantallas con sesión** (gafete, escáner, organizar) y registrar los resultados aquí.
3. Revisar los **límites del plan gratuito** (Storage, conexiones, pausa por inactividad) antes de la demo.
4. Fechar una nueva medición después del refactor del 2026-12-01 (cambió la estructura de módulos, no el comportamiento).
