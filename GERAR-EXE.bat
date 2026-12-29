@echo off
chcp 65001 >nul
title ECLIPSE - Gerador de Executavel (.EXE) para Windows

echo ============================================================
echo   ECLIPSE - A ULTIMA FLECHA (Gerador de .EXE para PC)
echo   Criado por Prof. alexsilva.dm
echo ============================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERRO] Node.js nao encontrado neste computador!
  echo Baixe e instale a versao LTS em: https://nodejs.org
  echo Depois de instalar, abra este arquivo GERAR-EXE.bat novamente.
  echo.
  pause
  exit /b 1
)

echo [1/3] Instalando dependencias do projeto e do Electron...
call npm install
if %errorlevel% neq 0 (
  echo.
  echo [ERRO] Falha ao instalar dependencias. Verifique sua conexao com a internet.
  pause
  exit /b 1
)

echo.
echo [2/3] Compilando o jogo e gerando o arquivo .EXE do Windows...
call npm run build:exe
if %errorlevel% neq 0 (
  echo.
  echo [ERRO] Falha ao gerar o executavel .EXE.
  pause
  exit /b 1
)

echo.
echo [3/3] Pronto! Seus executaveis foram criados na pasta "release":
echo   - ECLIPSE - A Ultima Flecha (Portable).exe   (arquivo unico - so abrir e jogar!)
echo   - ECLIPSE - A Ultima Flecha (Instalador).exe (instalador com atalho na Area de Trabalho)
echo.

if exist release (
  start "" explorer "release"
)

pause
