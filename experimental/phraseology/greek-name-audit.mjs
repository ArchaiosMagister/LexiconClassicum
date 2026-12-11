import {foldGreekAudit} from './greek-attestation-audit.mjs';

// Read-only onomastic concordance; all cases are explicit editorial hypotheses.
export function scanGreekNames(seeds,warnings,passages) {
 const cases=["nominative","genitive","dative","accusative","vocative"],index=new Map(),ids=new Set();
 for(const p of passages)for(const m of p.text.matchAll(/[\p{L}\p{M}]+(?:['’ʼ᾽])?/gu)){
  const surface=m[0];if(!/^\p{Lu}/u.test(surface.normalize("NFD"))||!/^(?=\p{L})\p{Script=Greek}(?:(?=\p{L})\p{Script=Greek}|\p{M})*$/u.test(surface))continue;
  const key=foldGreekAudit(surface);let row=index.get(key);if(!row)index.set(key,row={count:0,surfaces:new Map(),refs:new Map()});
  row.count++;row.surfaces.set(surface,(row.surfaces.get(surface)||0)+1);
  if(!row.refs.has(p.source))row.refs.set(p.source,{source:p.source,ref:p.ref,paragraph:p.paragraph,surface});
 }
 const entries=[],unattested=[],missing=[];let anchors=0;
 for(const line of seeds.trim().split("\n")){
  const [slug,meaning,category,gn,...cells]=line.split("|"),id="grc:proper:"+slug;
  if(!/^[a-z0-9-]+$/.test(slug)||ids.has(id))throw Error("Invalid or duplicate ID "+id);ids.add(id);
  const lemma=cells[0].split(";")[0],expected=new Map();
  for(let i=0;i<5;i++)for(const form of (cells[i]??"").split(";").filter(Boolean)){const k=foldGreekAudit(form);let v=expected.get(k);if(!v)expected.set(k,v={proposed:form,cases:[]});if(!v.cases.includes(cases[i]))v.cases.push(cases[i]);}
  const forms=[];
  for(const [key,expectedForm] of expected){const obs=index.get(key);if(!obs){missing.push({id,form:expectedForm.proposed,possibleCases:expectedForm.cases});continue;}
   const evidence=[...obs.refs.values()],surfaces=[...obs.surfaces].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0)).map(([surface,count])=>({surface,count}));
   forms.push({key,possibleCases:expectedForm.cases,occurrences:obs.count,surfaces,evidence});anchors+=evidence.length;
  }
  if(!forms.length){unattested.push({id,lemma,meaning});continue;}
  const [gender,num]=gn.split("."),e={id,language:"grc",kind:"proper-name-lexeme",lemma,gender,number:num==="pl"?"plural":"singular",category,translations:{es:meaning,"ca-valencia":null},review:"formas-cotejadas; interpretación y casos sujetos a confirmación",referentPolicy:"lexeme-not-entity",possibleCasesAttested:cases.filter(c=>forms.some(f=>f.possibleCases.includes(c))),forms};
  if(warnings[slug])e.note=warnings[slug];entries.push(e);
 }
 const coll=new Map();
 for(const e of entries)for(const f of e.forms){const a=coll.get(f.key)??[];a.push(e.id);coll.set(f.key,a);}
 const collisions=[...coll].filter(([k,a])=>a.length>1).map(([key,ids])=>({key,ids}));
 const totals={seeded:ids.size,entries:entries.length,category:Object.fromEntries(["myth","person","place"].map(c=>[c,entries.filter(e=>e.category===c).length])),forms:entries.reduce((n,e)=>n+e.forms.length,0),evidence:anchors,possibleCompleteCaseCoverage:entries.filter(e=>e.possibleCasesAttested.length===5).length,observations:entries.reduce((n,e)=>n+e.forms.reduce((s,f)=>s+f.occurrences,0),0),notAttested:unattested.length,unattestedForms:missing.length,collisions:collisions.length,paragraphs:passages.length};
 return {entries,unattested,missing,collisions,totals};
}
