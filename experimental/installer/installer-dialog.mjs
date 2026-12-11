// Isolated optional first-use dialog. Host supplies its own CSS, document and
// existing Lexicon core coordinator. Nothing is mounted or downloaded on import.
const LABELS=Object.freeze({
 checking:'Comprobando instalación',downloading:'Descargando',validating:'Verificando archivo',
 converting:'Convirtiendo localmente',installing:'Guardando diccionario', 'checking-result':'Comprobando resultado',
 installed:'Instalado','already-installed':'Ya instalado',cancelled:'Cancelado',error:'No se ha instalado',
 'verification-pending':'Comprueba el estado antes de reintentar',deferred:'Pospuesto'
});
export function createInstallerDialog(installer,{document:doc=globalThis.document}={}){
 if(!doc?.createElement||typeof installer?.inspect!=='function'||typeof installer?.install!=='function')throw TypeError('Installer and DOM required');
 const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const dialog=el('dialog'),title=el('h2','Diccionarios de Lexicon'),desc=el('p','Instálalos una vez para consultarlos sin conexión.'),rows=el('div'),status=el('p'),progress=el('progress'),actions=el('div');
 const install=el('button','Descargar e instalar'),later=el('button','Más tarde'),cancel=el('button','Cancelar');
 dialog.className='lexicon-dictionary-installer';dialog.setAttribute('aria-label','Diccionarios de Lexicon');
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');progress.hidden=true;cancel.hidden=true;
 for(const b of [install,later,cancel])b.type='button';
 actions.append(install,cancel,later);dialog.append(title,desc,rows,status,progress,actions);doc.body.append(dialog);
 let busy=false,disposed=false,renderSerial=0,checks=new Map(),locals=[],selected=new Set();
 function textFor(r){return r.state==='reported-installed'?'Instalado':r.state==='missing'?'No instalado':r.state==='inconsistent'?'Revisar instalación':'Estado no disponible';}
 function renderButtons(){install.disabled=busy||!selected.size;later.disabled=busy;for(const c of checks.values())c.disabled=busy;for(const n of locals)n.disabled=busy;}
 function setStatus(s){status.textContent=s;}
 const stop=installer.subscribe(s=>{
   if(disposed)return;setStatus(LABELS[s.phase]??s.phase);
   const p=s.phase==='downloading'?s:s.phase==='converting'?s.details:null;
   progress.hidden=!p;
   if(p){if(Number.isFinite(p.total)&&p.total>0){progress.max=p.total;progress.value=Math.min(p.completed??0,p.total);}else progress.removeAttribute('value');}
   cancel.hidden=!busy||s.cancellable!==true;
   if(s.error)setStatus((LABELS[s.phase]??s.phase)+': '+s.error);
 });
 async function refresh(items){
   const serial=++renderSerial;const list=items??await installer.inspect();if(disposed||serial!==renderSerial)return false;
   rows.replaceChildren();checks=new Map();locals=[];selected=new Set();
   for(const r of list){
     const row=el('section'),heading=el('h3',r.name+' '+r.edition),meta=el('p',textFor(r)),source=el('a','Fuente y licencia');
     source.href=r.sourcePage;source.target='_blank';source.rel='noopener noreferrer';
     row.append(heading,meta,el('small',r.attribution+' · '+r.license),source);
     if(r.state==='missing'&&r.downloadEnabled){
       const label=el('label'),check=el('input');check.type='checkbox';check.checked=true;checks.set(r.language,check);selected.add(r.language);
       check.addEventListener('change',()=>{if(check.checked)selected.add(r.language);else selected.delete(r.language);renderButtons();});
       label.append(check,doc.createTextNode(' Descargar '+(r.downloadBytes/1e6).toFixed(1)+' MB'));row.append(label);
     }
     if(r.state==='missing'&&!r.downloadEnabled){
       const original=el('a','Obtener archivo original');original.href=r.originalUrl;original.target='_blank';original.rel='noopener noreferrer';row.append(original);
       row.append(el('small',r.downloadBlockReason??'Importa el archivo local.'));
     }
     if(r.state==='missing'||r.state==='inconsistent'){
       const label=el('label',r.state==='inconsistent'?'Reparar con archivo local (sustituye instalación)':'Importar archivo local'),file=el('input');
       file.type='file';file.accept=r.language==='la'?'.json':'.json,.zip';locals.push(file);label.append(file);row.append(label);
       file.addEventListener('change',async()=>{const f=file.files?.[0];file.value='';if(!f||busy)return;await run([{language:r.language,method:'local',file:f,replace:r.state==='inconsistent'}]);});
     }
     rows.append(row);
   }
   renderButtons();return true;
 }
 async function run(items){
   if(busy||disposed)return;busy=true;renderButtons();let final;
   try{for(const item of items){final=await installer.install({...item,consent:true});if(!['installed','already-installed'].includes(final.status))break;}}
   catch(error){setStatus(String(error?.message??error));}
   finally{busy=false;cancel.hidden=true;progress.hidden=true;try{await refresh();}catch{}if(final&&!['installed','already-installed'].includes(final.status))setStatus((LABELS[final.status]??final.status)+': '+(final.error??''));}
 }
 install.addEventListener('click',()=>run([...selected].map(language=>({language,method:'download'}))));
 later.addEventListener('click',()=>{if(busy)return;installer.defer();dialog.close();});
 cancel.addEventListener('click',()=>installer.cancel());
 dialog.addEventListener('cancel',e=>{if(busy){e.preventDefault();return;}installer.defer();});
 return Object.freeze({element:dialog,
   async show({firstUse=true}={}){
     if(disposed)throw Error('Disposed installer dialog');if(busy)return false;
     if(!firstUse)installer.reopen();const state=firstUse?await installer.firstUse():{show:true,items:await installer.inspect()};
     if(!state.show)return false;await refresh(state.items);if(!dialog.open)dialog.showModal();return true;
   },
   dispose(){if(busy)throw Error('Cannot dispose installer during import');disposed=true;renderSerial++;stop();dialog.remove();}
 });
}
