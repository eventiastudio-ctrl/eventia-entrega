#!/usr/bin/env bash
# Prepara el repo de DESPLIEGUE: una carpeta con solo `frontend/` lista para Netlify.
#   npm run publicar:frontend            # crea/actualiza ../eventia-despliegue
#   bash scripts/publicar-frontend.sh /ruta/destino
# No hace push (D-GitHub manual): entra a la carpeta, revisa `git status` y publica tú.
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DESTINO="${1:-$RAIZ/../eventia-despliegue}"

# 1. La copia compartida con la Edge Function debe estar al día.
node "$RAIZ/scripts/sincronizar-compartido.mjs"

mkdir -p "$DESTINO"
# 2. Se conserva .git del destino si ya existe; todo lo demás se reemplaza.
rsync -a --delete \
  --exclude '.git/' --exclude 'node_modules/' --exclude 'dist/' \
  --exclude 'test-results/' --exclude 'playwright-report/' \
  --exclude '.env.local' --exclude '.env.*.local' \
  --exclude 'tests-contrato/' --exclude 'vitest.contrato.config.ts' \
  "$RAIZ/frontend/" "$DESTINO/"

# 3. Quita del paquete/tsconfig lo que solo existe en el repo completo (pruebas de contrato).
node - "$DESTINO" <<'JS'
const fs = require('node:fs'), path = require('node:path');
const d = process.argv[2];
const pj = path.join(d, 'package.json'), p = JSON.parse(fs.readFileSync(pj, 'utf8'));
delete p.scripts['test:contrato'];
p.scripts.lint = p.scripts.lint.replace(' tests-contrato', '');
fs.writeFileSync(pj, JSON.stringify(p, null, 2) + '\n');
const tj = path.join(d, 'tsconfig.json');
fs.writeFileSync(tj, fs.readFileSync(tj, 'utf8')
  .replace(', "tests-contrato"', '').replace(', "vitest.contrato.config.ts"', ''));
JS

cat > "$DESTINO/README.md" <<'MD'
# Eventia — repositorio de despliegue (frontend)

Contiene **solo la PWA** (React + TypeScript + Vite). El backend es Supabase (nube) y se
despliega aparte desde el repositorio completo. Este repo se conecta a **Netlify**.

## Netlify
- Build command: `npm run build` · Publish directory: `dist` (ya en `netlify.toml`).
- Variables de entorno (Site configuration → Environment variables), valores del proyecto Supabase:
  - `VITE_SUPABASE_URL` — URL del proyecto.
  - `VITE_SUPABASE_ANON_KEY` — llave **publicable** (nunca la secreta ni `service_role`).
  - `VITE_CORREO_CONTACTO` — correo del aviso de privacidad (opcional).
- Supabase → Authentication → URL Configuration: pon la URL de Netlify en *Site URL* y en *Redirect URLs*.

## Local
```
npm ci
cp .env.example .env.local   # completa las variables
npm run dev
```
Esta carpeta se **genera** desde el repo completo con `npm run publicar:frontend`; no la edites a mano.
MD
echo "Listo: $DESTINO"
echo "Siguiente: cd '$DESTINO' && git init (la primera vez) && git add -A && git status"
