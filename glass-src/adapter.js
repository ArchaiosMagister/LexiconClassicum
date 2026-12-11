/* Optional presentation only. The original shader and springs operate on
   procedural material, never on a snapshot of a lexical query or article. */
import {createGlassSession} from './runtime.js';
import {mountGlassSurface} from './surface.js';
export const STYLE_KEY='lexicon-classicum:glass-style-v1';
export const STYLES=new Set(['classic','glass','auto']);
export const MAX_OPTICS=6,MAX_MOTIONS=6,MAX_RIMS=2;
const COMMANDS='#library-open,#theme,#settings-toggle,#search,#search-gaffiot,#search-back,#grc-search,#grc-analyze,#setup';
const ELASTIC_COMMANDS='#library-open,#theme,#settings-toggle';
export const TOAST_ARRIVE=Object.freeze({omega:16,zeta:.6});
const BUTTONS=COMMANDS+',.lex-language-switch>button,#copy-head,#copy-with-meaning,#copy-reference,#entry-prev,#entry-next,#favorite,#grc-favorite,#grc-copy-head,#grc-open-copy,#grc-open-translation,#find-toggle,#find-prev,#find-next,#zoom-in,#zoom-out,#library-close,#grc-library-close,#copy-close';
const PANELS='#settings,#grc-settings,#reading,#grc-entry,#results-panel,#grc-results,#translation-panel,.utility-dialog';
const DETAILS='.settings-group,#grc-settings,.entry-more,#latin-paradigms,#grc-paradigm-details,#grc-copy-tools,#grc-senses-panel,#sources';
const RIMS='.lex-language-switch,.entry-more-actions .segments';
const VARS=['--lex-rim-x','--lex-rim-y','--lex-rim-w','--lex-rim-h','--lex-rim-radius'];
const GLEAM=['--lex-gleam-x','--lex-gleam-y'];
export function readStyle(storage){
 try{const value=storage?.getItem(STYLE_KEY);return STYLES.has(value)?value:'classic';}catch{return 'classic';}
}
export function wantsGlass(choice,{supported=true,motion=false,transparency=false,contrast=false,forced=false}={}){
 return STYLES.has(choice)&&choice!=='classic'&&supported&&!transparency&&!contrast&&!forced&&(choice==='glass'||!motion);
}
// No DOM root is inspected by either painter. Only theme, fixed language
// and lens geometry influence the procedural refraction/reflection texture.
export function privateSnapshot(theme,language){
 function paint(ctx,box,reach=0){
  const w=box?.width,h=box?.height;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
  const dark=theme()==='dark',grc=language()==='grc';
  const g=ctx.createLinearGradient(-reach,-reach,w+reach,h+reach);
  g.addColorStop(0,dark?'rgba(234,246,255,.15)':'rgba(255,255,255,.7)');
  g.addColorStop(.38,grc?'rgba(135,184,235,.16)':'rgba(138,190,154,.16)');
  g.addColorStop(.76,dark?'rgba(11,20,20,.05)':'rgba(114,146,153,.08)');
  g.addColorStop(1,dark?'rgba(229,247,237,.12)':'rgba(255,255,255,.45)');
  ctx.save();ctx.fillStyle=g;ctx.fillRect(-reach,-reach,w+2*reach,h+2*reach);ctx.restore();
 }
 return Object.freeze({
  drawDom(ctx,_root,{origin}){paint(ctx,origin);},
  drawAround(ctx,_root,box,reach){paint(ctx,box,Math.max(0,Number.isFinite(reach)?reach:0));}
 });
}
export function parseComputedColor(value){
 if(value==='transparent')return [0,0,0,0];
 const match=/^(rgba?|color)\(([^)]+)\)$/i.exec(String(value).trim());if(!match)return null;
 let body=match[2].trim(),scale=1;
 if(match[1].toLowerCase()==='color'){
  if(!/^srgb\s+/i.test(body))return null;
  body=body.replace(/^srgb\s+/i,'');scale=255;
 }
 const parts=body.split(/[\s,\/]+/).filter(Boolean);
 if(parts.length!==3&&parts.length!==4)return null;
 const component=(v,limit)=>v.endsWith('%')?Number(v.slice(0,-1))*limit/100:Number(v);
 const channels=parts.slice(0,3).map(v=>component(v,scale===255?1:255)*scale);
 const alpha=parts.length===4?component(parts[3],1):1;
 return channels.every(v=>Number.isFinite(v)&&v>=0&&v<=255)&&Number.isFinite(alpha)&&alpha>=0&&alpha<=1?[...channels,alpha]:null;
}
const rgb=parseComputedColor;
const luminance=color=>color.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function contrastRatio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function opticalAlpha(ink,background){
 if(!ink||!background||ink[3]!==1||background[3]!==1||contrastRatio(ink,background)<4.5)return 0;
 const lighter=luminance(ink)>luminance(background),extreme=lighter?255:0;
 const safe=t=>{
  const mix=background.slice(0,3).map(v=>v*(1-t)+extreme*t);
  return (lighter?luminance(mix)<luminance(ink):luminance(mix)>luminance(ink))&&contrastRatio(ink,mix)>=4.5;
 };
 let lo=0,hi=.65;for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(safe(mid))lo=mid;else hi=mid;}
 return Math.floor(lo*100)/100;
}
export function springCurve(step,spring,count=26){
 const state={x:0,v:0},samples=[];
 for(let i=0;i<count;i++){samples.push(state.x.toFixed(5));step(state,1,spring,.44/(count-1));}
 samples.push('1');return 'linear('+samples.join(',')+')';
}
export function arriveFrames(step,spring,{translate=false}={}){
 const state={x:0,v:0},frames=[];
 for(let i=0;i<28;i++){
  const opacity=Math.min(1,.84+Math.max(0,state.x)*.16);
  frames.push(translate?{opacity,transform:'translateY('+((1-state.x)*5).toFixed(3)+'px) scale('+(.985+.015*state.x).toFixed(5)+')'}:{opacity});
  step(state,1,spring,.42/27);
 }
 frames.push(translate?{opacity:1,transform:'none'}:{opacity:1});return frames;
}
export function mountLexiconGlass(){
 const doc=document,root=doc.documentElement,body=doc.body;
 const pickers=[...doc.querySelectorAll('select[data-lexicon-glass-picker]')];if(!pickers.length)return null;
 const controller=new AbortController(),signal=controller.signal;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)'),dark=matchMedia('(prefers-color-scheme: dark)');
 let choice='classic';try{choice=readStyle(localStorage);}catch{}
 const supported=Boolean(window.CSS?.supports?.('backdrop-filter','blur(1px)')||window.CSS?.supports?.('-webkit-backdrop-filter','blur(1px)'));
 const theme=()=>root.dataset.theme||(dark.matches?'dark':'light'),language=()=>body.dataset.language==='grc'?'grc':'la';
 const snapshot=privateSnapshot(theme,language),records=new Map(),animations=new Map(),rims=new Map(),visibility=new WeakMap(),intents=new WeakSet(),pending=new Set();
 const session=createGlassSession({onStatus:s=>root.dataset.lexiconOptics=s,
  mount:(host,kind,gpu,api,_snapshot,options)=>mountGlassSurface(host,kind,gpu,api,snapshot,{...options,captureRoot:host})});
 let active=false,enabled=false,frame=0,disposed=false,engine=null,enginePromise=null,lastKey='',viewport='',curves=null,gleam=null,gleamFrame=0,point=null;
 const requested=()=>wantsGlass(choice,{supported,motion:motion.matches,transparency:transparency.matches,contrast:contrast.matches,forced:forced.matches})&&!root.hasAttribute('data-lexicon-start');
 const moving=()=>active&&!motion.matches&&!doc.hidden;
 function vars(node,names){return names.map(n=>[n,node.style.getPropertyValue(n),node.style.getPropertyPriority(n)]);}
 function restore(node,items){for(const [n,v,p] of items){if(v)node.style.setProperty(n,v,p);else node.style.removeProperty(n);}}
 function rect(node){
  if(!node?.isConnected||node.closest('[hidden],[inert],dialog:not([open])'))return null;
  const r=node.getBoundingClientRect(),s=getComputedStyle(node);
  return r.width>2&&r.height>2&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&s.visibility!=='hidden'&&s.display!=='none'?r:null;
 }
 function solidBackground(node){
  let base=theme()==='dark'?[0,0,0,1]:[255,255,255,1],layers=[];
  for(let n=node;n instanceof HTMLElement;n=n.parentElement){
   const c=rgb(getComputedStyle(n).backgroundColor);
   if(!c)return null;
   if(c[3]>0)layers.push(c);
   if(c[3]===1)break;
  }
  for(const c of layers.reverse())base=[...base.slice(0,3).map((v,i)=>v*(1-c[3])+c[i]*c[3]),1];
  return base;
 }
 function alpha(host,kind){
  const nodes=kind==='filters'?[...host.querySelectorAll('button[aria-pressed]')]:[host];
  return Math.min(...nodes.map(n=>opticalAlpha(rgb(getComputedStyle(n).color),solidBackground(n))));
 }
 function release(host){const item=records.get(host);if(!item)return;item.stop();delete host.dataset.lexiconOpticalTheme;delete host.dataset.lexiconOpticalLanguage;restore(host,item.vars);records.delete(host);}
 function stopOptics(){if(enabled||records.size)session.setEnabled(false);enabled=false;for(const host of [...records.keys()])release(host);}
 function palette(){return language()==='grc'?{lightNeutral:'#f4f8fc',darkNeutral:'#152234',lightAccent:'#dce9f8',darkAccent:'#c8defb',lightBorder:'#6a91b6',darkBorder:'#b8d5f4'}:{lightNeutral:'#fafbf8',darkNeutral:'#202c24',lightAccent:'#d9eadc',darkAccent:'#c8e3cf',lightBorder:'#6a8c76',darkBorder:'#b8d5c0'};}
 function updateOptics(key){
  if(!moving()||doc.querySelector('dialog[open]')){stopOptics();root.dataset.lexiconOptics=motion.matches?'fallback':'suspended';return;}
  if(lastKey!==key){stopOptics();lastKey=key;}
  const group=doc.querySelector('.lex-language-switch');
  const controls=[{host:group,kind:'filters'},...[...doc.querySelectorAll(COMMANDS)].map(host=>({host,kind:'button'}))];
  const next=[];
  for(const item of controls){
   if(next.length>=MAX_OPTICS)break;
   const r=rect(item.host);
   if(!r||r.width>600||r.height>100||item.host.matches(':disabled,[aria-disabled="true"]'))continue;
   const opacity=alpha(item.host,item.kind);
   if(!Number.isFinite(opacity)||opacity<.12)continue;
   next.push({...item,opacity});
  }
  const keep=new Set(next.map(x=>x.host));
  for(const host of [...records.keys()])if(!keep.has(host))release(host);
  let changed=false;
  for(const {host,kind,opacity} of next){
   if(records.has(host)&&host.hasAttribute('data-schola-optics-host')&&!host.querySelector(':scope > [data-schola-optics-canvas]'))release(host);
   const existing=records.get(host);
   if(existing){if(existing.opacity!==opacity){existing.opacity=opacity;host.style.setProperty('--lex-optical-alpha',String(opacity));}continue;}
   const saved=vars(host,['--lex-optical-alpha','--glass-selected']);
   host.style.setProperty('--lex-optical-alpha',String(opacity));
   host.style.setProperty('--glass-selected',kind==='filters'?'var(--soft)':'var(--soft)');
   try{const stop=session.register(host,kind,{theme,palette:palette(),captureRoot:host,opticalPull:kind==='button'&&host.matches(ELASTIC_COMMANDS)});host.dataset.lexiconOpticalTheme=theme();host.dataset.lexiconOpticalLanguage=language();records.set(host,{stop,vars:saved,opacity});changed=true;}
   catch{restore(host,saved);}
  }
  if(records.size){if(changed||!enabled){enabled=true;session.setEnabled(true);}}
  else{stopOptics();root.dataset.lexiconOptics='fallback';}
 }
 function removeRim(node){const item=rims.get(node);if(!item)return;item.clip.remove();restore(node,item.vars);delete node.dataset.lexiconRim;delete node.dataset.lexiconRimSlide;rims.delete(node);}
 function clearRims(){for(const node of [...rims.keys()])removeRim(node);viewport='';}
 function updateRims(key){
  const size=innerWidth+'x'+innerHeight,resized=size!==viewport;viewport=size;
  const next=new Set();
  for(const node of doc.querySelectorAll(RIMS)){
   if(next.size>=MAX_RIMS)break;
   const selected=node.querySelector('button[aria-pressed="true"]'),g=rect(node),r=rect(selected);
   if(!g||!r||node.querySelectorAll('button[aria-pressed="true"]').length!==1)continue;
   const flow=getComputedStyle(node);
   if((/^(auto|scroll)$/.test(flow.overflowX)&&node.scrollWidth>node.clientWidth+2)||(/^(auto|scroll)$/.test(flow.overflowY)&&node.scrollHeight>node.clientHeight+2))continue;
   if(!rims.has(node)){
    const clip=doc.createElement('span');clip.dataset.lexiconRimClip='';clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');clip.inert=true;
    rims.set(node,{clip,vars:vars(node,VARS),selected:null,box:null,key:''});node.dataset.lexiconRim='';node.append(clip);
   }
   next.add(node);const item=rims.get(node),box=[r.left-g.left-node.clientLeft+node.scrollLeft,r.top-g.top-node.clientTop+node.scrollTop,r.width,r.height];
   if(item.clip.parentElement!==node){delete node.dataset.lexiconRimSlide;node.append(item.clip);}
   if(resized||item.selected!==selected||!item.box||box.some((v,i)=>Math.abs(v-item.box[i])>.5)||item.key!==key){
    const slide=moving()&&!resized&&item.selected&&item.selected!==selected&&item.key===key;
    if(slide)node.dataset.lexiconRimSlide='';else delete node.dataset.lexiconRimSlide;
    for(let i=0;i<4;i++)node.style.setProperty(VARS[i],box[i].toFixed(2)+'px');
    node.style.setProperty(VARS[4],getComputedStyle(selected).borderTopLeftRadius);
    item.box=box;item.selected=selected;item.key=key;
   }
  }
  for(const node of [...rims.keys()])if(!next.has(node))removeRim(node);
 }
 function cancel(node){const a=animations.get(node);if(a){animations.delete(node);a.cancel();delete node.dataset.lexiconMotion;}}
 function cancelAll(){for(const node of [...animations.keys()])cancel(node);pending.clear();}
 function animate(node,kind,translate=false){
  if(!moving()||!engine||!rect(node)||!node.animate||animations.size>=MAX_MOTIONS||node.closest('#pdf-dialog')||[...animations.keys()].some(n=>n===node||n.contains(node)||node.contains(n)))return;
  try{
   const a=node.animate(arriveFrames(engine.stepSpring,kind==='notice'?TOAST_ARRIVE:engine.SPRINGS.press,{translate:translate&&!node.contains(doc.activeElement)}),{duration:420,easing:'linear',fill:'none'});
   animations.set(node,a);node.dataset.lexiconMotion=kind;
   a.finished.catch(()=>{}).finally(()=>{if(animations.get(node)===a){animations.delete(node);delete node.dataset.lexiconMotion;}});
  }catch{}
 }
 function removeGleam(){if(gleamFrame)cancelAnimationFrame(gleamFrame);gleamFrame=0;point=null;if(gleam){restore(gleam.node,gleam.vars);delete gleam.node.dataset.lexiconGleam;gleam=null;}}
 function paintGleam(){
  gleamFrame=0;if(!moving()||!gleam||!point){removeGleam();return;}
  const r=rect(gleam.node);if(!r||gleam.node.dataset.scholaOpticsReady){removeGleam();return;}
  const pct=v=>Math.min(100,Math.max(0,v)).toFixed(1)+'%';
  gleam.node.style.setProperty(GLEAM[0],pct((point.x-r.left)*100/r.width));gleam.node.style.setProperty(GLEAM[1],pct((point.y-r.top)*100/r.height));gleam.node.dataset.lexiconGleam='';
 }
 function follow(event){
  if(!moving()||!event.isPrimary||event.type==='pointermove'&&event.pointerType==='touch'||event.type==='pointerover'&&event.pointerType==='touch')return;
  const node=event.target?.closest?.(BUTTONS);
  if(!node||!rect(node)||node.dataset.scholaOpticsReady||node.matches(':disabled,[aria-disabled="true"]')){removeGleam();return;}
  if(event.type==='pointerdown'&&event.button!==0)return;
  if(gleam?.node!==node){removeGleam();if(getComputedStyle(node).backgroundImage!=='none')return;gleam={node,vars:vars(node,GLEAM)};}
  point={x:event.clientX,y:event.clientY};if(!gleamFrame)gleamFrame=requestAnimationFrame(paintGleam);
 }
 function leave(event){if(!gleam)return;if(event.type==='pointerout'&&event.relatedTarget instanceof Node&&gleam.node.contains(event.relatedTarget))return;if(event.type==='pointerup'&&event.pointerType==='mouse')return;removeGleam();}
 function loadEngine(){
  if(!enginePromise)enginePromise=import('./engine.js').then(api=>{engine=api;schedule();return api;},()=>null);
 }
 function springVariables(){
  if(!engine||curves)return;
  curves=vars(root,['--lex-press-spring','--lex-slide-spring']);
  for(const [name,spring] of [['--lex-press-spring',engine.SPRINGS.press],['--lex-slide-spring',engine.SPRINGS.slide]]){
   const curve=springCurve(engine.stepSpring,spring);if(CSS.supports('transition-timing-function',curve))root.style.setProperty(name,curve);
  }
 }
 function render(){
  frame=0;if(disposed)return;
  const previous=active;active=requested();root.dataset.lexiconStyleChoice=choice;root.dataset.lexiconStyle=active?'glass':'classic';
  for(const picker of pickers)if(picker.value!==choice)picker.value=choice;
  if(!active||doc.hidden){
   stopOptics();cancelAll();clearRims();removeGleam();if(curves){restore(root,curves);curves=null;}
   root.dataset.lexiconOptics='classic';lastKey='';return;
  }
  if(motion.matches){cancelAll();removeGleam();}
  else{loadEngine();springVariables();}
  const key=theme()+'|'+language();
  if(lastKey&&lastKey!==key){cancelAll();removeGleam();}
  for(const node of doc.querySelectorAll(PANELS)){
   const shown=!node.hidden&&!(node.matches('dialog,details')&&!node.open)&&!!rect(node),before=visibility.get(node);
   visibility.set(node,shown);
   if(!shown)cancel(node);
   else if(previous&&before===false)animate(node,node.matches('dialog')?'dialog':'panel');
  }
  for(const node of pending)animate(node,node.matches('#lemma,#grc-entry-head')?'entry':'notice',true);pending.clear();
  updateRims(key);updateOptics(key);
 }
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(render);}
 const observer=new MutationObserver(changes=>{
  for(const change of changes)if(change.type!=='attributes'&&change.target.nodeType&&change.target.parentElement){
   const node=(change.target.nodeType===1?change.target:change.target.parentElement).closest('#lemma,#grc-entry-head,#status,#grc-status');
   if(node)pending.add(node);
  }
  schedule();
 });
 observer.observe(root,{attributes:true,attributeFilter:['data-lexicon-start','data-theme']});
 observer.observe(body,{attributes:true,attributeFilter:['data-language']});
 for(const node of doc.querySelectorAll(PANELS+','+COMMANDS+','+RIMS+' button,.lex-language-switch>button'))
  observer.observe(node,{attributes:true,attributeFilter:['hidden','open','aria-pressed','disabled','aria-expanded']});
 for(const node of doc.querySelectorAll(RIMS))observer.observe(node,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','hidden']});
 for(const node of doc.querySelectorAll('#lemma,#grc-entry-head,#status,#grc-status'))
  observer.observe(node,{childList:true,subtree:true,characterData:true});
 for(const picker of pickers)picker.addEventListener('change',()=>{if(STYLES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}render();},{signal});
 for(const query of [motion,transparency,contrast,forced,dark])query.addEventListener('change',schedule,{signal});
 doc.addEventListener('click',event=>{const details=event.target?.closest?.('summary')?.parentElement;if(details?.matches(DETAILS))intents.add(details);schedule();},{signal,capture:true,passive:true});
 doc.addEventListener('toggle',event=>{
  const details=event.target;
  if(details.matches?.(DETAILS)&&intents.has(details)){intents.delete(details);if(details.open&&moving())for(const node of [...details.children].filter(n=>!n.matches('summary')).slice(0,2))animate(node,'accordion');}
  schedule();
 },{signal,capture:true});
 function interrupt(event){for(const node of [...animations.keys()])if(node.contains(event.target))cancel(node);}
 doc.addEventListener('focusin',interrupt,{signal,capture:true});doc.addEventListener('pointerdown',interrupt,{signal,capture:true,passive:true});
 for(const type of ['transitionend','transitioncancel'])doc.addEventListener(type,event=>{
  if(['background-color','color','border-color','border-top-color'].includes(event.propertyName)&&event.target?.matches?.(BUTTONS))schedule();
 },{signal,capture:true,passive:true});
 for(const type of ['pointerover','pointermove','pointerdown'])doc.addEventListener(type,follow,{signal,capture:true,passive:true});
 for(const type of ['pointerout','pointerup','pointercancel'])doc.addEventListener(type,leave,{signal,capture:true,passive:true});
 window.addEventListener('resize',()=>{for(const node of rims.keys())delete node.dataset.lexiconRimSlide;schedule();},{signal,passive:true});
 window.addEventListener('scroll',schedule,{signal,passive:true});window.addEventListener('blur',removeGleam,{signal});
 window.addEventListener('storage',event=>{if(event.key===STYLE_KEY){try{choice=readStyle(localStorage);}catch{}schedule();}},{signal});
 doc.addEventListener('visibilitychange',schedule,{signal});
 window.addEventListener('pagehide',()=>{stopOptics();cancelAll();clearRims();removeGleam();},{signal});
 window.addEventListener('pageshow',()=>{try{choice=readStyle(localStorage);}catch{}schedule();},{signal});
 render();
 return {dispose(){disposed=true;controller.abort();observer.disconnect();if(frame)cancelAnimationFrame(frame);stopOptics();cancelAll();clearRims();removeGleam();if(curves)restore(root,curves);session.dispose();delete root.dataset.lexiconStyleChoice;delete root.dataset.lexiconStyle;delete root.dataset.lexiconOptics;}};
}
if(typeof document!=='undefined')mountLexiconGlass();
