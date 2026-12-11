// Narrow secondary scan for single names only. Does not alter the original phraseology corpus.
export function cleanNameSpan(raw){
 // Conservative, pinned-TEI subset. Reject unknown markup and square-bracketed passages.
 // Remove editorial/quoted subtrees with barriers; never join or keep fragments of split words.
 if(/[\[\]]/u.test(raw))return null;
 const ignored=new Set(["add","del","sic","corr","choice","gap","note","cit","l","bibl","NOPARSE","app","q","quote","num","term"]);
 const transparent=new Set(["pb","milestone"]);
 const stack=[];let clean="",last=0;
 for(const m of raw.matchAll(/<[^<>]*>/gu)){
  const between=raw.slice(last,m.index);
  if(/[<>]/u.test(between))return null;
  if(!stack.length)clean+=between;
  const tag=m[0].match(/^<(\/?)([A-Za-z][A-Za-z0-9:-]*)(?:\s+[^<>]*?)?\s*(\/?)>$/u);
  if(!tag)return null;
  const [,closing,name,selfClosing]=tag;
  if(!ignored.has(name)&&!transparent.has(name))return null;
  if(closing){if(selfClosing||stack.pop()!==name)return null;if(!stack.length)clean+="\u0000";}
  else if(selfClosing){if(!stack.length)clean+=transparent.has(name)?" ":"\u0000";}
  else{if(transparent.has(name))return null;if(!stack.length)clean+="\u0000";stack.push(name);}
  last=m.index+m[0].length;
 }
 const tail=raw.slice(last);if(stack.length||/[<>]/u.test(tail))return null;clean+=tail;
 // A markup boundary may interrupt a word, so discard adjacent lexical fragments.
 const broken=/[\p{L}\p{M}]+(?:['’ʼ᾽])?(?=\u0000)|(?<=\u0000)[\p{L}\p{M}]+(?:['’ʼ᾽])?/gu;
 return clean.replace(broken," ").replace(/\u0000+/gu," ").replace(/\s+/gu," ").trim();
}

export function recoverGreekNamePassages(xml,layout,existing){
 const at=xml.search(/<body\b/);if(at<0||!["book-chapter-section","chapter-section"].includes(layout))throw Error("Invalid TEI source");
 const seen=new Set(existing.map(p=>p.ref+"#"+p.paragraph));
 const b=xml.slice(at).replace(/<!--[\s\S]*?-->/g," ");let book="",chapter="",section="",n=0,skipped=0,passages=[];
 for(const m of b.matchAll(/<div\b[^>]*>|<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)){
  if(m[0].startsWith("<div")){const s=m[0].match(/subtype="([^"]+)"/)?.[1],v=m[0].match(/\bn="([^"]+)"/)?.[1];if(s==="book"){book=v;chapter="";section="";}if(s==="chapter"){chapter=v;section="";}if(s==="section"){section=v;n=0;}continue;}
  n++;if(!chapter||!section||layout==="book-chapter-section"&&!book){skipped++;continue;}
  const ref=[...(layout==="book-chapter-section"?[book]:[]),chapter,section].join(".");
  if(seen.has(ref+"#"+n))continue;
  const text=cleanNameSpan(m[1]);if(!text){skipped++;continue;}
  passages.push({ref,paragraph:n,text,recovered:true});
 }
 return {passages,skipped};
}
