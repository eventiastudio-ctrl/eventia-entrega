#!/usr/bin/env python3
"""Genera «Documentacion academica/Eventia-Explicado.html»: el proyecto explicado en un solo HTML
autocontenido (sin red): módulos, datos, funciones y cómo se conectan entre sí, con diagramas.

Qué lee: frontend/src (imports reales, llamadas a rpc y .from), backend/supabase/migrations (qué tablas toca
cada función), docs/16 (diccionario de datos), docs/05 (contratos), docs/03, 04, 17, 22 (diagramas) y
docs/14 (paletas). Qué NO inventa: todo vínculo sale del código o de los documentos.

Uso:  MERMAID_JS=/ruta/mermaid.min.js python3 scripts/generar-documento-html.py [--sin-diagramas]
"""
import html
import json
import re
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / "frontend" / "src"
DOCS = RAIZ / "docs"
MIG = RAIZ / "backend" / "supabase" / "migrations"
SALIDA = RAIZ / "Documentacion academica" / "Eventia-Explicado.html"


def esc(t):
    return html.escape(str(t), quote=True)


def md_inline(t):
    t = esc(t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"<span class='ref'>\1</span>", t)
    return t


def md_a_html(md, sin_h1=True):
    """Markdown mínimo: encabezados, párrafos, listas, tablas y bloques de código (no mermaid)."""
    out, lineas, i = [], md.split("\n"), 0
    while i < len(lineas):
        l = lineas[i]
        if l.startswith("```"):
            j = i + 1
            while j < len(lineas) and not lineas[j].startswith("```"):
                j += 1
            if "mermaid" not in l:
                out.append(f"<pre><code>{esc(chr(10).join(lineas[i+1:j]))}</code></pre>")
            i = j + 1
            continue
        if l.startswith("|") and i + 1 < len(lineas) and re.match(r"^\|[\s:|-]+\|$", lineas[i + 1]):
            cab = [c.strip() for c in l.strip("|").split("|")]
            j, filas = i + 2, []
            while j < len(lineas) and lineas[j].startswith("|"):
                filas.append([c.strip() for c in re.split(r"(?<!\\)\|", lineas[j].strip().strip("|"))])
                j += 1
            out.append("<div class='tabla'><table><thead><tr>" + "".join(f"<th>{md_inline(c)}</th>" for c in cab) +
                       "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{md_inline(c)}</td>" for c in f) + "</tr>" for f in filas) +
                       "</tbody></table></div>")
            i = j
            continue
        m = re.match(r"^(#{1,4}) (.*)", l)
        if m:
            n = len(m.group(1))
            if not (sin_h1 and n == 1):
                out.append(f"<h{min(n+2,6)}>{md_inline(m.group(2))}</h{min(n+2,6)}>")
            i += 1
            continue
        if re.match(r"^\s*([-*]|\d+\.) ", l):
            orden = bool(re.match(r"^\s*\d+\.", l))
            j, items = i, []
            while j < len(lineas) and re.match(r"^\s*([-*]|\d+\.) ", lineas[j]):
                items.append(re.sub(r"^\s*([-*]|\d+\.) ", "", lineas[j]))
                j += 1
            t = "ol" if orden else "ul"
            out.append(f"<{t}>" + "".join(f"<li>{md_inline(x)}</li>" for x in items) + f"</{t}>")
            i = j
            continue
        if l.startswith(">"):
            out.append(f"<blockquote>{md_inline(l.lstrip('> '))}</blockquote>")
            i += 1
            continue
        if l.strip() and l.strip() != "---":
            j, par = i, []
            while j < len(lineas) and lineas[j].strip() and not lineas[j].startswith(("|", "#", "```", ">")) and not re.match(r"^\s*([-*]|\d+\.) ", lineas[j]):
                par.append(lineas[j])
                j += 1
            out.append(f"<p>{md_inline(' '.join(par))}</p>")
            i = max(j, i + 1)
            continue
        i += 1
    return "\n".join(out)


def seccion_md(archivo, titulo_h2):
    """Texto de la sección «## titulo_h2…» hasta el siguiente «## »."""
    txt = (DOCS / archivo).read_text(encoding="utf-8")
    m = re.search(rf"^## {re.escape(titulo_h2)}.*?\n(.*?)(?=^## |\Z)", txt, re.S | re.M)
    return m.group(1) if m else ""


# ============================================================ cliente (imports reales)
def sin_prueba(p):
    return not re.search(r"\.test\.tsx?$", p.name) and "compartido" not in p.parts and p.name != "database.types.ts"


def archivos_ts(base):
    return sorted(p for p in base.rglob("*.ts*") if sin_prueba(p))


def resolver(origen: Path, destino: str):
    if not destino.startswith("."):
        return None
    base = (origen.parent / destino).resolve()
    for cand in (base, base.with_suffix(".ts"), base.with_suffix(".tsx"), base / "index.ts", base / "index.tsx"):
        if cand.is_file():
            return cand
    return None


def cabecera(p: Path):
    txt = p.read_text(encoding="utf-8")
    lineas = []
    for l in txt.split("\n")[:12]:
        s = l.strip()
        if s.startswith(("//", "/*", "*")):
            s = re.sub(r"^(//|/\*\*?|\*/?)\s?", "", s).strip()
            if s:
                lineas.append(s)
        elif s.startswith(("import", "export", "'", '"')) or not s:
            if lineas:
                break
        else:
            break
    t = " ".join(lineas)
    return t[:300] + ("…" if len(t) > 300 else "")


def bloques_exportados(txt):
    """Para archivos de lib/api: cada `export` con las tablas y RPC que usa (así una pantalla que importa
    una sola función no hereda todas las tablas del archivo)."""
    partes = re.split(r"(?m)^(?=export )", txt)
    res = {}
    for b in partes:
        m = re.match(r"export (?:async )?(?:function|const|type|interface)\s+(\w+)", b)
        if not m:
            continue
        res[m.group(1)] = {
            "rpcs": set(re.findall(r"""\brpc(?:<[^>]*>)?\(\s*['"]([a-z_]+)['"]""", b)),
            "tablas": set(re.findall(r"""\.from\(\s*['"]([a-z_]+)['"]\s*\)""", b)),
        }
    return res


def analizar_cliente():
    info = {}
    for p in archivos_ts(SRC):
        txt = p.read_text(encoding="utf-8")
        imps, nombres = [], {}
        for m in re.finditer(r"""import\s+(type\s+)?(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\}|\*\s+as\s+\w+)?\s*from\s+['"]([^'"]+)['"]""", txt):
            r = resolver(p, m.group(4))
            if r and sin_prueba(r):
                imps.append(r)
                if m.group(3):
                    ns = [x.strip().split(" as ")[0].replace("type ", "").strip() for x in m.group(3).split(",") if x.strip()]
                    nombres.setdefault(r, set()).update(ns)
                else:
                    nombres.setdefault(r, None)
        info[p] = {
            "imports": imps,
            "nombres": nombres,
            "rpcs": sorted(set(re.findall(r"""\brpc(?:<[^>]*>)?\(\s*['"]([a-z_]+)['"]""", txt))),
            "tablas": sorted(set(re.findall(r"""\.from\(\s*['"]([a-z_]+)['"]\s*\)""", txt))),
            "bloques": bloques_exportados(txt) if p.parent.name == "api" else {},
            "buckets": sorted(set(re.findall(r"""['"](avatares|portadas|plantillas|constancias)['"]""", txt))) if "almacenamiento" in p.name else [],
            "doc": cabecera(p),
        }
    return info


