'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const worker=fs.readFileSync(path.join(root,'nfs-sw.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const cities=['karachi','lahore','islamabad','peshawar','quetta','murree'];
const scope='https://example.invalid/race/';
const retired=/karachi-skyline|karachi-infill|karachi_clifton_apt|karachi_saddar_arcade|lahore_mall_brick|islamabad_blue_area|murree_cottage|peshawar_jharoka|quetta_compound/;
assert.doesNotMatch(html,retired);
global.window=global;
require('../vendor/regional-trees.js');
require('../vendor/env-models.js');
for(const id of cities){
  require('../vendor/tracks/'+id+'.js');
  assert.equal(NFSTracks[id].buildBackdrop,undefined);
  for(const [,file] of NFSEnvModels.STAGE_FILES[id]){
    assert.doesNotMatch(file,retired);
    assert.ok(fs.existsSync(path.join(root,'assets/models/env',file)));
  }
}
for(const [id,list] of Object.entries(NFSEnvModels.STAGE_FILES)){
  assert.ok(list.length,id);for(const [,file] of list)assert.ok(fs.existsSync(path.join(root,'assets/models/env',file)),id+' '+file);
}
assert.equal(Object.keys(NFSEnvModels.STAGE_FILES).length,10);
async function install(engine){
  let shell,task;
  const events={};
  const self={registration:{scope},location:{href:scope+'nfs-sw.js?engine='+engine},
    addEventListener:(name,fn)=>{events[name]=fn;},skipWaiting(){}};
  const caches={open:async()=>({addAll:async urls=>{shell=urls;}})};
  vm.runInNewContext(worker,{self,caches,URL});
  events.install({waitUntil:p=>{task=p;}});
  await task;
  assert.ok(shell.length>20);
  for(const url of shell){
    assert.ok(url.startsWith(scope));
    assert.ok(fs.existsSync(path.join(root,url.slice(scope.length))),url);
    assert.doesNotMatch(url,retired);
  }
  for (const city of cities) assert.ok(shell.includes(scope+'vendor/infill/'+city+'.js'));
  for(const script of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','gt-engine.js'])
    assert.equal(shell.includes(scope+'vendor/'+script),script==='gt-engine.js'?engine==='webgl2':engine==='webgl1');
}
Promise.all(['webgl2','webgl1'].map(install)).then(()=>console.log('Both offline renderer selections and all six city packs passed'));
