/* Optional presentation only; never reads dictionaries, queries or user data. */
import {createGlassSession} from './runtime.js';
export const STYLE_KEY='lexicon-classicum:glass-style-v1';
export const STYLES=new Set(['classic','glass','auto']);
export function readStyle(storage){
 try{const value=storage?.getItem(STYLE_KEY);return STYLES.has(value)?value:'classic';}catch{return 'classic';}
}
export function wantsGlass(choice,{supported=true,motion=false,transparency=false,contrast=false,forced=false}={}){
 return STYLES.has(choice)&&choice!=='classic'&&supported&&!transparency&&!contrast&&!forced&&(choice==='glass'||!motion);
}
export function mountLexiconGlass(){
 const root=document.documentElement,body=document.body;
 const pickers=[...document.querySelectorAll('select[data-lexicon-glass-picker]')];
 if(!pickers.length)return null;
 const controller=new AbortController(),signal=controller.signal;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)'),dark=matchMedia('(prefers-color-scheme: dark)');
 let choice='classic';
 try{choice=readStyle(localStorage);}catch{}
 const supported=Boolean(window.CSS?.supports?.('backdrop-filter','blur(1px)')||window.CSS?.supports?.('-webkit-backdrop-filter','blur(1px)'));
 const requested=()=>wantsGlass(choice,{supported,motion:motion.matches,transparency:transparency.matches,contrast:contrast.matches,forced:forced.matches});
 const theme=()=>root.dataset.theme||(dark.matches?'dark':'light');
 const session=createGlassSession({onStatus:s=>root.dataset.lexiconOptics=s});
 const records=new Map();
 // Four persistent controls only. Restrict capture to the header and language
 // group. Do not copy articles, results, suggestions, search inputs, notes,
 // PDFs, dialogs or any lexical worker output into a texture.
 const candidates=[
  ...Array.from(document.querySelectorAll('header > :is(#theme,#settings-toggle,#library-open)'),host=>({host,kind:'button',captureRoot:host.closest('header')})),
  ...Array.from(document.querySelectorAll('.lex-language-switch'),host=>({host,kind:'filters',captureRoot:host}))
 ];
 const palette={lightNeutral:'#fafbf8',darkNeutral:'#242824',lightAccent:'#d9eadc',darkAccent:'#c8e3cf',lightBorder:'#6a8c76',darkBorder:'#b8d5c0'};
 function apply(){
  root.dataset.lexiconStyleChoice=choice;
  for(const picker of pickers)picker.value=choice;
  const enabled=requested()&&!root.hasAttribute('data-lexicon-start');
  root.dataset.lexiconStyle=enabled?'glass':'classic';
  if(!enabled){
   session.setEnabled(false);
   for(const release of records.values())release();records.clear();
   return;
  }
  for(const {host,kind,captureRoot} of candidates)if(!records.has(host)&&host.isConnected)
   records.set(host,session.register(host,kind,{theme,palette,captureRoot}));
  session.setEnabled(true);
 }
 for(const picker of pickers)picker.addEventListener('change',()=>{
  if(STYLES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}
  apply();
 },{signal});
 for(const query of [motion,transparency,contrast,forced])query.addEventListener('change',apply,{signal});
 dark.addEventListener('change',()=>session.invalidate(),{signal});
 const startup=new MutationObserver(apply);
 startup.observe(root,{attributes:true,attributeFilter:['data-lexicon-start']});
 const language=new MutationObserver(()=>session.invalidate());
 language.observe(body,{attributes:true,attributeFilter:['data-language']});
 apply();
 return {dispose(){controller.abort();startup.disconnect();language.disconnect();for(const release of records.values())release();records.clear();session.dispose();delete root.dataset.lexiconStyleChoice;delete root.dataset.lexiconStyle;delete root.dataset.lexiconOptics;}};
}
if(typeof document!=='undefined')mountLexiconGlass();
