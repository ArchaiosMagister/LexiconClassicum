// Invented lexicographic test fragments, not extracted from any dictionary.
// Reference alternatives for diagnostic comparison, not a teacher vocabulary.
export const glossFixtures=Object.freeze([
 ['send','envoyer, expédier',['enviar','mandar','expedir'],['enviar','trametre','expedir']],
 ['receive','recevoir, accueillir',['recibir','acoger'],['rebre','acollir']],
 ['battle','combat, bataille',['combate','lucha','batalla'],['combat','lluita','batalla']],
 ['unbind','délier, détacher',['desatar','soltar','desligar','separar'],['deslligar','soltar','separar']],
 ['lead','conduire, mener',['conducir','guiar','llevar','dirigir'],['conduir','guiar','portar','dirigir']],
 ['leave','sortir, quitter un lieu',['salir','abandonar','dejar'],['eixir','sortir','abandonar','deixar']],
 ['go','aller à la rencontre de qqn',['ir al encuentro','salir al encuentro','encontrarse'],['anar a trobar','anar a l’encontre','eixir a l’encontre']],
 ['take','prendre qqch.',['tomar algo','coger algo','recoger algo','llevar algo'],['prendre alguna cosa','agafar alguna cosa','prendre quelcom']],
 ['fear','craindre, avoir peur',['temer','miedo'],['témer','por']],
 ['obey','obéir à quelqu’un',['obedecer'],['obeir']],
 ['repent','se repentir',['arrepentir'],['penedir','penedir-se']],
 ['remember','se souvenir de',['recordar','acordar'],['recordar','acordar']],
 ['ask','demander, solliciter',['pedir','solicitar','preguntar'],['demanar','sol·licitar','preguntar']],
 ['light','lumière du jour',['luz del día','luz diurna','luz del sol'],['llum del dia','llum diürna']],
 ['city','ville fortifiée',['ciudad fortificada','población fortificada'],['ciutat fortificada','població fortificada']],
 ['shield','bouclier',['escudo'],['escut']],
 ['army','armée, troupe',['ejército','tropa'],['exèrcit','tropa']],
 ['same','animal',['animal'],['animal']],
 ['office','charge publique, magistrature',['cargo público','magistratura','función pública'],['càrrec públic','magistratura','funció pública']],
 ['judgment','jugement, décision judiciaire',['juicio','sentencia','decisión judicial'],['juí','judici','sentència','decisió judicial']],
 ['means','par la force',['por la fuerza','a la fuerza'],['per la força','a la força']],
 ['time','le lendemain',['al día siguiente','el día siguiente','día siguiente'],['l’endemà','el dia següent']],
 ['host','hôte (celui qui reçoit)',['anfitrión','huésped','hospeda'],['amfitrió','hoste']],
 ['foreign','étranger, inconnu',['extranjero','extraño','desconocido'],['estranger','estrany','desconegut']]
].map(([id,fr,es,va])=>({id,fr,es,va})));
const norm=s=>String(s??'').normalize('NFC').toLocaleLowerCase('es').replace(/[’']/gu,"'").replace(/\s+/gu,' ').trim();
export function diagnoseGlosses(fixtures,items,language='es'){
 if(fixtures.length!==items.length||!['es','va'].includes(language))throw Error('Mismatched diagnostic set');
 const rows=fixtures.map((f,i)=>{
  const item=items[i],output=norm(item.translated);
  const referenceMatch=f[language].some(value=>output.includes(norm(value)));
  // Substring hits are deliberately only a loose diagnostic. They can miss
  // inflection or accept one good alternative alongside a wrong one.
  return {id:f.id,source:f.fr,translation:item.translated,status:item.status,provider:item.provider,referenceMatch,expected:f[language]};
 });
 return {count:rows.length,referenceMatches:rows.filter(r=>r.referenceMatch).length,
  needsReview:rows.filter(r=>!r.referenceMatch||r.status!=='candidate').length,
  states:Object.fromEntries(['candidate','unchanged','partial','unavailable'].map(s=>[s,rows.filter(r=>r.status===s).length])),
  rows,certified:false};
}
