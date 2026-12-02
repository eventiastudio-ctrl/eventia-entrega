#!/usr/bin/env python3
"""Genera docs/23-pruebas-manuales.md y el PDF de pruebas manuales a partir de
scripts/pruebas-manuales-datos.py. El PDF se imprime con Chromium sin cabeza.

Uso: python3 scripts/generar-pruebas-manuales.py [--sin-pdf]
Salida: docs/23-pruebas-manuales.md y «Documentacion academica/Eventia-Pruebas-Manuales.pdf»
"""
import html
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
datos = {}
exec((RAIZ / "scripts" / "pruebas-manuales-datos.py").read_text(encoding="utf-8"), datos)
BLOQUES, PREPARACION = datos["BLOQUES"], datos["PREPARACION"]
FECHA = date.today().isoformat()
TOTAL = sum(len(b[6]) for b in BLOQUES)


def inline(t: str) -> str:
    t = html.escape(t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    return re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", t)


# ---------- Markdown ----------
def markdown() -> str:
    o = [
        "# 23 · Pruebas manuales por función",
        "",
        f"Guía para probar a mano **cada cosa que se puede hacer en Eventia** ({len(BLOQUES)} bloques, {TOTAL} casos). "
        "Cada bloque corresponde a una función de `21-documentacion-completa.md` §3 y a un diagrama de `03` o `22`. "
        "Las pruebas automáticas (Vitest, pgTAP, Playwright) están en `08-plan-pruebas.md` y `Documentacion academica/03-casos-de-prueba.md`; "
        "estas son las que una persona ejecuta y firma.",
        "",
        "**El PDF imprimible con casillas** se genera con `python3 scripts/generar-pruebas-manuales.py` "
        "(`Documentacion academica/Eventia-Pruebas-Manuales.pdf`). Este archivo y el PDF salen de los mismos datos "
        "(`scripts/pruebas-manuales-datos.py`): para agregar o corregir un caso se edita ahí y se vuelve a generar. **No se edita a mano.**",
        "",
        "## Preparación",
    ]
    o += [f"{i}. {p}" for i, p in enumerate(PREPARACION, 1)]
    o += ["", "## Cómo registrar el resultado", "Marca **P** (pasa), **F** (falla) o **N/A** y anota el hallazgo. Un fallo se reporta con: caso, cuenta, pasos, resultado obtenido, captura y hora.", ""]
    for bid, titulo, funs, reqs, cuenta, prep, casos in BLOQUES:
        o += [f"## {bid} · {titulo}", "", f"**Funciones:** {funs} · **Requisitos:** {reqs} · **Cuenta:** {cuenta}  ", f"**Preparación:** {prep}", "",
              "| Caso | Pasos | Resultado esperado | Resultado |", "|---|---|---|---|"]
        o += [f"| PM-{c[0]} | {c[1]} | {c[2]} | ☐ P ☐ F |" for c in casos]
        o.append("")
    return "\n".join(o)


# ---------- HTML / PDF ----------
CSS = """
@page { size: A4; margin: 14mm 12mm 16mm 12mm; }
* { box-sizing: border-box; }
body { font: 9.2pt/1.38 'DejaVu Sans', 'Liberation Sans', Arial, sans-serif; color: #1c1830; margin: 0; }
h1 { font-size: 22pt; margin: 0 0 4pt; color: #3d1b73; }
h2 { font-size: 12.5pt; margin: 0 0 3pt; color: #3d1b73; }
h3 { font-size: 10.5pt; margin: 12pt 0 4pt; color: #3d1b73; }
code { font: 8.4pt 'DejaVu Sans Mono', monospace; background: #efe9f8; padding: 0 2pt; border-radius: 2pt; }
.portada { page-break-after: always; padding-top: 30mm; }
.portada .sub { font-size: 12pt; color: #584d6c; margin-bottom: 18pt; }
.datos td { border: 1px solid #b9aed0; padding: 6pt 8pt; }
.datos td:first-child { width: 32%; background: #f4f0fa; font-weight: bold; }
.datos { border-collapse: collapse; width: 100%; margin: 10pt 0; }
ol, ul { margin: 3pt 0 6pt 16pt; padding: 0; }
li { margin-bottom: 2pt; }
.bloque { page-break-before: auto; margin-top: 14pt; }
.meta { background: #f4f0fa; border-left: 3pt solid #5b2a9e; padding: 4pt 7pt; margin: 3pt 0 5pt; font-size: 8.6pt; }
table.c { border-collapse: collapse; width: 100%; table-layout: fixed; }
table.c th { background: #3d1b73; color: #fff; text-align: left; padding: 3.5pt 4pt; font-size: 8.4pt; }
table.c td { border: 1px solid #c9c0dc; padding: 3.5pt 4pt; vertical-align: top; word-wrap: break-word; }
table.c tr { page-break-inside: avoid; }
table.c tr:nth-child(even) td { background: #faf8fd; }
.id { width: 11%; font-weight: bold; white-space: nowrap; }
.pasos { width: 38%; } .esp { width: 33%; } .res { width: 18%; font-size: 8.2pt; }
.cas { display: inline-block; border: 1px solid #5b2a9e; width: 8pt; height: 8pt; margin-right: 2pt; vertical-align: -1pt; }
.obs { border-bottom: 1px solid #b9aed0; height: 11pt; margin-top: 3pt; }
.resumen th, .resumen td { border: 1px solid #c9c0dc; padding: 3pt 5pt; font-size: 8.4pt; }
.resumen { border-collapse: collapse; width: 100%; }
.resumen th { background: #3d1b73; color: #fff; text-align: left; }
.firmas td { height: 38pt; border: 1px solid #b9aed0; vertical-align: bottom; padding: 4pt; font-size: 8.4pt; color: #584d6c; }
.firmas { border-collapse: collapse; width: 100%; margin-top: 8pt; }
.salto { page-break-before: always; }
"""


def cuerpo_html() -> str:
    h = ['<section class="portada">',
         "<h1>Eventia · Pruebas manuales</h1>",
         f'<div class="sub">Guía de pruebas funcionales por cada función de la aplicación · {len(BLOQUES)} bloques · {TOTAL} casos · {FECHA}</div>',
         '<table class="datos">',
         "<tr><td>Versión probada</td><td>&nbsp;</td></tr>",
         "<tr><td>Entorno (local / Netlify)</td><td>&nbsp;</td></tr>",
         "<tr><td>Navegador y dispositivo</td><td>&nbsp;</td></tr>",
         "<tr><td>Responsable de la prueba</td><td>&nbsp;</td></tr>",
         "<tr><td>Fecha de ejecución</td><td>&nbsp;</td></tr>",
         "</table>",
         "<h3>Preparación</h3><ol>"]
    h += [f"<li>{inline(p)}</li>" for p in PREPARACION]
    h += ["</ol>",
          "<h3>Cómo registrar</h3>",
          "<p>Marca la casilla <b>Pasa</b> o <b>Falla</b> de cada caso y anota en «Observaciones» lo que viste. "
          "Un fallo se reporta con: caso, cuenta, pasos, resultado obtenido, captura y hora. "
          "Las referencias <b>F##</b> son las funciones de <code>docs/21-documentacion-completa.md</code>.</p>",
          "<h3>Contenido</h3>", '<table class="resumen"><tr><th>Bloque</th><th>Funciones</th><th>Casos</th></tr>']
    h += [f"<tr><td>{b[0]} · {html.escape(b[1])}</td><td>{html.escape(b[2])}</td><td>{len(b[6])}</td></tr>" for b in BLOQUES]
    h += [f"<tr><td><b>Total</b></td><td></td><td><b>{TOTAL}</b></td></tr></table></section>"]
    for bid, titulo, funs, reqs, cuenta, prep, casos in BLOQUES:
        h.append('<section class="bloque">')
        h.append(f"<h2>{bid} · {html.escape(titulo)}</h2>")
        h.append(f'<div class="meta"><b>Funciones:</b> {html.escape(funs)} · <b>Requisitos:</b> {html.escape(reqs)}<br>'
                 f"<b>Cuenta:</b> {inline(cuenta)}<br><b>Preparación:</b> {inline(prep)}</div>")
        h.append('<table class="c"><tr><th class="id">Caso</th><th class="pasos">Pasos</th><th class="esp">Resultado esperado</th><th class="res">Resultado</th></tr>')
        for cid, pasos, esp in casos:
            h.append(f'<tr><td class="id">PM-{cid}</td><td>{inline(pasos)}</td><td>{inline(esp)}</td>'
                     '<td class="res"><span class="cas"></span>Pasa &nbsp; <span class="cas"></span>Falla<div class="obs"></div></td></tr>')
        h.append("</table></section>")
    h.append('<section class="salto"><h2>Resumen de resultados</h2><table class="resumen"><tr><th>Bloque</th><th>Casos</th><th>Pasan</th><th>Fallan</th><th>N/A</th></tr>')
    h += [f"<tr><td>{b[0]} · {html.escape(b[1])}</td><td>{len(b[6])}</td><td></td><td></td><td></td></tr>" for b in BLOQUES]
    h.append(f"<tr><td><b>Total</b></td><td><b>{TOTAL}</b></td><td></td><td></td><td></td></tr></table>")
    h.append('<h3>Fallos encontrados</h3><table class="firmas"><tr><td>Caso · descripción · gravedad</td></tr><tr><td></td></tr><tr><td></td></tr></table>')
    h.append('<h3>Conformidad</h3><table class="firmas"><tr><td>Quien probó (nombre y firma)</td><td>Fecha</td></tr>'
             "<tr><td>Quien revisó (nombre y firma)</td><td>Fecha</td></tr></table></section>")
    return "\n".join(h)


def main() -> int:
    (RAIZ / "docs" / "23-pruebas-manuales.md").write_text(markdown() + "\n", encoding="utf-8")
    print(f"docs/23-pruebas-manuales.md: {len(BLOQUES)} bloques, {TOTAL} casos")
    if "--sin-pdf" in sys.argv:
        return 0
    navegador = shutil.which("chromium") or shutil.which("google-chrome") or shutil.which("chrome")
    if not navegador:
        print("No hay Chromium/Chrome: se omite el PDF", file=sys.stderr)
        return 1
    salida = RAIZ / "Documentacion academica" / "Eventia-Pruebas-Manuales.pdf"
    with tempfile.TemporaryDirectory() as tmp:
        pagina = Path(tmp) / "pruebas.html"
        pagina.write_text(f'<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Eventia · Pruebas manuales</title><style>{CSS}</style></head><body>{cuerpo_html()}</body></html>', encoding="utf-8")
        subprocess.run([navegador, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                        f"--user-data-dir={tmp}/perfil", f"--print-to-pdf={salida}", pagina.as_uri()],
                       check=True, capture_output=True)
    print(f"PDF: {salida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
