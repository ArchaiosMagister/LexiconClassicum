import {mkdir,readdir,cp,rm} from 'node:fs/promises';
import {dirname,join} from 'node:path';
// Reserve the destination exclusively. Copy its children, not the staging
// directory itself: Node's cp rejects an existing destination directory
// with errorOnExist=true, even if it is empty.
export async function publishAssets(staging,out){
  await mkdir(dirname(out),{recursive:true});
  await mkdir(out);
  try{
    for(const entry of await readdir(staging)){
      await cp(join(staging,entry),join(out,entry),{recursive:true,force:false,errorOnExist:true});
    }
  }catch(error){
    await rm(out,{recursive:true,force:true});
    throw error;
  }
}
