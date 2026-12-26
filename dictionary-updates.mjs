import {SOURCE,BAILLY_PIN} from './dictionary-pins.mjs';
import {transitions} from './dictionary-history.mjs';

export const editions={la:SOURCE.sha,grc:BAILLY_PIN.sha256};
export const installedRevision=(lang,state)=>lang==='la'?state.edition:state.revision;
export function needsDictionary(lang,state){
  if(!state.installed)return true;
  const revision=installedRevision(lang,state);
  // A stale tab must never downgrade a newer installation.
  return transitions.some(t=>t.lang===lang&&t.from===revision);
}

// Read the closest saved edition, keeping its original copy for rollback.
// Each pair denotes the first old ordinal with a given offset.
export function inherited(storage,lang,revision,key,name,history=transitions){
  const steps=[];
  for(let i=history.length;i>=0;i--){
    const raw=storage.getItem(key(revision));
    if(raw!==null){
      const value=JSON.parse(raw);
      const remap=items=>Array.isArray(items)?items.map(item=>{
        let ordinal=item.ordinal;
        for(const step of steps){
          const change=step.shifts.findLast(([start])=>start<=ordinal);
          if(change)ordinal+=change[1];
        }
        return {...item,ordinal};
      }):[];
      if(name==='library')return {favorites:remap(value?.favorites),recent:remap(value?.recent)};
      return name==='favorites'?remap(value):value;
    }
    const step=history.find(t=>t.lang===lang&&t.to===revision);
    if(!step)break;
    steps.unshift(step);
    revision=step.from;
  }
  return undefined;
}

const format=time=>time?new Date(time).toLocaleString('es-ES'):'sin registro';
export function updatePanel(core,retry,activate){
  const sections=[...document.querySelectorAll('.dictionary-updates')];
  const buttons=sections.map(el=>el.querySelector('button'));
  const storageKey='lexicon:last-dictionary-check';
  let last;
  try{last=Number(localStorage.getItem(storageKey));}catch{}
  async function render(message=''){
    const rows=await Promise.all(['la','grc'].map(async lang=>{
      const name=lang==='la'?'Gaffiot':'Bailly';
      const state=await core.dictionaryStatus(lang).catch(()=>null);
      if(!state?.installed)return name+' · '+(state?'Sin instalar':'Estado desconocido');
      const rev=installedRevision(lang,state);
      const edition=lang==='la'?'2016':state.date||BAILLY_PIN.date;
      return name+' '+edition+' · '+(rev??'').slice(0,8)+' · '+state.count.toLocaleString('es-ES')+
        ' entradas · Última instalación: '+format(state.installedAt)+(needsDictionary(lang,state)?' · Actualización pendiente':'');
    }));
    for(const section of sections){
      section.querySelector('p').textContent=rows.join('\n');
      section.querySelector('small').textContent='Última comprobación: '+format(last)+(message?' · '+message:'');
    }
  }
  async function check(manual,reconnected=false){
    if(buttons[0].disabled)return;
    for(const b of buttons)b.disabled=true;
    try{
      await render('Comprobando…');
      const response=await fetch('./dictionaries.json',{cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const manifest=await response.json();
      if(!/^[a-f0-9]{40}$/u.test(manifest.la)||!/^[a-f0-9]{64}$/u.test(manifest.grc))throw Error();
      last=Date.now();
      try{localStorage.setItem(storageKey,String(last));}catch{}
      if(manifest.la!==editions.la||manifest.grc!==editions.grc){
        await render('Nueva edición disponible. Actualizando la aplicación…');
        if(manual||!document.body.dataset.consulted)await activate();
        else await render('Nueva edición disponible. Vuelve a abrir Lexicon.');
      }else{
        if(manual||reconnected)await retry();
        await render('Comprobación completada.');
      }
    }catch{await render('No se pudo comprobar. Se conserva la edición local.');}
    finally{for(const b of buttons)b.disabled=false;}
  }
  for(const b of buttons)b.onclick=()=>void check(true);
  if(document.documentElement.dataset.reference==='bundled'){
    window.addEventListener('online',()=>void check(false,true));
    void check(false);
  }else{
    buttons.forEach(b=>b.hidden=true);
    void render('Edición de importación manual.');
  }
  return render;
}
