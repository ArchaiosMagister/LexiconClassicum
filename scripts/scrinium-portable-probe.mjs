// Real host frame, without selecting readings or storing teacher data.
import {expect} from '@playwright/test';
export async function probeLexicon(frame){
 const result=await frame.locator('body').evaluate(async()=>{
  const globals=[window.GreekCore,window.GreekUtil,window.M,window.api];
  const preferences=()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/vocabulario|vocabulary.?correction|preferred/i.test(k)).sort().map(k=>[k,localStorage.getItem(k)]));
  const before=preferences();
  const moduleRoot=location.pathname.match(/^\/ThesaurusScriptorumLatinorum\/modulos\/(?:examinator|cuaderno-integrado)\//u)?.[0];
  if(!moduleRoot)throw Error('Unexpected Scrinium editor root: '+location.pathname);
  const url=new URL(moduleRoot+'lexicon-core/lexicon-classicum.mjs',location.origin);
  const {createLexiconClassicum}=await import(url.href);
  const lexicon=createLexiconClassicum();
  try{
    const status=await lexicon.core.status('la');
    if(!status.morphology.installed)await lexicon.core.installMorphology('la');
    const analyzed=await lexicon.analyzeWords(['mittit','amem','missus','est']);
    const candidate=analyzed[0].candidates.find(c=>c.lemma==='mitto');
    if(!candidate)throw Error('Missing mitto identity');
    const citation=await lexicon.schoolCitation(candidate);
    return {entry:citation.citation?.entry,certified:citation.certified,status:analyzed.map(r=>r.status),selected:analyzed.map(r=>r.selected),
      globalsUnchanged:globals.every((value,i)=>value===[window.GreekCore,window.GreekUtil,window.M,window.api][i]),
      preferencesUnchanged:JSON.stringify(before)===JSON.stringify(preferences()),dictionaryAbsent:!status.lexicon.installed,
      namespace:url.pathname,identity:lexicon.identity.candidateKey(candidate)};
  }finally{lexicon.close();}
 });
 expect(result.entry).toBe('mitto, misi, missum (3ª)');
 expect(result.certified).toBe(false);expect(result.status).toEqual(['ok','ok','ok','ok']);expect(result.selected).toEqual([null,null,null,null]);
 expect(result.globalsUnchanged).toBe(true);expect(result.preferencesUnchanged).toBe(true);
 expect(result.dictionaryAbsent).toBe(true);expect(result.identity).toContain('Collatinus');
 console.log('SCRINIUM_PORTABLE_PROBE '+JSON.stringify(result));
}
