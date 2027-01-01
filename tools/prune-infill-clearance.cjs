// Re-screen existing projected supplemental footprints after route-clearance
// changes. Keep original source records byte-for-byte unless invalid; never
// touch reference indices for original surveyed buildings, skyline or verge.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),write=process.argv.includes('--write');
global.window=global;
for(const f of ['route-data','street-data','route-geometry'])require('../vendor/'+f+'.js');
for(const id of Object.keys(GTRoutesData)){
  require('../vendor/tracks/'+id+'.js');require('../vendor/infill/'+id+'.js');
  const r=GTRouteGeometry.get({id}),pack=GTInfill[id],base=r.buildings.length;
  assert.equal(pack.N,r.N);assert.equal(pack.start,r.start);
  const kept=[],removed=[],remap=new Map();
  for(const [i,row] of pack.buildings.entries()){
    const [n,h,...ring]=row,side=Math.sign(ring[0]),limit=(side>0?r.left:r.right)[n];
    if((r.gap[n]&(side>0?1:2))||ring.some((v,j)=>j%2===0&&(side*v<37||side*v>limit))){
      removed.push(i);continue;
    }
    remap.set(base+i,base+kept.length);kept.push(row);
  }
  if(!removed.length){console.log(id,'unchanged');continue;}
  const omit=pack.period.omit.flatMap(i=>i<base?[i]:remap.has(i)?[remap.get(i)]:[]);
  const next={...pack,buildings:kept,period:{...pack.period,omit}};
  assert.equal(kept.length+removed.length,pack.buildings.length);
  assert.deepEqual(next.skyline,pack.skyline);assert.deepEqual(next.period.verge,pack.period.verge);
  assert.deepEqual(next.period.distant,pack.period.distant);
  assert.ok(omit.every(i=>i>=0&&i<base+kept.length));
  assert.deepEqual(omit.map(i=>i<base?r.buildings[i]:kept[i-base]),
    pack.period.omit.filter(i=>i<base||remap.has(i)).map(i=>i<base?r.buildings[i]:pack.buildings[i-base]));
  console.log(id,'removed',removed,'retained',kept.length,'omissions',pack.period.omit.length,'->',omit.length);
  if(write){
    const file=path.join(root,'vendor','infill',id+'.js'),original=fs.readFileSync(file,'utf8');
    const marker='(window.GTInfill ||= {}).'+id+'=';
    const at=original.indexOf(marker);assert.ok(at>=0);
    // Preserve the original license comments and newline convention.
    const header=original.slice(0,at),nl=original.includes('\r\n')?'\r\n':'\n';
    fs.writeFileSync(file,header+marker+JSON.stringify(next)+';'+nl);
  }
}
