---
name: Eventia
description: Taquilla universitaria. Cada evento es un boleto de cartulina con talón perforado, en once paletas y dos formas.
colors:
  fondo: "#ece6f6"
  riel: "#fdf8ef"
  texto: "#2b2140"
  texto-fuerte: "#241246"
  etiqueta: "#584d6c"
  acento-1: "#5b2a9e"
  acento-2: "#241246"
  texto-boton: "#ffffff"
  cartulina: "#fffaf2"
  cartulina-borde: "#5b3e96"
  campo-relleno: "#fffdf9"
  boleto-serie: "#a8440a"
  talon-1: "#f9c3a0"
  talon-2: "#cbb8f0"
  talon-3: "#bfe3d4"
  talon-4: "#ffe08a"
  estado-exito: "#1d6b3a"
  estado-aviso: "#7d4b00"
  estado-error: "#a81e17"
  estado-neutro: "#4f4c45"
  qr-modulo: "#111111"
  qr-fondo: "#ffffff"
typography:
  display:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "34px"
    fontWeight: 900
    lineHeight: 1.02
    letterSpacing: "0.01em"
    fontVariation: "'wdth' 62"
  headline:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 900
    lineHeight: 1.02
    letterSpacing: "0.01em"
    fontVariation: "'wdth' 62"
  title:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "0.01em"
    fontVariation: "'wdth' 62"
  body:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  body-lectura:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.04em"
  boton:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    letterSpacing: "0.06em"
  enlace:
    fontFamily: "Archivo Variable, Helvetica Neue, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
rounded:
  sello: "3px"
  campo: "6px"
  tarjeta: "10px"
  capsula: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  margen: "16px"
  lg: "24px"
components:
  boton-primario:
    backgroundColor: "{colors.acento-1}"
    textColor: "{colors.texto-boton}"
    typography: "{typography.boton}"
    rounded: "{rounded.campo}"
    padding: "0 20px"
    height: "48px"
  boton-primario-hover:
    backgroundColor: "{colors.acento-2}"
    textColor: "{colors.texto-boton}"
  boton-secundario:
    backgroundColor: "transparent"
    textColor: "{colors.texto-fuerte}"
    typography: "{typography.boton}"
    rounded: "{rounded.campo}"
    padding: "0 20px"
    height: "48px"
  boton-secundario-hover:
    backgroundColor: "{colors.acento-1}"
    textColor: "{colors.texto-boton}"
  campo:
    backgroundColor: "{colors.campo-relleno}"
    textColor: "{colors.texto-fuerte}"
    typography: "{typography.body}"
    rounded: "{rounded.campo}"
    padding: "0 14px"
    height: "46px"
  ficha:
    backgroundColor: "{colors.campo-relleno}"
    textColor: "{colors.etiqueta}"
    rounded: "{rounded.campo}"
    padding: "0 16px"
    height: "44px"
  ficha-elegida:
    backgroundColor: "{colors.acento-1}"
    textColor: "{colors.texto-boton}"
  pestana-activa:
    backgroundColor: "{colors.acento-1}"
    textColor: "{colors.texto-boton}"
    rounded: "{rounded.campo}"
    padding: "8px 12px"
    height: "44px"
  sello-estado:
    textColor: "{colors.estado-neutro}"
    rounded: "{rounded.sello}"
    padding: "3px 8px"
  selector-paleta:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.texto-fuerte}"
    rounded: "{rounded.capsula}"
  boleto-cuerpo:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.texto-fuerte}"
    rounded: "{rounded.tarjeta}"
    padding: "16px 16px 18px"
  boleto-talon:
    backgroundColor: "{colors.talon-1}"
    textColor: "{colors.texto-fuerte}"
    width: "64px"
  tarjeta:
    backgroundColor: "{colors.cartulina}"
    textColor: "{colors.texto}"
    rounded: "{rounded.tarjeta}"
    padding: "24px 16px"
---