def usos_de(info, origen, destino):
    """(rpcs, tablas) que `origen` usa de `destino`: solo las funciones importadas si destino es de lib/api."""
    i = info[destino]
    if not i["bloques"]:
        return set(i["rpcs"]), set(i["tablas"])
    nombres = info[origen]["nombres"].get(destino)
    if nombres is None:
        return set(i["rpcs"]), set(i["tablas"])
    rp, tb = set(), set()
    for n in nombres:
        b = i["bloques"].get(n)
        if b:
            rp |= b["rpcs"]; tb |= b["tablas"]
    return rp, tb


# ============================================================ base de datos
def analizar_dicc():
    txt = (DOCS / "16-diccionario-de-datos.md").read_text(encoding="utf-8")
    tablas, vistas = {}, {}
    for m in re.finditer(r"^### `(\w+)`( \(vista\))?\n(.*?)(?=^### |^## |\Z)", txt, re.S | re.M):
        nombre, es_vista, cuerpo = m.group(1), bool(m.group(2)), m.group(3)
        if nombre in ("auth_users",):
            continue
        desc = next((l.strip() for l in cuerpo.split("\n") if l.strip() and not l.startswith(("RLS", ">", "|"))), "")
        cols = []
        for fila in re.findall(r"^\| `(\w+)` \| ([^|]+) \| (sí|no) \|([^|]*)\|(.*)\|$", cuerpo, re.M):
            cols.append({"n": fila[0], "t": fila[1].strip(), "nulo": fila[2] == "sí", "def": fila[3].strip().strip("`"), "nota": fila[4].strip()})
        fks = re.findall(r"→ `(\w+)`", cuerpo)
        pol = re.search(r"RLS activa, (\d+) pol", cuerpo)
        trig = re.findall(r"\*\*Triggers:\*\* (.*)", cuerpo)
        (vistas if es_vista else tablas)[nombre] = {"desc": desc, "cols": cols, "fks": sorted(set(fks)), "pol": int(pol.group(1)) if pol else 0,
                                                    "trig": re.findall(r"`(\w+)` →", trig[0]) if trig else []}
    funcs = {}
    for cat_m in re.finditer(r"^### (RPC para la app \(`anon` y `authenticated`\)|RPC para la app \(`authenticated`\)|Internas[^\n]*|Funciones de trigger)[^\n]*\n(.*?)(?=^### |^## |\Z)", txt, re.S | re.M):
        cat = "rpc" if cat_m.group(1).startswith("RPC") else ("trigger" if cat_m.group(1).startswith("Funciones de") else "interna")
        for f in re.findall(r"^\| `(\w+)`\((.*?)\) \| `?(.*?)`? \| (definer|invoker) \| (\w+) \|$", cat_m.group(2), re.M):
            funcs[f[0]] = {"cat": cat, "args": f[1], "ret": f[2], "seg": f[3]}
    return tablas, vistas, funcs


def contratos():
    out = {}
    for l in (DOCS / "05-contratos-rpc.md").read_text(encoding="utf-8").split("\n"):
        m = re.match(r"^\| `(\w+)`(?: / `(\w+)`)? \| (.*?) \| (.*?) \| (.*?) \| ([^|]*) \|$", l)
        if m:
            d = {"entradas": m.group(3), "salida": m.group(4), "valida": m.group(5), "rol": m.group(6)}
            out[m.group(1)] = d
            if m.group(2):
                out[m.group(2)] = d
    return out


def cuerpos_funciones(nombres):
    """Cuerpo de la última definición de cada función (por orden de migración)."""
    res = {}
    for f in sorted(MIG.glob("*.sql")):
        txt = f.read_text(encoding="utf-8")
        for m in re.finditer(r"create (?:or replace )?function public\.(\w+)\s*\(", txt, re.I):
            if m.group(1) in nombres:
                ini = m.end()
                a = re.search(r"\$(\w*)\$", txt[ini:])
                if not a:
                    continue
                etiqueta = a.group(0)
                s = ini + a.end()
                fin = txt.find(etiqueta, s)
                res[m.group(1)] = txt[s:fin] if fin > 0 else ""
    return res


def tablas_de(cuerpo, conocidas):
    hallados = set()
    for m in re.finditer(r"\b(?:from|join|into|update|delete from)\s+(?:public\.)?(\w+)", cuerpo, re.I):
        if m.group(1) in conocidas:
            hallados.add(m.group(1))
    return sorted(hallados)


# ============================================================ catálogos manuales (sentido de cada área)
AREAS = {
    "cuenta": ("Cuenta y sesión", "Entrar, registrarse, recuperar contraseña, perfil, avisos y privacidad.", "P1 · P2 · P3 · P4 · P34 · privacidad", "Todos"),
    "eventos": ("Catálogo de eventos", "Lo primero que ve cualquier visitante: buscador, filtros y el detalle de un evento o actividad con su botón de inscripción.", "P5 · P6 · P7", "ANON y todos"),
    "inscripciones": ("Mis inscripciones", "Lo que el participante reservó, en lista y en calendario; desde aquí cancela.", "P8 · P9", "Participante"),
    "credencial": ("Gafete con QR", "El QR personal para entrar; funciona sin red y se descarga en PDF.", "P10", "Participante"),
    "solicitudes": ("Solicitar eventos", "Pedir autorización para organizar un evento (y registrar la organización) y seguir su estado.", "P12 · P13", "Participante"),
    "organizar": ("Organizar eventos", "Todo lo del organizador y su equipo: editar, actividades, sesiones, colaboradores, inscritos, reportes, conflictos y descripción del responsable.", "P14–P18 · P21 · P22 · P31 · P35 (sesiones) · unirse", "ORG · RESP · STAFF"),
    "acceso": ("Control de acceso", "El escáner de la puerta: leer QR, registro manual, entrada excepcional y la cola sin conexión.", "P23 · P24 · P25 · P26 · P27", "STAFF · RESP · ORG"),
    "constancias": ("Plantillas y constancias", "Diseñar plantillas, emitir constancias, que cada quien las descargue y verificación pública por folio.", "P11 · P19 · P20 · verificar", "ORG · Participante · ANON"),
    "admin": ("Administración", "Resolver solicitudes, supervisar, suspender y reactivar, y la bitácora.", "P28 · P29 · P30 · P32", "ADM"),
}
CATEGORIA_LIB = {
    "api": "Capa de datos", "supabase": "Capa de datos", "errores": "Reglas puras", "erroresAuth": "Reglas puras",
    "offline": "Sin conexión", "almacen": "Sin conexión", "sincronizacion": "Sin conexión", "ids": "Sin conexión", "segundoPlano": "Sin conexión",
    "acceso": "Sin conexión", "registroErrores": "Observabilidad", "estilo": "Presentación", "boleto": "Presentación", "fechas": "Presentación",
    "ahora": "Presentación", "volver": "Presentación", "portapapeles": "Presentación", "redLocal": "Presentación", "avatar": "Presentación",
}
EXTRA_DESC = {
    "supabase": "Crea el cliente de Supabase con la llave publicable y el JWT del usuario. Es el único lugar que lo hace.",
}
BUCKETS = {"avatares": "Foto de perfil (privado)", "portadas": "Imagen del evento (público)", "plantillas": "Fondos de plantillas (privado)", "constancias": "PDF emitidos (privado)"}

