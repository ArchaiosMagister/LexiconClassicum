import {spanishSenses} from './spanish-senses.mjs';
import {fold} from './core.mjs';
import {schoolGloss} from './recovery.mjs';
import {revisedLatinEntries,schoolGlossParts} from './revised-latin.mjs';
import {usableGloss} from './vocabulary.mjs';

const spanish=s=>s.toLowerCase().normalize('NFD').replace(/[\u0301\u0308]/gu,'').normalize('NFC')
  .replace(/[^\p{L}\p{M}]+/gu,' ').trim();
const headKey=(lang,s)=>lang==='la'?fold(s):s.normalize('NFC').replaceAll('ϐ','β');

export function schoolIndex(data){
  const heads={la:new Map(),grc:new Map()},rows=[];
  function add(lang,id,lemma,raw,pos,genitive,source=lang){
    const {meaning:original,note}=schoolGlossParts(raw,source+':'+id);
    const curated=spanishSenses(lang,id,lemma);
    const meaning=curated?.meaning??original;
    if(!usableGloss(meaning)||!lemma)return;
    const key=headKey(lang,lemma);
    const list=heads[lang].get(key)??[];
    const taught=data['teacher-general']?.[lang]?.has(key)??false;
    const row={lang,id,lemma,meaning,...(note?{note}:{}),pos,genitive,taught};
    list.push(row);
    heads[lang].set(key,list);
    const terms=(meaning===original?meaning:meaning+';'+original).split(/[,;\/]/u).map(spanish).filter(Boolean);
    const examples=curated?.senses.map(s=>({...s,query:spanish(s.translation),
      terms:s.meaning.replace(/\s*\([^)]*\)/gu,'').split(',').map(spanish)}));
    rows.push([row,terms,examples]);
  }
  const seen=new Set();
  for(const list of data['collatinus-school-glosses'].values()){
    for(const {head,id,meaning} of list){
      const lemma=head.split(',')[0].normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
      add('la',id,lemma,schoolGloss(id,lemma)||meaning);
      seen.add(id);
    }
  }
  for(const [id,{head,meaning}] of revisedLatinEntries()){
    if(!seen.has(id))add('la',id,head,schoolGloss(id,head)||meaning,undefined,undefined,'rev');
  }
  for(const [id,[head,brief,full,,ending,pos]] of Object.entries(data['grc-lector'].dict)){
    add('grc',id,head,brief||full,pos,ending);
  }
  function preview(lang,head){
    const matches=heads[lang].get(headKey(lang,head.replace(/^\d+\s+|[,;]+$/gu,'').trim()))??[];
    const exact=matches.filter(r=>/^\p{Lu}/u.test(r.lemma)===/^\p{Lu}/u.test(head.replace(/^\d+\s+/u,'')));
    return [...new Set(exact.map(r=>r.note?r.meaning+' ('+r.note+')':r.meaning))].slice(0,3).join(' · ');
  }
  function search(query){
    const q=spanish(query),groups={la:[],grc:[]};
    if(!q)return groups;
    for(const [row,senses,examples] of rows){
      const index=senses.indexOf(q);
      const example=examples?.find(s=>s.query===q||s.terms.includes(q))??
        (q.includes(' ')?examples?.find(s=>(' '+s.query+' ').includes(' '+q+' ')):null);
      const score=index===0?0:index>0||example?.query===q||example?.terms.includes(q)?1:example?2:senses.some(s=>(' '+s+' ').includes(' '+q+' '))?2:3;
      if(score<3)groups[row.lang].push({...row,score,...(example?{
        example:{phrase:example.phrase,translation:example.translation}}:{})});
    }
    for(const group of Object.values(groups)){
      group.sort((a,b)=>a.score-b.score||Number(/^\p{Lu}/u.test(a.lemma))-Number(/^\p{Lu}/u.test(b.lemma))||Number(b.taught)-Number(a.taught)||a.meaning.length-b.meaning.length||a.lemma.localeCompare(b.lemma));
      group.splice(30);
    }
    for(const row of groups.grc){
      row.forms=data['grc-citations']?.[row.id];
      row.genitive=data['grc-apoyo']?.gens?.[row.id]||row.genitive;
    }
    return groups;
  }
  return {search,preview};
}
