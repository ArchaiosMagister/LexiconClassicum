export function attachSearchSuggestions(input,list,{suggest,select,language}){
  let request=0,timer,rows=[],active=-1;

  function close(){
    request++;clearTimeout(timer);rows=[];active=-1;
    list.hidden=true;list.replaceChildren();
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }

  function choose(index){
    const row=rows[index];
    close();
    if(row)select(row);
  }

  function update(){
    close();
    const token=request;
    if(!input.matches(':focus')||Array.from(input.value.trim()).length<2)return;
    timer=setTimeout(async()=>{
      try{
        const found=await suggest();
        if(request!==token||!input.matches(':focus')||!found.length)return;
        rows=found;
        list.replaceChildren(...rows.map((row,index)=>{
          const option=document.createElement('li');
          option.id=`${list.id}-${index}`;option.setAttribute('role','option');option.setAttribute('aria-selected','false');
          option.lang=language;option.textContent=row.head;
          // Keep the focus on the combobox while clicking an option.
          option.addEventListener('mousedown',event=>event.preventDefault());
          option.addEventListener('click',()=>choose(index));
          return option;
        }));
        list.hidden=false;input.setAttribute('aria-expanded','true');
      }catch{ /* Search and manual imports remain available without suggestions. */ }
    },120);
  }

  input.addEventListener('input',event=>{if(!event.isComposing)update();});
  input.addEventListener('compositionend',update);
  input.addEventListener('blur',close);
  input.form.addEventListener('submit',close);
  input.addEventListener('keydown',event=>{
    if(event.isComposing||list.hidden)return;
    if(event.key==='Escape'){event.preventDefault();close();return;}
    if(event.key==='Enter'&&active>=0){event.preventDefault();choose(active);return;}
    if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
    event.preventDefault();
    list.children[active]?.setAttribute('aria-selected','false');
    const direction=event.key==='ArrowDown'?1:-1;
    active=active===-1&&direction===-1?rows.length-1:(active+direction+rows.length)%rows.length;
    const option=list.children[active];
    option.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',option.id);
    option.scrollIntoView({block:'nearest'});
  });
  return close;
}
