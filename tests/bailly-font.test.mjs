import test from 'node:test';
import assert from 'node:assert/strict';
import {registerBaillyFont,needsBaillyFont,baillyFragmentStyle,BAILLY_FONT_SHA256,BAILLY_FONT_FAMILY,BAILLY_FONT_SIZE} from '../bailly-font.mjs';
test('font only for a complete fragment containing a known special glyph',()=>{
  assert.equal(needsBaillyFont('λόγος'),false);
  assert.equal(baillyFragmentStyle('λόγος'),null);
  assert.equal(needsBaillyFont('υ\uE560'),true);
  assert.ok(baillyFragmentStyle('υ\uE560').fontFamily.includes(BAILLY_FONT_FAMILY));
});
test('local font validation and registration without network',async()=>{
  const added=[];
  class FakeFace{constructor(name,bytes){this.name=name;this.bytes=bytes;}async load(){return this;}}
  const digest=async()=>Uint8Array.from(BAILLY_FONT_SHA256.match(/../g),s=>parseInt(s,16)).buffer;
  const env={crypto:{subtle:{digest}},FontFace:FakeFace,fontSet:{add:face=>added.push(face)}};
  const source=new Uint8Array(BAILLY_FONT_SIZE);
  const loaded=await registerBaillyFont(source,env);
  assert.equal(loaded.name,BAILLY_FONT_FAMILY);assert.equal(added.length,1);assert.notEqual(loaded.bytes,source);
  await assert.rejects(registerBaillyFont(new Uint8Array(12),env),/size/);
  await assert.rejects(registerBaillyFont(source,{...env,crypto:{subtle:{digest:async()=>new Uint8Array(32).buffer}}}),/SHA-256/);
});
