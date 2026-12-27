// Run after changing the six street datasets or baking the roof meshes.
'use strict';
const assert = require('node:assert/strict');
global.window=global;
require('../../vendor/street-data.js');
require('../../assets/terrain-pipeline/blocks.js');

assert.deepEqual(Object.keys(GTBlockModels),Object.keys(GTStreetData));
for (const [city,models] of Object.entries(GTBlockModels)) {
  const source=GTStreetData[city].buildings;
  assert.equal(models.length,source.length);
  let triangles=0;
  for (const [k,[v,t,c]] of models.entries()) {
    const [n,height,...ring]=source[k];
    const label=city+' roof '+k+' near segment '+n;
    assert.ok(v.length>0 && v.length%3===0 && v.every(Number.isFinite),label);
    assert.equal(t.length,3*c.length,label);
    assert.ok(t.every(i=>i>=0 && i<v.length/3 && Number.isInteger(i)),label);
    assert.ok(c.every(m=>m>=0 && m<=4 && Number.isInteger(m)),label);
    let lotArea=0,projected=0,up=0;
    for (let i=0;i<ring.length;i+=2) {
      lotArea+=ring[i]*ring[(i+3)%ring.length]-ring[i+1]*ring[(i+2)%ring.length];
    }
    for(let i=0;i<t.length;i+=3) {
      const [a,b,j]=t.slice(i,i+3).map(z=>z*3), [x,y,z]=v.slice(a,a+3);
      const dx=v[b]-x,dy=v[b+1]-y,dz=v[b+2]-z;
      const ex=v[j]-x,ey=v[j+1]-y,ez=v[j+2]-z;
      const ny=dz*ex-dx*ez;
      assert.ok(Math.hypot(dy*ez-dz*ey,ny,dx*ey-dy*ex)>1e-6,label);
      if (c[i/3]<2) {
        projected+=Math.abs(ny);
        up+=ny;
      }
      triangles++;
    }
    // Centimetre rounding can cause small differences in very narrow triangles.
    assert.ok(up>0,label+' winding');
    assert.ok(Math.abs(projected-Math.abs(lotArea))<.1*Math.abs(lotArea),label+' coverage');
    for (let i=0;i<v.length;i+=3) {
      assert.ok(Math.sign(v[i])===Math.sign(ring[0]),label+' roadside');
      assert.ok(v[i+1]>=0 && v[i+1]<9,label+' height');
    }
  }
  console.log(city,models.length,'mapped roofs,',triangles,'triangles');
}