# Design System: Eventia

Este archivo resume, para quien genere pantallas nuevas, el sistema visual que ya está construido. **El documento normativo del proyecto es `docs/14-identidad-visual.md`** (decisión D71): ahí están las tablas de tokens que `frontend/src/styles.test.ts` compara con el CSS, las once paletas completas y la anatomía del boleto. Si este archivo y `docs/14` no coinciden, manda `docs/14`, y el cambio se hace primero allí. Los valores de la cabecera son los de la paleta predeterminada, **Jacaranda** (`:root` de `frontend/src/styles.css`); las otras diez redefinen los mismos tokens en `frontend/src/estilos/paletas.css`, y la estructura vive en `frontend/src/estilos/ticket.css`.

## Overview

**Creative North Star: "La taquilla"**

Eventia se ve como el mostrador de una taquilla. Cada evento del catálogo es un boleto de cartulina impresa: un cuerpo con el nombre en letra condensada negra y mayúsculas, y un talón de color separado por una perforación con dos muescas en media luna. Lo demás de la app usa los mismos materiales, aunque no sea un boleto: tarjetas de cartulina opaca con filete de 1.5 px, campos de cartulina más clara, botones rectos de esquina chica, estados como sellos en recuadro punteado y un riel de navegación de cartulina crema detrás de una línea perforada.

La densidad es de interfaz que se usa, no de cartel. Un boleto le dice a la persona tipo, fecha, lugar y estado de un vistazo, y el tema nunca tapa esos datos. El color separa los tipos de evento (cuatro grupos de cartulina) y la persona escoge la paleta de toda la app (once, en dos formas de boleto). Se rechazan de forma explícita el vidrio, los degradados de superficie y la tarjeta genérica de foto y texto: los reemplazó D71.

La persona elige la paleta en el dispositivo y se aplica antes de pintar. Cambiar de paleta es el único gesto teatral del sistema: un revelado circular que nace en la opción elegida. El resto del movimiento responde a la persona y no adorna.

**Key Characteristics:**
- Una sola familia, Archivo variable: condensada (`wdth` 62) y negra en títulos, de ancho normal en el texto.
- Superficies planas y opacas de cartulina; sin sombras de elevación, sin transparencia, sin desenfoque.
- La línea punteada como recurso propio del mundo: perforación del talón, borde del riel, sello de estado, botón deshabilitado.
- Color por tipo de evento, no por posición en la lista; el color dice algo y no cambia al filtrar.
- Todo color es un token en `:root` o en el bloque de su paleta; ningún componente trae colores sueltos.

## Colors

En cada paleta hay un fondo teñido, un acento profundo, cartulina cálida y cuatro talones de color; los estados se ajustan para cumplir AA en todas.

### Primary
- **Jacaranda profunda** (`acento-1`): la acción principal. Relleno del botón principal, pestaña activa del riel, ficha de filtro elegida, anillo de foco de 2 px, selección de texto, `caret-color` y `accent-color`. En Jacaranda también es el color de los enlaces.
- **Tinta de medianoche** (`acento-2`): el botón principal al señalarlo. El relleno se oscurece; no hay brillo ni filtro.

### Secondary
- **Talones por grupo** (`talon-1` a `talon-4`; durazno, lavanda, menta y maíz en Jacaranda): la cartulina del talón y de la portada sin foto. El grupo sale del tipo de evento (`frontend/src/lib/boleto.ts`): 1 semana cultural y otro, 2 concurso y taller, 3 congreso y conferencia, 4 feria y baile. Cada talón trae su tinta (`--talon-N-tinta`), que se usa para el texto vertical, la perforación y las barras.
- **Serie de imprenta** (`boleto-serie`): el «Nº 0000» del boleto. En Jacaranda y Mar Caribe es el mismo tono que la barra del logo.

