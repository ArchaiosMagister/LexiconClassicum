// Public synthetic diagnostic: sends no dictionary records or user data.
import {glossFixtures,diagnoseGlosses} from './lexical-gloss-fixtures.mjs';
import {translateGlosses} from '../portable-glosses.mjs';
const records=glossFixtures.map((f,index)=>({language:'la',authority:'Gaffiot 2016',ordinal:0,index,source:f.fr}));
const spanish=await translateGlosses(records,{targetLanguage:'es',mode:'online',onlineConsent:true,timeout:12000});
console.log('SPANISH_APERTIUM_DIAGNOSTIC '+JSON.stringify({errors:spanish.errors,diagnostic:diagnoseGlosses(glossFixtures,spanish.items)}));
const result=await translateGlosses(records,{targetLanguage:'ca-ES-valencia',mode:'online',onlineConsent:true,valencianPivot:true,timeout:12000});
console.log('VALENCIAN_DIAGNOSTIC '+JSON.stringify({providerTarget:result.providerTarget,errors:result.errors,diagnostic:diagnoseGlosses(glossFixtures,result.items,'va'),pivots:result.items.map((r,i)=>({id:glossFixtures[i].id,pivot:r.pivot}))}));
if(!result.items.some(r=>r.status==='candidate'||r.status==='unchanged'))throw Error('No Valencian result; external provider not qualified');
