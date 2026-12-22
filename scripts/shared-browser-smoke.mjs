import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
// Serve the connected applications on the same origin. Optional extra paths
// allow a minimal fixture using the real standalone loader and Scrinium bridge.
const [base,scrinium='/ThesaurusScriptorumLatinorum/modulos/examinator/lexicon-backup/puente.mjs']=process.argv.slice(2);
if(new URL(base).hostname!=='127.0.0.1')throw Error('Use a loopback deployment');
for(const type of [chromium,webkit]){
  const browser=await type.launch();
  try{
    const page=await browser.newPage({serviceWorkers:'block'});
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>network.push(req.url()));
    await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    await page.goto(new URL('/GeneradorExamenes/',base).href);
    const connected=await page.evaluate(async()=>{
      await window.ExaminaVocabulary.courseReady;
      const module=await import('/ThesaurusScriptorumLatinorum/modulos/shared/scrinium-lexico/reading-controls.mjs');
      const engine=await module.lexicalEngine();
      const text="Successit ei C. Caesar, cognomento Caligula, Drusi, privigni Augusti, et ipsius Tiberii nepos, sceleratissimus ac funestissimus et qui etiam T";
      const hits=engine.detect(text,{automaticPolicy:'suggest-only'});
      const plan=engine.vocabularyPlan(hits,{mode:'all'});
      const hit=plan.suggestions.find(h=>h.contextNote?.includes('Calígula'));
      return [window.ExaminaVocabulary.analyze.name,!!hit&&engine.selectionAt(hits,hit.start).suggestions.some(h=>h.contextNote===hit.contextNote)];
    });
    assert.deepEqual(connected,['',true]);
    const results=await page.evaluate(async path=>{
      const a=await window.loadLexiconBackup(),b=await import(path);
      const text='Norat amaverunt transiri ignotumzzzz';
      const output=[];
      for(const host of [a,b]){
        const {tokens}=await host.query(text,'es');
        output.push(tokens.map(t=>[t.w,t.cands[0]?.trad,t.cands[0]?.school?.[0]?.text]));
      }
      return output;
    },scrinium);
    for(const rows of results){
      assert.equal(rows[0][1],'conocer');
      assert.match(rows[0][2],/pluscuamperfecto/u);
      assert.match(rows[1][1],/amar/u);
      assert.match(rows[2][1],/atravesar/u);
      assert.ok(!rows[3][1]);
    }
    const supplemental=await page.evaluate(async path=>{
      const hosts=[await window.loadLexiconBackup(),await import(path)];
      const result=[];
      for(const host of hosts){
        const {tokens}=await host.query('Vercassivellauno Curio Adiatunnus Caesarisque. κατακαίνειν Ἑκατώνυμος ἀλλʼ','es');
        result.push(tokens.map(t=>t.cands.map(c=>[c.lemma,c.trad,c.source,c.key])));
      }
      return result;
    },scrinium);
    for(const rows of supplemental){
      assert.match(rows[0][0][1],/Vercasivelauno/u);
      assert.match(rows[0][0][3],/lexicon-school-lemma/u);
      assert.ok(rows[1].some(c=>c[0]==='Curio'&&c[1]==='Curión'&&!c[2].includes('revisar')));
      assert.match(rows[2][0][1],/Adiátuno/u);
      assert.ok(rows[3].some(c=>c[0]==='Caesar'&&c[1].includes('César')));
      assert.match(rows[4][0][1],/matar/u);
      assert.match(rows[5][0][1],/Hecatónimo/u);
      assert.ok(rows[6].some(c=>c[0]==='ἀλλά'));
    }
    const checks=await page.evaluate(async()=>{
      const {lexiconSchool}=await import('/LexiconClassicum/client-v1.mjs');
      const engine=await lexiconSchool();
      const tokens=[{w:'norat',s:0,e:5,cands:[],locked:true},{w:'norat',s:6,e:11,cands:[],manual:true},
        {w:'norat',s:12,e:17,cands:[],teacherEdited:true},{w:'norat',s:0,e:2,cands:[]}];
      const result=await engine.complete({tokens},'norat norat norat');
      const latin=await engine.analyzeWords(['canis','urbis','mare','regis','civis']);
      const greek=await engine.analyzeWords(['τιμῆς','δόξης','χώρᾳ','νεανίας'],{language:'grc'});
      return [JSON.stringify(tokens)===JSON.stringify(result.tokens),...[...latin,...greek].map(r=>r.entries.flatMap(e=>e.lines).find(l=>l.kind==='sustantivo')?.stem)];
    });
    assert.equal(checks[0],true);
    [/canum/,/mixto en -i/,/en -i/,/consonante/,/en -i/,/eta/,/mixto/,/alfa/,/alfa/].forEach((pattern,i)=>assert.match(checks[i+1],pattern));
    assert.ok(!network.some(url=>/norat|transiri|ignotumzzzz/iu.test(url)));
    await page.goto(new URL('/Kibotos/',base).href);
    await page.locator('.corpus-line .word').nth(1).click();
    const label=page.getByText('Lexicon Classicum · Significado y análisis',{exact:true});
    await label.click();
    await label.locator('..').locator('.item').first().waitFor({timeout:15000});
    const record=await page.evaluate(async()=>{
      const mod=await import('/Kibotos/src/teacher-morphology-record.mjs');
      const grammar=await import('/Kibotos/src/grammar-search.mjs');
      return [mod.describeExternalPostag('v3spia---'),grammar.schoolCitation('λύω','v3spia---')];
    });
    assert.ok(record[0].includes('Indicativo'));
    assert.deepEqual(errors,[]);
    const broken=await browser.newPage({serviceWorkers:'block'});
    await broken.route('**/engine-v1.json',r=>r.fulfill({json:{schema:'obsolete',revision:'../invalid'}}));
    await broken.goto(new URL('/GeneradorExamenes/',base).href);
    const plain=await broken.evaluate(async()=>{
      const {tokens}=await (await window.loadLexiconBackup()).query('amaverunt','es');
      return tokens[0].cands[0].trad;
    });
    assert.match(plain,/amar/u);
    console.log(type.name(),'· Scrinium, Generador y Kibotos conectados, cliente incompatible ignorado.');
  }finally{await browser.close();}
}
