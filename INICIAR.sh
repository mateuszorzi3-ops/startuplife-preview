#!/bin/bash
echo "========================================================"
echo "  Iniciando Startup Life - Website Oficial"
echo "  'O seu podcast sobre negócios, tecnologia e inovação'"
echo "========================================================"
echo ""
echo "Acesse http://localhost:3000 no seu navegador."
if which xdg-open > /dev/null; then
  xdg-open http://localhost:3000 &
elif which open > /dev/null; then
  open http://localhost:3000 &
fi
node server.js
