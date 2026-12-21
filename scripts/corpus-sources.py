"""Read the pinned Perseus editions as distributed in Scrinium and Kibotos."""
import hashlib
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

scrinium, kibotos = map(Path, sys.argv[1:3])
banks = {}
pins = {
    'tlg0548.tlg002.perseus-grc2':'d9de315c232ef156718dee055cdbdd1c478f210408279476df15b79a63d6360a',
    'tlg0548.tlg001.perseus-grc2':'c2fe0f80e7ce074ba2211569a9529820244e0dbf09ca38c20d8f7e04c9fdc8f0',
    'tlg0032.tlg006.perseus-grc2':'828fc2be2050a451f1a003f0403f83d9347f500bf95e625c8a4d8af6e5e8a876',
    'phi0448.phi001.perseus-lat2':'fcc78ca9dc2bcdca73ac900ce0060f3ccb5f970b7770a55f25450a4c2ac52a10',
    'phi0448.phi002.perseus-lat3':'38225242a29f8f3ad9ab4428634126597f9c19b967f927555347c176c600c673'
}
def verify(path, key):
    if hashlib.sha256(path.read_bytes()).hexdigest() != pins[key]:
        raise ValueError(f'Edición no verificada: {key}')

def extract(node):
    if node.tag is ET.Comment:
        return ' '
    tag = node.tag.split('}')[-1]
    if tag in ('pb', 'milestone', 'gap', 'note'):
        return ' '
    if tag in ('bibl', 'head', 'fw'):
        return ''
    # Include quotations, supplied letters and transmitted deletions. The only
    # choice in Anabasis is handled once, using the reading shown in Kibotos.
    if tag == 'choice':
        return extract(next((c for c in node if c.tag.endswith('}sic')), node[0]))
    text = (node.text or '') + ''.join(extract(c) + (c.tail or '') for c in node)
    if tag in ('add','del') and text.split() and text.split()[0] in ('ἔνιοι','δὲ','μετʼ','ἐν'):
        return ' '+text
    return ' '+text+' ' if tag in ('p','l','q','div','quote','cit','num') else text

for item in json.loads((kibotos/'data/catalog.json').read_text()):
    if not item['urn'].split(':')[-1].startswith(('tlg0548.', 'tlg0032.tlg006.')):
        continue
    path = kibotos/item['local']
    verify(path,item['urn'].split(':')[-1])
    body = ET.parse(path, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))).find('.//{*}body')
    edition = body.find('{*}div')
    assert edition.get('n') == item['urn']
    parts = [' '.join(extract(book).split()).replace('παρας βάτης', 'παραβάτης') for book in edition.findall('{*}div')]
    banks['grc-'+path.stem] = parts
for file in sorted((scrinium/'dist/modulos/cuaderno-integrado/library/works').glob('phi0448.*.json')):
    verify(file,file.stem)
    work = json.loads(file.read_text())
    lines = [p['t'] for p in work['lines'] if p['k']!='h']
    banks['la-'+work['urn'].split('.')[1]] = lines
assert set(banks)=={'grc-xenophon-anabasis','grc-apollodorus-library','grc-apollodorus-epitome','la-phi001','la-phi002'}
print(json.dumps(banks,ensure_ascii=False))
