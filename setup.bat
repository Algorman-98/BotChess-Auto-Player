@echo off
setlocal
cd /d "%~dp0"
if not exist engine mkdir engine
set "BASE=https://github.com/nmrugg/stockfish.js/releases/download/v19.0.2"
echo Downloading Stockfish 19 Lite (single-threaded)...
curl.exe -fL "%BASE%/stockfish-19-lite-single.js" -o "engine\stockfish-19-lite-single.js"
if errorlevel 1 goto failed
curl.exe -fL "%BASE%/stockfish-19-lite-single.wasm" -o "engine\stockfish-19-lite-single.wasm"
if errorlevel 1 goto failed
if not exist "engine\stockfish-19-lite-single.js" goto failed
if not exist "engine\stockfish-19-lite-single.wasm" goto failed
echo.
echo Stockfish engine installed successfully.
echo Now open chrome://extensions, enable Developer mode, and click Load unpacked.
echo Select this folder: %CD%
pause
exit /b 0
:failed
echo.
echo Download failed. Check your internet connection and try again.
pause
exit /b 1