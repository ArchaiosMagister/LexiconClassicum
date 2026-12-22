"""Build the person index from Scrinium and Kibotos without copying whole texts."""
import sys,json,re,unicodedata as U,collections,xml.etree.ElementTree as ET
from pathlib import Path
w=Path(sys.argv[1])/'dist/modulos/cuaderno-integrado/library/works'
k=Path(sys.argv[2])
catalog=Path('people.mjs').read_text().split('const records=' + chr(96))[1].split(chr(96))[0].strip()
def norm(s):
 return ''.join(c for c in U.normalize('NFD',s.lower()) if not U.combining(c)).replace('æ','ae').replace('j','i').replace('ς','σ')
def forms(s):
 n=norm(s)
 if '/' in n:
  a,b=n.split('/')
  if b=='is':b=a
  if 'α'<=a[0]<='ω':
   return [a]+[b[:-2]+e for e in ('οσ','ι','α')]
  return [a]+[b+e for e in ('is','i','em','e')]
 for suffix,endings in [('us','us i o um e'),('as','as ae am a an'),('es','es is i em e en'),('a','a ae am'),('οσ','οσ ου ω ον ε'),('ασ','ασ ου α αν'),('ησ','ησ ου η ην ουσ ει α εσ')]:
  if n.endswith(suffix):return [n[:-len(suffix)]+e for e in endings.split()]+([n[:-2]] if n.endswith('ius') else [])
 return [n]
lookup=collections.defaultdict(dict)
for line in catalog.splitlines():
 id,works,heads,*_=line.split('|')
 for code in works:
  for head in heads.split():
   for f in forms(head):
    if code!='-':lookup[code][f]=id
def fingerprint(s):
 a,b=0,0
 for c in s:
  a=(31*a+ord(c))&0xffffffff
  b=(131*b+ord(c))&0xffffffff
 return '%08x%08x'%(a,b)
anchors=collections.defaultdict(set)
seen={}
def index(code,text,ref=''):
 raw=re.findall(r'[^\W\d_]+',U.normalize('NFC',text))
 words=list(map(norm,raw))
 for i,x in enumerate(words):
  if not raw[i][0].isupper() or len(words)<7:continue
  key=lookup[code].get(x)
  if not key:continue
  if ref.startswith('pau:') and key not in ('lab','ver','ari','org','ind','amb','cas','dum','afr','cur','tre','pet','com','bib','juba','crit','lit','can','tas','dun','cyr'):continue
  prev=words[i-1] if i else ''
  after=words[i+1] if i+1<len(words) else ''
  if key=='cae':
   if prev=='lucio' and code=='G' and ref=='7.65.1':key='lca'
   elif prev=='l' and code=='C' and ref in ['1.8','1.10','2.23']:key='lcs'
   elif prev=='sextum' and code=='C' and ref=='2.20':key='sca'
   elif prev in ('lucius','lucio','l','sextum','sex','sextus'):continue
  if key=='pom' and code=='C':
   if after=='filius':key='pms'
   elif ref=='3.40':continue
  if key=='lab' and prev=='lucio':continue
  if key=='pcr':
   if ref in ('1.21.4','4.1.1','8.53.1'):key='mcr'
   elif ref.startswith(('5.','6.')):key='mcy'
   elif not ref.startswith(('1.52.','2.34.','3.','8.46.')):continue
  if key=='ant' and code=='C' and (prev in ('c','gaio','gaium') or ref.startswith('2.')):continue
  if key=='dom' and ref in ('3.34','3.36','3.37','3.38','3.78','3.79','3.89'):key='dcv'
  if key=='cqu':
   if ref in ('3.34','3.35','3.36','3.56'):key='clu'
   elif ref in ('3.5','3.101'):key='cga'
   elif ref not in ('1.2','2.19','2.21'):continue
  if key=='ccm':
   if ref=='1.2' and prev=='m':key='mcm'
   elif ref not in ('1.14','3.5'):continue
  if key=='cde' and ref not in ('3.20','3.21','3.22'):continue
  if key=='dom' and (not ref.startswith(('1.','2.','3.99')) or ref=='2.42' or prev=='cn'):continue
  if key=='vra':
   if prev=='quintilius' and ref in ('1.23','2.28'):key='qva'
   elif not (ref in ('1.13','1.31') or ref.startswith(('2.2','2.3','2.4'))):continue
  if key=='gal':
   if ref.startswith('2.'):key='gb2'
   elif not ref.startswith(('3.','8.50.4')):continue
  if key=='sx' and prev not in ('t','titum','tito','titus'):continue
  if key=='lsp':
   if prev in ('l','lucii') or ref in ('1.1','1.2','1.4','1.5','1.14','3.4','3.96'):key='lcr'
   elif ref in ('1.15','1.16','1.21','1.22','1.23','3.83'):pass
   elif not (after.startswith('spinth') or prev in ('spintherque','p')):continue
  if key=='ptx':
   if after.startswith('patr') or prev.startswith('patr') or ref in ('3.108','3.109','3.110','3.112','3.4'):key='ptp'
   elif ref not in ('3.103','3.107'):continue
  if key=='cyr' and words[i+1:i+3]==['τον','αρχαιον']:key='old'
  if key=='ep' and not ref.startswith(('7.38.','7.39.','7.40.')):continue
  if key=='cin' and not ref.startswith(('5.3.','5.4.','5.56.','5.57.','6.8.')):continue
  if key=='fab' and prev not in ('c','gaius','gaio','gaium','gai'):continue
  if key in ('kat','dion','timo','eum') and ref!={'kat':'abo024','dion':'abo010','timo':'abo013','eum':'abo018'}[key]:continue
  if key=='div' and ref=='2.4.7':key='div2'
  if key=='qui' and prev in ('marco','m','marcus'):continue
  if key=='cyr' and any(v.startswith(('παλαι','αρχαι')) or v.startswith('πρεσβυτερ') for v in words[max(0,i-3):i+4]):continue
  if key=='pau' and ref!='abo004':continue
  if key=='mil' and ref!='abo001':continue
  if key=='att' and ref!='abo025':continue
  if key=='ham' and ref not in ('abo022','abo023'):continue
  start=max(0,min(i-3,len(words)-7))
  # Retain the centred anchor too when a school excerpt ends at legatus.
  if code=='C' and ref=='1.8' and words[i-2:i+3]==['cuius','pater','caesaris','erat','legatus']:
   evidence='4 '+' '.join(words[i-4:i+3])
   h=fingerprint(evidence)
   assert seen.setdefault(h,(evidence,key))==(evidence,key)
   anchors[code,key].add('4'+h)
  evidence=str(i-start)+' '+' '.join(words[start:start+7])
  h=fingerprint(evidence)
  assert seen.setdefault(h,(evidence,key))==(evidence,key)
  anchors[code,key].add(str(i-start)+h)
