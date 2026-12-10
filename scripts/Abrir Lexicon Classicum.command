#!/bin/sh
set -eu

site=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
url=http://127.0.0.1:8765/

if [ ! -f "$site/index.html" ] || [ ! -f "$site/app.mjs" ]; then
  printf '%s\n' 'Este lanzador debe estar junto a index.html en la carpeta de la aplicación.' >&2
  exit 1
fi

open_site() {
  printf 'Lexicon Classicum está en %s\n' "$url"
  if [ "${1:-}" != --no-open ]; then
    /usr/bin/open "$url"
  fi
}

# Keep the same origin across launches so the browser retains its imports.
serving_this_site() {
  /usr/bin/curl --noproxy '*' -fsS --max-time 1 "$url" 2>/dev/null | /usr/bin/cmp -s "$site/index.html" -
}

if serving_this_site; then
  open_site "${1:-}"
  exit
fi

/usr/bin/python3 -m http.server 8765 --bind 127.0.0.1 --directory "$site" &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

for attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if serving_this_site; then
    open_site "${1:-}"
    printf '%s\n' 'Mantén esta ventana abierta mientras uses el servidor. Pulsa Ctrl+C para cerrarlo.'
    wait "$server_pid"
    exit
  fi
  if ! kill -0 "$server_pid" 2>/dev/null; then
    break
  fi
  sleep 0.25
done

printf '%s\n' 'No se pudo abrir Lexicon Classicum en el puerto 8765. Comprueba el mensaje del servidor.' >&2
exit 1