### Neutral
- **Lila de fondo** (`fondo`): el fondo de la página. En P25 es también el texto sobre el color de estado.
- **Riel crema** (`riel`): la barra de pestañas abajo en el celular y el riel lateral en escritorio.
- **Cartulina** (`cartulina`, `--vidrio-tarjeta-opaca`): tarjetas, cuerpo del boleto, cuadro del logo, selector de paleta, hojas.
- **Filete de cartulina** (`cartulina-borde`, `--vidrio-tarjeta-borde`): borde de 1.5 px de tarjetas y boletos en forma talón, y perforación del riel.
- **Cartulina de campo** (`campo-relleno`, `--vidrio-campo-relleno`): campos, fichas sin elegir, fondo del botón deshabilitado.
- **Tinta** (`texto`), **tinta fuerte** (`texto-fuerte`) y **gris etiqueta** (`etiqueta`): texto general, títulos y campos, y etiquetas y texto secundario.
- **Estados** (`estado-exito`, `estado-aviso`, `estado-error`, `estado-neutro`): siempre con ícono y texto. Son oscuros en las paletas claras y claros en Negro y oro y en Medianoche y oro rosa.
- **QR** (`qr-modulo` sobre `qr-fondo`): oscuro sobre blanco en las once paletas.

### Named Rules
**The Token Rule.** Todo color vive en `:root` de `frontend/src/styles.css` o en un bloque `:root[data-paleta="id"]` de `paletas.css`. `ticket.css` y los `.tsx` no traen colores. `frontend/src/styles.test.ts` lo comprueba y también compara las tablas de `docs/14` con el CSS. Si un componente necesita un color nuevo, primero va el token en las once paletas y después la fila en `docs/14`.

**The Cartulina-por-tipo Rule.** El color de un boleto lo decide su tipo (`data-grupo` 1 a 4), nunca su posición en la lista. Un filtro o una recarga no cambian el color de un evento.

**The QR Rule.** El QR del gafete siempre es `qr-modulo` sobre `qr-fondo`, sin importar la paleta, para que cualquier cámara lo lea.

**The AA-en-once Rule.** Una combinación de texto, estado, botón o tinta sobre cartulina entra al sistema solo si cumple AA (4.5:1 en texto, 3:1 en bordes de campo) en las once paletas.

## Typography

**Display Font:** Archivo Variable, condensada en el eje `wdth` 62 (con Helvetica Neue y Arial de respaldo)
**Body Font:** Archivo Variable de ancho normal
**Label/Mono Font:** la misma Archivo; los números usan `tabular-nums` donde se comparan (series, contadores, horas)

**Character:** una sola familia que cambia de voz con su eje de anchura. Condensada y negra, es la letra de imprenta de un boleto; a ancho normal, es una interfaz tranquila y legible. Se autoaloja con `@fontsource-variable/archivo`, así que también funciona sin conexión.

### Hierarchy
- **Display** (900, 34 px; 44 px desde 768 px, interlineado 1.02, mayúsculas, condensada): el título de pantalla (`h1`, «EVENTOS»).
- **Headline** (900, 26 px; 40 px en el boleto destacado desde 900 px, mayúsculas, condensada): el nombre del evento en el boleto. El tipo vertical del talón usa el mismo registro a 18 px (24 px desde 600 px).
- **Title** (800, 18 px o según la pantalla, condensada, sin mayúsculas obligatorias): `h2` y `h3`, el título del selector de paleta.
- **Body** (400, 14 px, interlineado 1.5): texto general y campos. Las pantallas de lectura usan 16 px con interlineado 1.55 y un máximo de 40rem.
- **Label** (600, 11 px, 0.04em, mayúsculas): etiquetas de campo y títulos de dato. Siempre nombran un campo o un dato; no son rótulos encima de un título.
- **Botón** (800, 13 px, 0.06em, mayúsculas): todos los botones.
- **Enlace** (400, 13 px, subrayado con 2 px de separación; 700 en `.enlace--fuerte`).

