// Test the actual local files only, not remote services.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
const dir=resolve(process.argv[2]??'.lexicon-local/eulexis');
const require=createRequire(import.meta.url);
const {GreekCore,canon}=require(join(dir,'greek.js'));
const counts={queries:0,matched:0,ambiguous:0};
const core=await new GreekCore(path=>readFile(join(dir,path),'utf8')).init();
for(const [query,expected] of [['ἔλυσαν','λύω'],['λόγου','λόγος'],['λέγοι','λέγω'],['ἔλαβον','λαμβάνω'],['ἦν','εἰμί']]){
  counts.queries++;
  const readings=await core.analyse(query);
  assert.ok(readings.some(r=>canon(r.base)===canon(expected)),'Expected lemma not present: '+query);
  assert.ok(readings.every(r=>!r.trad&&!r.indMorph&&!r.regime),'Lexical supplement unexpectedly retained');
  counts.matched++;
  if(readings.length>1)counts.ambiguous++;
}
const report=JSON.parse(await readFile(join(dir,'import-report.json'),'utf8'));
console.log(JSON.stringify({import:report,smoke:counts},null,2));
