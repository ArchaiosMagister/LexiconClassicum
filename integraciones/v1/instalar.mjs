// Enlace inicial. El cliente queda integrado en un archivo que ya forma parte de cada PWA.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const loader=(await readFile(new URL('./cliente.mjs',import.meta.url),'utf8')).split('export {lexiconSchool')[0];
const [app,root]=process.argv.slice(2);
const files={generador:'lexicon-loader.js',scrinium:'lexicon-backup/puente.mjs',kibotos:'src/app.mjs'};
if(!Object.hasOwn(files,app)||!root)throw Error('Indica generador, scrinium o kibotos y la carpeta de la aplicación.');
const file=resolve(root,files[app]);
let source=await readFile(file,'utf8');
if(source.includes('// Adaptador de Lexicon Classicum.'))process.exit(0);
function patch(anchor,replacement){
  if(source.split(anchor).length!==2)throw Error('Edición incompatible de '+file);
  source=source.replace(anchor,()=>replacement);
}
if(app==='generador'){
  patch(' const url=new URL(\'./lexicon-c27.bin\',document.baseURI);',loader+"\n const url=new URL('./lexicon-c27.bin',document.baseURI);");
  patch('   return standalone(await r.arrayBuffer());',`   const local=await standalone(await r.arrayBuffer());
   return {...local,async query(text,locale='es'){
     const original=await local.query(text,locale);
     if(locale!=='es')return original;
     return withLexiconSchool(original,api=>api.complete(original,text,locale));
   }};`);
}else if(app==='scrinium'){
  patch(' const pending=queue.then(()=>analyze(text,locale));',` const pending=queue.then(async()=>{
   const original=await analyze(text,locale);
   if(locale!=='es')return original;
   return withLexiconSchool(original,api=>api.complete(original,text,locale));
 });`);
  source+='\n'+loader;
}else{
  const anchor="  }catch(e){out.replaceChildren(p(e.message+' Consulta Léxico → Eulexis.','notice'));}";
  patch(anchor,anchor+'\n  await showLexiconSchool(word,out);');
  patch('reading(r.m[0]),','reading(r.m[0]),lexiconPanel(tokens[j].word),');
  source+='\n'+loader+`
function lexiconPanel(word){
  const out=div('stack'),box=disclosure('Lexicon Classicum · Significado y análisis',out);
  box.ontoggle=async()=>{
    if(!box.open||out.childElementCount)return;
    const wait=p('Consultando…','muted');
    out.append(wait);
    await showLexiconSchool(word,out);
    wait.remove();
    if(!out.childElementCount)out.append(p('Sin información adicional. Se conserva el análisis del corpus.','muted'));
  };
  return box;
}
async function showLexiconSchool(word,out){
  const [study]=await withLexiconSchool([],api=>api.analyzeWords([word],{language:'grc'}));
  if(study?.input!==word||!study.entries.length)return;
  for(const entry of study.entries){
    out.append(div('item',el('strong',{lang:'grc'},entry.lemma),
      p([entry.meaningLanguage==='en'?'Inglés':'',entry.meaning,entry.credit||entry.source].filter(Boolean).join(' · ')),
      ...entry.lines.map(line=>p(line.text))));
  }
}
`;
}
if(app==='kibotos'){
  const sw=resolve(root,'sw.js');
  const js=await readFile(sw,'utf8');
  if(!js.includes("const CACHE='kibotos-shell-"))throw Error('Revisar el nombre de la caché de Kibotos');
  await writeFile(sw,js.replace(/const CACHE='kibotos-shell-[^']+'/u,"const CACHE='kibotos-shell-lexicon-v1'"));
}
await writeFile(file,source);
console.log('Conectado '+file);
