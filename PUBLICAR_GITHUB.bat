@echo off
setlocal
title Publicando Startup Life no GitHub...
set "PATH=C:\Program Files\Git\cmd;%PATH%"
set "REPO=C:\Users\Pichau\.gemini\antigravity\scratch\startup-life"
set "SRC=%~dp0"
if "%SRC:~-1%"=="\" set "SRC=%SRC:~0,-1%"

echo ========================================================
echo   Publicando no GitHub:
echo   https://github.com/mockatech/startuplife-site
echo ========================================================
echo.

if not exist "%REPO%\.git" (
  echo Nao encontrei o repositorio em:
  echo   %REPO%
  goto :falha
)

if /i not "%SRC%"=="%REPO%" (
  echo 1/3  Copiando a versao revisada para a pasta do repositorio...
  rem /MIR deixa a pasta do repositorio igual a esta (remove arquivos que sairam do projeto)
  robocopy "%SRC%" "%REPO%" /MIR /XD .git node_modules /XF startup-life.zip startup-life-revisado.zip Thumbs.db .DS_Store /NFL /NDL /NJH /NJS /NP
  if errorlevel 8 goto :falha
) else (
  echo 1/3  Rodando na propria pasta do repositorio, nada para copiar.
)

cd /d "%REPO%"
echo.
echo 2/3  Registrando as mudancas...
git add -A
git diff --cached --quiet
if %ERRORLEVEL% EQU 0 (
  echo Nenhuma mudanca nova para publicar.
) else (
  git commit -m "Revisao do site: layout, tipografia, feeds do YouTube e menu" || goto :falha
)

echo.
echo 3/3  Enviando para o GitHub (se abrir o navegador, confirme o login)...
git push origin main || goto :falha

echo.
echo ========================================================
echo   SUCESSO! Publicado em https://github.com/mockatech/startuplife-site
echo ========================================================
goto :fim

:falha
echo.
echo ========================================================
echo   Algo deu errado. Copie a mensagem acima e me mande.
echo ========================================================

:fim
echo.
pause
