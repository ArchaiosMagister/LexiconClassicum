// Bounded extension of the verified GPL Collatinus JS motor, not a new generator.
export const LATIN_MOTOR_NEEDLE='const api = {';
export const LATIN_MOTOR_EXTENSION=String.raw`let paradigmIds=null,paradigmIrregs=null;
function prepareParadigmIds(){
 const c=L();if(paradigmIds)return c;
 paradigmIds=new Map();paradigmIrregs=new Map();
 const add=l=>paradigmIds.set(l.uid,l);
 for(const l of c.lemmes.values())add(l);
 for(const rows of c.radicaux.values())for(const r of rows)add(r.lemme);
 for(const rows of c.irregs.values())for(const r of rows){add(r.lemme);let tags=paradigmIrregs.get(r.lemme.uid);if(!tags)paradigmIrregs.set(r.lemme.uid,tags=new Set());for(const t of r.morphos)tags.add(t);}
 paradigmIds=new Map([...paradigmIds].sort((a,b)=>a[0]-b[0]));return c;
}
function paradigmSummary(l){return {sourceId:String(l.uid),rawLemma:l.grq,sourceKey:l.cle,model:l.modeleNom,partOfSpeech:l.pos,rawGrammar:l.indMorph,homograph:l.cle.match(/\d+$/u)?.[0]??null};}
function latinCatalogue({offset=0,limit=250}={}){
 prepareParadigmIds();if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid page');
 const rows=[...paradigmIds.values()].slice(offset,offset+limit).map(paradigmSummary);
 return {source:'Collatinus',total:paradigmIds.size,offset,rows,nextOffset:offset+limit<paradigmIds.size?offset+limit:null};
}
function latinParadigm({sourceId}){
 const c=prepareParadigmIds(),id=String(sourceId??'');if(!/^[1-9]\d*$/u.test(id)||!Number.isSafeInteger(Number(id)))throw Error('Invalid original Collatinus ID');
 const l=paradigmIds.get(Number(id)),base={source:'Collatinus',sourceId:id,selected:null,certified:false,evidence:'engine-generated'};
 if(!l)return {...base,status:'not-found'};
 const ids=new Set([...(l.modele?.morphos()??[]),...(paradigmIrregs.get(l.uid)??[])]),readings=[];
 for(const tagId of [...ids].sort((a,b)=>a-b))for(const surface of new Set(X.formsOf(l,tagId)))readings.push({surface,sourceTagId:tagId,sourceTag:c.morphosEn[tagId-1]??null,raw:c.morphos[tagId-1]??null,evidence:'engine-generated',certified:false});
 return {...base,...paradigmSummary(l),status:readings.length?'ok':'no-readings',readings,total:readings.length};
}
function latinParadigms({sourceIds}){if(!Array.isArray(sourceIds)||sourceIds.length>100)throw Error('Maximum 100 identities');return sourceIds.map(sourceId=>latinParadigm({sourceId}));}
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