for p in sorted(w.glob('*.json')):
 code={'phi0448.phi001':'G','phi0448.phi002':'C','phi0588':'N','phi0690':'E','phi0959':'O','latinlibrary':'R','phi0119':'P'}
 which=next(v for u,v in code.items() if p.name.startswith(u))
 if which=='P':
  index(which,' '.join(l['t'] for l in json.loads(p.read_text())['lines'] if l['k']!='h'))
  continue
 for line in json.loads(p.read_text())['lines']:
  if line['k']!='h':index(which,line['t'],p.name.split('.')[1] if which=='N' else line.get('c',''))
xml={'lysias-1':'L','plato-crito':'K','plato-protagoras':'T','xenophon-anabasis':'X','apollodorus-library':'A','apollodorus-epitome':'B'}
for name,code in xml.items():
 body=ET.parse(k/'library'/(name+'.xml')).find('.//{*}body')
 for el in body.findall('.//{*}note'):el.clear()
 index(code,' '.join(''.join(body.itertext()).split()))
pau=w.parents[4]/'data/pau/bank.json'
for row in json.loads(pau.read_text())['exchange']['bank']['payload']['corpus']['texts']:
 source=row.get('source') or {}
 work=source.get('work')
 code={'De bello Gallico':'G','De bello civili':'C','Aeneis':'E','Eneida':'E','In Catilinam':'I'}.get(work)
 if source.get('author')=='Eutropio':code='R'
 if code:index(code,row['latin'],'pau:'+str(source.get('reference','')) if code in ('G','C') else '')
for row in json.loads((k/'data/greek-corpus.json').read_text()):
 for author,code in [('Jenofonte','X'),('Biblioteca','A'),('Epítome','B'),('Critón','K'),('Protágoras','T'),('Lisias','L')]:
  if author in row['title']:index(code,row['text']);break
print('// Generated by scripts/person-index.py. Seven-word passage signatures grouped by work and identity.')
print('export const signatures=' + chr(96))
for (code,id),items in sorted(anchors.items()):print(code,id,''.join(sorted(items)))
print(chr(96)+';')
