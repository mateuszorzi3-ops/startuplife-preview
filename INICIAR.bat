@echo off
title Startup Life - Servidor Local
echo ========================================================
echo   Iniciando Startup Life - Website Oficial
echo   "O seu podcast sobre negocios, tecnologia e inovacao"
echo ========================================================
echo.
echo Abrindo navegador em http://localhost:3000 ...
set PORT=3000
start http://localhost:3000
node server.js
pause
