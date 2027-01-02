// Mapped crossings use simplified geometry. The circuit stays open while traffic on
// both approaches is held by barriers. All visible junctions share two draws.
(function (root) {
  'use strict';
  const pools = new WeakMap();
  function init(scene,T) {
    const cube = new T.BoxGeometry(1,1,1);
    function batch(material,capacity) {
      const m = new T.InstancedMesh(cube,material,capacity);
      m.frustumCulled=false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.count=0; scene.add(m);
      return m;
    }
    const solid=batch(new T.MeshLambertMaterial(),800);
    const lights=batch(new T.MeshBasicMaterial({toneMapped:false}),48);
    const d=new T.Object3D(), tint=new T.Color(), base=new T.Object3D();
    const matrix=new T.Matrix4();
    function box(x,y,z,w,h,l,c,lit=false,rot=0) {
      const m=lit ? lights : solid;
      if (m.count>=m.instanceMatrix.count) return;
      d.position.set(x,y,z); d.scale.set(w,h,l); d.rotation.z=rot;
      d.updateMatrix();
      m.setMatrixAt(m.count,matrix.multiplyMatrices(base.matrix,d.matrix));
      m.setColorAt(m.count++,tint.set(c));
    }
    function draw(path,i,mask,track,n) {
      base.position.set(path.xs[i],path.ys[i],path.zs[i]);
      base.rotation.set(path.pitches[i],path.yaws[i],0,'YXZ');
      base.updateMatrix();
      const iron=0x333e43, paint=0xe5debf, asphalt=0x454747;
      for (const s of [-1,1]) {
        if (mask & (s>0?1:2)) {
        // Branch roads with kerbs, broken lines, closure boards and bollards.
        box(27.6*s,-.108,0,40,.22,13,asphalt);
        for (const edge of [-1,1]) {
          box(28*s,.034,6.68*edge,40,.21,.34,0x978f7f);
          box(28*s,.012,6.05*edge,40,.022,.12,paint);
          const closure=root.GTRouteGeometry?.branchSpec?.(track,n,s);
          const offset=closure?.offset??10.6;
          const post=closure?.posts.find(q=>q.edge===edge)||{z:4.25*edge,y:.46,width:.12,height:.92,length:.12};
          const beam=closure?.beams.find(q=>q.edge===edge)||{centre:3.1*edge,y:.52,width:.18,height:.23,length:5.5};
          box(offset*s,post.y,post.z,post.width,post.height,post.length,iron);
          box(offset*s,beam.y,beam.centre,beam.width,beam.height,beam.length,paint);
          for (let k=0;k<5;k++) box(offset*s,beam.y,(1.1+k)*edge,.2,.24,.45,0xba4126);
        }
        for (let k=0;k<8;k++) box(s*(12+k*4.5),.012,0,2.5,.022,.13,paint);
        }
        // Slim poles, signal hoods, lenses and amber reflective collars.
        box(9.3*s,2.87,7.7, .15,5.74,.15,iron);
        box(9.3*s,.46,7.7,.24,.92,.24,0x535657);
        box(9.3*s,.86,7.7,.25,.12,.25,0xe8b859);
        box(6.95*s,5.6,7.7,4.75,.14,.14,iron);
        for (const [x,y] of [[9.3*s,3.18],[4.7*s,5.17]]) {
          box(x,y,7.55,.46,1.24,.29,0x252b2b);
          for(let n=0;n<3;n++) {
            box(x,y+.51-.37*n,7.3,.37,.045,.26,iron);
            box(x,y+.35-.37*n,7.39,.222,.222,.05,n===2?0x41ffc3:0x432e28,n===2);
          }
        }
        // Thermoplastic zebra markings follow the road at each crossing.
        const j=i+s*3;
        if (j<0 || j>=path.xs.length) continue;
        base.position.set(path.xs[j],path.ys[j],path.zs[j]);
        base.rotation.set(path.pitches[j],path.yaws[j],0,'YXZ');
        base.updateMatrix();
        for (let k=-8;k<=8;k++) box(k*.84,.018,0,.45,.016,1.95,paint);
        box(0,.018,1.55*s,14.2,.016,.21,paint);
        base.position.set(path.xs[i],path.ys[i],path.zs[i]);
        base.rotation.set(path.pitches[i],path.yaws[i],0,'YXZ');
        base.updateMatrix();
      }
    }
    return {solid,lights,draw};
  }
  function update(scene,track,path,behind,base) {
    if (!pools.has(scene)) pools.set(scene,init(scene,root.THREE));
    const pool=pools.get(scene);
    pool.solid.count=pool.lights.count=0;
    for (let i=0; i<path.xs.length; i++) {
      const n=(base+i-behind+track.N)%track.N,mask=track.segments[n].junction;
      if (mask) pool.draw(path,i,mask,track,n);
    }
    for (const m of [pool.solid,pool.lights]) {
      m.visible=!!m.count;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor.needsUpdate=true;
    }
  }
  root.GTIntersections={update};
})(window);
