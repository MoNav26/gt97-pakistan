'use strict';
const assert=require('node:assert/strict');
global.window=global;
const profile=require('../vendor/regional-trees.js');
const {city,forms,choose}=profile;
const ids=['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza'];
assert.deepEqual(Object.keys(city),ids);
for(const id of ids){
 for(const side of [false,true]){
  const seen=new Set();
  for(let seed=0;seed<2048;seed++){
   const r=choose(id,'unclassified',seed,side);
   assert.strictEqual(r,choose(id,'unclassified',seed,side));
   assert.ok(r.height>0&&r.width>0&&(forms[r.key]===r||id==='hunza'&&r.key==='tamarisk'&&r.form==='juniper'));seen.add(r.key);
   if(!['karachi','gwadar'].includes(id))assert.notEqual(r.form,'palm');
  }
  assert.deepEqual([...seen].sort(),[...new Set(city[id][side?'wild':'street'])].sort());
 }
}
const sample=(id,z,rural,kind)=>new Set(Array.from({length:100},(_,i)=>choose(id,z,i,rural,kind).key));
assert.deepEqual([...sample('hunza','urak-valley',true,'orchardTree')].sort(),['apricot','mulberry']);
assert.ok(sample('hunza','urak-valley',true).has('poplar'));
assert.ok(!sample('hunza','spur',true).has('date'));
assert.ok(!sample('gwadar','makran',true).has('date'));
assert.ok(!sample('gwadar','makran',false,'palm').has('date'));
assert.ok(!sample('hunza','spur',false,'tree').has('poplar'));
assert.ok(!sample('hunza','exposed',false,'tree').has('apricot'));
assert.ok(!sample('hunza','exposed',true,'orchardTree').has('apricot'));
assert.ok(sample('swat','orchard',true).has('willow'));
assert.ok(!sample('swat','forest',true).has('deodar'));
assert.ok(sample('swat','forest',true).has('phulai'));
assert.ok(sample('saltrange','kallar',true).has('phulai'));
assert.ok(!sample('saltrange','kallar',true).has('kikar'));
assert.ok(sample('gwadar','makran',true).has('ghaf'));
assert.ok(sample('quetta','town',false).has('willow'));
assert.ok(sample('islamabad','margalla',true).has('chir'));
assert.ok(sample('saltrange','kallar',true).has('kao'));
assert.ok(sample('quetta','urak-valley',true).has('apricot'));
console.log('10 regional palettes, deterministic coverage, zone and orchard/salt/alpine constraints passed');