NAVEGACION = [
    ("inicio", "Qué es Eventia"), ("mapa", "El mapa general"), ("viaje", "Cómo viaja una acción"),
    ("areas", "Pantallas por área"), ("modulos", "Módulos del cliente"), ("servidor", "El servidor"),
    ("tablas", "Datos: tablas"), ("vistas", "Datos: vistas"), ("rpc", "Funciones (RPC)"),
    ("flujos", "Flujos (secuencias)"), ("estados", "Estados"), ("diseno", "Diseño"), ("variables", "Variables"), ("glosario", "Glosario"),
]


def chip(tipo, nombre, etiqueta=None):
    return f"<a class='chip {tipo}' href='#{tipo}-{esc(nombre)}'>{esc(etiqueta or nombre)}</a>"


def main():
    con_diagramas = "--sin-diagramas" not in sys.argv
    cli = analizar_cliente()
    tablas, vistas, funcs = analizar_dicc()
    contr = contratos()
    rpcs = sorted(n for n, f in funcs.items() if f["cat"] == "rpc")
    cuerpos = cuerpos_funciones(set(funcs))
    conocidas = set(tablas) | set(vistas)
    f_tablas = {n: tablas_de(cuerpos.get(n, ""), conocidas) for n in funcs}

    def rel(p):
        return p.relative_to(SRC).as_posix()

    # ---- módulos lib
    libs = {p: i for p, i in cli.items() if p.parent in (SRC / "lib", SRC / "lib" / "api")}
    nombre_lib = lambda p: ("api/" + p.stem) if p.parent.name == "api" else p.stem
    usados_por = defaultdict(set)
    for p, i in cli.items():
        for d in i["imports"]:
            usados_por[d].add(p)

    def dueno(p):
        """Nombre de la tarjeta a la que pertenece un archivo (lib/…, área de rutas, app o componentes)."""
        r = p.relative_to(SRC).parts
        if r[0] == "lib":
            return ("modulo", nombre_lib(p))
        if r[0] == "routes" and len(r) > 2:
            return ("area", r[1])
        if r[0] == "routes":
            return ("otro", "routes")
        return ("otro", r[0])

    # ---- áreas de pantallas
    area_info = {}
    for area in AREAS:
        base = SRC / "routes" / area
        arch = [p for p in cli if base in p.parents]
        pantallas = sorted({p.stem for p in arch if p.stem.startswith("Pantalla")})
        mods, rp, tb = set(), set(), set()
        for p in arch:
            for d in cli[p]["imports"]:
                if d.parts[len(SRC.parts)] == "lib":
                    mods.add(nombre_lib(d))
                    a, b = usos_de(cli, p, d)
                    rp |= a; tb |= b
            rp |= set(cli[p]["rpcs"]); tb |= set(cli[p]["tablas"])
        area_info[area] = {"pantallas": pantallas, "mods": sorted(mods), "rpcs": sorted(rp), "tablas": sorted(tb), "archivos": len(arch)}
    error_area = [p for p in cli if p.name == "PantallaError.tsx"]
    # pantallas por RPC / tabla (para los índices inversos)
    rpc_areas, tabla_areas = defaultdict(set), defaultdict(set)
    for a, d in area_info.items():
        for r in d["rpcs"]:
            rpc_areas[r].add(a)
        for t in d["tablas"]:
            tabla_areas[t].add(a)
    rpc_mods, tabla_mods = defaultdict(set), defaultdict(set)
    for p, i in libs.items():
        for r in i["rpcs"]:
            rpc_mods[r].add(nombre_lib(p))
        for t in i["tablas"]:
            tabla_mods[t].add(nombre_lib(p))
    tabla_rpcs, vista_rpcs = defaultdict(set), defaultdict(set)
    for n in funcs:
        for t in f_tablas[n]:
            (tabla_rpcs if t in tablas else vista_rpcs)[t].add(n)

    # ---- diagramas
    bloques, titulos, destino = [], [], {}

    def pedir(clave, titulo, codigo):
        destino[clave] = len(bloques)
        bloques.append(codigo)
        titulos.append(titulo)

    def del_md(archivo, patron_h):
        txt = (DOCS / archivo).read_text(encoding="utf-8")
        return [(m.group(1).strip(), m.group(2)) for m in re.finditer(patron_h, txt, re.S | re.M)]

    # secuencias: «## n. Título» + bloque
    secu = []
    for arch, prefijo in (("03-diagramas-secuencia.md", "03"), ("22-secuencias-complementarias.md", "22")):
        txt = (DOCS / arch).read_text(encoding="utf-8")
        for m in re.finditer(r"^#{2,3} ([^\n]+)\n(.*?)```mermaid\n(.*?)```", txt, re.S | re.M):
            tit = m.group(1).strip()
            if re.match(r"^(\d|S\d)", tit) or tit.startswith("8b"):
                meta = next((l for l in m.group(2).split("\n") if l.strip()), "")
                secu.append((f"{prefijo}-{len(secu)}", tit, meta, m.group(3)))
    estados = []
    txt = (DOCS / "04-estados.md").read_text(encoding="utf-8")
    for m in re.finditer(r"^## ([^\n]+)\n(.*?)```mermaid\n(.*?)```(.*?)(?=^## |\Z)", txt, re.S | re.M):
        estados.append((m.group(1).strip(), m.group(3), m.group(4).strip()))
    arq = {}
    txt = (DOCS / "17-arquitectura.md").read_text(encoding="utf-8")
    for m in re.finditer(r"^## (\d+)\. ([^\n]+)\n(.*?)(?=^## |\Z)", txt, re.S | re.M):
        b = re.findall(r"```mermaid\n(.*?)```", m.group(3), re.S)
        if b:
            arq[int(m.group(1))] = (m.group(2), b)
    er = re.search(r"```mermaid\n(erDiagram.*?)```", (DOCS / "16-diccionario-de-datos.md").read_text(encoding="utf-8"), re.S).group(1)
    clases = re.findall(r"```mermaid\n(.*?)```", (DOCS / "24-diagrama-de-clases.md").read_text(encoding="utf-8"), re.S)
    mapa_general = """flowchart TB
    U(["Personas<br/>ANON · PART · STAFF · RESP · ORG · ADM"])
    NL["Netlify<br/>sirve los archivos"]
    subgraph PWA["PWA en el navegador (frontend/)"]
        P["Pantallas<br/>src/routes · 9 áreas"]
        R["Reglas puras<br/>src/lib: inscripcion, acceso, offline…"]
        D["Capa de datos<br/>src/lib/api: rpc, eventos, personal…"]
        A[("IndexedDB<br/>cola · precarga · gafete")]
        SW["Service Worker<br/>abre la app sin red"]
    end
    subgraph SB["Supabase (backend/)"]
        AU["Auth<br/>sesión y JWT"]
        API["API REST / RPC"]
        DB[("PostgreSQL<br/>19 tablas · RLS · funciones RPC")]
        ST[("Storage<br/>4 buckets")]
        EF["Edge Function<br/>generar_constancias"]
    end
    U --> P
    NL -.-> SW
    SW -.-> P
    P --> R
    P --> D
    P --> A
    R --> A
    D --> AU
    D --> API
    D --> ST
    D --> EF
    API --> DB
    EF --> DB
    EF --> ST"""
    pedir("mapa", "Mapa general", mapa_general)
    for n in (1, 2, 4, 6, 7, 8, 9):
        if n in arq:
            for k, b in enumerate(arq[n][1]):
                pedir(f"arq{n}_{k}", arq[n][0], b)
    pedir("er", "Entidad-relación", er)
    for k, c in enumerate(clases):
        pedir(f"clases{k}", "Diagrama de clases", c)
    for clave, tit, meta, cod in secu:
        pedir(f"sec_{clave}", tit, cod)
    for k, (tit, cod, _) in enumerate(estados):
        pedir(f"est{k}", tit, cod)

    svgs = [None] * len(bloques)
    if con_diagramas:
        from render_mermaid import renderizar
        svgs = renderizar(bloques)
        malos = [titulos[i] for i, s in enumerate(svgs) if not s]
        if malos:
            print("Diagramas con error:", malos, file=sys.stderr)

    def diagrama(clave, pie=""):
        i = destino[clave]
        s = svgs[i]
        cuerpo = s if s else f"<pre class='fallo'>{esc(bloques[i])}</pre>"
        return f"<figure class='diagrama'><div class='lienzo'>{cuerpo}</div>{('<figcaption>' + md_inline(pie) + '</figcaption>') if pie else ''}</figure>"

    # =========================================================== HTML
    H = []
    ap = H.append
    hoy = date.today().isoformat()

    ap(f"""<section id="inicio"><h2>1 · Qué es Eventia</h2>
<p class="lead"><strong>Eventia</strong> es una aplicación web instalable (PWA) para gestionar los eventos de una institución: publicar un catálogo, solicitar y aprobar eventos, inscribirse con control de cupo, mostrar un QR en la puerta, registrar la asistencia (incluso sin internet), emitir constancias verificables y consultar reportes. Es un proyecto académico de la UADY.</p>
<div class="tres">
<div class="tarjeta"><h4>Inscripción</h4><p>La <strong>reserva</strong> de un lugar. Ocupa aforo. Tabla <a class="chip tabla" href="#tabla-inscripciones">inscripciones</a>.</p></div>
<div class="tarjeta"><h4>Credencial</h4><p>El <strong>QR personal</strong>: un código aleatorio y revocable. Tabla <a class="chip tabla" href="#tabla-credenciales">credenciales</a>.</p></div>
<div class="tarjeta"><h4>Asistencia</h4><p>El <strong>acceso real</strong>, registrado al escanear. Tabla <a class="chip tabla" href="#tabla-asistencias">asistencias</a>.</p></div>
</div>
<p class="nota">Estas tres cosas <strong>nunca se mezclan</strong>: reservar no es entrar, y la constancia depende de haber entrado.</p>
<h3>Quién usa la app</h3>
<div class="tabla"><table><thead><tr><th>Rol</th><th>Qué hace</th></tr></thead><tbody>
<tr><td><span class="rol">ANON</span></td><td>Sin cuenta: ve el catálogo, verifica constancias, se registra.</td></tr>
<tr><td><span class="rol">PART</span> Participante</td><td>Toda cuenta: se inscribe, muestra su gafete, descarga constancias, solicita eventos.</td></tr>
<tr><td><span class="rol">STAFF</span> Apoyo</td><td>Escanea la asistencia en su evento.</td></tr>
<tr><td><span class="rol">RESP</span> Responsable</td><td>Una actividad: inscritos, reportes, descripción, escáner.</td></tr>
<tr><td><span class="rol">ORG</span> Organizador</td><td>Su evento: edición, actividades, equipo, plantillas, constancias, conflictos.</td></tr>
<tr><td><span class="rol">ADM</span> Administrador</td><td>La plataforma: aprueba solicitudes, supervisa, suspende, revoca QR.</td></tr>
</tbody></table></div>
<h3>Stack</h3><p>React + TypeScript + Vite (la PWA) · Supabase: PostgreSQL con RLS, Auth, Storage y una Edge Function · pruebas con Vitest, pgTAP y Playwright · despliegue en Netlify.</p>
<h3>Cómo está organizado el repositorio</h3>
<div class="tabla"><table><thead><tr><th>Carpeta</th><th>Qué contiene</th></tr></thead><tbody>
<tr><td><code>frontend/</code></td><td>La PWA. Es lo único que se despliega.</td></tr>
<tr><td><code>backend/</code></td><td>Solo Supabase: migraciones, funciones, pruebas de BD, datos de ejemplo.</td></tr>
<tr><td><code>docs/</code></td><td>Documentación técnica (la fuente de verdad).</td></tr>
<tr><td><code>Documentacion academica/</code></td><td>Paquete de entrega (manual, pruebas, este documento).</td></tr>
</tbody></table></div>
</section>""")

    ap("""<section id="mapa"><h2>2 · El mapa general</h2>
<p>Las partes de Eventia y cómo se hablan. Lee el diagrama de arriba hacia abajo: una persona usa una <strong>pantalla</strong>; la pantalla consulta <strong>reglas puras</strong> para saber qué ofrecer y pide los datos a la <strong>capa de datos</strong>; ésta habla con <strong>Supabase</strong>, que es quien decide de verdad.</p>""")
    ap(diagrama("mapa", "Lo que no puede fallar vive en el servidor: la pantalla oculta lo que no corresponde, pero la base lo vuelve a rechazar (RLS + RPC)."))
    for n, rotulo in ((1, "Contexto"), (2, "Contenedores"), (4, "Capas del cliente")):
        if f"arq{n}_0" in destino:
            ap(f"<h3>{rotulo}</h3>" + diagrama(f"arq{n}_0"))
    ap("<h3>Seguridad en capas</h3><p>Una petición pasa por todas estas capas; la interfaz es solo comodidad.</p>" + (diagrama("arq8_0") if "arq8_0" in destino else ""))
    ap("</section>")

    ap(f"""<section id="viaje"><h2>3 · Cómo viaja una acción</h2>
<p>Ejemplo: <strong>inscribirse</strong>. Es la misma ruta para casi todo lo que escribe datos.</p>
<ol class="pasos">
<li><strong>Pantalla</strong> — {chip('area','eventos','Catálogo de eventos')} (con las piezas de {chip('area','inscripciones','Mis inscripciones')}) muestra el botón porque <a class="chip modulo" href="#modulo-inscripcion">inscripcion</a> decide qué ofrecer (inscribirme, cancelar, sin cupo…).</li>
<li><strong>Capa de datos</strong> — la pantalla llama <code>rpc('inscribirse', …)</code> de <a class="chip modulo" href="#modulo-api/rpc">api/rpc</a>, el único punto de llamadas.</li>
<li><strong>Cliente Supabase</strong> — <a class="chip modulo" href="#modulo-supabase">supabase</a> agrega el JWT de la persona (nunca <code>service_role</code>).</li>
<li><strong>Función en la base</strong> — {chip('rpc','inscribirse')} comprueba que la cuenta esté activa, el evento publicado, el horario libre y <strong>bloquea</strong> la fila del evento para contar el aforo sin que dos personas se lleven el último lugar.</li>
<li><strong>Datos</strong> — escribe en {chip('tabla','inscripciones')} y crea un aviso en {chip('tabla','notificaciones')}, todo en la misma transacción (otras funciones, como suspender o resolver una solicitud, además dejan rastro en {chip('tabla','auditoria')}).</li>
<li><strong>Respuesta</strong> — vuelve <code>inscripcion_id</code> y los cupos restantes, o un código de error que <a class="chip modulo" href="#modulo-errores">errores</a> traduce a texto en español.</li>
</ol>""")
    if "arq9_0" in destino:
        ap(diagrama("arq9_0"))
    ap("</section>")

    # ---- áreas
    ap('<section id="areas"><h2>4 · Pantallas por área</h2><p>Las pantallas se agrupan en 9 áreas (carpetas de <code>src/routes</code>). Cada tarjeta dice qué hace el área y con qué se conecta: los módulos que importa, las funciones del servidor que llama y las tablas que consulta.</p>')
    for area, (nombre, desc, pants, roles) in AREAS.items():
        d = area_info[area]
        ap(f"""<article class="modulo-card" id="area-{area}">
<header><h3>{esc(nombre)}</h3><span class="etq">src/routes/{area}</span></header>
<p>{esc(desc)}</p>
<dl>
<dt>Pantallas</dt><dd>{esc(pants)} <span class="peq">({', '.join(esc(x.replace('Pantalla','')) for x in d['pantallas'])})</span></dd>
<dt>Quién la usa</dt><dd>{esc(roles)}</dd>
<dt>Usa los módulos</dt><dd>{' '.join(chip('modulo', m) for m in d['mods']) or '—'}</dd>
<dt>Llama a las funciones</dt><dd>{' '.join(chip('rpc', r) for r in d['rpcs']) or '<span class="peq">ninguna directamente (lee vistas y tablas)</span>'}</dd>
<dt>Consulta</dt><dd>{' '.join(chip('tabla' if t in tablas else 'vista', t) for t in d['tablas']) or '—'}</dd>
</dl></article>""")
    ap('<article class="modulo-card" id="area-app"><header><h3>Estructura de la app</h3><span class="etq">src/app · src/components</span></header>'
       '<p><strong>router.tsx</strong> define las rutas y carga cada pantalla bajo demanda; <strong>sesion.tsx</strong> mantiene la sesión; <strong>RequiereSesion</strong> y <strong>SoloAdmin</strong> protegen rutas; <strong>BarraNavegacion</strong> y <strong>navegacion.ts</strong> arman las pestañas según el rol. Los componentes compartidos son <strong>LogoVisor</strong>, <strong>Icono</strong>, <strong>CodigoBarras</strong> y <strong>SelectorPaleta</strong>.</p></article>')
    ap("<h3>Mapa de navegación por rol</h3>" + (diagrama("arq6_0") if "arq6_0" in destino else "") + "<h3>Casos de uso por rol</h3>" + (diagrama("arq7_0") if "arq7_0" in destino else ""))
    ap("</section>")

    # ---- módulos lib
    ap('<section id="modulos"><h2>5 · Módulos del cliente (<code>src/lib</code>)</h2><p>La lógica de la app. Cada módulo tiene una sola responsabilidad y una prueba <code>*.test.ts</code>. <strong>Las dependencias solo bajan</strong>: las pantallas usan módulos; los módulos de datos hablan con Supabase; ninguna pantalla toca Supabase directo (lo impide ESLint).</p>' + diagrama("clases1", "Quién depende de quién en la PWA. Las flechas solo bajan."))
    cat_orden = ["Capa de datos", "Reglas puras", "Sin conexión", "Observabilidad", "Presentación"]
    grupos = defaultdict(list)
    for p in sorted(libs, key=lambda x: nombre_lib(x)):
        n = nombre_lib(p)
        cat = "Capa de datos" if n.startswith("api/") or n == "supabase" else CATEGORIA_LIB.get(n, "Reglas puras")
        grupos[cat].append(p)
    for cat in cat_orden:
        ap(f"<h3>{cat}</h3>")
        for p in grupos.get(cat, []):
            n = nombre_lib(p)
            i = cli[p]
            usa = sorted({nombre_lib(d) for d in i["imports"] if d in libs})
            usan_m = sorted({nombre_lib(u) for u in usados_por[p] if u in libs})
            usan_a = sorted({a for u in usados_por[p] for k, a in [dueno(u)] if k == "area"})
            otros = sorted({dueno(u)[1] for u in usados_por[p] if dueno(u)[0] == "otro"})
            desc = EXTRA_DESC.get(n) or i["doc"] or "—"
            ap(f"""<article class="modulo-card" id="modulo-{esc(n)}">
<header><h3>{esc(n)}</h3><span class="etq">src/lib/{esc(rel(p)[4:])}</span></header>
<p>{esc(desc)}</p>
<dl>
<dt>Usa</dt><dd>{' '.join(chip('modulo', u) for u in usa) or '<span class="peq">nada más de la app</span>'}</dd>
<dt>Lo usan</dt><dd>{' '.join(chip('area', a, AREAS[a][0]) for a in usan_a)} {' '.join(chip('modulo', u) for u in usan_m)} {' '.join('<span class="chip otro">'+esc(o)+'</span>' for o in otros) or ''}{'' if (usan_a or usan_m or otros) else '<span class="peq">solo sus pruebas</span>'}</dd>
{('<dt>Llama a</dt><dd>' + ' '.join(chip('rpc', r) for r in i['rpcs']) + '</dd>') if i['rpcs'] else ''}
{('<dt>Consulta</dt><dd>' + ' '.join(chip('tabla' if t in tablas else 'vista', t) for t in i['tablas']) + '</dd>') if i['tablas'] else ''}
{('<dt>Buckets</dt><dd>' + ' '.join('<span class="chip bucket">'+b+'</span>' for b in i['buckets']) + '</dd>') if i['buckets'] else ''}
</dl></article>""")
    ap("</section>")

    # ---- servidor
    ap("""<section id="servidor"><h2>6 · El servidor (<code>backend/</code>)</h2>
<p>Todo el negocio que importa vive aquí. Se organiza en capas: <strong>privilegios</strong> (qué puede leer o escribir cada rol por tabla y columna), <strong>RLS</strong> (qué filas ve cada quien), <strong>funciones RPC</strong> (la única vía de escritura de negocio) y <strong>restricciones y triggers</strong> (reglas que nadie puede saltarse).</p>
<div class="tres">
<div class="tarjeta"><h4>PostgreSQL</h4><p>19 tablas, 7 vistas, 82 funciones. Se construye con 28 migraciones y se prueba con pgTAP.</p></div>
<div class="tarjeta"><h4>Auth</h4><p>Cuentas y sesiones. Un trigger crea el perfil y la credencial al registrarse.</p></div>
<div class="tarjeta"><h4>Storage</h4><p>4 buckets: avatares, portadas, plantillas y constancias, con políticas por ruta.</p></div>
</div>
<article class="modulo-card" id="edge-generar_constancias"><header><h3>generar_constancias</h3><span class="etq">Edge Function (Deno)</span></header>
<p>Arma los PDF de las constancias con la plantilla con que se emitieron. Recibe <code>{evento_id, folios[]}</code> y el JWT de quien invoca; pide los datos a la RPC """ + chip('rpc', 'datos_constancias') + """ (la base decide el permiso), compone el PDF con el código compartido <code>composicion.ts</code> y lo sube al bucket <span class="chip bucket">constancias</span>.</p>
<dl><dt>Conectada con</dt><dd>""" + chip('rpc', 'datos_constancias') + " " + chip('rpc', 'emitir_constancias') + " " + chip('tabla', 'constancias') + " " + chip('tabla', 'plantillas') + """ <span class="chip bucket">constancias</span> <span class="chip bucket">plantillas</span></dd>
<dt>La llama</dt><dd>""" + chip('area', 'constancias', 'Plantillas y constancias') + " " + chip('modulo', 'constancias') + """</dd></dl></article>
<h3>Buckets de Storage</h3><div class="tabla"><table><thead><tr><th>Bucket</th><th>Contenido</th><th>Lo usa</th></tr></thead><tbody>""" +
       "".join(f"<tr><td><span class='chip bucket'>{b}</span></td><td>{esc(d)}</td><td>{chip('modulo','api/almacenamiento')} {chip('modulo','avatar') if b=='avatares' else ''}</td></tr>" for b, d in BUCKETS.items()) +
       "</tbody></table></div></section>")

    # ---- tablas
    ap('<section id="tablas"><h2>7 · Datos: tablas</h2><p>Cada tarjeta dice qué guarda la tabla, con qué otras se relaciona, qué funciones la tocan y qué pantallas la leen. Despliega «Columnas» para ver el detalle (el diccionario completo está en <code>docs/16</code>).</p>')
    ap("<h3>Diagrama entidad-relación</h3>" + diagrama("er", "Cardinalidad desde la llave foránea. Las vistas no aparecen."))
    entrantes = defaultdict(set)
    for t, d in tablas.items():
        for f in d["fks"]:
            if f != t:
                entrantes[f].add(t)
    for t in sorted(tablas):
        d = tablas[t]
        cols_h = "".join(f"<tr><td><code>{esc(c['n'])}</code></td><td>{esc(c['t'])}</td><td>{'sí' if c['nulo'] else 'no'}</td><td>{md_inline(c['nota'])}</td></tr>" for c in d["cols"])
        ap(f"""<article class="modulo-card" id="tabla-{t}">
<header><h3>{t}</h3><span class="etq">tabla · RLS {d['pol']} política(s)</span></header>
<p>{md_inline(d['desc'])}</p>
<dl>
<dt>Se relaciona con</dt><dd>{' '.join(chip('tabla', f) for f in d['fks'] if f in tablas and f != t) or '<span class="peq">ninguna por llave foránea</span>'}{' <span class="peq">(y consigo misma)</span>' if t in d['fks'] else ''}{' <span class="chip otro">auth.users</span>' if t == 'perfiles' else ''}</dd>
<dt>Se relacionan con ella</dt><dd>{' '.join(chip('tabla', e) for e in sorted(entrantes[t])) or '<span class="peq">nadie</span>'}</dd>
<dt>Funciones que la tocan</dt><dd>{' '.join(chip('rpc', r) for r in sorted(tabla_rpcs[t]) if funcs[r]['cat']=='rpc') or '<span class="peq">ninguna RPC (se lee con RLS o la toca un trigger)</span>'}</dd>
<dt>Triggers</dt><dd>{' '.join('<code>'+esc(x)+'</code>' for x in d['trig']) or '—'}</dd>
<dt>La leen</dt><dd>{' '.join(chip('area', a, AREAS[a][0]) for a in sorted(tabla_areas[t])) or ''} {' '.join(chip('modulo', m) for m in sorted(tabla_mods[t]))}{'' if (tabla_areas[t] or tabla_mods[t]) else '<span class="peq">solo la base (nada del cliente la consulta directo)</span>'}</dd>
</dl>
<details><summary>Columnas ({len(d['cols'])})</summary><div class="tabla"><table><thead><tr><th>Columna</th><th>Tipo</th><th>Nulo</th><th>Notas</th></tr></thead><tbody>{cols_h}</tbody></table></div></details>
</article>""")
    ap("<h3>Modelo de dominio (clases)</h3><p>La misma información vista como objetos de negocio, con sus operaciones.</p>" + diagrama("clases0") + "</section>")

    ap('<section id="vistas"><h2>8 · Datos: vistas</h2><p>Las vistas son lecturas ya filtradas: entregan solo lo que un rol puede ver. El cliente las consulta en lugar de las tablas.</p>')
    for v in sorted(vistas):
        d = vistas[v]
        base = sorted({t for t in tablas if re.search(rf"\b{t}\b", d['desc'])})
        ap(f"""<article class="modulo-card" id="vista-{v}"><header><h3>{v}</h3><span class="etq">vista</span></header><p>{md_inline(d['desc'])}</p>
<dl><dt>Columnas</dt><dd>{' '.join('<code>'+esc(c['n'])+'</code>' for c in d['cols'][:14])}{' …' if len(d['cols'])>14 else ''}</dd>
<dt>La leen</dt><dd>{' '.join(chip('area', a, AREAS[a][0]) for a in sorted(tabla_areas[v])) or ''} {' '.join(chip('modulo', m) for m in sorted(tabla_mods[v]))}{'' if (tabla_areas[v] or tabla_mods[v]) else '<span class="peq">solo funciones o políticas de la base</span>'}</dd>
<dt>Funciones que la usan</dt><dd>{' '.join(chip('rpc', r) for r in sorted(vista_rpcs[v]) if funcs[r]['cat']=='rpc') or '—'}</dd></dl></article>""")
    ap("</section>")

    # ---- rpc
    ap('<section id="rpc"><h2>9 · Funciones (RPC)</h2><p>Las únicas puertas de escritura del negocio (regla 2). Cada una valida quién es la persona, su rol y el estado de lo que toca, y devuelve un resultado o un código de error. Contratos completos en <code>docs/05</code>.</p>')
    temas = [("Solicitudes", ["crear_solicitud", "reenviar_solicitud", "resolver_solicitud"]),
             ("Eventos", ["cambiar_estado_evento", "configurar_evento", "editar_descripcion_actividad", "guardar_sesiones"]),
             ("Equipo", ["crear_invitacion", "revocar_invitacion", "canjear_invitacion", "asignar_responsable", "retirar_miembro", "equipo_evento", "invitaciones_evento"]),
             ("Inscripción", ["inscribirse", "cancelar_inscripcion"]),
             ("Credencial y asistencia", ["regenerar_credencial", "revocar_credencial", "gafetes_disponibles", "registrar_asistencia", "buscar_inscritos", "buscar_perfil_por_nombre", "buscar_perfil_por_correo", "capacidad_actividad"]),
             ("Sin conexión", ["snapshot_actividad", "sincronizar_asistencias", "resolver_conflicto_asistencia"]),
             ("Constancias", ["activar_plantilla", "destinatarios_constancia", "emitir_constancias", "datos_constancias", "mis_constancias", "verificar_folio"]),
             ("Reportes, avisos y administración", ["reporte_evento", "reporte_asistencia_detalle", "marcar_notificacion_leida", "suspender", "reactivar"])]
    cubiertas = {r for _, l in temas for r in l}
    resto = [r for r in rpcs if r not in cubiertas and not r.startswith(("es_", "tiene_", "esta_", "evento_tiene", "puede_", "contar_", "en_ventana"))]
    if resto:
        temas.append(("Otras", resto))
    for tema, lista in temas:
        ap(f"<h3>{tema}</h3>")
        for r in lista:
            if r not in funcs:
                continue
            c = contr.get(r, {})
            ap(f"""<article class="modulo-card" id="rpc-{r}"><header><h3>{r}</h3><span class="etq">RPC · {esc(funcs[r]['seg'])}</span></header>
<p>{md_inline(c.get('valida', ''))}</p>
<dl>
<dt>Recibe</dt><dd>{md_inline(c.get('entradas', '')) or '<code>' + esc(funcs[r]['args'][:140]) + '</code>'}</dd>
<dt>Devuelve</dt><dd>{md_inline(c.get('salida', '')) or '<code>' + esc(funcs[r]['ret'][:80]) + '</code>'}</dd>
<dt>Quién la usa</dt><dd>{md_inline(c.get('rol', '')) or '—'}</dd>
<dt>Toca</dt><dd>{' '.join(chip('tabla' if t in tablas else 'vista', t) for t in f_tablas[r]) or '<span class="peq">solo lógica</span>'}</dd>
<dt>La llaman</dt><dd>{' '.join(chip('area', a, AREAS[a][0]) for a in sorted(rpc_areas[r]))} {' '.join(chip('modulo', m) for m in sorted(rpc_mods[r]))}{'' if (rpc_areas[r] or rpc_mods[r]) else '<span class="peq">la Edge Function o ninguna pantalla directamente</span>'}</dd>
</dl></article>""")
    internas = sorted(n for n, f in funcs.items() if f["cat"] == "interna")
    triggers = sorted(n for n, f in funcs.items() if f["cat"] == "trigger")
    ayud = sorted(r for r in rpcs if r not in cubiertas and r not in resto)
    ap(f"<h3>Ayudantes de seguridad</h3><p>Funciones pequeñas que las políticas RLS y las RPC usan para decidir permisos; técnicamente se pueden llamar, pero no devuelven datos de negocio: {' '.join('<code>'+n+'</code>' for n in ayud)}.</p>")
    ap(f"<h3>Funciones internas y de trigger</h3><p>No las llama la app: las usan otras funciones, las políticas RLS o los triggers.</p><p><strong>Internas ({len(internas)}):</strong> {' '.join('<code>'+n+'</code>' for n in internas)}</p><p><strong>Triggers ({len(triggers)}):</strong> {' '.join('<code>'+n+'</code>' for n in triggers)}</p></section>")

    # ---- flujos
    ap('<section id="flujos"><h2>10 · Flujos (diagramas de secuencia)</h2><p>Quién le habla a quién, en orden, para cada cosa que se puede hacer. Haz clic en un título para abrir o cerrar el diagrama.</p>')
    for clave, tit, meta, cod in secu:
        abierto = ""
        ap(f"<details class='flujo'{abierto}><summary>{md_inline(tit)}</summary><p class='peq'>{md_inline(meta)}</p>{diagrama('sec_' + clave)}</details>")
    ap("</section>")

    ap('<section id="estados"><h2>11 · Estados</h2><p>Los ciclos de vida de las cosas importantes y qué los dispara.</p>')
    for k, (tit, cod, pie) in enumerate(estados):
        ap(f"<details class='flujo'><summary>{md_inline(tit)}</summary>{diagrama(f'est{k}', pie.split(chr(10))[0] if pie else '')}</details>")
    ap("</section>")

    # ---- diseño
    paletas = []
    for m in re.finditer(r"^\| `(\w+)` \| ([^|]+) \| (talón|código de barras) \| (claro|oscuro) \| `(#\w+)` \| `(#\w+)` \| ([^|]+) \| ([^|]+) \|$", (DOCS / "14-identidad-visual.md").read_text(encoding="utf-8"), re.M):
        paletas.append(m.groups())
    sw = ""
    for pid, nom, forma, tema, fondo, acento, cuerpos_, talones in paletas:
        cc = re.findall(r"#\w+", cuerpos_)[:4] + re.findall(r"#\w+", talones)[:4]
        puntos = "".join(f"<i style='background:{c}'></i>" for c in cc)
        sw += f"<div class='paleta' style='background:{fondo};color:#222'><b style='color:{acento}'>{esc(nom)}</b><span>{esc(forma)} · {esc(tema)}</span><div class='puntos'><i style='background:{acento}'></i>{puntos}</div><code>{pid}</code></div>"
    ap(f"""<section id="diseno"><h2>12 · Diseño</h2>
<p>Un solo estilo, <strong>«Ticket»</strong> (decisión D71): cada evento es un boleto de taquilla con talón perforado, y toda la app usa la misma cartulina, tipografía condensada y recuadro punteado. Hay <strong>11 paletas</strong> intercambiables que se guardan en el dispositivo (<code>localStorage</code>) y se aplican con <code>data-paleta</code>. Todas cumplen contraste AA (lo prueba <code>styles.test.ts</code>).</p>
<div class="paletas">{sw}</div>
<p class="nota">Módulos del diseño: {chip('modulo','estilo')} (paletas), {chip('modulo','boleto')} (cartulina, serie y barras del boleto), <code>estilos/ticket.css</code> y <code>estilos/paletas.css</code>, componente <code>SelectorPaleta</code>.</p>
<h3>Reglas de diseño</h3><ul>
<li>El estado <strong>nunca va solo en color</strong>: siempre color + ícono + texto (éxito ✓ verde, aviso ! ámbar, error ✕ rojo, neutro reloj).</li>
<li>Objetivos táctiles de 44 px; barra de navegación abajo en celular y riel lateral en escritorio.</li>
<li>Logo «Visor»; fechas en UTC en la base y mostradas en <code>America/Merida</code>.</li>
<li>Sin estrellas de calificación ni textos en inglés: toda la interfaz está en español.</li></ul></section>""")

    # ---- variables
    ap('<section id="variables"><h2>13 · Variables y configuración</h2>' +
       md_a_html(seccion_md("21-documentacion-completa.md", "7. Variables, constantes y configuración")) + "</section>")
    ap('<section id="glosario"><h2>14 · Glosario</h2>' + md_a_html(seccion_md("21-documentacion-completa.md", "8. Glosario")) + "</section>")

    # =========================================================== página
    nav = "".join(f"<a href='#{k}'>{esc(t)}</a>" for k, t in NAVEGACION)
    estilos = CSS
    doc = f"""<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Eventia · El proyecto explicado</title><style>{estilos}</style></head><body>
<header class="cab"><button id="menu" aria-label="Menú">☰</button><div class="marca"><b>Eventia</b> <span>el proyecto explicado</span></div>
<input id="buscar" type="search" placeholder="Buscar un módulo, tabla o función…" aria-label="Buscar"></header>
<div class="marco"><nav class="lado" id="lado">{nav}<p class="pie-lado">Generado el {hoy} desde el código y <code>docs/</code>.</p></nav>
<main id="contenido">{''.join(H)}</main></div>
<script>{JS}</script></body></html>"""
    SALIDA.write_text(doc, encoding="utf-8")
    if "--sin-pdf" not in sys.argv:
        import shutil, subprocess, tempfile
        nav_ = shutil.which("chromium") or shutil.which("google-chrome")
        if nav_:
            with tempfile.TemporaryDirectory() as tmp:
                pag = Path(tmp) / "pdf.html"
                pag.write_text(doc.replace("<details", "<details open"), encoding="utf-8")
                pdf = SALIDA.with_suffix(".pdf")
                subprocess.run([nav_, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                                f"--user-data-dir={tmp}/p", f"--print-to-pdf={pdf}", pag.as_uri()], check=True, capture_output=True)
                print(f"{pdf.relative_to(RAIZ)}: {pdf.stat().st_size // 1024} KB")
    kb = SALIDA.stat().st_size // 1024
    print(f"{SALIDA.relative_to(RAIZ)}: {kb} KB · {len(libs)} módulos · {len(tablas)} tablas · {len(vistas)} vistas · {len(rpcs)} RPC · {len(bloques)} diagramas")


