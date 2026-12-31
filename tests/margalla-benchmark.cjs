'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(root,'vendor','margalla-benchmark.js'),'utf8');
function build(search){const w={};vm.runInNewContext(src,{window:w,location:{search},URLSearchParams,console});return w.GTBenchmark}
const off=build('');const on=build('?visual-benchmark&phase=golden');
assert.equal(off.enabled,false);assert.equal(off.contains('islamabad',2093),false);
assert.equal(on.enabled,true);assert.equal((on.end-on.start)*2.4,480);
assert.equal(on.contains('islamabad',on.start),true);
assert.equal(on.contains('islamabad',on.end),false);
assert.equal(on.contains('lahore',2093),false);
assert.equal(on.phaseOverride('islamabad'),.66);
assert.equal(on.phaseOverride('karachi'),null);
for(const name of ['margalla-tree-albedo.webp','margalla-tree-normal.webp','margalla-tree-albedo-low.webp','margalla-tree-normal-low.webp','margalla-facade.jpg','margalla-canopy.webp']){
 assert.ok(fs.existsSync(path.join(root,'assets','benchmark',name)),name);
}
assert.equal(on.anchors.length,8);
console.log('480 metre route scope, opt-in preview, texture asset and lighting preset checks passed.');

(async()=>{
 const w={NFSPlatform:{get:()=>'low'},navigator:{deviceMemory:8}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'assets','benchmark','regional-tree-meta.js'),'utf8'),{window:w});
 vm.runInNewContext(src,{window:w,location:{search:''},URLSearchParams,console});
 const g=w.GTBenchmark,requests=[],disposed=[];
 const T={REVISION:187,TextureLoader:class{async loadAsync(url){assert.ok(fs.existsSync(path.join(root,url)),url);requests.push(url);return {dispose(){disposed.push(url)}}}}};
 const expected={karachi:['margalla-tree','karachi-palm'],lahore:['margalla-tree'],islamabad:['margalla-tree','murree-pine'],peshawar:['margalla-tree','dry-broadleaf'],quetta:['dry-broadleaf','margalla-tree'],murree:['murree-pine','margalla-tree']};
 for(const [city,species] of Object.entries(expected)){
  requests.length=0;
  await g.load(T,city);
  assert.ok(g.active(city,0));assert.ok(g.version(city)>0);
  for(const other of Object.keys(expected).filter(x=>x!==city))assert.equal(g.active(other,0),false);
  for(const name of species)for(const type of ['albedo','normal'])assert.ok(requests.some(x=>x.endsWith(name+'-'+type+'-low.webp')));
 }
 assert.ok(disposed.length>0);console.log('All six region-specific low-resolution packs, stage switching and texture disposal passed.');
})().catch(error=>{console.error(error);process.exitCode=1});
