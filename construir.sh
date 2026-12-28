#!/bin/sh
# Prepara la web para Cloudflare Pages: copia SOLO la app a la carpeta "publico".
# Así no se publican las carpetas internas: supabase, test y .github
set -e
rm -rf publico
mkdir publico
cp *.html *.js *.woff *.txt manifest.json publico/
cp -r iconos publico/
echo "Web preparada: $(find publico -type f | wc -l) archivos"
