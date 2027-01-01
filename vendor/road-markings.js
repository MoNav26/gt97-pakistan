/* Lane paint on the exact road ribbon, not baked into a generic three-lane
 * asphalt tile. Authentic profiles use matched contemporary OSM tags where
 * available; untagged sections and fictional Arcade zones are approximations.
 * The 15.2m closed racing envelope remains unchanged: narrow carriageways
 * retain traversable paved shoulders. No collision-producing median here. */
(function(root){
  'use strict';
  // [start fraction, lanes, one-way carriageway]. Arcade sectors are
  // deliberately conservative and period-inspired, not surveyed 1997 claims.
  const arcade=Object.freeze({
    karachi:[[0,4,0],[.4,2,0],[.62,4,0],[.82,2,0]],
    lahore:[[0,4,0],[.2,2,0],[.42,4,0],[.62,2,0]],
    islamabad:[[0,4,0],[.22,2,0],[.64,4,0],[.84,2,0]],
    peshawar:[[0,2,0],[.64,4,0]],
    quetta:[[0,2,0],[.4,4,0],[.62,2,0]],
    murree:[[0,2,0]]
  });
  const pools=new WeakMap(), lineCache=new Map();
  const wrap=(i,n)=>((i%n)+n)%n;
  function profile(id,layout,station,N){
    const source=layout==='authentic'&&root.GTRoadLaneData?.[id];
    const ranges=source?.count===N?source.runs:null;
    if(ranges){
      const i=wrap(station,N); let k=ranges.length-1;
      while(k>0&&i<ranges[k][0])k--;
      const [at,lanes,oneway,tagged]=ranges[k];
      return {lanes,oneway:!!oneway,tagged:!!tagged,layout:'authentic',at};
    }
    const list=arcade[id]||[[0,2,0]],f=wrap(station,N)/N;
    let k=list.length-1;while(k>0&&f<list[k][0])k--;
    const [at,lanes,oneway]=list[k];
    return {lanes:layout==='authentic'?2:lanes,oneway:layout==='authentic'?false:!!oneway,tagged:false,layout,at};
  }
  // Realistic widths, worn white lane/centre paint and yellow edges
  // consistent with Pakistan NHA road drawings. Two-way traffic has a
  // visibly distinct centre; oneway paths have only white dashed dividers.
  function lines(p,sharp=false){
    const key=[p.lanes,+p.oneway,+sharp].join('/');
    if(lineCache.has(key))return lineCache.get(key);
    const n=p.lanes,w=n<=2?3.55:3.40,edge=Math.min(7.05,n*w/2),a=[];
    const add=(x,kind,solid,width=.12)=>a.push(Object.freeze({x,kind,solid,width}));
    add(-edge,'edge',true,.13);add(edge,'edge',true,.13);
    for(let i=1;i<n;i++){
      const x=(i-n/2)*w;
      if(!p.oneway&&i===n/2){
        if(sharp||n===4){add(-.12,'centre',true,.10);add(.12,'centre',true,.10);}
        else add(0,'centre',false,.13);
      }else add(x,'lane',false,.105);
    }
    const out=Object.freeze(a);lineCache.set(key,out);return out;
  }
  function create(T,scene,maxSegments){
    const capacity=maxSegments*8*12; // at most 6 lines, two dash runs near seam
    const geo=new T.BufferGeometry(),p=new Float32Array(capacity*3),c=new Float32Array(capacity*3);
    geo.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',new T.BufferAttribute(c,3).setUsage(T.DynamicDrawUsage));
    geo.setDrawRange(0,0);
    const mat=new T.MeshStandardMaterial({name:'GT lane paint',vertexColors:true,roughness:.79,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mesh=new T.Mesh(geo,mat);mesh.name='GT road lane paint';mesh.frustumCulled=false;mesh.receiveShadow=true;
    scene.add(mesh);
    return {geo,p,c,mesh,maxSegments,white:new T.Color(0xd1cfc1),yellow:new T.Color(0xd0b15b)};
  }
  // The exact renderer's left/right vertices are already oriented around
  // each bend. Interpolate on those same triangles, with a tiny paint lift.
  // Continuous world-metre dash cadence, not UV/canvas texture pixels.
  function update(T,scene,track,road,base,behind){
    const N=track?.N||track?.route?.N;
    if(!N||!road||!T)return;
    const count=road.length/6-1;
    let s=pools.get(scene);
    if(!s||s.maxSegments<count){if(s)dispose(scene);s=create(T,scene,count);pools.set(scene,s);}
    const step=track.route?.step||2.4,id=track.stage?.id,layout=track.route?.layout||track.stage?.layout||'arcade';
    let used=0;
    function vertex(i,t,off,col,wear){
      const u=(off+7.6)/15.2, j=i*6,k=j+6;
      const a=road[j]*(1-u)+road[j+3]*u,b=road[k]*(1-u)+road[k+3]*u;
      const az=road[j+2]*(1-u)+road[j+5]*u,bz=road[k+2]*(1-u)+road[k+5]*u;
      const ay=road[j+1]*(1-u)+road[j+4]*u,by=road[k+1]*(1-u)+road[k+4]*u;
      const at=used*3;s.p[at]=a+(b-a)*t;s.p[at+1]=ay+(by-ay)*t+.022;s.p[at+2]=az+(bz-az)*t;
      s.c[at]=col.r*wear;s.c[at+1]=col.g*wear;s.c[at+2]=col.b*wear;used++;
    }
    function quad(i,t0,t1,line,ws){
      if(t1-t0<.001)return;
      const col=line.kind==='edge'?s.yellow:s.white;
      // Small deterministic paint wear, no flickering between frames.
      const wear=.82+.16*(.5+.5*Math.sin(ws*13.71+line.x*2.9));
      const a=line.x-line.width*.5,b=line.x+line.width*.5;
      vertex(i,t0,a,col,wear);vertex(i,t1,a,col,wear);vertex(i,t0,b,col,wear);
      vertex(i,t0,b,col,wear);vertex(i,t1,a,col,wear);vertex(i,t1,b,col,wear);
    }
    const same=(a,b)=>a.lanes===b.lanes&&a.oneway===b.oneway;
    for(let i=0;i<count;i++){
      const ws=wrap(base+i-behind,N),next=wrap(ws+1,N),seg=track.segments?.[ws];
      if(seg?.junctionGap||track.route?.gap?.[ws])continue;
      const p=profile(id,layout,ws,N);
      // At a change of lane count/type deliberately break the paint for a
      // short transition, instead of snapping crossing lines across traffic.
      if(!same(p,profile(id,layout,ws-1,N))||!same(p,profile(id,layout,next,N)))continue;
      const t=track.route?.turn?.[ws]||0,pitch=track.route?.pitch?.[ws]||0;
      const sharp=Math.abs(t)>.028||Math.abs(pitch)>.12;
      for(const line of lines(p,sharp)){
        if(line.solid){quad(i,0,1,line,ws);continue;}
        const dist=ws*step,period=8.0,dash=3.0;
        // At a modulo boundary there may be two disjoint portions.
        const first=Math.floor(dist/period)*period;
        for(let d=first;d<dist+step;d+=period){
          const t0=Math.max(0,(d-dist)/step),t1=Math.min(1,(d+dash-dist)/step);
          if(t1>t0)quad(i,t0,t1,line,ws);
        }
      }
    }
    s.geo.setDrawRange(0,used);
    s.geo.attributes.position.needsUpdate=true;s.geo.attributes.color.needsUpdate=true;
    return s.mesh;
  }
  function dispose(scene){
    const s=pools.get(scene);if(!s)return;
    scene.remove(s.mesh);s.geo.dispose();s.mesh.material.dispose();pools.delete(scene);
  }
  root.GTRoadMarkings={profile,lines,update,dispose};
})(window);
