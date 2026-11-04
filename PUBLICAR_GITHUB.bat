@echo off
title Publicando Startup Life no GitHub...
echo ========================================================
echo   Enviando projeto para o GitHub:
echo   https://github.com/leonardomocka/startuplife-site.git
echo ========================================================
echo.
cd /d "C:\Users\Pichau\.gemini\antigravity\scratch\startup-life"

set "PATH=C:\Program Files\Git\cmd;%PATH%"

echo Executando: git push -u origin main
echo (Se abrir uma janela no navegador, confirme seu login no GitHub)
echo.
git push -u origin main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================================
    echo   SUCESSO! Projeto publicado com exito no GitHub:
    echo   https://github.com/leonardomocka/startuplife-site
    echo ========================================================
) else (
    echo.
    echo ========================================================
    echo   Falha no envio. Se o GitHub pediu autorizacao,
    echo   conclua no navegador e execute novamente este arquivo.
    echo ========================================================
)
echo.
pause
