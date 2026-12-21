import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
const url=process.argv[2]||'http://127.0.0.1:8765/';
for(const engine of [chromium,webkit]){
  const browser=await engine.launch();
  try{
    const context=await browser.newContext({serviceWorkers:'block'});
    const blocked=/(?:gaffiot|bailly|eulexis-local)\.json\.gz|collatinus\/datos.js/u;
    await context.route(blocked,r=>r.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(url);
    await page.waitForSelector('#resource-retry');
    for(const [word,expected] of [
      ['puellae',/doncella.*genitivo, femenino, singular/u],
      ['amaverunt',/amar.*3.ª persona, plural, perfecto, indicativo, activa/u],
      ['λόγους',/λόγος.*palabra.*Universal Dependencies/u],
      ['ἀλλʼ',/ἀλλά.*pero/u],
      ['zzzyzx',/Sin análisis local/u]
    ]){
      await page.fill('#query',word);
      await page.press('#query','Enter');
      await page.locator('.study-panel:visible .studied-form').filter({hasText:word}).waitFor();
      assert.match(await page.locator('.study-panel:visible').textContent(),expected);
    }
    await context.unroute(blocked);
    await page.click('#resource-retry');
    await page.waitForFunction(()=>document.querySelector('#local-resource-status').hidden);
    await page.fill('#query','amaverunt');
    await page.press('#query','Enter');
    await page.waitForSelector('#reading:visible #lemma');
    assert.match(await page.locator('#status').textContent(),/Collatinus/u);
    // Last resort. Leave only the two actual Logeion files available.
    const last=await browser.newContext({serviceWorkers:'block'});
    await last.route(blocked,r=>r.abort());
    await last.route('**/build/reference/*',r=>r.request().url().endsWith('-logeion.txt.gz')?r.continue():r.abort());
    const only=await last.newPage();
    await only.goto(url);
    await only.waitForSelector('#resource-retry');
    for(const [word,expected] of [['Abanteus',/Inglés · of Abas/u],['ἀγάπη',/Inglés · love/u]]){
      await only.fill('#query',word);
      await only.press('#query','Enter');
      await only.locator('.study-panel:visible .studied-form').filter({hasText:word}).waitFor();
      assert.match(await only.locator('.study-panel:visible').textContent(),expected);
    }
    await last.close();
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'· respaldos, ausencia de falsos positivos y recuperación correctos');
  }finally{await browser.close();}
}
