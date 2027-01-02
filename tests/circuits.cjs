// Every playable layout must have a straight finish approach, a complete
// staggered field (0..3150 / 200) and a useful acceleration zone after it.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
for(const file of ['vendor/route-data','vendor/street-data','vendor/route-geometry',
  'assets/terrain-pipeline/authentic-dem','assets/terrain-pipeline/authentic-paths'])
  require('../'+file+'.js');
require('./track-catalogue.cjs');
require('../vendor/geo-signage.js');
const ids=NFS_STAGES.map(s=>s.id);
assert.deepEqual(ids,['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza']);
for(const stage of NFS_STAGES){
  const {id}=stage,mod=NFSTracks[id];
  if(stage.region){
    assert.equal(stage.radio,'shuffle');
    assert.equal(mod.zones[0].startFrac,0);
    assert.equal(mod.zones.at(-1).endFrac,1);
    for(const zone of mod.zones){
      const mid=(zone.startFrac+zone.endFrac)*500;
      assert.equal(GTGeoSignage.get(id,'arcade',mid,1000).primary,zone.name);
      assert.equal(GTGeoSignage.zone(stage,mid,1000,zone).subtitle,zone.subtitle);
    }
    mod.zones.forEach((z,i)=>assert.ok(z.props.length && z.endFrac>z.startFrac && (!i || z.startFrac===mod.zones[i-1].endFrac)));
    assert.ok(fs.existsSync(require.resolve('../assets/attract/'+id+'.webp')));
  }
  for(const layout of GTAuthenticPaths[id]?['arcade','authentic']:['arcade']){
    const r=GTRouteGeometry.get({...stage,layout}),{N,heading,turn,east,north,step,pitch}=r;
    const label=id+' '+layout;
    assert.equal(r.layout,layout,label);
    for(let i=-16;i<=46;i++){
      const k=(i+N)%N;
      assert.ok(Math.abs(turn[k])<1e-8,label+' curved grid at '+i);
      const lateral=east[k]*Math.cos(heading[0])-north[k]*Math.sin(heading[0]);
      assert.ok(Math.abs(lateral)<.001,label+' off line at '+i);
    }
    for(let i=0;i<N;i++){
      const j=(i+1)%N;
      assert.ok(Math.abs(Math.hypot(east[i]-east[j],north[i]-north[j])-step)<.001,label+' seam/step '+i);
      assert.ok(Math.abs(pitch[i])<.221 && Number.isFinite(turn[i]),label+' grade '+i);
    }
    if(stage.region){
      assert.ok(Math.max(...turn.map(Math.abs))<.09,label+' excessive curvature');
      assert.ok(Math.min(...r.left,...r.right)>10,label+' insufficient clearance');
    }
    console.log(label,(N*step/1000).toFixed(2)+' km, straight grid, relief '+Math.round(Math.max(...r.elevation)-Math.min(...r.elevation))+' m');
  }
}
