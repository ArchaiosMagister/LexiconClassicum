import {fold} from './core.mjs';
import {unpack} from './reference-assets.mjs';

// Keep Greek accents (τίς and τις). Pool Latin spelling variants, not inflections.
export function lemmaKey(lang,head){
 const word=head.trim().replace(/^\d+\s+/u,'').replace(/\d+$/u,'');
 return lang==='la'?fold(word):word.toLowerCase().replaceAll('ϐ','β').normalize('NFD').replaceAll('\u0300','\u0301').normalize('NFC');
}
const pending=new Map();
function loadData(lang,kind){
 const id=kind+lang;
 if(!pending.has(id)){
  pending.set(id,fetch(new URL('./'+kind+'-'+lang+'.json.gz',import.meta.url))
   .then(unpack).then(blob=>blob.text()).then(JSON.parse).catch(error=>{pending.delete(id);throw error;}));
 }
 return pending.get(id);
}
export async function corpusUsage(lang,head){
 const data=await loadData(lang,'perseus'),key=lemmaKey(lang,head);
 const row=Object.hasOwn(data.entries,key)?data.entries[key]:null;
 if(!row)return {total:data.total,count:0};
 const [count,rank,examples,pairs]=row;
 return {total:data.total,count,rank,pairs:pairs.map(([lemma,relation,dependent,hits,n])=>({
  lemma,relation,dependent,hits,sentence:data.sentences[n]
 })),examples:examples.map(([index,form,start])=>{
  const [id,text,reference]=data.sentences[index];
  return {id,text,reference,form,start};
 })};
}

export async function concordance(lang,head){
 const [corpus,index]=await Promise.all([loadData(lang,'perseus'),loadData(lang,'concordance')]);
 const key=lemmaKey(lang,head);
 if(!Object.hasOwn(index.occurrences,key))return [];
 return index.occurrences[key].map(([n,start,length,tag])=>{
  const [id,text,reference]=corpus.sentences[n];
  return {id,text,reference,start,form:text.slice(start,start+length),tag:index.tags[tag]};
 });
}

const works={
 'phi0448.phi001':['César','Guerra de las Galias'],
 'phi0474.phi013':['Cicerón','Catilinarias'],
 'phi0620.phi001':['Propercio','Elegías'],
 'phi0631.phi001':['Salustio','La conjuración de Catilina'],
 'phi0690.phi003':['Virgilio','Eneida'],
 'phi0959.phi006':['Ovidio','Metamorfosis'],
 'phi0972.phi001':['Petronio','Satiricón'],
 'phi0975.phi001':['Fedro','Fábulas'],
 'phi1221.phi007':['Augusto','Hechos del divino Augusto'],
 'phi1348.abo012':['Suetonio','Vida de Augusto'],
 'phi1351.phi005':['Tácito','Historias'],
 'tlg0003.tlg001':['Tucídides','Historia de la guerra del Peloponeso'],
 'tlg0007.tlg004':['Plutarco','Vida de Licurgo'],
 'tlg0007.tlg015':['Plutarco','Vida de Alcibíades'],
 'tlg0008.tlg001':['Ateneo','Banquete de los eruditos'],
 'tlg0011.tlg001':['Sófocles','Las traquinias'],
 'tlg0011.tlg002':['Sófocles','Antígona'],
 'tlg0011.tlg003':['Sófocles','Áyax'],
 'tlg0011.tlg004':['Sófocles','Edipo rey'],
 'tlg0011.tlg005':['Sófocles','Electra'],
 'tlg0012.tlg001':['Homero','Ilíada'],
 'tlg0013.tlg002':['Himnos homéricos','Himno a Deméter'],
 'tlg0016.tlg001':['Heródoto','Historias'],
 'tlg0020.tlg001':['Hesíodo','Teogonía'],
 'tlg0020.tlg002':['Hesíodo','Trabajos y días'],
 'tlg0020.tlg003':['Pseudo-Hesíodo','El escudo de Heracles'],
 'tlg0031.tlg027':['Vulgata','Apocalipsis'],
 'tlg0060.tlg001':['Diodoro de Sicilia','Biblioteca histórica'],
 'tlg0085.tlg001':['Esquilo','Las suplicantes']
};
const roman=['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII'];
export function citation(id,reference=''){
 const key=id.split('.').slice(0,2).join('.');
 const [author,title]=works[key]??['Perseus','Obra sin identificar'];
 let locus=reference.replace(/^(\d+)\.(\d+)-\1\./u,'$1.$2–').replaceAll('-','–');
 if(key.startsWith('tlg0011.')||key==='tlg0085.tlg001'){
  if(locus)locus=(locus.includes('–')?'vv. ':'v. ')+locus;
 }else if(key==='tlg0020.tlg001'||key==='tlg0020.tlg003'){
  locus=locus.replace(/^1\./u,'');
 }else if(!key.startsWith('tlg0007.')){
  locus=locus.replace(/^(\d+)\./u,(prefix,n)=>roman[n]?roman[n]+', ':prefix);
 }
 return {author,title,locus};
}
