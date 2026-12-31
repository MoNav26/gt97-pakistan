'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
require('../vendor/geo-signage.js');
require('../assets/terrain-pipeline/authentic-paths.js');
const audit=JSON.parse(fs.readFileSync(require.resolve('../tools/geosignage-audit.json'),'utf8'));
const cities=['karachi','lahore','islamabad','peshawar','quetta','murree'];
const expected={karachi:'Old Clifton Road',lahore:'Mall Road',islamabad:'7th Avenue',peshawar:'Grand Trunk Road',quetta:'Gulistan Road',murree:'Mall Road'};
const falseAdjacency=/Hanna Lake|Bolan Pass|Mazar-e-Quaid|Bab-e-Khyber|Pindi Point|Lower Topa/i;
for(const city of cities)for(const layout of ['arcade','authentic']){
 const N=GTAuthenticPaths[city].count, names=new Set(),keys=new Set();
 const allowed=new Set(audit.cities[city].sources.map(x=>x.name));
 for(const source of audit.cities[city].sources)assert.ok(source.refs.length&&source.refs.every(r=>/^(node|way|relation)\/\d+$/.test(r)));
 for(let n=0;n<N;n++){
  const a=GTGeoSignage.get(city,layout,n,N);
  assert.ok(a.primary&&a.secondary&&a.city&&a.displayId);
  assert.ok(!falseAdjacency.test(a.primary+' '+a.secondary),city+' '+layout+' '+a.primary);
  assert.ok(!a.road||allowed.has(a.road),city+' unsupported road '+a.road);
  assert.ok(!a.near||allowed.has(a.near));
  assert.ok(!a.near||a.near===a.city||/near/i.test(a.primary+' '+a.secondary),city+' unqualified place point');
  if(a.road)names.add(a.road);
  keys.add(a.displayId);
  const original={id:'historic-zone',name:'arcade area',subtitle:'theme',accent:'#fff',props:['rock'],startFrac:0,endFrac:1};
  const before=JSON.stringify(original),z=GTGeoSignage.zone({id:city,layout},n,N,original);
  assert.equal(z.id,original.id);assert.equal(z.accent,original.accent);
  assert.deepEqual(z.props,original.props);assert.equal(z.displayId,a.displayId);assert.equal(JSON.stringify(original),before);
 }
 assert.ok(names.has(expected[city]),city+' '+layout+' missing common road name '+expected[city]);
 assert.ok(keys.size>=6&&keys.size<=22);
 assert.deepEqual(GTGeoSignage.get(city,layout,0,N),GTGeoSignage.get(city,layout,N,N));
 assert.deepEqual(GTGeoSignage.get(city,layout,N-1,N),GTGeoSignage.get(city,layout,-1,N));
 console.log(city,layout,names.size,'mapped road names;',keys.size,'display sectors');
}
console.log('All six geographic signage datasets, station wrapping, OSM provenance and retained original gameplay zones passed.');
