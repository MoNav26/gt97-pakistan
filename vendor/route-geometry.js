// A single metric circuit drives steering, scenery, the minimap and elevation.
// Heading is clockwise from north. Three's chase camera looks down +Z, with +X left.
(function (root) {
  'use strict';
  const cache = new Map(), routeBins=new WeakMap(), footprintCache=new WeakMap(), step = 2.4;
  const angle = d => Math.atan2(Math.sin(d), Math.cos(d));
  function smooth(input, sigma) {
    const n = input.length, radius = Math.ceil(sigma*3);
    const kernel = Float64Array.from({length:2*radius+1}, (_,i) => Math.exp(-.5*((i-radius)/sigma)**2));
    const sum = kernel.reduce((a,b) => a+b);
    return input.map((_,i) => {
      let v = 0;
      for (let k=0; k<kernel.length; k++) v += input[(i+n+k-radius)%n]*kernel[k];
      return v/sum;
    });
  }
  function close(bearing) {
    const N=bearing.length;
    // Close the circuit by distributing residual displacement across tangents.
    // Solve a two-dimensional least-squares system to retain constant segment length.
    for (let pass=0; pass<5; pass++) {
      let x=0,z=0,xx=0,xz=0,zz=0;
      for (const h of bearing) {
        const s=Math.sin(h), c=Math.cos(h);
        x+=s; z+=c; xx+=c*c; xz-=c*s; zz+=s*s;
      }
      if (Math.hypot(x,z)<1e-7) break;
      const det=xx*zz-xz*xz;
      const a=(zz*x-xz*z)/det, b=(xx*z-xz*x)/det;
      for (let i=0; i<N; i++) bearing[i] += b*Math.sin(bearing[i])-a*Math.cos(bearing[i]);
    }
  }
  // Protect the last approach, staggered field and launch. Ease the change
  // into both shoulders. A common bearing survives the closure solve exactly.
  function straighten(bearing) {
    const N=bearing.length, at=i=>(i+N)%N;
    let x=0,z=0;
    for(let i=-34;i<=64;i++){
      const h=bearing[at(i)],t=Math.min(1,(i+34)/16,(64-i)/16);
      const weight=t*t*(3-2*t);
      x+=weight*Math.sin(h);z+=weight*Math.cos(h);
    }
    const target=Math.atan2(x,z);
    for(let i=-34;i<=64;i++){
      const t=Math.min(1,(i+34)/16,(64-i)/16);
      const j=at(i);
      bearing[j]+=angle(target-bearing[j])*t*t*(3-2*t);
    }
    close(bearing);
  }
  function gridOffset(id,layout){
    return layout==='authentic' && id==='lahore'?72:0;
  }
  function get(stage) {
    const id = stage.id;
    const fit=root.GTAuthenticPaths?.[id];
    const authentic=stage.layout==='authentic'&&!!root.GTAuthenticDEM?.[id]&&!!fit;
    const key=id+(authentic?':authentic':'');
    if (cache.has(key)) return cache.get(key);
    const arcade=authentic?get({id}):null;
    const src = root.GTRoutesData?.[id];
    if (!src) return null;
    const distances = [0], bearings = [];
    for (let i=0; i<src.length; i+=3) {
      const j = (i+3)%src.length;
      const x = src[j]-src[i], z = src[j+1]-src[i+1];
      distances.push(distances.at(-1) + Math.hypot(x,z)/10);
      bearings.push(Math.atan2(x,z));
    }
    const length = distances.at(-1);
    const N = Math.round(length/(step*8))*8;
    const array = () => new Float64Array(N);
    const raw = array(), heights = array(), east = array(), north = array();
    for (let i=0,j=0; i<N; i++) {
      const d = i*length/N;
      while (distances[j+1] <= d) j++;
      const t = (d-distances[j])/(distances[j+1]-distances[j]);
      raw[i] = bearings[j];
      heights[i] = (src[3*j+2]*(1-t) + src[(3*j+5)%src.length]*t)/10;
    }
    // Filtering bearing changes preserves the winding of switchbacks across ±pi.
    const bends = smooth(raw.map((h,i) => angle(h-raw[(i+N-1)%N])), authentic ? 8 : 14);
    const bearing = array();
    let correctionX=0, correctionZ=0;
    for (let i=0; i<N; i++) {
      bearing[i] = i ? bearing[i-1]+bends[i] : raw[0];
      correctionX += Math.sin(raw[i]-bearing[i]);
      correctionZ += Math.cos(raw[i]-bearing[i]);
    }
    const bias = Math.atan2(correctionX,correctionZ);
    for (let i=0; i<N; i++) bearing[i] += bias;
    close(bearing);
    // OSRM often returns to its first waypoint on the opposite carriageway.
    // Put the grid on a nearby straight, with room for the full field.
    let start=arcade?.start??0, score=Infinity;
    for (let j=0; !authentic && j<N; j+=4) {
      let cost=.00015*Math.min(j,N-j);
      for (let k=-14; k<46; k++) {
        const i=(j+N+k)%N;
        cost+=Math.abs(angle(bearing[i]-bearing[(i+1)%N]));
      }
      if (cost<score) { score=cost; start=j; }
    }
    for (const a of [bearing, heights]) {
      const copy=a.slice();
      for (let i=0; i<N; i++) a[i]=copy[(i+start)%N];
    }
    let routeStep=step,originE=0,originN=0;
    // Lahore's fitted seam crosses a hairpin. Advance only that grid and
    // rebase station-indexed assets, leaving the geographic datum intact.
    const shift=gridOffset(id,authentic?"authentic":"arcade");
    if(authentic){
      originE=fit.east[shift];originN=fit.north[shift];
      let perimeter=0;
      for(let i=0;i<N;i++){
        const k=(i+shift)%N,j=(k+1)%N;
        heights[i]=fit.elevation[k];
        const dx=fit.east[j]-fit.east[k],dz=fit.north[j]-fit.north[k];
        bearing[i]=Math.atan2(dx,dz);perimeter+=Math.hypot(dx,dz);
      }
      routeStep=perimeter/N;
    }
    straighten(bearing);
    const heading = bearing.map((h,i) => h-angle(h-bearing[(i+N-1)%N])*.5);
    const turn = heading.map((h,i) => angle(heading[(i+1)%N]-h));
    const elevation = smooth(heights, authentic ? 12 : id==='murree' ? 43 : 24);
    // Limit sustained grades on the mountain descent for chase-camera clearance.
    const peak = Math.max(...elevation.map((h,i) => Math.abs(h-elevation[(i+1)%N])/routeStep));
    const gradeLimit=authentic?.22:.16;
    if(authentic){
      // Constrain local cliffs without globally shrinking the mountain.
      // Alternating Lipschitz envelopes retain the broad surveyed relief.
      const upper=elevation.slice(),lower=elevation.slice(),limit=gradeLimit*routeStep;
      for(let pass=0;pass<3;pass++){
        for(let i=0;i<N;i++){const j=(i+N-1)%N;upper[i]=Math.min(upper[i],upper[j]+limit);lower[i]=Math.max(lower[i],lower[j]-limit);}
        for(let i=N-1;i>=0;i--){const j=(i+1)%N;upper[i]=Math.min(upper[i],upper[j]+limit);lower[i]=Math.max(lower[i],lower[j]-limit);}
      }
      const graded=smooth(upper.map((u,i)=>(u+lower[i])*.5),4);
      elevation.set(graded);
    }else if (peak>gradeLimit) for (let i=0; i<N; i++) elevation[i]*=gradeLimit/peak;
    const pitch = elevation.map((_,i) => -Math.atan2(elevation[(i+1)%N]-elevation[(i+N-1)%N],2*routeStep));
    const map = [];
    let x=0,z=0;
    for (let i=0; i<N; i++) {
      east[i]=x; north[i]=z; x+=routeStep*Math.sin(bearing[i]); z+=routeStep*Math.cos(bearing[i]);
      if(i%8===0)map.push([east[i],-north[i]]);
    }
    // Preserve the survey anchor beyond the eased grid, especially on the
    // Murree slopes where the lateral change at station zero is several metres.
    if(authentic && id==='murree'){
      originE=fit.east[64]-east[64];originN=fit.north[64]-north[64];
    }
    map.push([0,0]);
    // Clearance to the next visible leg, measured along each roadside normal.
    const left = array().fill(160), right = array().fill(160);
    // The fitted route may reconnect crossing arms; an adjacent physical
    // street can be far away in traversal order. Protect it globally.
    const bins=new Map(), cell=48;
    const binKey=(x,z)=>x+','+z;
    for(let i=0;i<N;i++){
      const k=binKey(Math.floor(east[i]/cell),Math.floor(north[i]/cell));
      if(!bins.has(k))bins.set(k,[]);
      bins.get(k).push(i);
    }
    for (let i=0; i<N; i++) {
      const s = Math.sin(heading[i]), c = Math.cos(heading[i]);
      const check=j=>{
        const k=Math.abs(j-i);
        if(Math.min(k,N-k)<13)return;
        const dx=east[j]-east[i],dz=north[j]-north[i];
        if (Math.abs(dx*s+dz*c)>18) return;
        const lateral=dz*s-dx*c, side=lateral>0 ? left : right;
        side[i]=Math.min(side[i], Math.max(0,Math.abs(lateral)-10));
      };
      {
        const u=Math.floor(east[i]/cell),v=Math.floor(north[i]/cell);
        for(let j=v-4;j<=v+4;j++)for(let k=u-4;k<=u+4;k++)
          for(const n of bins.get(binKey(k,j))||[])check(n);
      }
    }
    // Project real crossing ways to the nearest straight, keeping a usable
    // distance from the grid and from neighbouring junctions. 1 left, 2 right.
    const junction = new Uint8Array(N), gap = new Uint8Array(N);
    const streets = authentic&&stage.id&&root.GTAuthenticSurroundings?.[id]||root.GTStreetData?.[id];
    const buildings = streets?.N === N ? streets.buildings : [];
    // A mapped side street can face a bank that the stage depicts as
    // open water. Keep the landward arm and its pavement gap independent.
    const banks=(authentic?[]:(root.NFSTracks?.[id]?.zones||[])).filter(z=>
      ['clifton','dodarya','hanna-lake'].includes(z.id));
    let last=-100;
    const crossings=streets?.N===N?streets.crossings:[];
    const ordered=shift?crossings.map(([n,m])=>[(n+N-shift)%N,m]).sort((a,b)=>a[0]-b[0]):crossings;
    for (const [n,mask] of ordered) {
      if (n<25 || n>N-25 || n-last<47) continue;
      for (const delta of [0,1,-1,2,-2,3,-3,4,-4]) {
        const i=n+delta;
        if (Math.abs(pitch[i])>.072 || Math.abs(turn[i])>.004 ||
            Math.abs(turn[i-6])+Math.abs(turn[i+6])>.011) continue;
        const shore=banks.some(z=>i+5>=z.startFrac*N && i-5<z.endFrac*N);
        const open=mask & ((!shore && left[i]>46 ? 1 : 0) | (right[i]>46 ? 2 : 0));
        if (!open) continue;
        junction[i]=open;
        gap.fill(open,i-5,i+6);
        last=i;
        break;
      }
    }
    const survey=authentic&&root.GTAuthenticSurroundings?.[id];
    const surveySettled=survey?.N===N&&survey?.settled?Uint8Array.from(atob(survey.settled),c=>c.charCodeAt(0)):null;
    const route = {N,shift,step:routeStep,start,buildings,heading,turn,elevation,pitch,east,north,left,right,map,junction,gap,layout:authentic?'authentic':'arcade',originE,originN,surveySettled};
    routeBins.set(route,bins);
    cache.set(key,route);
    return route;
  }
  function sample(route,base,pct,buf,behind) {
    const {N,east,north,elevation,heading,turn,pitch}=route;
    const next=(base+1)%N;
    const at = a => a[base]+(a[next]-a[base])*pct;
    const x=at(east), z=at(north), y=at(elevation);
    const yaw=heading[base]+turn[base]*pct, s=Math.sin(yaw), c=Math.cos(yaw);
    let minY=0;
    for (let i=0; i<buf.xs.length; i++) {
      const j=(base+N+i-behind)%N, dx=east[j]-x, dz=north[j]-z;
      buf.xs[i]=s*dz-c*dx;
      buf.zs[i]=s*dx+c*dz;
      buf.ys[i]=elevation[j]-y;
      buf.yaws[i]=i ? buf.yaws[i-1]-turn[(j+N-1)%N] : angle(yaw-heading[j]);
      buf.pitches[i]=pitch[j];
      minY=Math.min(minY,buf.ys[i]);
    }
    return minY;
  }
  // Exact stationary footprint guard for irregular rock shelves. The local
  // rectangle is conservative and samples all nearby route legs via the same
  // spatial bins, not just adjacent traversal stations. Cache deterministic
  // geometry parameters so wider cinematic windows do not increase frame work.
  function footprintClear(route,station,x,z,w,d,yaw=0,pad=8.85) {
    if(!route)return true;
    const bins=routeBins.get(route);if(!bins)return true;
    let cache=footprintCache.get(route);if(!cache)footprintCache.set(route,cache=new Map());
    const key=[station,x,z,w,d,yaw,pad].join(',');if(cache.has(key))return cache.get(key);
    const h=route.heading[station],c=Math.cos(h),s=Math.sin(h),cy=Math.cos(yaw),sy=Math.sin(yaw);
    const e=route.east[station]-x*c+z*s,n=route.north[station]+x*s+z*c;
    const radius=Math.hypot(w,d)+pad,cell=48;
    let clear=true;
    outer: for(let v=Math.floor((n-radius)/cell);v<=Math.floor((n+radius)/cell);v++)
      for(let u=Math.floor((e-radius)/cell);u<=Math.floor((e+radius)/cell);u++)
        for(const j of bins.get(u+','+v)||[]){
          const de=route.east[j]-e,dn=route.north[j]-n,xx=-de*c+dn*s,zz=de*s+dn*c;
          const lx=xx*cy-zz*sy,lz=xx*sy+zz*cy;
          const dx=Math.max(Math.abs(lx)-w,0),dz=Math.max(Math.abs(lz)-d,0);
          if(dx*dx+dz*dz<pad*pad){clear=false;break outer;}
        }
    if(cache.size<20000)cache.set(key,clear);return clear;
  }
  // The district renderer and collision system consume this single rail
  // contract. Render +X is road-left; player +x is road-right. All dimensions
  // below are physical metres (the player renderer uses 7.6*.90 = 6.84m).
  const RAIL_OFFSET=11.8, RAIL_HALF=.08, POST_HALF=.085, PLAYER_HALF=6.84;
  const BRANCH_OFFSET=10.6, BRANCH_HALF=.10;
  const branchCache=new WeakMap();
  const railCache=new WeakMap();
  function railSpec(track,n,side){
    const r=track.route,mod=root.NFSTracks?.[track.stage?.id];
    if(!r||!mod?.zones)return null;
    n=(n%r.N+r.N)%r.N;
    let cache=railCache.get(track);if(!cache){cache=new Map();railCache.set(track,cache);}
    const key=n*2+(side>0?1:0);if(cache.has(key))return cache.get(key);
    const seg=track.segments[n],next=(n+1)%r.N,prev=(n+r.N-1)%r.N;
    const clearance=(side>0?seg.clearanceLeft:seg.clearanceRight)??Infinity;
    const zone=mod.zones.find(q=>n/r.N>=q.startFrac&&n/r.N<q.endFrac)?.id;
    const id=track.stage.region||track.stage.id;
    const rural=r.surveySettled?!r.surveySettled[n]:((track.stage.id==='gwadar'&&zone!=='harbour')||(id==='murree'&&zone!=='mall-road')||(id==='quetta'&&zone!=='jinnah-road')||zone==='margalla'||zone==='shakarparian'||zone==='iqbal_park');
    const water=r.layout!=='authentic'&&side===1&&['clifton','dodarya','hanna-lake'].includes(zone);
    let spec=null;
    if(!(seg.junctionGap&(side>0?1:2))&&clearance>=12.6&&(water||rural)){
      const h=r.heading[n],de=r.east[next]-r.east[n],dn=r.north[next]-r.north[n];
      const stepZ=de*Math.sin(h)+dn*Math.cos(h),sinTurn=-Math.sin(r.turn[n]);
      const radius=side*sinTurn>0?stepZ/(side*sinTurn):Infinity;
      const edge=Math.min(clearance,radius*.94,water?(id==='karachi'?105:track.stage.id==='hunza'?65:90):49);
      const grade=Math.atan2(r.elevation[next]-r.elevation[n],Math.hypot(de,dn));
      const vista=mod.landmarkPlacements?.some(l=>Math.abs(l.frac*r.N-n)<15);
      const deck=water&&n%36===3&&!vista&&edge>25&&radius>50&&Math.abs(grade)<.052&&!track.segments[next].junctionGap&&!track.segments[prev].junctionGap;
      const a=[r.east[n]-Math.cos(h)*side*RAIL_OFFSET,r.north[n]+Math.sin(h)*side*RAIL_OFFSET];
      const b=[r.east[next]-Math.cos(r.heading[next])*side*RAIL_OFFSET,r.north[next]+Math.sin(r.heading[next])*side*RAIL_OFFSET];
      spec={kind:'rail',station:n,side,beam:!deck,deck,water,a,b};
    }
    cache.set(key,spec);return spec;
  }
  // Mapped side road approaches are closed by two short red/cream beams
  // (and two posts), not by a continuous invisible wall across the gap.
  // These dimensions are used unchanged by the intersections renderer.
  function branchSpec(track,n,side){
    const r=track.route;if(!r)return null;
    n=(n%r.N+r.N)%r.N;
    let cache=branchCache.get(track);if(!cache){cache=new Map();branchCache.set(track,cache);}
    const key=n*2+(side>0?1:0);if(cache.has(key))return cache.get(key);
    let spec=null;
    if(track.segments[n].junction&(side>0?1:2)){
      const h=r.heading[n],p=r.pitch[n],x=side*BRANCH_OFFSET;
      const world=(z,y)=>{z=z*Math.cos(p)+y*Math.sin(p);return [r.east[n]-x*Math.cos(h)+z*Math.sin(h),r.north[n]+x*Math.sin(h)+z*Math.cos(h)];};
      const beams=[-1,1].map(edge=>({edge,centre:3.1*edge,length:5.5,height:.23,y:.52,width:.18,a:world(3.1*edge-2.75,.52),b:world(3.1*edge+2.75,.52),half:BRANCH_HALF}));
      const posts=[-1,1].map(edge=>({edge,z:4.25*edge,y:.46,width:.12,height:.92,length:.12,pos:world(4.25*edge,.46),half:.06}));
      spec={kind:'branch',station:n,side,offset:BRANCH_OFFSET,beams,posts};
    }
    cache.set(key,spec);return spec;
  }
  function railPose(track,z,x,heading){
    const r=track.route,at=z/200,i=Math.floor(at),n=(i%r.N+r.N)%r.N,t=at-i,next=(n+1)%r.N;
    const h=r.heading[n]+r.turn[n]*t;
    const e=r.east[n]+(r.east[next]-r.east[n])*t+x*PLAYER_HALF*Math.cos(h);
    const north=r.north[n]+(r.north[next]-r.north[n])*t-x*PLAYER_HALF*Math.sin(h);
    return {n,e,north,h:h+heading};
  }
  // Segment-vs-expanded car OBB, with the rail beam's 8cm half-width
  // accounted for. Expansion is conservative by at most the rail corner
  // (~3cm), not an invisible lane boundary. Posts use their actual 17cm size.
  function slab(ax,az,bx,bz,w,l){
    let lo=0,hi=1;
    for(const [a,b,r] of [[ax,bx,w],[az,bz,l]]){
      const d=b-a;if(Math.abs(d)<1e-10){if(Math.abs(a)>r)return false;continue;}
      const u=(-r-a)/d,v=(r-a)/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false;
    }
    return true;
  }
  function railOverlap(track,z,x,heading,dims){
    const r=track.route;if(!r)return null;
    const l=(dims?.[0]||4.2)*.5,w=(dims?.[1]||1.7)*.5;
    // A centre-line car plus its entire diagonal cannot reach either rail.
    if(Math.abs(x)*PLAYER_HALF+Math.hypot(w,l)+.8<BRANCH_OFFSET)return null;
    const p=railPose(track,z,x,heading),c=Math.cos(p.h),s=Math.sin(p.h),span=Math.ceil((l+w+2)/r.step)+2;
    const local=q=>{const e=q[0]-p.e,n=q[1]-p.north;return [e*c-n*s,e*s+n*c];};
    for(let j=-span;j<=span;j++)for(const side of [-1,1]){
      const spec=railSpec(track,p.n+j,side);
      if(spec){
        const a=local(spec.a),b=local(spec.b);
        if(spec.beam&&slab(a[0],a[1],b[0],b[1],w+RAIL_HALF,l+RAIL_HALF)||Math.abs(a[0])<=w+POST_HALF*Math.SQRT2&&Math.abs(a[1])<=l+POST_HALF*Math.SQRT2)return spec;
      }
      const branch=branchSpec(track,p.n+j,side);
      if(branch){
        for(const beam of branch.beams){const a=local(beam.a),b=local(beam.b);if(slab(a[0],a[1],b[0],b[1],w+beam.half,l+beam.half))return branch;}
        for(const post of branch.posts){const a=local(post.pos),d=post.half*Math.SQRT2;if(Math.abs(a[0])<=w+d&&Math.abs(a[1])<=l+d)return branch;}
      }
    }
    return null;
  }
  function sweepRail(track,from,to,dims){
    if(!track.route)return null;
    const diag=Math.hypot((dims?.[0]||4.2)*.5,(dims?.[1]||1.7)*.5);
    if(Math.max(Math.abs(from.x),Math.abs(to.x))*PLAYER_HALF+diag+.8<BRANCH_OFFSET)return null;
    const yaw=angle(to.heading-from.heading),dz=to.z-from.z,dx=to.x-from.x;
    const pose=t=>({z:from.z+dz*t,x:from.x+dx*t,heading:from.heading+yaw*t});
    const overlap=t=>{const p=pose(t);return railOverlap(track,p.z,p.x,p.heading,dims);};
    // Already touching after another impact: allow inward departure rather
    // than trapping the vehicle, but never reward an outward push.
    const initial=overlap(0);
    if(initial){
      if(dx*initial.side>0&&!overlap(1))return null;
      if(dx*initial.side>0)return null;
      return {fraction:0,pose:from,spec:initial};
    }
    // Bound each sample's translation and swept corner displacement to .25m.
    const travel=Math.abs(dz)*track.route.step/200+Math.abs(dx)*PLAYER_HALF+Math.abs(yaw)*diag;
    const count=Math.max(1,Math.ceil(travel/.25));
    for(let i=1;i<=count;i++){
      let hi=i/count,lo=(i-1)/count;const hit=overlap(hi);if(!hit)continue;
      for(let j=0;j<8;j++){const m=(lo+hi)*.5;if(overlap(m))hi=m;else lo=m;}
      return {fraction:lo,pose:pose(lo),spec:hit};
    }
    return null;
  }
  root.GTRouteGeometry={get,sample,footprintClear,gridOffset,railSpec,branchSpec,railPose,railOverlap,sweepRail,railOffset:RAIL_OFFSET};
})(window);
