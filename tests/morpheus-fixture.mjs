// A deliberately tiny, synthetic package. No dictionary or real generated data.
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {MORPHEUS_PACK_PIN,MORPHEUS_SCHEMA} from '../morpheus-pack.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function fixture(){
 const reading={partOfSpeech:'verb',dialects:[],geographicRegions:[],person:'first',grammaticalNumber:'singular',genders:[],grammaticalCases:[],tense:'present',mood:'indicative',voices:['active'],degree:null,surface:'lu_/w',lemma:'lu/w',morphFlags:[],truncatedFields:[],evidence:'engine-generated',certified:false};
 const row={query:'lu/w',identities:[{sourceId:'59590',rawLemma:'lu/w',eulexisSlots:['present']},{sourceId:'59591',rawLemma:'lu/w2',eulexisSlots:[]}],generatedGroups:[{rawLemma:'lu/w',strictSpelling:true,readings:[reading,{...reading,tense:'future',surface:'lu/sw'}]}],possibleGeneratedSlots:['present','future'],skippedRecords:0,error:null,selected:null,certified:false};
 const raw=Buffer.from(JSON.stringify(row)+'\n'),compressed=gzipSync(raw),header={schema:MORPHEUS_SCHEMA,sourceLedgerSha256:MORPHEUS_PACK_PIN.sourceLedgerSha256,eulexisSha256:MORPHEUS_PACK_PIN.eulexisSha256,sourceRevision:MORPHEUS_PACK_PIN.sourceRevision,generationIndexSha256:MORPHEUS_PACK_PIN.generationIndexSha256,nativeVersion:MORPHEUS_PACK_PIN.nativeVersion,queries:1,identities:2,readings:2,skippedRecords:0,index:{59590:0,59591:0},blocks:[{offset:0,bytes:compressed.length,rawBytes:raw.length,rows:1,sha256:hash(compressed)}]};
 const h=Buffer.from(JSON.stringify(header)),prefix=Buffer.alloc(12);prefix.write('LCMORPH1');prefix.writeUInt32BE(h.length,8);
 const bytes=Buffer.concat([prefix,h,compressed]),pin={...MORPHEUS_PACK_PIN,bytes:bytes.length,headerBytes:h.length,headerSha256:hash(h),blocks:1,queries:1,identities:2,readings:2,skippedRecords:0};
 return {bytes,pin,row};
}
