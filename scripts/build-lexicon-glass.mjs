// Add the optional optical shell to a previously copied Lexicon release.
// Does not inspect, copy or alter local dictionary resources or portable core.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,rename,copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileLexiconOptics} from './compile-lexicon-optics.mjs';
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'Unexpected release template: '+a);return s.replace(a,b);};
const picker=id=>'<div class="setting-row lexicon-glass-setting"><label for="'+id+'">Estilo de la interfaz</label><select id="'+id+'" data-lexicon-glass-picker><option value="classic">Clásico</option><option value="glass">Cristal</option><option value="auto">Automático</option></select></div>';
export async function buildLexiconGlass(out,root){
 const htmlPath=join(out,'index.html'),swPath=join(out,'sw.js');
 let html=await readFile(htmlPath,'utf8'),sw=await readFile(swPath,'utf8');
 assert.ok(!html.includes('data-lexicon-glass-picker'),'Optical shell already present');
 await compileLexiconOptics(out,root);
 const opticalSource=['surface.js','runtime.js','styles.css','adapter.js','lexicon.css'];
 for(const name of opticalSource)await copyFile(join(root,'glass-src',name),join(out,'glass',name));
 const files=(await readdir(join(out,'glass'))).sort();
 const hash=createHash('sha256');
 for(const name of files){hash.update(name);hash.update(await readFile(join(out,'glass',name)));}
 const opticalVersion=hash.digest('hex').slice(0,16),dir='glass-'+opticalVersion;
 await rename(join(out,'glass'),join(out,dir));
 const additions=files.map(name=>'./'+dir+'/'+name);
 const list=sw.match(/const SHELL=(\[[^\]]+\])/);
 assert.ok(list);
 // Retain every original cache entry and existing optional-engine routing.
 const extended=list[1].slice(0,-1)+','+additions.map(path=>"'"+path+"'").join(',')+']';
 sw=once(sw,'const SHELL='+list[1],'const SHELL='+extended);
 const cache=sw.match(/const CACHE='([^']+):'\+self\.registration\.scope;/);
 assert.ok(cache);
 // Content-addressed assets + shell version: a stale worker never points
 // at a different version of the optics and never evicts dictionary data.
 const version=createHash('sha256').update(html).update(sw).update(opticalVersion).update(await readFile(new URL(import.meta.url))).digest('hex').slice(0,16);
 sw=once(sw,cache[0],"const CACHE='"+cache[1]+"-cristal-"+version+":'+self.registration.scope;");
 html=once(html,'</head>','<link rel="stylesheet" href="./'+dir+'/lexicon.css">\n</head>');
 html=once(html,'<summary>Lectura y aplicación</summary>','<summary>Lectura y aplicación</summary>'+picker('lexicon-glass-style'));
 html=once(html,'<summary>Aplicación y almacenamiento</summary>','<summary>Aplicación y almacenamiento</summary>'+picker('grc-glass-style'));
 html=once(html,'</body>','<script type="module" src="./'+dir+'/adapter.js"></script>\n</body>');
 await writeFile(htmlPath,html);await writeFile(swPath,sw);
 return {dir,additions,version};
}
