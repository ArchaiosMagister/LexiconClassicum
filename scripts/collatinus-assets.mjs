// Copy of the exact four resources already used by the worker, no network.
import assert from 'node:assert/strict';
import {readFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

export const COLL_PINNED=[
 ['datos.js',9206101,'377828e406db28d3defd9a578a74aaec49c5c0dc'],
 ['incluidos.js',2058669,'911518ebdc1a3a236bdb6a548d497e5a9a4048c7'],
 ['shim.js',7741,'23c94d691337d50a420e8cf5d3c5b64a5bc8139d'],
 ['motor.js',75456,'7985143ca8cc5480ebac752db6ab1df9aa1e85ea'],
 ['FUENTES.md',2698,'8dd045d8ca2d75b8b9d3e36ff5ff288de46bbbe3'],
 ['GPL-3.txt',35149,'f288702d2fa16d3cdf0035b15a9fcbc552cd88e7']
];
export async function verifyCollatinus(root){
 const source=join(root,'vendor','collatinus');
 for(const [name,size,sha] of COLL_PINNED){
  const bytes=await readFile(join(source,name));
  assert.equal(bytes.length,size,'Tamaño incorrecto: '+name);
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,'Huella incorrecta: '+name);
 }
 return source;
}
export async function copyCollatinus(root,out){
 const source=await verifyCollatinus(root);
 const target=join(out,'vendor','collatinus');
 await mkdir(target,{recursive:true});
 for(const [name] of COLL_PINNED)await copyFile(join(source,name),join(target,name));
}
