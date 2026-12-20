"""Comprobar el paquete C29 extraído con Python 3."""
from pathlib import Path
import hashlib, gzip, json
root = Path(__file__).resolve().parent
rows = (root / 'SHA256.txt').read_text(encoding='utf-8').splitlines()
for line in rows:
    digest, name = line.split('  ', 1)
    path = (root / name).resolve()
    if root not in path.parents or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise SystemExit('Archivo incorrecto: ' + name)
bundle = json.loads(gzip.decompress((root / 'generador/lexicon-c27.bin').read_bytes()))
count = 0
for path in (root / 'scrinium/lexicon-backup/lexicon-f04/engine').glob('*.json'):
    key = 'lexicon-f04/engine/' + path.name
    if key in bundle:
        if path.read_bytes() != bundle[key].encode():
            raise SystemExit('Los motores difieren en ' + key)
        count += 1
if count < 8:
    raise SystemExit('Paquete incompleto')
print(len(rows), 'archivos verificados y', count, 'tablas coincidentes')
