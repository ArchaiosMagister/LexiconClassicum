import {fold} from './core.mjs';
const groups=['a','c','d','eb','fghkl','i','mnq','otu','p','rwxyz','s'];
export function paradigmFile(form){
  const first=fold(form)[0];
  const group=groups.find(letters=>letters.includes(first));
  return group?'la-forms-'+group:null;
}
// Copies of the public, individually licensed indices used by Scrinium and Generador.
export const supportRevision='14b5e650e76029a4b4aad1d0c42fcb932be96b2a';
export const logeionRevision='53d50e3f304cf78dc1d5ef890e4fa50d58d3d747';
export const logeionFiles={'la-logeion':'LogeionLatinshortdefs.txt','grc-logeion':'shortdefsGreekEnglishLogeion'};
export const supportPins=Object.freeze({
  'la-forms-a':'7f67b3aef62af62b1b88bc8f3d0344ad7bb608dfc18b85db788ff847cb258f6e',
  'la-forms-eb':'fe3b02cf05bf1a0134937a53e118621118800afb774f8a5c08969def7a012232',
  'la-forms-mnq':'8c44a386a65e09b3ebb28c623c21b1734e385ab6b7ef49e79eaac24c78bd4f24',
  'la-forms-otu':'1a37adfa107ed51fb5a6a934eb5a275e8a72415f3552f43245f8fa0ba66109ea',
  'la-forms-c':'d99fa7d3aa20a3369aab58d679817cbb93db6521f009a55eb979ff4d4ec0c6ee',
  'la-forms-fghkl':'637eb8b28ea550d466c51045b3499ec8b8497184753ee3d843cfbb90dd5c61cb',
  'la-forms-d':'5fc76204fb84be8fdddb05ad1762dd0f23cc27f5126c9f4d831c100eccb67c7c',
  'la-forms-i':'95729c56790b38360181487a0cae408d644b79d5ab737f4bb18802e6316a127f',
  'la-forms-p':'59d1fe4652f5c2bb3cf5e7f7f0389cc48b1dd76f6134c05cd0b6a1273758a5b5',
  'la-forms-rwxyz':'4bc1e0fe3046e874504a95c69c7a41f5f22957823a02de909c47422067ecd456',
  'la-forms-s':'dcf696c661cc7a4370db04ffcfe29956ed3247c25bda6cd5081c35684d434c77',
  'la-logeion':'9e315054706982caa3118bbe86f034ebefef467821bf5fd71b12857150aeee4c',
  'grc-logeion':'0f4fb04dd83f98d05e0cc2830a6d15aaa9989a7c9436a08746e3f8547198939e',
  'grc-citations':'e61e693e59fb6107b69adbe0096a535d81f64a21cff5a29a03eb6d70a55004ce',
  'grc-apoyo':'11f83768e84bb7c9b9f7f1988b85e4db80154131edbe3022d95e8f6fe81e26df',
  'grc-glaux':'3573d1f3adcfd40d6c5e1f29953c471480df8d1ff3789fa6f5b52ec6efcdde3e',
  'grc-gorman':'9b0aee01e9b753abe5481c875d32b3cbcb9b760fde5903d303d1ff95aae404b7',
  'grc-lector':'75ffa7321c89e768756b35d4be53e9fb12da4ad754013367bfab9b749d091221',
  'grc-morpheus':'6b57233a4dfa8c66e70b7a8ffb3b10664e62ea7d4e575c6e2f5121f0ad09b620',
  'grc-unimorph':'0fcd7996d8f6ac2373287cb522d96d9f7a4302686bbc6541998e3ab32b85bed4',
  'la-apoyo':'939578adc947a95e7f24de53184b38683826c6a9ee9939eccd0501af4d147d37',
  'la-unimorph':'74845afae8f8f9d6fa8a54edcc8b74e456ade33dd4d71901b2137f5adf5f474c',
  'teacher-general':'ec47236dd1f8bdcc57c2fd62b883822b918a621343b04066d119a53b39a42221',
  'collatinus-school-glosses':'d8f22ad42d404f09bf5e8be2ad608af320747d57371880b7011d54bdb5ec416f'
});
export const referenceURL=file=>new URL('./build/reference/'+file,import.meta.url);

export async function unpack(response){
  if(!response.ok)throw Error('HTTP '+response.status);
  const blob=await response.blob();
  // Some static servers already send Content-Encoding: gzip.
  const signature=new Uint8Array(await blob.slice(0,2).arrayBuffer());
  if(signature[0]!==31||signature[1]!==139)return blob;
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
}
