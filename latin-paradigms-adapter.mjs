// Bounded extension of the verified GPL Collatinus JS motor, not a new generator.
export const LATIN_MOTOR_NEEDLE='const api = {';
export const LATIN_MOTOR_EXTENSION=String.raw`let paradigmIds=null,paradigmIrregs=null,paradigmIrregRows=null;
function prepareParadigmIds(){
 const c=L();if(paradigmIds)return c;
 paradigmIds=new Map();paradigmIrregs=new Map();paradigmIrregRows=new Map();
 const add=l=>paradigmIds.set(l.uid,l);
 for(const l of c.lemmes.values())add(l);
 for(const rows of c.radicaux.values())for(const r of rows)add(r.lemme);
 for(const rows of c.irregs.values())for(const r of rows){add(r.lemme);let own=paradigmIrregRows.get(r.lemme);if(!own)paradigmIrregRows.set(r.lemme,own=[]);own.push(r);let tags=paradigmIrregs.get(r.lemme.uid);if(!tags)paradigmIrregs.set(r.lemme.uid,tags=new Set());for(const t of r.morphos)tags.add(t);}
 paradigmIds=new Map([...paradigmIds].sort((a,b)=>a[0]-b[0]));return c;
}
function paradigmSummary(l){return {sourceId:String(l.uid),rawLemma:l.grq,sourceKey:l.cle,model:l.modeleNom,partOfSpeech:l.pos,rawGrammar:l.indMorph,homograph:l.cle.match(/\d+$/u)?.[0]??null};}
function latinCatalogue({offset=0,limit=250}={}){
 prepareParadigmIds();if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid page');
 const rows=[...paradigmIds.values()].slice(offset,offset+limit).map(paradigmSummary);
 return {source:'Collatinus',total:paradigmIds.size,offset,rows,nextOffset:offset+limit<paradigmIds.size?offset+limit:null};
}
// Exact school citation logic from the pinned GeneradorExamenes host. Only
// the key/function names and irregular lookup input are changed. Indexing the
// lemma's own irregulars avoids scanning the entire irregular table per query.
const lexiconSchoolKey=value=>value.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
 .replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/v/g,'u').replace(/j/g,'i');
function lexiconSchoolCitation(core,lemma){
 const plain=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
 const head=plain(lemma.grq.split(',')[0]);
 const pos=lemma.pos||(/^v\.$/u.test(lemma.indMorph)?'v':'');
 const models=[];
 for(let model=lemma.modele;model;model=model.pere)models.push(model.gr);
 const forms=(id,hint='')=>{
  const values=new Map();
  const add=(form,rank)=>{
   const word=plain(form);
   if(word)values.set(word,Math.max(rank,values.get(word)||0));
  };
  for(const endings of core.irregs.values())for(const ending of endings)
   if(ending.lemme===lemma&&ending.morphos.includes(id))add(ending.grq,11);
  if(!lemma.irrExcl.has(id))for(const ending of lemma.modele.des.get(id)||[])
   for(const radical of lemma.radicaux.get(ending.numRad)||[])
    add(radical.grq+ending.grq,ending.rarete);
  const preferred=lexiconSchoolKey(plain(hint).trim().split(/\s|\//u)[0]);
  const explicit=[...values.keys()].filter(word=>lexiconSchoolKey(word)===preferred);
  if(explicit.length===1)return explicit[0];
  const highest=Math.max(0,...values.values());
  const standard=[...values].filter(([,rank])=>rank===highest);
  return standard.map(([word])=>word).join(' / ');
 };
 const hints=plain(lemma.indMorph).split(',').map(value=>value.trim());
 if(pos.includes('v')){
  const classes={amo:'1ª',do:'1ª',moneo:'2ª',lego:'3ª',capio:'mx.',audio:'4ª',
   imitor:'1ª',uereor:'2ª',sequor:'3ª',patior:'mx.',morior:'mx.',potior:'4ª',
   sum:'irr.',fero:'irr.',eo:'irr.',uolo:'irr.',nolo:'irr.',malo:'irr.',fio:'irr.',aio:'irr.',edo:'irr.'};
  const key=lemma.cle.replace(/\d+$/u,'');
  const defective=/^(?:coepio|odi|memini|commemini|rememini|praecoepi)$/u.test(key);
  const impersonal=!defective&&(/impers\.|défectif utilisé seulement à la 3ème/u.test(lemma.indMorph)||
   ['oporteo','paeniteo','piget','licet','libet','decet'].includes(key));
  const deponent=models.some(model=>['imitor','uereor','sequor','patior','morior','potior'].includes(model));
  // A standalone "sum" may be the printed suffix of the supine, not
  // the auxiliary. Disambiguate only a bounded active signature with
  // independent, exact native slot witnesses; retain all native variants.
  const activeModel={amo:['as','are','1'],do:['as','are','1'],moneo:['es','ere','2'],lego:['is','ere','3'],dico:['is','ere','3'],capio:['is','ere','3'],facio:['is','ere','3'],audio:['is','ire','4']}[lemma.modeleNom];
  let suffixEvidence=null;
  if(activeModel&&!deponent&&!defective&&!impersonal&&hints.includes('sum')){
   const fields=hints.slice();
   if(['intr.','tr.'].includes(fields.at(-1)))fields.pop();
   const [person,infinitive,klass]=activeModel;
   let pair=null;
   if(fields.length===4&&fields[0]===person&&fields[1]===infinitive)pair=fields.slice(2);
   else if(fields.length===3&&[infinitive,klass].includes(fields[2]))pair=fields.slice(0,2);
   else if(fields.length===2)pair=fields;
   if(pair&&/^[\p{Script=Latin}]*i$/u.test(pair[0])&&pair[1]==='sum'&&!hints.some(h=>/\s+sum$/u.test(h))){
    const native=id=>[...new Set([...X.formsOf(lemma,id)].map(plain))];
    const presentWitness=native(121),perfectWitness=native(139),supineWitness=native(265);
    const matches=(values,suffix)=>values.length>0&&values.every(v=>/^[\p{Script=Latin}]+$/u.test(v)&&lexiconSchoolKey(v).endsWith(lexiconSchoolKey(suffix)));
    if(presentWitness.some(v=>lexiconSchoolKey(v)===lexiconSchoolKey(head))&&matches(perfectWitness,pair[0])&&matches(supineWitness,'sum')){
     suffixEvidence={kind:'standalone-supine-suffix',rawGrammar:lemma.indMorph,slots:{present:121,perfect:139,supine:265},perfect:perfectWitness,supine:supineWitness};
    }
   }
  }
  const compoundPerfect=deponent||(!suffixEvidence&&hints.some(value=>/\bsum$/u.test(value)));
  const noSupine=impersonal||models.some(model=>['sum','uolo','aio'].includes(model));
  const conjugation=defective||key==='inquam'?'irr.':models.map(model=>classes[model]).find(Boolean);
  const present=defective?'':(impersonal?forms(123,head):forms(121,head))||head;
  const part=compoundPerfect?forms(deponent?375:303,head):'';
  const perfect=part?part.split(' / ').map(form=>form+' sum').join(' / '):
   compoundPerfect?'':suffixEvidence?suffixEvidence.perfect.join(' / '):forms(impersonal?141:139,hints[2]);
  const supine=compoundPerfect||noSupine?'':suffixEvidence?suffixEvidence.supine.join(' / '):forms(265,hints[3]);
  const suffix=conjugation?' ('+conjugation+')':'';
  const lemmaHead=present||(defective?perfect:head)||head;
  const complete=!!(conjugation&&(present||defective)&&
    (perfect&&(supine||compoundPerfect||noSupine||defective)||models.includes('aio')||key==='inquam'));
  const parts=[present,perfect,supine].filter(Boolean).join(', ');
  const absent=(noSupine&&!compoundPerfect||defective&&!supine)&&parts?' –':'';
  return {entry:(parts||lemmaHead)+absent+suffix,lemma:lemmaHead,short:lemmaHead+suffix,
   shortComplete:!!(conjugation&&(present||defective)),category:'verb',complete,
   ...(suffixEvidence?{notationEvidence:suffixEvidence}:{})};
 }
 if(pos.includes('n')){
  const singular=forms(1,head);
  const nominative=singular||forms(7,head)||head;
  const genitive=singular?forms(4,hints[0]):forms(10,hints[0]);
  const third=models.includes('miles')||models.includes('ciuis')||/is$/i.test(genitive);
  const gender=hints.slice(1).join(', ').match(/^[mfn]\.?(?:\s+(?:y|o)\s+[mfn]\.?)?/i)?.[0]
   ?.replace(/\b([mfn])\.?/gi,(_,value)=>value.toLowerCase()+'.');
  const abbreviated=/^(?:ae|i|us|ei|orum|arum)$/i.test(hints[0])&&
   genitive.split(' / ').every(value=>value.endsWith(hints[0]))?
   '–'+hints[0]:genitive;
  return {entry:[nominative,third?genitive:abbreviated].filter(Boolean).join(', ')+
    (third&&gender?' ('+gender+')':''),
   category:third?'third':'noun',complete:!!(genitive&&(!third||gender))};
 }
 if(/[ap]/.test(pos)){
  const masculine=forms(13,head),feminine=forms(25,hints[0]),neuter=forms(37,hints[1]||hints[0]);
  const oneEnding=pos.includes('a')&&models.includes('fortis')&&/^[a-z]+is$/i.test(hints[0])&&
   masculine===head&&feminine===head;
  const personal=pos.includes('p')&&models.some(model=>['ego','tu','nos','uos','se'].includes(model));
  if(personal)return {entry:head+' (pron.)',complete:true};
  const genders=[masculine||forms(19,head)||head,feminine||forms(31,hints[0]),
   oneEnding?head:neuter||forms(43,hints[1]||hints[0])];
  return {entry:genders.filter(Boolean).join(', ')+(pos.includes('p')?' (pron.)':''),
   category:'genders',complete:genders.every(Boolean)};
 }
 return {entry:plain(lemma.grq),complete:true};
}
function latinParadigm({sourceId,schoolOnly=false}){
 const c=prepareParadigmIds(),id=String(sourceId??'');if(!/^[1-9]\d*$/u.test(id)||!Number.isSafeInteger(Number(id)))throw Error('Invalid original Collatinus ID');
 const l=paradigmIds.get(Number(id)),base={source:'Collatinus',sourceId:id,selected:null,certified:false,evidence:'engine-generated'};
 if(!l)return {...base,status:'not-found'};
 if(schoolOnly){
   const evidence='engine-generated-school-format';
   try{
     if(!l.modele&&/[vnap]/u.test(l.pos??''))return {...base,...paradigmSummary(l),status:'incomplete',evidence,citation:null};
     const citation=lexiconSchoolCitation({irregs:new Map([[l.uid,paradigmIrregRows.get(l)??[]]])},l);
     return {...base,...paradigmSummary(l),status:citation.complete?'candidate':'incomplete',evidence,citation};
   }catch(error){return {...base,...paradigmSummary(l),status:'unavailable',evidence,citation:null,error:String(error.message??error)};}
 }
 const ids=new Set([...(l.modele?.morphos()??[]),...(paradigmIrregs.get(l.uid)??[])]),readings=[];
 for(const tagId of [...ids].sort((a,b)=>a-b))for(const surface of new Set(X.formsOf(l,tagId)))readings.push({surface,sourceTagId:tagId,sourceTag:c.morphosEn[tagId-1]??null,raw:c.morphos[tagId-1]??null,evidence:'engine-generated',certified:false});
 return {...base,...paradigmSummary(l),status:readings.length?'ok':'no-readings',readings,total:readings.length};
}
function latinParadigms({sourceIds,schoolOnly=false}){if(!Array.isArray(sourceIds)||sourceIds.length>100)throw Error('Maximum 100 identities');return sourceIds.map(sourceId=>latinParadigm({sourceId,schoolOnly}));}
const api = {
  latinCatalogue, latinParadigm, latinParadigms,`;
