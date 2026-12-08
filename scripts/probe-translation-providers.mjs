// Public provider diagnostic: synthetic French only, no Gaffiot data.
const source='La ville est grande.';
const ap='https://www.apertium.org/apy/translate';
const beta='https://beta.apertium.org/apy/translate';
const tests=[
 ['apertium beta fr-es',beta+'?'+new URLSearchParams({q:source,langpair:'fra|spa',format:'txt'}),{}],
 ['apertium beta fr-cat',beta+'?'+new URLSearchParams({q:source,langpair:'fra|cat',format:'txt'}),{}],
 ['apertium beta cat-es',beta+'?'+new URLSearchParams({q:'La ciutat és gran.',langpair:'cat|spa',format:'txt'}),{}],
 ['apertium stable fr-cat',ap+'?'+new URLSearchParams({q:source,langpair:'fra|cat',format:'txt'}),{}],
 ['apertium stable cat-es',ap+'?'+new URLSearchParams({q:'La ciutat és gran.',langpair:'cat|spa',format:'txt'}),{}],
 ['apertium GET default',ap+'?'+new URLSearchParams({q:source,langpair:'fra|spa'}),{}],
 ['apertium GET txt',ap+'?'+new URLSearchParams({q:source,langpair:'fra|spa',format:'txt'}),{}],
 ['apertium POST default',ap,{method:'POST',body:new URLSearchParams({q:source,langpair:'fra|spa'})}],
 ['apertium POST html',ap,{method:'POST',body:new URLSearchParams({q:source,langpair:'fra|spa',deformat:'html',reformat:'html-noent'})}],
 ['mymemory GET','https://api.mymemory.translated.net/get?'+new URLSearchParams({q:source,langpair:'fr|es'}),{}]
];
for(const [name,url,options] of tests){
 try{
   const response=await fetch(url,{...options,signal:AbortSignal.timeout(15000),headers:{Origin:'https://archaiosmagister.github.io'}});
   const body=await response.text();
   console.log(JSON.stringify({name,status:response.status,cors:response.headers.get('access-control-allow-origin'),body:body.slice(0,800)}));
 }catch(error){console.log(JSON.stringify({name,error:String(error.message??error)}));}
}
