@echo off
rem Eventia: prepara y comprueba el entorno en Windows. Doble clic o: scripts\preparar-windows.cmd [-SoloComprobar] [-Instalar] [-ReiniciarBD] [-Pruebas]
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0preparar-windows.ps1" %*
echo.
pause
