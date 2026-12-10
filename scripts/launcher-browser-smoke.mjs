import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,webkit} from 'playwright';

const site=resolve(process.argv[2]??'build/rc-site');
const url='http://127.0.0.1:8765/';
for(const [name,engine] of Object.entries({chromium,webkit})){
  const browser=await engine.launch();
  try{
    const context=await browser.newContext();
    await context.route(request=>request.protocol.startsWith('http')&&request.origin!==new URL(url).origin,route=>route.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(resolve(site,'index.html')).href);
    assert.equal(await page.locator('#startup-file').isVisible(),true);
    assert.equal(await page.locator('#search-form').isVisible(),false);
    assert.equal(await page.locator('#startup-file a').getAttribute('href'),url);
    await page.goto(url+'inicio.html');
    await page.waitForURL(url);
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-lexicon-start')&&!!navigator.serviceWorker.controller);
    await page.waitForFunction(()=>document.getElementById('dictionary-status').textContent.includes('72.163'));
    await page.locator('#query').fill('amaverat');
    await page.locator('#search').click();
    await page.waitForFunction(()=>!document.getElementById('reading').hidden&&document.getElementById('status').textContent.includes('Collatinus'));
    assert.match((await page.locator('#lemma').textContent()).normalize('NFD').replace(/\p{M}/gu,''),/amo/u);
    await page.locator('#theme').click();
    assert.ok(await page.locator('html').getAttribute('data-theme'));
    await page.locator('#language-grc').click();
    assert.equal(await page.locator('#grc-search-form').isVisible(),true);
    await page.waitForFunction(()=>document.getElementById('grc-bailly-status').textContent.includes('110.646'));
    await page.waitForFunction(()=>document.getElementById('grc-eulexis-status').textContent.includes('98.518'));
    await page.waitForFunction(()=>document.getElementById('local-resource-status').hidden);
    assert.equal(await page.locator('#grc-notation').isVisible(),false);
    await page.locator('#settings-toggle').click();
    assert.equal(await page.locator('#grc-notation').isVisible(),true);
    await page.locator('#settings-toggle').click();
    await page.locator('#library-open').click();
    assert.equal(await page.locator('#grc-library').isVisible(),true);
    await page.locator('#grc-library-close').click();
    for (const [query,expected] of [['λύω','λύω'],['anthropos','ἄνθρωπος'],['physis','φύσις'],['lu/w','λύω'],['elysa','λύω']]){
      await page.locator('#grc-query').fill(query);
      await page.locator('#grc-search').click();
      await page.waitForFunction(word=>[...document.querySelectorAll('#grc-results button span')].some(node=>node.textContent.normalize('NFC')===word),expected);
    }
    if(name==='chromium')await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-lexicon-start'));
    await page.locator('#grc-query').fill('logos');
    await page.locator('#grc-search').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('#grc-results button span')].some(node=>node.textContent.normalize('NFC')==='λόγος'));
    assert.deepEqual(errors,[]);
    console.log(name+': aviso al abrir el archivo, lanzador, botones y búsquedas reales de latín y griego correctos.');
  }finally{await browser.close();}
}
