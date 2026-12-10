import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractBaillyMeanings} from '../bailly-meanings.mjs';
import {latinEnunciation} from '../latin-enunciation.mjs';

const row=(latin_raw,latin,parts)=>({latin_raw,latin,french:'\\des{'+parts+'} sens'});

test('source variants, deponents, semideponents and mixed conjugation',()=>{
 const cases=[
  [row('hortor','hortor','ātus sum, ārī'),'hortor, hortatus sum','(1ª, dep.)'],
  [row('loquor','lŏquor','lŏcūtus (lŏquūtus) sum, lŏquī'),'loquor, locutus sum / loquutus sum','(3ª, dep.)'],
  [row('morior','mŏrĭor','mortŭus sum, mŏrī'),'morior, mortuus sum','(mx., dep.)'],
  [row('audeo','audĕō','ausus sum, audēre'),'audeo, ausus sum','(2ª, semidep.)'],
  [row('confido','cōnfīdō','fīsus sum, ĕre'),'confido, confisus sum','(3ª, semidep.)'],
  [row('1 capio','1 căpĭō','cēpī, captum, ĕre'),'capio, cepi, captum','(mx.)'],
  [row('absum','absum','āfŭī, āfŭtūrus, ăbesse'),'absum, afui','(irr.)'],
  [{latin_raw:'audio',latin:'audĭō',french:'\\des{īvī} et \\des{ĭī, ītum, īre} sens'},'audio, audivi / audii, auditum','(4ª)']
 ];
 for(const [input,text,meta] of cases){const form=latinEnunciation(input);assert.equal(form.selected.latin,text,input.latin_raw);assert.equal(form.selected.meta,meta);}
 assert.match(latinEnunciation(row('2 capio','2 căpiō','ōnis')).selected.latin,/^2 capio/u);
});

test('an abbreviated form can be expanded from a compatible Collatinus witness',()=>{
 const input=row('cano','cănō','cĕcĭnī, cantum, canĕre');
 assert.equal(latinEnunciation(input).selected.format,'original');
 const readings=Object.entries({'present indicative active 1st singular':'cănō','present infinitive active':'cănĕrĕ',
  'perfect indicative active 1st singular':'cĕcĭnī','supine in -um':'cantŭm'}).map(([sourceTag,surface])=>({sourceTag,surface}));
 const form=latinEnunciation(input,{paradigms:[{readings}]});
 assert.equal(form.selected.latin,'cano, cecini, cantum');assert.equal(form.evidence,'source-corroborated');
 assert.equal(latinEnunciation(input,{paradigms:[{readings:readings.slice(1)}]}).selected.format,'original');
});

test('Bailly glosses keep source order and section hierarchy',()=>{
 const text='<font color="darkgreen">(<i>f.</i> λύσω)</font><br><b style="color:white; background-color: black;">A</b> <b>I</b> délier : ἔλυσα, IL. <i>1, 4</i><br><b>  1</b> <i>fig.</i> résoudre, expliquer, PLAT. <i>5, 1</i><br><b>  2</b> <i>v. ci-dessous</i> λύω<br><b>  II</b> ὁ ἄνθρωπος, homme :<br><b>  III</b> et :';
 const result=extractBaillyMeanings({ordinal:8,head:'λύω',fields:[{type:'h',text}]});
 assert.deepEqual(result.map(s=>[s.path,s.text,s.qualifier]),[
  [['A','I'],'délier',''],[['A','I','1'],'résoudre, expliquer','fig.'],[['A','II'],'homme',''],[['A','III'],'et','']
 ]);
 for(const sense of result)assert(text.slice(...sense.span).includes(sense.text));
});

test('Bailly glosses can follow a parenthetical inflection or bold Greek variant',()=>{
 const gloss=text=>extractBaillyMeanings({ordinal:1,head:'δείκνυμι',fields:[{type:'h',text}]}).map(sense=>sense.text);
 assert.deepEqual(gloss('(<i>seul. ao. 3 sg.</i> ἔδειξε) montrer, HDT. <i>1, 21.</i>'),['montrer']);
 assert.deepEqual(gloss(', <i>gén.</i> <b style="color:red">ονος</b>, demeurant en ville.<p style="color:darkblue"><b>Étym</b>. πόλις.'),['demeurant en ville']);
 assert.deepEqual(gloss('<i>v.</i> ἔδειξε.'),[]);
});
