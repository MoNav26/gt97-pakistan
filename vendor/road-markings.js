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
    murree:[[0,2,0]],
    saltrange:[[0,3,1]],gwadar:[[0,2,0],[.45,4,0],[.72,2,0]]
  });
  const pools=new WeakMap(), lineCache=new Map(), profileCache=Object.create(null);
  const wrap=(i,n)=>((i%n)+n)%n;
  function profile(id,layout,station,N){
    const key=id+':'+layout;
    let compiled=profileCache[key];
    if(!compiled||compiled.length!==N){
      compiled=new Array(N);
      const source=layout==='authentic'&&root.GTRoadLaneData?.[id];
      const ranges=source?.count===N?source.runs:null;
      if(ranges){
        for(let k=0;k<ranges.length;k++){
          const [at,lanes,oneway,tagged]=ranges[k],end=ranges[k+1]?.[0]??N;
          const p=Object.freeze({lanes,oneway:!!oneway,tagged:!!tagged,layout,at});
          compiled.fill(p,at,end);
        }
      }else{
        const list=arcade[id]||[[0,2,0]];
        for(let k=0;k<list.length;k++){
          const [at,lanes,oneway]=list[k],end=list[k+1]?.[0]??1;
          const p=Object.freeze({lanes:layout==='authentic'?2:lanes,oneway:layout==='authentic'?false:!!oneway,tagged:false,layout,at});
          compiled.fill(p,Math.ceil(at*N),Math.ceil(end*N));
        }
      }
      profileCache[key]=compiled;
    }
    return compiled[wrap(station+(root.GTRouteGeometry?.gridOffset(id,layout)||0),N)];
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
    // The dynamic paint ribbon has no normal stream. r149 otherwise lights
    // it with a zero normal (black paint). Use its actual triangle faces.
    const mat=new T.MeshStandardMaterial({name:'GT lane paint',flatShading:T.REVISION==='149',vertexColors:true,roughness:.79,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const mesh=new T.Mesh(geo,mat);mesh.name='GT road lane paint';mesh.frustumCulled=false;mesh.receiveShadow=true;
    scene.add(mesh);
    return {geo,p,c,mesh,maxSegments,white:new T.Color(0xc4c2b5),yellow:new T.Color(0xb7a16a)};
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
    const rect=new Float64Array(8),poly=new Float64Array(12);
    function vertex(i,t,u,col,wear){
      const j=i*6,k=j+6,at=used*3;
      // Underlying ribbon triangles are A-C-B and B-C-D, split at
      // normalized u+t=1. Sample exactly the selected triangle rather
      // than the bilinear quad, which can sink on a steep hairpin.
      const ab=u+t<=1;
      for(let axis=0;axis<3;axis++){
        const h=ab?road[j+axis]*(1-u-t)+road[j+3+axis]*u+road[k+axis]*t:
          road[j+3+axis]*(1-t)+road[k+axis]*(1-u)+road[k+3+axis]*(u+t-1);
        s.p[at+axis]=h+(axis===1?.022:0);
      }
      s.c[at]=col.r*wear;s.c[at+1]=col.g*wear;s.c[at+2]=col.b*wear;used++;
    }
    function quad(i,t0,t1,line,ws){
      if(t1-t0<.001)return;
      const col=line.kind==='edge'?s.yellow:s.white;
      const worn=id==='quetta'||id==='peshawar'||id==='murree';
      const wear=(worn?.72:.82)+.16*(.5+.5*Math.sin(ws*13.71+line.x*2.9));
      const a=(line.x-line.width*.5+7.6)/15.2,b=(line.x+line.width*.5+7.6)/15.2;
      if(b+t1<=1||a+t0>=1){
        vertex(i,t0,a,col,wear);vertex(i,t1,a,col,wear);vertex(i,t0,b,col,wear);
        vertex(i,t0,b,col,wear);vertex(i,t1,a,col,wear);vertex(i,t1,b,col,wear);
        return;
      }
      // Split crossing rectangles at the actual triangle diagonal. All
      // resulting triangles (not only their vertices) follow the surface.
      // Reuse two tiny typed buffers; no per-mark dynamic allocations.
      rect[0]=a;rect[1]=t0;rect[2]=b;rect[3]=t0;
      rect[4]=b;rect[5]=t1;rect[6]=a;rect[7]=t1;
      for(const sign of [-1,1]){
        let n=0;
        for(let k=0;k<4;k++){
          const j=((k+3)%4)*2,l=k*2;
          const pu=rect[j],pt=rect[j+1],cu=rect[l],ct=rect[l+1];
          const pv=(pu+pt-1)*sign,cv=(cu+ct-1)*sign,pin=pv>=0,cin=cv>=0;
          if(pin!==cin){
            const h=pv/(pv-cv);poly[n++]=pu+(cu-pu)*h;poly[n++]=pt+(ct-pt)*h;
          }
          if(cin){poly[n++]=cu;poly[n++]=ct;}
        }
        for(let k=2;k+3<n;k+=2){
          vertex(i,poly[1],poly[0],col,wear);
          vertex(i,poly[k+1],poly[k],col,wear);
          vertex(i,poly[k+3],poly[k+2],col,wear);
        }
      }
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
    if(used>s.p.length/3)throw new RangeError("Road paint geometry exceeded its reserved capacity");
    s.geo.setDrawRange(0,used);
    for(const attr of [s.geo.attributes.position,s.geo.attributes.color]){
      if(attr.clearUpdateRanges&&attr.addUpdateRange){attr.clearUpdateRanges();attr.addUpdateRange(0,used*3);}
      else if(attr.updateRange){attr.updateRange.offset=0;attr.updateRange.count=used*3;}
      attr.needsUpdate=true;
    }
    return s.mesh;
  }
  function dispose(scene){
    const s=pools.get(scene);if(!s)return;
    scene.remove(s.mesh);s.geo.dispose();s.mesh.material.dispose();pools.delete(scene);
  }
  root.GTRoadMarkings={profile,lines,update,dispose};
})(window);
