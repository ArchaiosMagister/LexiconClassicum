#!/usr/bin/env python3
"""Private local font coverage audit. Optional dependency fonttools; no font written."""
import argparse
import collections
import hashlib
import io
import json
import zipfile
from fontTools.ttLib import TTFont
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('zip')
p.add_argument('json')
args=p.parse_args()
with zipfile.ZipFile(args.zip) as z:
    font=z.read('IFAOGrec.ttf')
    assert font==z.read('android/IFAOGrec.ttf')
sha=hashlib.sha256(font).hexdigest()
assert sha=='37b9d5564582aae07f6a50e0384b095d16c9dcbde7a1d5cdb7e91f76424d1409'
f=TTFont(io.BytesIO(font));cmap=f.getBestCmap()
counts=collections.Counter();entries=0
with open(args.json,encoding='utf-8') as stream:
    data=json.load(stream)
for e in data['entries']:
    text=e['head']+''.join(x.get('text','') for x in e['fields'])
    codepoints=[ord(c) for c in text if 0xe000<=ord(c)<=0xf8ff]
    entries+=bool(codepoints);counts.update(codepoints)
assert all(cp in cmap for cp in counts)
print(json.dumps({'font':'IFAO-Grec Unicode','version':f['name'].getDebugName(5),'sha256':sha,'bytes':len(font),'affectedEntries':entries,'codepoints':{f'U+{cp:04X}':{'count':n,'advance':f['hmtx'].metrics[cmap[cp]][0]} for cp,n in sorted(counts.items())},'missing':0},indent=2))
