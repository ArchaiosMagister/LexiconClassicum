#!/bin/sh
# Run from repository root. Store original CC BY-NC-SA texts outside the site.
set -eu
dest=${1:-build/lasla}
mkdir -p "$dest"
rev=c2e2bb6500b5ef9c6f5f31df6774423e9bb9fddc
while IFS= read -r name; do
  test -s "$dest/$name" && continue
  curl -fsSL --retry 4 "https://raw.githubusercontent.com/CIRCSE/LASLA/$rev/conllup/$name" -o "$dest/$name.part"
  mv "$dest/$name.part" "$dest/$name"
done < "${2:-scripts/lasla-files.txt}"
