'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','vendor','photomaterials.js'),'utf8');
function make(fail){
  const calls=[];
  class Texture {
    constructor(file){this.image={file};this.repeat={set:(x,y)=>{this.x=x;this.y=y;}};}
    clone(){return new Texture(this.image.file);}
  }
  const T={RepeatWrapping:1000,SRGBColorSpace:'srgb',TextureLoader:class{
    async loadAsync(file){
      calls.push(file);if(fail && file.includes(fail))throw Error('test missing');
      const t=new Texture(file);t.colorSpace='';return t;
    }
  }};
  const window={THREE:T};
  vm.runInNewContext(source,{window,console:{warn(){}}});
  return {api:window.GTPhotoMaterials,calls,T};
}
(async()=>{
  const {api,calls}=make();
  assert.equal(api.get(),null);
  const p=api.load();assert.equal(api.load(),p);
  const maps=await p;
  assert.equal(Object.keys(maps).length,6);
  assert.equal(calls.length,6);
  assert.equal(maps.asphalt.colorSpace,'srgb');
  assert.equal(maps.leaf.colorSpace,'srgb');
  assert.equal(maps.plaster.colorSpace,'srgb');
  assert.equal(maps.normal.colorSpace,'');
  const r=api.roadMaps();
  assert.notEqual(r.normal,maps.normal);assert.notEqual(r.rough,maps.rough);
  assert.equal(r.normal.x,15.2/3);assert.equal(r.normal.y,19.2/3);
  const missing=make('asphalt_02_nor_gl');
  await missing.api.load();
  assert.equal(missing.api.roadMaps(),null);
  assert.ok(missing.api.get().leaf);
  console.log('Photographic maps shared, colour spaces and stage-owned normal/roughness textures verified; missing map fallback passed.');
})().catch(e=>{console.error(e);process.exit(1)});