export function adaptLatinMotor(motor){if(motor.split(LATIN_MOTOR_NEEDLE).length!==2)throw Error('Unexpected motor');return motor.replace(LATIN_MOTOR_NEEDLE,()=>LATIN_MOTOR_EXTENSION);}
export function adaptLatinWorker(worker){
 // The original worker verifies upstream bytes before applying both adaptations.
 const tagNeedle='const tagged=motor.replace(tagNeedle,()=> ',line=worker.split('\n').find(l=>l.trim().startsWith(tagNeedle));
 if(!line||worker.split(line).length!==2)throw Error('Unexpected Latin worker');
 const next=line.replace('const tagged=motor.replace','let tagged=motor.replace')+'\n  const paradigmNeedle='+JSON.stringify(LATIN_MOTOR_NEEDLE)+';\n  if(tagged.split(paradigmNeedle).length!==2)throw Error(\'Unexpected native generation anchor\');\n  tagged=tagged.replace(paradigmNeedle,()=>'+JSON.stringify(LATIN_MOTOR_EXTENSION)+');';
 const handle="  if(method==='status')return status();";
 if(worker.split(handle).length!==2)throw Error('Unexpected Latin RPC anchor');
 return worker.replace(line,()=>next).replace(handle,()=>handle+"\n  if(method==='latinCatalogue'||method==='latinParadigm'||method==='latinParadigms'){await loadLocal();return self.api.call(method,args);}");
}
