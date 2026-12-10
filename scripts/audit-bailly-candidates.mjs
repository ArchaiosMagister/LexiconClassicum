import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {parseBaillyArticle} from '../bailly-editorial.mjs';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence,attachSourceWitnesses} from '../bailly-candidates.mjs';
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
const out={entries:0,nominalEvidenceEntries:0,nominalCandidateEntries:0,nominalCandidates:0,nominalMultiple:0,nominalWithWitness:0,futureWithWitness:0,recoveredNominalEntries:0,variantCandidates:0,explicitGenitiveEntries:0,explicitGenitives:0,nominalAccentRules:{},nominalRules:{},abbreviatedFutureEntries:0,futureCandidateEntries:0,futureCandidates:0,futureRules:{}};
const inc=(m,k)=>m[k]=(m[k]??0)+1;
for(const entry of data.entries){
 const p=parseBaillyArticle(entry);out.entries++;
 if(p.nominal.some(n=>n.genitiveNotation))out.nominalEvidenceEntries++;
 if(p.inflection.some(b=>b.labels.some(l=>l.tense==='future'&&l.abbreviated)))out.abbreviatedFutureEntries++;
 const recovered=recoverNominalEvidence(entry,p);
 if(recovered.recovered.length)out.recoveredNominalEntries++;
 if(recovered.direct.length)out.explicitGenitiveEntries++;
 for(const c of recovered.direct){assert.equal(entry.fields[0].text.slice(...c.span),c.value);out.explicitGenitives++;}
 const nom=attachSourceWitnesses(entry,nominalCandidates(entry,p)),fut=attachSourceWitnesses(entry,abbreviatedFutureCandidates(entry,p));
 if(nom.length)out.nominalCandidateEntries++;
 if(new Set(nom.map(c=>c.value)).size>1)out.nominalMultiple++;
 if(fut.length)out.futureCandidateEntries++;
 for(const c of nom){assert.equal(c.status,'candidate-needs-check');assert.ok(c.notation&&c.span[1]>c.span[0]);out.nominalCandidates++;if(c.witnesses.length)out.nominalWithWitness++;for(const w of c.witnesses)assert.equal(entry.fields[0].text.slice(w.start,w.end),w.value);if(c.qualifier)out.variantCandidates++;inc(out.nominalAccentRules,c.accentRule);inc(out.nominalRules,c.rule);}
 for(const c of fut){assert.equal(c.status,'candidate-needs-check');assert.ok(c.notation&&c.span[1]>c.span[0]);out.futureCandidates++;if(c.witnesses.length)out.futureWithWitness++;for(const w of c.witnesses)assert.equal(entry.fields[0].text.slice(w.start,w.end),w.value);inc(out.futureRules,c.rule);}
}
assert.equal(out.entries,data.audit.entries);console.log(JSON.stringify(out,null,2));
