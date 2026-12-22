// Shared train/serve feature extraction. No annotated neighbour tags at inference.
import {norm} from './probability.mjs';
export const labels=['Nom','Acc','Gen','Dat','Abl','Voc'];
export const wordKey=(w,l)=>norm(w,l).replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/\d+$/u,'');
export function features(words,i,signature){
 const a=words[i-2]||'^',b=words[i-1]||'^',w=words[i],c=words[i+1]||'$',d=words[i+2]||'$';
 const shape=x=>signature.get(x)||x.slice(-2);
 const current=shape(w),prev=shape(b),next=shape(c);
 return ['*','w'+w,'p'+b,'q'+a,'n'+c,'r'+d,'a'+w.slice(-1),'b'+w.slice(-2),'c'+w.slice(-3),'d'+w.slice(-4),
  'P'+prev,'N'+next,'W'+current,'Q'+shape(a),'R'+shape(d),
  'L'+b+' '+current,'M'+current+' '+c,'X'+prev+' '+current,'Y'+current+' '+next,
  'T'+prev+' '+current+' '+next,'B'+a+' '+b,'C'+b+' '+c,
  'u'+b.slice(-2),'v'+c.slice(-2),'U'+b.slice(-2)+' '+w.slice(-2),'V'+w.slice(-2)+' '+c.slice(-2)];
}
