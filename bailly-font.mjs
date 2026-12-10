// Load only the IFAOGrec font supplied in the user's private Bailly 4.8 ZIP.
// Never fetch a remote font or replace the primary reader typography.
export const BAILLY_FONT_SHA256='37b9d5564582aae07f6a50e0384b095d16c9dcbde7a1d5cdb7e91f76424d1409';
export const BAILLY_FONT_FAMILY='Bailly IFAOGrec local';
export const BAILLY_FONT_SIZE=539412;
const special=/[\uE560\uE6C0\uE6C1\uE6C5\uE6C8\uE6CE\uE6CF\uE703\uE721\uE724]/u;
export function needsBaillyFont(text){return special.test(String(text??''));}
export async function registerBaillyFont(bytes,{crypto=globalThis.crypto,FontFace=globalThis.FontFace,fontSet=globalThis.document?.fonts}={}){
  if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))throw TypeError('Expected local font bytes');
  const data=bytes instanceof ArrayBuffer?new Uint8Array(bytes):new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(data.length!==BAILLY_FONT_SIZE)throw Error('Unexpected IFAOGrec size');
  const copy=data.slice();
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',copy))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==BAILLY_FONT_SHA256)throw Error('Unexpected IFAOGrec SHA-256');
  if(typeof FontFace!=='function'||!fontSet?.add)throw Error('Local FontFace API unavailable');
  const face=await new FontFace(BAILLY_FONT_FAMILY,copy).load();
  fontSet.add(face);return face;
}
// The caller must wrap an entire Greek word or quantity fragment containing
// a PUA symbol: E560 is a zero-advance glyph and cannot be shaped alone.
export function baillyFragmentStyle(text){return needsBaillyFont(text)?{fontFamily:'"'+BAILLY_FONT_FAMILY+'", serif'}:null;}
