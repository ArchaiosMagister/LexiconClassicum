import {openPdf} from './pdf-runtime.mjs';
export function createPdfViewer(dialog){
  const $=id=>dialog.querySelector('#'+id);
  let opened=null,controller=null,renderTask=null,seq=0,pageNumber=1,scale=1;
  const message=text=>$('pdf-view-status').textContent=text;
  function controls(){
    $('pdf-prev').disabled=!opened||pageNumber<=1;
    $('pdf-next').disabled=!opened||pageNumber>=opened.doc.numPages;
    $('pdf-number').disabled=!opened;$('pdf-go-button').disabled=!opened;
    $('pdf-zoom-out').disabled=!opened||scale<=1;
    $('pdf-zoom-in').disabled=!opened||scale>=2.5;
  }
  async function draw(n){
    if(!opened||!Number.isInteger(n)||n<1||n>opened.doc.numPages)return;
    const owner=opened,request=++seq;renderTask?.cancel();renderTask=null;
    pageNumber=n;$('pdf-number').value=String(n);controls();message('Cargando página '+n+'…');
    try{
      const page=await owner.doc.getPage(n);if(owner!==opened||request!==seq)return;
      const natural=page.getViewport({scale:1}),width=Math.max(240,$('pdf-scroll').clientWidth-20);
      const viewport=page.getViewport({scale:Math.min(3,width/natural.width*scale)});
      const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(12_000_000/(viewport.width*viewport.height)));
      const canvas=document.createElement('canvas');canvas.id='pdf-canvas';canvas.setAttribute('aria-label','Página PDF '+n);
      canvas.width=Math.ceil(viewport.width*ratio);canvas.height=Math.ceil(viewport.height*ratio);
      canvas.style.width=Math.floor(viewport.width)+'px';canvas.style.height=Math.floor(viewport.height)+'px';
      const task=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0]});
      renderTask=task;await task.promise;
      if(owner!==opened||request!==seq)return;
      $('pdf-canvas').replaceWith(canvas);renderTask=null;page.cleanup();
      $('pdf-scroll').scrollTop=0;message('Página PDF '+n+' / '+owner.doc.numPages);
      $('pdf-external').href=$('pdf-external').href.split('#')[0]+'#page='+n;
    }catch(error){if(owner===opened&&request===seq){renderTask=null;message('No se pudo mostrar la página. '+String(error.message??error));}}
  }
  async function close(){
    ++seq;renderTask?.cancel();renderTask=null;
    const job=controller;controller=null;const old=opened;opened=null;
    controls();const canvas=$('pdf-canvas');canvas.width=1;canvas.height=1;canvas.hidden=true;
    if(old)await old.close().catch(()=>{});else job?.abort();
  }
  async function show(bundle,n,objectUrl){
    if(dialog.open||!bundle||!Number.isInteger(n)||n<1||n>bundle.index.pageCount)return;
    const job=new AbortController();controller=job;scale=1;
    $('pdf-external').href=objectUrl+'#page='+n;$('pdf-number').value=String(n);
    controls();dialog.showModal();message('Preparando visor…');
    try{
      const result=await openPdf(bundle.pdf,{signal:job.signal,onProgress:(done,total)=>message('Descargando visor · '+Math.round(100*done/total)+' %')});
      if(job.signal.aborted||controller!==job){await result.close();return;}
      if(result.doc.numPages!==bundle.index.pageCount){await result.close();throw Error('Número de páginas incompatible.');}
      opened=result;$('pdf-number').max=String(opened.doc.numPages);await draw(n);
    }catch(error){if(!job.signal.aborted&&controller===job)message('Visor no disponible. Usa Abrir PDF. '+String(error.message??error));}
  }
  $('pdf-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',close);
  $('pdf-prev').addEventListener('click',()=>draw(pageNumber-1));
  $('pdf-next').addEventListener('click',()=>draw(pageNumber+1));
  $('pdf-go').addEventListener('submit',event=>{event.preventDefault();draw(Number($('pdf-number').value));});
  $('pdf-zoom-in').addEventListener('click',()=>{scale=Math.min(2.5,scale+.25);draw(pageNumber);});
  $('pdf-zoom-out').addEventListener('click',()=>{scale=Math.max(1,scale-.25);draw(pageNumber);});
  controls();return {show};
}
