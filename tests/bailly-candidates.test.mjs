import test from 'node:test';
import assert from 'node:assert/strict';
import {nominalCandidates,abbreviatedFutureCandidates,recoverNominalEvidence,attachSourceWitnesses} from '../bailly-candidates.mjs';
const entry=(head,text)=>({head,ordinal:0,fields:[{type:'h',text}]});
const nominal=(head,notation)=>entry(head,'<b style="color:red">'+notation+'</b> definition');
test('nominal candidates apply explicit suffixes and limitation rules, not invented genders',()=>{
 for(const [head,notation,expected] of [['λόγος','ου (ὁ)','λόγου'],['ἄνθρωπος','ου (ὁ)','ἀνθρώπου'],['δῶρον','ου (τὸ)','δώρου'],['οἶκος','ου (ὁ)','οἴκου'],['σῶμα','ατος (τὸ)','σώματος'],['πόλις','εως (ἡ)','πόλεως'],['τράπεζα','ης (ἡ)','τραπέζης'],['βασιλεύς','έως (ὁ)','βασιλέως'],['Σωκράτης','ους (ὁ)','Σωκράτους'],['ἀλήθεια','ας (ἡ)','ἀληθείας']]){
  const c=nominalCandidates(nominal(head,notation));assert.deepEqual(c.map(x=>x.value),[expected],head);assert.equal(c[0].status,'candidate-needs-check');
 }
 assert.deepEqual(nominalCandidates(nominal('γυνή','γυναικός (ἡ)')),[]);
 assert.deepEqual(nominalCandidates(nominal('λόγος','ου')),[]);
 assert.deepEqual(nominalCandidates(nominal('δῶρον','ου (ἡ)')),[]);
});
test('split editorial gender markers are recovered without altering source',()=>{
 const a=entry('ἄνθρωπος','<b style="color:red">ου (ὁ</b> <i>et</i> <b>ἡ)</b> definition');
 assert.deepEqual(nominalCandidates(a).map(x=>[x.value,x.genderNumber]),[['ἀνθρώπου',['m.sg','f.sg']]]);
 const b=entry('δῶρον','<b style="color:red">ου</b> (τὸ) definition');
 assert.deepEqual(nominalCandidates(b).map(x=>x.value),['δώρου']);
 const c=entry('θάλασσα','<i>att.</i> <b style="color:red">θάλαττα, ης (ἡ)</b> definition');
 assert.deepEqual(nominalCandidates(c).map(x=>[x.head,x.value,x.qualifier]),[['θάλαττα','θαλάττης','att.']]);
});
test('explicit genitives retain exact spans, alternate qualifiers, no guessed gender',()=>{
 const a=entry('γυνή','<i>gén.</i> <b style="color:red">γυναικός (ἡ)</b> definition');
 const g=recoverNominalEvidence(a).direct;assert.equal(g[0].value,'γυναικός');assert.equal(a.fields[0].text.slice(...g[0].span),g[0].value);assert.deepEqual(g[0].genderNumber,['f.sg']);
 const b=entry('πατήρ','<i>voc.</i> <b>πάτερ</b> ; <i>gén.</i> <b style="color:red">πατέρος</b>, <i>att. et poét.</i> <b style="color:red">πατρός</b> ; definition');
 assert.deepEqual(recoverNominalEvidence(b).direct.map(x=>[x.value,x.qualifier,x.genderNumber]),[['πατέρος',null,[]],['πατρός','att. et poét.',[]]]);
 const c=entry('ἀνήρ','<b style="color:red">(ὁ)</b> <font color="purple">[ᾰ]</font> (<i>voc.</i> ἄνερ, <i>gén. etc.</i> ἀνδρός, ἀνδρί) definition');
 assert.equal(recoverNominalEvidence(c).direct[0].value,'ἀνδρός');
 assert.deepEqual(recoverNominalEvidence(entry('λόγος','definition <i>gén.</i> <b>λόγου</b>')).direct,[]);
});
test('future candidates require an explicit abbreviated future and a matching suffix',()=>{
 for(const [h,s,v] of [['τιμάω','ήσω','τιμήσω'],['βαπτίζω','ίσω','βαπτίσω'],['ἐμϐάλλω','ϐαλῶ','ἐμϐαλῶ'],['ἀναλαμϐάνω','λήψομαι','ἀναλήψομαι'],['ἀποϐαίνω','ϐήσομαι','ἀποϐήσομαι']]){
  const a=entry(h,'<font color="darkgreen">(<i>f.</i> &#8209;'+s+')</font>');assert.deepEqual(abbreviatedFutureCandidates(a).map(c=>c.value),[v],h);
 }
 assert.deepEqual(abbreviatedFutureCandidates(entry('λύω','<font color="darkgreen">(<i>ao.</i> &#8209;υσα)</font>')),[]);
 assert.deepEqual(abbreviatedFutureCandidates(entry('λύω','<font color="darkgreen">(<i>f.</i> &#8209;ήσω)</font>')),[]);
});

test('same-article textual witness excludes markup, partial words and other accents',()=>{
 const a=entry('λόγος','<b style="color:red">ου (ὁ)</b> <span title="λόγου">ἀλόγου λογού λόγου λόγου</span>');
 const c=attachSourceWitnesses(a,nominalCandidates(a))[0];
 assert.equal(c.witnesses.length,2);assert.ok(c.witnesses.every(w=>a.fields[0].text.slice(w.start,w.end)===w.value&&w.value==='λόγου'));assert.equal(c.status,'candidate-needs-check');
});
