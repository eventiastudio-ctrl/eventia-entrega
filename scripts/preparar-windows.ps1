<#
.SYNOPSIS
  Eventia · Prepara y comprueba el entorno de desarrollo en Windows.

.DESCRIPTION
  Revisa Node.js, npm, Git y Docker Desktop; instala las dependencias del proyecto;
  arranca Supabase local; crea .env.local con la llave publicable local; y comprueba
  los puertos. Al final muestra un resumen y el comando para abrir la app.

  Guía completa: docs/15-ejecutar-en-windows.md

.PARAMETER SoloComprobar
  Solo revisa: no instala nada, no arranca Supabase ni crea archivos.

.PARAMETER Instalar
  Si falta Node.js o Docker Desktop, los instala con winget sin preguntar.

.PARAMETER ReiniciarBD
  Vuelve a aplicar migraciones y datos de prueba (npm run db:reset).
  BORRA todos los datos de la base local y las sesiones abiertas.

.PARAMETER Pruebas
  Al final corre las pruebas (Vitest y pgTAP) y el build.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\preparar-windows.ps1 -SoloComprobar
#>
[CmdletBinding()]
param(
  [switch]$SoloComprobar,
  [switch]$Instalar,
  [switch]$ReiniciarBD,
  [switch]$Pruebas
)

$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$NodeMinimo = [version]'22.12.0'
$Raiz = Split-Path -Parent $PSScriptRoot
Set-Location $Raiz

