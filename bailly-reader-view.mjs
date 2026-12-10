// Inert HTML parsing plus a fixed allowlist; never insert source HTML into the live DOM.
const allowed=new Set(['b','i','p','br','font','sup','u']);
const colors={red:'nominal',purple:'quantity',darkgreen:'inflection',darkblue:'section',blue:'section','#09f':'section',darkorange:'note',black:'plain',white:'heading'};
const greek=/[\p{Script=Greek}][\p{Script=Greek}\p{M}]*/gu;
function appendText(doc,parent,value){
 let offset=0;
 for(const m of value.matchAll(greek)){if(m.index>offset)parent.append(doc.createTextNode(value.slice(offset,m.index)));const span=doc.createElement('span');span.lang='grc';span.textContent=m[0];parent.append(span);offset=m.index+m[0].length;}
 if(offset<value.length)parent.append(doc.createTextNode(value.slice(offset)));
}
export function renderBaillyMarkup(target,raw){
 if(typeof raw!=='string')throw TypeError('Expected source article');
 const doc=target.ownerDocument,template=doc.createElement('template');template.innerHTML=raw;
 const fragment=doc.createDocumentFragment();
 function copy(source,parent){
  if(source.nodeType===3){appendText(doc,parent,source.nodeValue??'');return;}
  if(source.nodeType!==1||!allowed.has(source.localName))return;
  const n=doc.createElement(source.localName==='font'?'span':source.localName);
  const style=source.getAttribute('style')??'',color=(source.getAttribute('color')??style.match(/^\s*color\s*:\s*([a-z]+|#[a-f0-9]+)\s*(?:;|$)/iu)?.[1]??'').toLowerCase();
  if(Object.hasOwn(colors,color))n.className='bailly-'+colors[color];
  if(source.localName==='i')n.lang='fr';
  for(const child of source.childNodes)copy(child,n);
  parent.append(n);
 }
 for(const child of template.content.childNodes)copy(child,fragment);
 target.replaceChildren(fragment);
}
