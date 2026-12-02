# Documentación académica de Eventia

Carpeta de entrega para el Proyecto Integrador (UADY). Reúne los documentos que piden los lineamientos y una copia de la documentación técnica del proyecto. **La fuente de verdad sigue siendo `docs/`**; esta carpeta es un paquete de entrega y se puede regenerar (ver abajo).

## Documentos que piden los lineamientos
| Archivo | Contenido |
|---|---|
| [`01-manual-de-usuario.md`](01-manual-de-usuario.md) | Requisitos, acceso local y público, cuentas de demostración, procedimientos por rol (participante, organizador, responsable, personal de apoyo, administrador), mensajes de error y soluciones; capturas en [`capturas/`](capturas/) |
| [`02-complejidad-ciclomatica.md`](02-complejidad-ciclomatica.md) | V(G) = E − N + 2 de inscripción, cancelación y búsqueda (cliente y servidor), con grafos y caminos independientes |
| [`03-casos-de-prueba.md`](03-casos-de-prueba.md) | Casos por camino, con la prueba automática que los cubre y su resultado ejecutado |
| [`04-documento-de-aceptacion.md`](04-documento-de-aceptacion.md) | Matriz RF01–RF33 ↔ pantalla ↔ prueba ↔ resultado; mejoras posteriores aparte; espacio para la firma del equipo |
| [`05-plan-de-cierre.md`](05-plan-de-cierre.md) | Estado de las siete acciones del plan de cierre, pendientes y despliegue |
| [`Eventia-Pruebas-Manuales.pdf`](Eventia-Pruebas-Manuales.pdf) | 38 bloques y 246 casos de prueba manual por función, con casillas Pasa/Falla y hoja de resumen (fuente: `documentacion-tecnica/23-pruebas-manuales.md`) |
| [`Eventia-Explicado.html`](Eventia-Explicado.html) · [`.pdf`](Eventia-Explicado.pdf) | El proyecto explicado: módulos, pantallas, tablas y funciones, con lo que conecta a cada uno y los 49 diagramas (HTML autocontenido; el PDF son 119 páginas). Se regenera con `scripts/generar-documento-html.py` |
| [`Eventia-Mapa-del-Proyecto.html`](Eventia-Mapa-del-Proyecto.html) | Mapa para estudiar en equipo: arquitectura, quién defiende qué (Cyntia: front · Michelle: base de datos · Nano: back y herramientas), decisiones de cada área, el caso del fallo de los PDF y 28 tarjetas de estudio con avance guardado. HTML autocontenido, sin dependencias; claro/oscuro y celular |
| [`Eventia-Presentacion.html`](Eventia-Presentacion.html) | Presentación para exponer: 35 láminas en 16:9, seis paletas del sistema (una por parte: Cyntia, Michelle, Brayan, bad smells y errores, y el cierre), capturas y código. Un solo archivo, sin internet. `F` pantalla completa, `1`–`5` salta de parte |
| [`Eventia-Guia-de-Exposicion.pdf`](Eventia-Guia-de-Exposicion.pdf) | Instrucciones para el equipo: controles, tiempos, guion por persona, qué estudiar, preguntas probables, qué no afirmar y checklist del día anterior (fuente editable: `Eventia-Guia-de-Exposicion.html`) |

## Esquemas y documentación base (copias de `docs/`)
En [`documentacion-tecnica/`](documentacion-tecnica/): requisitos (`00`), reglas de negocio (`01`), permisos (`02`), **diagramas de secuencia** (`03`) y **de estados** (`04`), contratos RPC y rutas (`05`), modo sin conexión (`06`), decisiones (`07`), plan de pruebas (`08`), trazabilidad (`09`), **base de datos** y su diagrama entidad-relación (`11`), **diccionario de datos** (`16`), **documentación completa** (`21`), **secuencias complementarias** (`22`), **pruebas manuales** (`23`), **diagrama de clases** (`24`), **operación** (`25`), **amenazas** (`26`), **plan de proyecto** (`27`), **rendimiento** (`28`), **arquitectura** (`17`), decisiones de arquitectura (`18`), bitácora y plan de construcción. Los originales del equipo (especificación v2.1, propuesta con el modelo de datos, interfaces, diseño) están en [`fuentes-originales/`](fuentes-originales/).

## Cómo regenerar el paquete
```bash
rm -rf "Documentacion academica/documentacion-tecnica" && mkdir "Documentacion academica/documentacion-tecnica"
python3 scripts/generar-pruebas-manuales.py   # regenera 23 y el PDF
MERMAID_JS=/ruta/mermaid.min.js python3 scripts/generar-documento-html.py   # regenera el HTML y su PDF
cp docs/*.md "Documentacion academica/documentacion-tecnica/" && cp -r docs/revisiones "Documentacion academica/documentacion-tecnica/"
npm run db:reset && CAPTURAS=1 npx playwright test e2e/capturas.spec.ts   # capturas del manual
```

Los diagramas están en Mermaid (se ven en GitHub, VS Code y herramientas que lo soporten). Las contraseñas de este paquete son solo de demostración (base local con datos de ejemplo); no hay secretos de producción.