$Resumen = New-Object System.Collections.Generic.List[object]
function Anotar([string]$Paso, [string]$Estado, [string]$Detalle) {
  $Resumen.Add([pscustomobject]@{ Paso = $Paso; Estado = $Estado; Detalle = $Detalle })
  $color = switch ($Estado) { 'OK' { 'Green' } 'AVISO' { 'Yellow' } default { 'Red' } }
  Write-Host ("  [{0}] {1}: {2}" -f $Estado, $Paso, $Detalle) -ForegroundColor $color
}
function Titulo([string]$t) { Write-Host ""; Write-Host "== $t" -ForegroundColor Cyan }
function Existe([string]$cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function Preguntar([string]$texto) {
  if ($Instalar) { return $true }
  if ($SoloComprobar) { return $false }
  $r = Read-Host "$texto [s/N]"
  return ($r -match '^(s|si|sí|y|yes)$')
}
function RefrescarPath {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function InstalarConWinget([string]$id, [string]$nombre) {
  if (-not (Existe 'winget')) {
    Write-Host "  winget no está disponible. Instala $nombre a mano (ver docs/15)." -ForegroundColor Yellow
    return $false
  }
  Write-Host "  Instalando $nombre con winget..."
  winget install --id $id -e --accept-source-agreements --accept-package-agreements
  RefrescarPath
  return ($LASTEXITCODE -eq 0)
}
# npm y npx se llaman por su .cmd: así no dependen de la política de ejecución de scripts.
function Npm { & npm.cmd @args }
# El CLI de Supabase vive en backend/: se ejecuta desde ahí.
function Supa { Push-Location (Join-Path $Raiz 'backend'); try { & npx.cmd supabase @args } finally { Pop-Location } }
function Npx { & npx.cmd --yes @args }

Write-Host "Eventia · preparación del entorno en Windows" -ForegroundColor Cyan
Write-Host "Carpeta: $Raiz"
if ($SoloComprobar) { Write-Host "Modo: solo comprobar (no se cambia nada)." -ForegroundColor Yellow }

if (-not (Test-Path (Join-Path $Raiz 'package.json'))) {
  Write-Host "No se encontró package.json. Ejecuta el script desde la carpeta del proyecto (scripts\preparar-windows.ps1)." -ForegroundColor Red
  exit 1
}

# ---------------------------------------------------------------------------
Titulo "1. Node.js y npm"
$nodeOk = $false
if (-not (Existe 'node')) {
  if (Preguntar "No se encontró Node.js. ¿Instalar Node.js LTS con winget?") {
    [void](InstalarConWinget 'OpenJS.NodeJS.LTS' 'Node.js LTS')
  }
}
if (Existe 'node') {
  $verTexto = (& node -v).Trim().TrimStart('v')
  try { $ver = [version]$verTexto } catch { $ver = [version]'0.0' }
  if ($ver -ge $NodeMinimo) { Anotar 'Node.js' 'OK' "v$verTexto"; $nodeOk = $true }
  else { Anotar 'Node.js' 'FALTA' "v$verTexto; se necesita $NodeMinimo o más (winget upgrade OpenJS.NodeJS.LTS)" }
  if (Existe 'npm.cmd') { Anotar 'npm' 'OK' ("v" + (Npm -v).Trim()) } else { Anotar 'npm' 'FALTA' 'viene con Node.js; reinstala Node' }
} else {
  Anotar 'Node.js' 'FALTA' "instala Node.js $NodeMinimo o más (https://nodejs.org, versión LTS) y abre una terminal nueva"
}

# ---------------------------------------------------------------------------
Titulo "2. Git"
if (Existe 'git') {
  Anotar 'Git' 'OK' ((& git --version).Trim())
  $crlf = (& git config --get core.autocrlf)
  if ($crlf -eq 'true') { Anotar 'Git autocrlf' 'AVISO' 'core.autocrlf=true: funciona, pero se recomienda "input" (ver docs/15)' }
} else {
  Anotar 'Git' 'AVISO' 'no está instalado (winget install Git.Git). No es necesario para correr la app.'
}

# ---------------------------------------------------------------------------
Titulo "3. Docker Desktop"
$dockerOk = $false
if (-not (Existe 'docker')) {
  if (Preguntar "No se encontró Docker. ¿Instalar Docker Desktop con winget? (requiere reiniciar y WSL 2)") {
    if (InstalarConWinget 'Docker.DockerDesktop' 'Docker Desktop') {
      Write-Host "  Docker Desktop instalado. Reinicia Windows, ábrelo una vez y vuelve a correr este script." -ForegroundColor Yellow
    }
  }
}
if (Existe 'docker') {
  & docker info *> $null
  if ($LASTEXITCODE -eq 0) {
    Anotar 'Docker' 'OK' ((& docker --version).Trim())
    $dockerOk = $true
  } else {
    $exe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (-not $SoloComprobar -and (Test-Path $exe)) {
      Write-Host "  Docker no está corriendo; abriendo Docker Desktop y esperando hasta 2 minutos..."
      Start-Process $exe
      for ($i = 0; $i -lt 24; $i++) {
        Start-Sleep -Seconds 5
        & docker info *> $null
        if ($LASTEXITCODE -eq 0) { $dockerOk = $true; break }
      }
    }
    if ($dockerOk) { Anotar 'Docker' 'OK' 'Docker Desktop iniciado' }
    else { Anotar 'Docker' 'FALTA' 'Docker Desktop está instalado pero no corre: ábrelo y espera a que diga "Engine running"' }
  }
} else {
  Anotar 'Docker' 'FALTA' 'instala Docker Desktop (https://www.docker.com/products/docker-desktop/) con WSL 2'
}
if (Existe 'wsl') {
  & wsl --status *> $null
  if ($LASTEXITCODE -ne 0) { Anotar 'WSL 2' 'AVISO' 'no responde; Docker Desktop lo necesita (wsl --install en una terminal de administrador)' }
}

# ---------------------------------------------------------------------------
Titulo "4. Dependencias del proyecto"
# frontend/ y backend/ tienen cada uno su package.json y node_modules.
$modulosOk = $true
foreach ($carpeta in 'frontend', 'backend') {
  $marca = Join-Path $Raiz "$carpeta\node_modules\.package-lock.json"
  if (-not (Test-Path $marca)) { $modulosOk = $false; continue }
  if ((Get-Item (Join-Path $Raiz "$carpeta\package-lock.json")).LastWriteTime -gt (Get-Item $marca).LastWriteTime) { $modulosOk = $false }
}
if (-not $modulosOk -and $nodeOk -and -not $SoloComprobar) {
  Write-Host "  Instalando dependencias (npm ci)..."
  Npm run instalar
  $modulosOk = ($LASTEXITCODE -eq 0)
}
if ($modulosOk) { Anotar 'Dependencias' 'OK' 'node_modules al día' }
elseif ($SoloComprobar) { Anotar 'Dependencias' 'FALTA' 'ejecuta: npm run instalar' }
else { Anotar 'Dependencias' 'FALTA' 'npm run instalar falló; revisa el mensaje de arriba' }

# ---------------------------------------------------------------------------
Titulo "5. Supabase local"
$estado = $null
function LeerEstado {
  $json = Supa status -o json 2>$null
  if ($LASTEXITCODE -ne 0 -or -not $json) { return $null }
  try { return (($json | Out-String) | ConvertFrom-Json) } catch { return $null }
}
if ($modulosOk -and $dockerOk) {
  $estado = LeerEstado
  if (-not $estado -and -not $SoloComprobar) {
    Write-Host "  Arrancando Supabase (la primera vez descarga imágenes de Docker; puede tardar varios minutos)..."
    Supa start
    $estado = LeerEstado
  }
  if ($estado) { Anotar 'Supabase' 'OK' "API $($estado.API_URL) · Studio $($estado.STUDIO_URL)" }
  elseif ($SoloComprobar) { Anotar 'Supabase' 'FALTA' 'no está corriendo: npm run db:start' }
  else { Anotar 'Supabase' 'FALTA' 'no arrancó; revisa el mensaje de arriba y los puertos 54321-54324' }
} else {
  Anotar 'Supabase' 'FALTA' 'necesita Docker corriendo y las dependencias instaladas'
}

if ($estado -and $ReiniciarBD -and -not $SoloComprobar) {
  Write-Host "  Reiniciando la base local (migraciones + datos de prueba)..." -ForegroundColor Yellow
  Npm run db:reset
  if ($LASTEXITCODE -eq 0) { Anotar 'Base de datos' 'OK' 'migraciones y seed aplicados' }
  else { Anotar 'Base de datos' 'FALTA' 'db:reset falló' }
}

# ---------------------------------------------------------------------------
Titulo "6. Variables de entorno (frontend\.env.local)"
$envLocal = Join-Path $Raiz 'frontend\.env.local'
if (-not (Test-Path $envLocal) -and $estado -and -not $SoloComprobar) {
  $llave = $estado.PUBLISHABLE_KEY
  if (-not $llave) { $llave = $estado.ANON_KEY }
  $contenido = "# Generado por scripts/preparar-windows.ps1 (Supabase local). No se sube a git.`r`n" +
               "VITE_SUPABASE_URL=$($estado.API_URL)`r`n" +
               "VITE_SUPABASE_ANON_KEY=$llave`r`n"
  [System.IO.File]::WriteAllText($envLocal, $contenido, (New-Object System.Text.UTF8Encoding $false))
  Write-Host "  Se creó .env.local con la llave publicable local."
}
if (Test-Path $envLocal) {
  $vars = @{}
  foreach ($l in Get-Content $envLocal) {
    if ($l -match '^\s*([A-Z_]+)\s*=\s*(.*)$') { $vars[$matches[1]] = $matches[2].Trim() }
  }
  $url = $vars['VITE_SUPABASE_URL']; $key = $vars['VITE_SUPABASE_ANON_KEY']
  if (-not $url -or -not $key) {
    Anotar '.env.local' 'FALTA' 'faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (en backend\: npx supabase status)'
  } elseif ($key -like 'sb_secret_*' -or $key -match 'service_role') {
    Anotar '.env.local' 'FALTA' 'la llave es SECRETA; usa la publicable (sb_publishable_...). Nunca la secreta en el cliente.'
  } elseif ($estado -and $url -ne $estado.API_URL) {
    Anotar '.env.local' 'AVISO' "apunta a $url (Supabase local está en $($estado.API_URL))"
  } else {
    Anotar '.env.local' 'OK' "URL $url"
  }
} else {
  Anotar '.env.local' 'FALTA' 'copia frontend\.env.example a frontend\.env.local y pega la llave publicable (en backend\: npx supabase status)'
}

# ---------------------------------------------------------------------------
Titulo "7. Puertos"
$ocupado = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
if ($ocupado) { Anotar 'Puerto 5173' 'AVISO' 'ocupado: la app ya está abierta o Vite usará otro puerto (lo indica al arrancar)' }
else { Anotar 'Puerto 5173' 'OK' 'libre para npm run dev' }

# ---------------------------------------------------------------------------
if ($Pruebas -and $modulosOk) {
  Titulo "8. Pruebas"
  Npm run test;  if ($LASTEXITCODE -eq 0) { Anotar 'Vitest' 'OK' 'pruebas unitarias en verde' } else { Anotar 'Vitest' 'FALTA' 'hay pruebas fallando' }
  if ($estado) {
    Npm run db:test; if ($LASTEXITCODE -eq 0) { Anotar 'pgTAP' 'OK' 'pruebas de BD y RLS en verde' } else { Anotar 'pgTAP' 'FALTA' 'hay pruebas de BD fallando' }
  }
  Npm run build; if ($LASTEXITCODE -eq 0) { Anotar 'Build' 'OK' 'compila' } else { Anotar 'Build' 'FALTA' 'el build falló' }
}

# ---------------------------------------------------------------------------
Titulo "Resumen"
$Resumen | Format-Table -AutoSize | Out-String | Write-Host
$faltan = @($Resumen | Where-Object { $_.Estado -eq 'FALTA' })
if ($faltan.Count -eq 0) {
  Write-Host "Todo listo. Para abrir la app:" -ForegroundColor Green
  Write-Host "  npm run dev      -> http://localhost:5173"
  Write-Host "  Cuentas de prueba: admin@eventia.test, organizador@eventia.test, participante@eventia.test (contraseña Eventia123!)"
  exit 0
} else {
  Write-Host ("Faltan {0} punto(s). Corrige lo marcado como FALTA y vuelve a correr el script." -f $faltan.Count) -ForegroundColor Red
  exit 1
}
