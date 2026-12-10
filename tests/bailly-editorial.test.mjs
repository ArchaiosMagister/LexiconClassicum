import test from 'node:test';
import assert from 'node:assert/strict';
import {splitBaillyHead,buildBaillyLookup,buildBibliographyIndex,parseBaillyArticle} from '../bailly-editorial.mjs';
const entry=(head,text,ordinal=0)=>({head,ordinal,fields:[{type:'h',text}]});
test('numbered homographs are separate and unnumbered searches return all',()=>{
  const rows=[entry('λόγος','',0),entry('λόγος ²','',1),entry('λογός','',2)];
  const index=buildBaillyLookup(rows,[{head:'alias',ordinal:2}]);
  assert.deepEqual(index.search('λόγος').entries.map(e=>e.ordinal),[0,1]);
  assert.deepEqual(index.search('λόγος 2').entries.map(e=>e.ordinal),[1]);
  assert.deepEqual(index.search('λογος').entries.map(e=>e.ordinal),[0,1,2]);
  assert.deepEqual(index.search('alias').entries.map(e=>e.ordinal),[2]);
  assert.deepEqual(splitBaillyHead(rows[1].head),{raw:'λόγος ²',base:'λόγος',number:'2'});
});
test('nominal source endings and explicit articles; repeated heads never become genitives',()=>{
  const rows=[['λόγος','ου (ὁ)','ου',['m.sg']],['γυνή','γυναικός (ἡ)','γυναικός',['f.sg']],['θεός','θεός (ὁ)',null,['m.sg']],['ἀντίλογος','ἀντί·λογος, ου (ὁ)','ου',['m.sg']],['ζῷον','&#8209;ου (τὸ)','‑ου',['n.sg']],['ναῦται','(οἱ)',null,['m.pl']]];
  for(const [h,markup,genitive,genders] of rows){const a=parseBaillyArticle(entry(h,'<b style="color:red">'+markup+'</b> definition')).nominal[0];assert.equal(a.genitiveNotation,genitive,h);assert.deepEqual(a.genderNumber,genders,h);}
  assert.equal(parseBaillyArticle(entry('ἀγαθός','<b style="color:red">ή, όν</b>')).nominal[0].kind,'header-other');
});
test('verbal evidence respects explicit labels, variants, voice and exact offsets',()=>{
  const raw='<font color="purple">[ᾰ]</font> <font color="darkgreen">(<i>f.</i> ἄξω, <i>ao.2</i> ἤγαγον <font color="purple">[ᾰ]</font>, <i>ao.1</i> ἦξα; <i>pass. f.</i> ἀχθήσομαι <i>ou</i> ἄξομαι, <i>ao.</i> ἤχθην, <i>pf.</i> ἦγμαι)</font> definition';
  const a=parseBaillyArticle(entry('ἄγω',raw));
  assert.deepEqual(a.forms.map(f=>[f.value,f.tense,f.voice,f.variant,f.alternative]),[['ἄξω','future',null,null,false],['ἤγαγον','aorist',null,'2',false],['ἦξα','aorist',null,'1',false],['ἀχθήσομαι','future','passive',null,false],['ἄξομαι','future','passive',null,true],['ἤχθην','aorist','passive',null,false],['ἦγμαι','perfect','passive',null,false]]);
  assert.ok(a.forms.every(f=>raw.slice(f.start,f.end)===f.value));
});
test('abbreviations and unattested or uncertain forms are not invented',()=>{
  const a=parseBaillyArticle(entry('τιμάω','<font color="darkgreen">(<i>f.</i> &#8209;ήσω, <i>pf. inus.</i> <i>ao.</i> ἐτίμησα)</font>'));
  assert.deepEqual(a.forms.map(f=>f.value),['ἐτίμησα']);assert.ok(a.inflection[0].labels[0].abbreviated);
  const b=parseBaillyArticle(entry('x','<font color="darkgreen">(<i>pass. f.</i> ἔσομαι, <i>att.</i> x, <i>ao.</i> ἔλυσα)</font>'));
  assert.equal(b.forms.at(-1).voice,null);
});
test('marked sense boundaries and bibliography candidates keep exact source intervals',()=>{
  const biblio=buildBibliographyIndex([{ordinal:1,head:'Plat'},{ordinal:2,head:'PLAT.'},{ordinal:3,head:'Soph'}]);
  const raw='<b style="color:white; background-color: black;">A</b><br><b>\u00a0\u00a0\u00a0I</b> text<br><b>\u00a0\u00a0\u00a0\u00a0\u00a0\u00a01</b> PLAT. <i>Rsp. 12</i>; SOPH. <i>123</i>; X. <i>45</i> cf. <b>3</b>';
  const a=parseBaillyArticle(entry('x',raw),{bibliography:biblio});
  assert.deepEqual(a.sections.map(s=>[s.level,s.label]),[[1,'A'],[2,'I'],[3,'1']]);
  assert.deepEqual(a.citations.map(c=>c.bibliographyOrdinals),[[1,2],[3],[]]);
});
test('malformed leading block is not interpreted; later colored examples do not become headers',()=>{
  assert.deepEqual(parseBaillyArticle(entry('x','<font color="darkgreen">broken')).headers,[]);
  assert.deepEqual(parseBaillyArticle(entry('x','definition <b style="color:red">ου (ὁ)</b>')).headers,[]);
});

test('standard beta and sigma recover typographic variants without altering the source',()=>{
  const rows=[entry('ἐπιϐάλλω','',0),entry('ϲοφία','',1),entry('ῥυθμός','',2),entry('ᾠδή','',3)];
  const index=buildBaillyLookup(rows);
  assert.equal(index.search('ἐπιβάλλω').entries[0].head,'ἐπιϐάλλω');
  assert.equal(index.search('σοφία').entries[0].head,'ϲοφία');
  assert.equal(index.search('επιβαλλω').entries[0].ordinal,0);
  assert.equal(index.search('ωδη').entries.length,0);
  assert.equal(index.search('ῥυθμός').kind,'exact');
});