### Named Rules
**The Condensada Rule.** El ancho 62 y los pesos 800 y 900 son solo para títulos, nombres de evento, tipo del talón, portada sin foto y talón del gafete. El texto corrido, los datos y los campos van siempre a ancho normal.

**The Sin-rótulo Rule.** Encima del nombre de un boleto no va ninguna línea chica en mayúsculas. El tipo va en el talón, y la organización y las fechas van debajo del nombre.

## Layout

Se diseña primero para el celular (390 × 844). El margen lateral es de 16 px. Los espacios se repiten en 6, 8, 12, 16 y 24 px; las pantallas internas separan sus bloques con 20 px.

- **Contenedor:** a todo lo ancho con 16 px de margen; desde 768 px se centra con un máximo de 960 px. Los formularios miden 420 px y la lectura 720 px.
- **Catálogo:** una columna de boletos con 16 px de separación. Desde 900 px son dos columnas con 18 px, y si hay tres boletos o más el primero (el más próximo) ocupa las dos y muestra dos líneas de descripción. Arriba van el título a la izquierda y la cápsula de paleta a la derecha, debajo el buscador a todo lo ancho (con «Fecha» de 220 px al lado desde 768 px) y después las fichas de tipo. En el celular las fichas se desplazan a lo ancho con `scroll-snap`; desde 768 px se acomodan en varias líneas.
- **Navegación:** en el celular, barra fija abajo con perforación arriba, pestañas de 60 px de alto, íconos de 24 px y etiquetas de 11 px; respeta `safe-area-inset-bottom`. Desde 1024 px es un riel lateral fijo de 240 px separado del contenido por una línea perforada, con el logo y «Eventia» arriba.
- **Puntos de corte observados:** 600 px (talón más ancho), 768 px (contenedor centrado), 900 px (rejilla de dos boletos), 1024 px (riel lateral).
- **Objetivo táctil:** 44 px como mínimo en todo control, también en el botón del boleto.

## Elevation & Depth

El sistema es plano. La profundidad sale del papel: cartulinas opacas de distinto tono sobre un fondo teñido, filetes de 1.5 px y la perforación. No hay sombras de elevación, transparencias ni desenfoque. Las únicas sombras del CSS son anillos o subrayados interiores (`inset`) que hacen de borde: el contorno del botón del boleto en Jacaranda y Mar Caribe, y el subrayado de acento del menú de admin. Solo la hoja de P26 cubre el escáner con el fondo al 70 % (`color-mix`), y es una capa de estado, no una superficie.

### Named Rules
**The Papel-plano Rule.** Una superficie se distingue por su cartulina y su filete, nunca por una sombra proyectada. Si algo necesita jerarquía, cambia de cartulina o de tamaño de letra.

## Shapes

- **Esquinas:** 10 px en tarjetas, boletos, logo y portadas; 6 px en campos, botones, fichas y pestañas; 3 px en el sello de estado; cápsula completa (999 px) solo en el selector de paleta, los contadores y el aviso «Validando» del escáner.
- **Filetes:** 1.5 px es el grosor de la cartulina (tarjetas, boletos, campos, botón secundario, fichas). 1 px solo en divisores internos de listas.
- **La perforación:** una línea punteada de 2 px en la tinta del talón separa cuerpo y talón. Las muescas son medias lunas de 9 px de radio en las cuatro esquinas de la unión: una máscara corta la cartulina y un anillo de 1.5 px redibuja el filete alrededor del corte. Cuerpo y talón son dos piezas, y por eso el talón se puede separar.
- **Punteado como sello:** los estados, los avisos (1.5 px) y el botón deshabilitado (1 px) usan borde punteado. La perforación del riel también es punteada (1.5 px).
- **Forma «barras»:** el cuerpo lleva un marco interior de 1 px a 7 px del borde y el filete toma la tinta del boleto al 30 %.

## Components

