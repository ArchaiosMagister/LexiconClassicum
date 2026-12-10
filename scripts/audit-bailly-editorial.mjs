// Local input only; prints aggregated evidence counts, no articles or examples.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {splitBaillyHead,buildBaillyLookup,buildBibliographyIndex,parseBaillyArticle} from '../bailly-editorial.mjs';
if(!process.argv[2])throw Error('Usage: node scripts/audit-bailly-editorial.mjs /private/bailly.json');
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
assert.equal(data.schema,'lexicon-classicum/stardict-1');
const lookup=buildBaillyLookup(data.entries,data.synonyms);
const bibliography=buildBibliographyIndex(data.bibliography?.entries??[]);
const stats={entries:0,lookupFailures:0,numberedEntries:0,headers:{},nominal:{},inflectionHeaders:0,recognizedVerbLabels:0,entriesWithDirectForms:0,directForms:0,abbreviatedLabels:0,formsByTense:{},formsByVoice:{},sections:{},citationCandidates:0,bibliographyUniqueMatches:0,bibliographyAmbiguousMatches:0,bibliographyUnmatched:0,privateUseEntries:0};
const inc=(obj,k,n=1)=>obj[k]=(obj[k]??0)+n;
for(const entry of data.entries){
  stats.entries++;
  const e=parseBaillyArticle(entry,{bibliography}),raw=entry.fields[0].text;
  const h=splitBaillyHead(entry.head);
  if(h.number!==null)stats.numberedEntries++;
  if(!lookup.search(h.raw).entries.some(x=>x.ordinal===entry.ordinal)||!lookup.search(h.base).entries.some(x=>x.ordinal===entry.ordinal))stats.lookupFailures++;
  for(const b of e.headers){assert.ok(b.start>=0&&b.end<=raw.length&&b.contentStart<=b.contentEnd);inc(stats.headers,b.role);}
  for(const n of e.nominal)inc(stats.nominal,n.kind);
  if(e.inflection.length)stats.inflectionHeaders++;
  for(const b of e.inflection){stats.recognizedVerbLabels+=b.recognized;stats.abbreviatedLabels+=b.labels.filter(l=>l.abbreviated).length;}
  if(e.forms.length)stats.entriesWithDirectForms++;
  for(const f of e.forms){assert.equal(raw.slice(f.start,f.end),f.value);assert.ok(!/[<>]/u.test(f.value));stats.directForms++;inc(stats.formsByTense,f.tense);inc(stats.formsByVoice,f.voice??'unspecified');}
  for(const s of e.sections){assert.ok(raw.slice(s.start,s.end).includes(s.label));inc(stats.sections,s.level);}
  for(const c of e.citations){stats.citationCandidates++;assert.ok(raw.slice(c.start,c.end).includes(c.author));if(c.bibliographyOrdinals.length===1)stats.bibliographyUniqueMatches++;else if(c.bibliographyOrdinals.length>1)stats.bibliographyAmbiguousMatches++;else stats.bibliographyUnmatched++;}
  if(/\p{Co}/u.test(entry.head+raw))stats.privateUseEntries++;
}
assert.equal(stats.entries,data.audit.entries);assert.equal(stats.lookupFailures,0);
console.log(JSON.stringify(stats,null,2));
