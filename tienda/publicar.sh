#!/usr/bin/env bash
# Sube el snippet al repo público manu-180/fogoneros-tienda e imprime el sha.
# Después, desde el wp-admin logueado (Browser pane), se baja de raw.githubusercontent.com con ese sha
# y se guarda en Code Snippets por REST: el navegador no puede leer archivos locales ni localhost.
set -e
aqui="$(cd "$(dirname "$0")" && pwd)"
dest="${FMW_TRANSPORTE:?definí FMW_TRANSPORTE con la carpeta del clon de manu-180/fogoneros-tienda}"
tail -n +2 "$aqui/fogoneros-tienda.php" > "$dest/snippet.php"
cd "$dest"
git add snippet.php
git -c user.name=manu-180 -c user.email="$(git -C "$aqui" config user.email)" commit -qm "snippet" || true
git push -q
git rev-parse HEAD