CSS = """
:root{--fondo:#f5f1fb;--papel:#fffdf8;--tinta:#241a3d;--suave:#5d5273;--acento:#5b2a9e;--linea:#d9cfee;--chip:#efe6fb;--ok:#1d6b3a;--lado:#fbf8ff}
@media (prefers-color-scheme:dark){:root{--fondo:#16121f;--papel:#201a2e;--tinta:#efe9fb;--suave:#b9aed0;--acento:#c4a4ff;--linea:#3a3050;--chip:#2e2543;--lado:#1b1627}}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:70px}
body{margin:0;background:var(--fondo);color:var(--tinta);font:16px/1.6 system-ui,'Segoe UI',Roboto,Arial,sans-serif}
.cab{position:sticky;top:0;z-index:10;display:flex;gap:12px;align-items:center;padding:10px 16px;background:var(--papel);border-bottom:1px solid var(--linea)}
.cab .marca b{font-size:1.15rem;color:var(--acento)}.cab .marca span{color:var(--suave);margin-left:6px}
#buscar{margin-left:auto;width:min(360px,50vw);padding:8px 12px;border:1px solid var(--linea);border-radius:8px;background:var(--fondo);color:var(--tinta);font:inherit}
#menu{display:none;background:none;border:0;font-size:1.4rem;color:var(--tinta);cursor:pointer}
.marco{display:grid;grid-template-columns:230px 1fr;max-width:1400px;margin:0 auto}
.lado{position:sticky;top:57px;align-self:start;height:calc(100vh - 57px);overflow:auto;padding:16px 8px 16px 16px;background:var(--lado);border-right:1px solid var(--linea)}
.lado a{display:block;padding:6px 10px;border-radius:6px;color:var(--tinta);text-decoration:none;font-size:.93rem}
.lado a:hover,.lado a.act{background:var(--chip);color:var(--acento)}.pie-lado{font-size:.75rem;color:var(--suave);padding:10px}
main{padding:24px clamp(16px,4vw,48px);min-width:0}
section{margin-bottom:56px}h2{font-size:1.7rem;margin:0 0 12px;color:var(--acento);border-bottom:2px solid var(--linea);padding-bottom:6px}
h3{font-size:1.15rem;margin:28px 0 10px}h4{margin:0 0 4px}.lead{font-size:1.1rem}
code{font:.86em ui-monospace,Menlo,Consolas,monospace;background:var(--chip);padding:1px 5px;border-radius:4px}
pre{overflow:auto;background:var(--chip);padding:10px;border-radius:8px}pre code{background:none}
.nota{border-left:4px solid var(--acento);background:var(--chip);padding:8px 12px;border-radius:0 8px 8px 0}
.tres{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0}
.tarjeta{background:var(--papel);border:1px solid var(--linea);border-radius:12px;padding:12px 14px}.tarjeta h4{color:var(--acento)}
.tabla{overflow:auto;margin:10px 0}table{border-collapse:collapse;width:100%;font-size:.92rem;background:var(--papel)}
th{background:var(--acento);color:#fff;text-align:left;padding:7px 9px}td{border-top:1px solid var(--linea);padding:6px 9px;vertical-align:top}
.rol{display:inline-block;background:var(--acento);color:#fff;border-radius:6px;padding:0 7px;font-size:.78rem;font-weight:700;margin-right:4px}
.modulo-card{background:var(--papel);border:1px solid var(--linea);border-radius:12px;padding:14px 16px;margin:12px 0}
.modulo-card:target{outline:3px solid var(--acento);outline-offset:2px}
.modulo-card header{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;justify-content:space-between}
.modulo-card h3{margin:0;font:700 1.05rem ui-monospace,Menlo,Consolas,monospace;color:var(--tinta)}
.etq{font-size:.75rem;color:var(--suave);background:var(--chip);border-radius:6px;padding:2px 8px}
.modulo-card p{margin:6px 0 8px}dl{display:grid;grid-template-columns:150px 1fr;gap:6px 12px;margin:8px 0 0;font-size:.92rem}
dt{color:var(--suave);font-weight:600}dd{margin:0}
.chip{display:inline-block;margin:1px 2px;padding:1px 8px;border-radius:999px;font:.8rem ui-monospace,Menlo,Consolas,monospace;text-decoration:none;border:1px solid var(--linea);background:var(--chip);color:var(--tinta)}
a.chip:hover{border-color:var(--acento);color:var(--acento)}
.chip.rpc{border-color:#b98a00}.chip.tabla{border-color:#1d6b3a}.chip.vista{border-color:#1d6b3a;border-style:dashed}.chip.area{border-color:#5b2a9e;font-family:inherit}.chip.bucket{border-color:#0d6e68}
.peq{font-size:.82rem;color:var(--suave)}
details{margin:8px 0}summary{cursor:pointer;font-weight:600;padding:6px 0}.flujo{background:var(--papel);border:1px solid var(--linea);border-radius:10px;padding:2px 14px}
.diagrama{margin:12px 0;background:#fff;border:1px solid var(--linea);border-radius:10px;padding:10px}.lienzo{overflow:auto;text-align:center}
.lienzo svg{max-width:100%;height:auto}.diagrama figcaption{font-size:.85rem;color:#584d6c;margin-top:6px}.fallo{color:#a81e17}
.pasos li{margin:8px 0}
.paletas{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin:12px 0}
.paleta{border-radius:10px;padding:10px;border:1px solid var(--linea);display:flex;flex-direction:column;gap:4px;font-size:.85rem}
.puntos{display:flex;flex-wrap:wrap;gap:3px}.puntos i{width:18px;height:18px;border-radius:4px;border:1px solid #0003}
blockquote{margin:8px 0;padding:6px 12px;border-left:3px solid var(--linea);color:var(--suave)}
.oculto{display:none!important}.ref{color:var(--acento)}
@media (max-width:860px){.cab .marca span{display:none}.marco{grid-template-columns:1fr}.lado{position:fixed;inset:57px auto 0 0;width:240px;z-index:9;transform:translateX(-100%);transition:transform .2s}.lado.abierto{transform:none}#menu{display:block}dl{grid-template-columns:1fr}dt{margin-top:4px}}
@media print{.cab,.lado{display:none}.marco{display:block}details{display:block}details>*{display:block}.modulo-card,.diagrama{break-inside:avoid}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.lado{transition:none}}
"""

JS = """
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
$('#menu').onclick=()=>$('#lado').classList.toggle('abierto');
$$('.lado a').forEach(a=>a.addEventListener('click',()=>$('#lado').classList.remove('abierto')));
const tarjetas=$$('.modulo-card');
$('#buscar').addEventListener('input',e=>{const q=e.target.value.trim().toLowerCase();
  tarjetas.forEach(t=>t.classList.toggle('oculto',!!q&&!t.textContent.toLowerCase().includes(q)));
  $$('section').forEach(s=>{const hay=$$('.modulo-card',s).length;if(hay){const v=[...s.querySelectorAll('.modulo-card')].some(t=>!t.classList.contains('oculto'));s.querySelectorAll('h3').forEach(h=>h.classList.toggle('oculto',!!q&&!v&&false))}});});
// abrir el flujo al que apunta un enlace y resaltar la sección actual
const secs=$$('main section'),enl=$$('.lado a');
const obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){enl.forEach(a=>a.classList.toggle('act',a.getAttribute('href')==='#'+e.target.id))}}),{rootMargin:'-20% 0px -70% 0px'});
secs.forEach(s=>obs.observe(s));
"""

if __name__ == "__main__":
    main()