### Buttons
Rectos, firmes, en mayúsculas espaciadas.
- **Shape:** esquina chica (6 px), alto mínimo de 48 px (44 px en `--compacto` y dentro del boleto), 20 px de relleno lateral.
- **Primary:** relleno `acento-1` y texto `texto-boton`. Al señalarlo el relleno pasa a `acento-2`; al presionarlo escala a 0.97 en 80 ms.
- **Secondary:** sin relleno, filete de 1.5 px en `currentColor` y texto `texto-fuerte`. Al señalarlo se llena de acento.
- **Peligro:** contorno y texto en `estado-error`; al señalarlo se llena de error con el texto en el color de fondo.
- **Disabled:** texto `etiqueta`, fondo de cartulina de campo y borde punteado de 1 px. Así no se lee como disponible.
- **En una fila (`.acciones`):** el texto de un botón nunca se parte; si no cabe, el botón baja entero. En el celular llenan su fila y desde 768 px miden lo que su texto (132 px como mínimo).

### Chips (fichas de filtro)
- **Style:** rectángulo de esquina chica (6 px), filete de 1.5 px en el borde de campo, fondo de cartulina de campo, texto `etiqueta` en 600.
- **State:** la elegida (`aria-pressed="true"`) se llena de `acento-1` con texto `texto-boton` en 700. Al señalar una sin elegir, el filete toma el acento. En P28 llevan un contador `tabular-nums`.

### Cards / Containers
- **Corner Style:** 10 px.
- **Background:** cartulina opaca.
- **Shadow Strategy:** ninguna (ver Elevation & Depth).
- **Border:** 1.5 px en `cartulina-borde`.
- **Internal Padding:** 24 px vertical y 16 px lateral.

### Inputs / Fields
- **Style:** cartulina de campo, filete de 1.5 px en `--vidrio-campo-borde`, esquina de 6 px, alto mínimo de 46 px y 14 px de relleno lateral. La etiqueta va arriba, a 11 px en mayúsculas.
- **Focus:** anillo de 2 px en `acento-1` separado 2 px (el `:focus-visible` global).
- **Error:** borde en `estado-error` (`aria-invalid`) y, debajo, mensaje con ícono en 12 px que aparece con 4 px de caída en 200 ms.
- **Select:** flecha dibujada con dos degradados de corte duro en `etiqueta`; `appearance: none`.

### Navigation
- **Style:** riel de cartulina crema detrás de una línea perforada; pestañas con ícono de trazo de 24 px y etiqueta en 700.
- **Activa:** cápsula de esquina chica rellena de `acento-1` con texto `texto-boton` y `aria-current="page"`.
- **Escritorio (≥ 1024 px):** pestañas en mayúsculas con 0.04em, 13 px, ícono y texto en fila.
- **Celular:** las etiquetas van sin mayúsculas ni espaciado para que quepan cinco pestañas en 390 px. El contador de avisos es un círculo en `estado-error` con el número.

### Estado (sello)
- Recuadro punteado de 1.5 px en `currentColor`, esquina de 3 px, 12 px en mayúsculas con 0.04em, ícono SVG de trazo 2.4 antes del texto. Dentro del boleto toma la tinta del boleto. Siempre lleva color, ícono y texto.

### Selector de paleta
- **Catálogo:** cápsula de cartulina con filete de 1.5 px que contiene la muestra circular de 18 px (tres franjas de corte duro: acento, talón y fondo), el prefijo «Paleta ·» y un `<select>` nativo.
- **Perfil:** rejilla de dos columnas de radios nativos con muestra, nombre y forma («Talón con el tipo» o «Código de barras»). La elegida lleva filete de acento.
- Cambiar de paleta abre un revelado circular de 560 ms (View Transitions) desde la opción elegida. Sin soporte o con «reducir movimiento», el cambio es instantáneo.

