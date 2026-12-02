"""Renderiza bloques Mermaid a SVG con Chromium sin cabeza (sin red: usa mermaid.min.js local).

Uso desde otros scripts: from render_mermaid import renderizar; svgs = renderizar(lista_de_codigos)
Cada elemento es el SVG (str) o None si el diagrama tiene un error de sintaxis (el error va a stderr).
Necesita la ruta de mermaid.min.js en la variable de entorno MERMAID_JS
(por ejemplo: npm i mermaid@11 en una carpeta temporal y apuntar a node_modules/mermaid/dist/mermaid.min.js).
"""
import html, json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

TEMA = {"theme": "base", "themeVariables": {
    "fontFamily": "DejaVu Sans, Arial, sans-serif", "fontSize": "13px",
    "primaryColor": "#efe6fb", "primaryBorderColor": "#5b2a9e", "primaryTextColor": "#241246",
    "lineColor": "#584d6c", "secondaryColor": "#fff4dc", "tertiaryColor": "#fffaf2",
    "actorBkg": "#efe6fb", "actorBorder": "#5b2a9e", "signalColor": "#2b2140", "noteBkgColor": "#fff4dc"}}


def renderizar(codigos):
    js = os.environ.get("MERMAID_JS")
    nav = shutil.which("chromium") or shutil.which("google-chrome")
    if not js or not Path(js).exists() or not nav:
        raise SystemExit("Falta MERMAID_JS o Chromium")
    with tempfile.TemporaryDirectory() as tmp:
        datos = json.dumps(codigos)
        pagina = Path(tmp) / "m.html"
        pagina.write_text(f"""<!doctype html><meta charset="utf-8"><body><textarea id="salida"></textarea>
<script src="{Path(js).as_uri()}"></script>
<script>
mermaid.initialize({{startOnLoad:false, securityLevel:'loose', ...{json.dumps(TEMA)}, sequence:{{useMaxWidth:false}}, flowchart:{{useMaxWidth:false, htmlLabels:true}}, er:{{useMaxWidth:false}}, state:{{useMaxWidth:false}}}});
(async () => {{
  const cods = {datos}; const out = [];
  for (let i = 0; i < cods.length; i++) {{
    try {{ const r = await mermaid.render('g' + i, cods[i]); out.push(r.svg); }}
    catch (e) {{ out.push('ERR:' + (e.message || e)); }}
  }}
  document.getElementById('salida').textContent = JSON.stringify(out);
  document.title = 'listo';
}})();
</script>""", encoding="utf-8")
        r = subprocess.run([nav, "--headless=new", "--no-sandbox", "--disable-gpu", f"--user-data-dir={tmp}/p",
                            "--allow-file-access-from-files", "--virtual-time-budget=120000", "--dump-dom", pagina.as_uri()],
                           capture_output=True, text=True, timeout=300)
    m = re.search(r'<textarea id="salida">(.*?)</textarea>', r.stdout, re.S)
    if not m:
        raise SystemExit("Chromium no devolvió resultados:\n" + r.stderr[-500:])
    out = json.loads(html.unescape(m.group(1)))
    res = []
    for i, s in enumerate(out):
        if s.startswith("ERR:"):
            print(f"[mermaid] bloque {i}: {s[4:200]}", file=sys.stderr); res.append(None)
        else:
            res.append(s)
    return res


def bloques_de(md_texto):
    return re.findall(r"```mermaid\n(.*?)```", md_texto, re.S)
