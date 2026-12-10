// Private/local CLI; no engine code or linguistic data are bundled or published.
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {foldGreekSearch} from '../greek-query.mjs';
const root=resolve(process.argv[2]??'.lexicon-local/morpheus');
const greekRoot=resolve(process.argv[3]??'.lexicon-local/greek-conversion');
const {convert}=await import(pathToFileURL(join(greekRoot,'esm/mod.js')));
const mod=await import(pathToFileURL(join(root,'node_modules/@libmorpheus/node/index.js')));
const {nativeLibraryPath,MORPHEUS_NATIVE_VERSION}=await import(pathToFileURL(join(root,'node_modules/@libmorpheus/node/native.js')));
assert.equal(MORPHEUS_NATIVE_VERSION,'0.6.0');
const library=new mod.MorpheusLibrary(nativeLibraryPath(join(root,'morpheus-native')));
const greek=library.createContext(join(root,'morpheus-data'),mod.MorpheusLanguage.Greek);
const latin=library.createContext(join(root,'morpheus-data'),mod.MorpheusLanguage.Latin);
const fixtures={grc:[['λύομεν','λύω'],['ἔλυσα','λύω'],['ἔλαβον','λαμβάνω'],['ἀνθρώπου','ἄνθρωπος'],['ἐλθόντες','ἔρχομαι'],['ἐπέβαλον','ἐπιβάλλω'],['ὄρνιθα','ὄρνις'],['γυναικός','γυνή'],['ἔσχον','ἔχω'],['λέλυκα','λύω']],lat:[['amaverunt','amo'],['amem','amo'],['mittam','mitto'],['sunt','sum#1'],['tulerunt','fero'],['capiebam','capio'],['monerem','moneo'],['audiverunt','audio'],['profectus','proficiscor'],['fueramus','sum#1']]};
const normLatin=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0304\u0306]/gu,'').normalize('NFC');
let report={version:MORPHEUS_NATIVE_VERSION,languages:{}};
try{
  for(const [lang,rows] of Object.entries(fixtures)){
    const ctx=lang==='grc'?greek:latin;
    const cases=[];
    for(const [surface,expected] of rows){
      const key=lang==='grc'?convert(surface,'greek','beta-code'):surface;
      const analyses=await ctx.analyze(key,mod.MorpheusOption.StrictCase);
      const matching=analyses.filter(a=>lang==='grc'?foldGreekSearch(convert(a.lemma,'beta-code','greek'))===foldGreekSearch(expected):normLatin(a.lemma)===expected);
      cases.push({surface,expected,analyses:analyses.length,matching:matching.length,distinctLemmas:new Set(analyses.map(a=>a.lemma)).size,lemmas:[...new Set(analyses.map(a=>a.lemma))],hasMood:matching.some(a=>a.mood&&a.mood!=='unknown')});
    }
    report.languages[lang]={total:cases.length,matched:cases.filter(c=>c.matching).length,ambiguous:cases.filter(c=>c.distinctLemmas>1).length,cases};
    assert.ok(cases.every(c=>c.matching>0),'Qualification '+lang+' analysis failed');
  }
  console.log(JSON.stringify(report,null,2));
}finally{await Promise.all([greek.close(),latin.close()]);library.close();}