### Boleto (componente firma)
El boleto de taquilla es la pieza que define el sistema (`PantallaCatalogo.tsx`, `ticket.css`).
- **Estructura:** rejilla de dos columnas, el cuerpo flexible y el talón fijo: 64 px en el celular y 104 px desde 600 px en la forma talón; 72 y 96 px en la forma barras; 96 y 150 px con foto.
- **Cuerpo:** cartulina del grupo (`--boleto-N`) en su tinta. Lleva, en orden, el nombre (headline), la organización en 600 (en la forma barras, «tipo · organización»), las fechas, el lugar, la descripción en dos líneas (solo en el destacado), el sello de estado cuando aplica y «Ver detalle» abajo. En la forma talón, «Nº 0000» va fijo arriba a la derecha en `--boleto-N-serie`, 12 px y 800.
- **Botón del boleto:** relleno de la tinta del boleto con texto en su cartulina. En Jacaranda y Mar Caribe va en contorno (anillo interior de 1.5 px) y se llena al señalarlo. El foco es un anillo de 2 px en la tinta separado 3 px.
- **Talón:** cartulina `--talon-N` detrás de la perforación. En la forma talón lleva el tipo en vertical (de abajo hacia arriba), condensado en 900; en la forma barras, un código de barras de 42 × 64 y el número. Si el organizador subió portada, la foto llena el talón.
- **Firma de movimiento:** al señalar el boleto o enfocar su botón, el talón se separa 3 px por la perforación y gira 1.2° desde su esquina inferior (240 ms, `cubic-bezier(0.16, 1, 0.3, 1)`). Con «reducir movimiento» no se mueve.
- **Decoración honesta:** el número y las barras salen del `id` del evento (`numeroSerie`, `barrasDe`), no cambian al filtrar y son `aria-hidden`. El código de barras no se escanea; el acceso se hace con el QR del gafete.

### Gafete
Es un boleto vertical. El QR va sobre `qr-fondo` en una tarjeta de 10 px con filete de 1.5 px. Abajo, tras una perforación de 2 px, el talón en la cartulina del grupo 1 lleva el nombre de la persona en condensada de 900 a 22 px.

## Do's and Don'ts

### Do:
- **Do** sacar todo color de un token (`var(--…)`) definido en `:root` y en los diez bloques de `paletas.css`, y registrarlo en la tabla de `docs/14`.
- **Do** construir superficies nuevas con la cartulina del sistema: fondo opaco, filete de 1.5 px y esquina de 10 px (tarjeta) o 6 px (control).
- **Do** mostrar cada estado como sello: recuadro punteado, color, ícono SVG y texto.
- **Do** reservar la condensada de 900 a `wdth` 62 para títulos, nombres de evento y talones; el resto va a ancho normal.
- **Do** colorear por tipo de evento con `data-grupo` (1 a 4) cuando una pieza represente un evento.
- **Do** respetar 44 px de objetivo táctil, foco visible de 2 px en el acento y `prefers-reduced-motion` en todo desplazamiento.
- **Do** usar los tokens de movimiento: 150 ms para color y fondo, 240 ms para llegada y talón, `cubic-bezier(0.16, 1, 0.3, 1)`.

### Don't:
- **Don't** volver al vidrio, los degradados de superficie ni la transparencia con desenfoque: D71 los rechazó. Los degradados de corte duro que dibujan una forma (muescas, flecha del select, muestra de paleta) sí se permiten.
- **Don't** dar profundidad con sombras proyectadas; cambia la cartulina o el filete.
- **Don't** poner una línea chica en mayúsculas encima del nombre de un evento ni un rótulo inventado del tipo «Evento destacado».
- **Don't** usar estrellas de calificación ni «ADMIT ONE»: Eventia no califica eventos, la interfaz va en español y un boleto del catálogo no es una inscripción.
- **Don't** hacer que el número de serie o el código de barras parezcan funcionales ni que dependan de la posición en la lista.
- **Don't** cambiar los colores del QR por paleta.
- **Don't** usar glifos Unicode como íconos; los íconos son SVG de `Icono.tsx`.
