// Second row of buildings. Batch the actual footprint edges by road distance
// to avoid both a draw per building and showing overlapping return legs.
(function(root) {
  'use strict';
  const pools=new WeakMap(), pending=new Map();
  // Guard the full closed route, not merely the lateral limit at a plot's
  // anchor. A long surveyed ring may reach a completely unrelated return leg.
  // Sample every segment at its midpoint and endpoints, reserving half the
  // maximum sample gap in addition to asphalt, shoulder and projecting fascia.
  const roadBins=new WeakMap(), roadCell=24, roadReserve=10.6;
  function routeSamples(route) {
    let entry=roadBins.get(route);
    if(entry)return entry;
    const bins=new Map();let gap=0;
    for(let i=0;i<route.N;i++){
      const j=(i+1)%route.N;
      const ax=-route.east[i],az=route.north[i],bx=-route.east[j],bz=route.north[j];
      gap=Math.max(gap,Math.hypot(bx-ax,bz-az)/4);
      for(const [x,z] of [[ax,az],[(ax+bx)/2,(az+bz)/2]]){
        const k=Math.floor(x/roadCell)+':'+Math.floor(z/roadCell);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push([x,z]);
      }
    }
    entry={bins,margin:roadReserve+gap};
    roadBins.set(route,entry);return entry;
  }
  function roadClear(route,ring,station=null) {
    if(ring.length<6||ring.length%2||!ring.every(Number.isFinite))return false;
    const c=station===null?1:Math.cos(route.heading[station]);
    const s=station===null?0:Math.sin(route.heading[station]);
    const ox=station===null?0:-route.east[station],oz=station===null?0:route.north[station];
    const pts=[];let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(let i=0;i<ring.length;i+=2){
      const x=ox+c*ring[i]-s*ring[i+1],z=oz+s*ring[i]+c*ring[i+1];
      pts.push([x,z]);l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z);
    }
    const {bins,margin}=routeSamples(route),sq=margin*margin;
    for(let iz=Math.floor((t-margin)/roadCell);iz<=Math.floor((b+margin)/roadCell);iz++)
      for(let ix=Math.floor((l-margin)/roadCell);ix<=Math.floor((r+margin)/roadCell);ix++)
        for(const [x,z] of bins.get(ix+':'+iz)||[]){
          if(x<l-margin||x>r+margin||z<t-margin||z>b+margin)continue;
          let inside=false;
          for(let i=0,j=pts.length-1;i<pts.length;j=i++){
            const [a,bb]=pts[j],[cc,d]=pts[i],dx=cc-a,dz=d-bb;
            const f=Math.max(0,Math.min(1,((x-a)*dx+(z-bb)*dz)/(dx*dx+dz*dz||1)));
            if((x-a-f*dx)**2+(z-bb-f*dz)**2<sq)return false;
            if((d>z)!==(bb>z)&&x<(a-cc)*(z-d)/(bb-d)+cc)inside=!inside;
          }
          if(inside)return false;
        }
    return true;
  }
  function loadScriptOnce(src) {
    if (pending.has(src)) return pending.get(src);
    const request = new Promise(resolve => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = script.onerror = () => { script.remove(); pending.delete(src); resolve(); };
      document.head.appendChild(script);
    });
    pending.set(src, request);
    return request;
  }
  // A script also works when the game is opened directly from disk.
  function load(id) {
    if (!Object.hasOwn(wallPalettes, id)) return Promise.resolve();
    const tasks = [];
    if (!root.GTInfill?.[id]) tasks.push(loadScriptOnce('./vendor/infill/' + id + '.js?v=73'));
    if (id === 'islamabad') {
      if (!root.GTRC1Islamabad) tasks.push(loadScriptOnce('./vendor/infill/islamabad-rc1.js?v=87.0'));
      if (!root.GTRC2City) tasks.push(loadScriptOnce('./vendor/infill/islamabad-rc2-city.js?v=87.0'));
    }
    return tasks.length ? Promise.all(tasks) : Promise.resolve();
  }
  const wallPalettes = {
    karachi: [0xe6d9c5,0xdfc9a5,0xece8dc,0xb5cbca,0xd2bd99,0xc5d5d3],
    lahore: [0xca815a,0xb67457,0xdfc8af,0xd59d78,0xb56a54,0xdfbc97],
    islamabad: [0xd5dce0,0xe0dbcb,0xeeeae3,0xb2c5c8,0xe1d8c8,0xabc1cf],
    peshawar: [0xcc9466,0xe6b279,0xdbaf8c,0xa67953,0xc28b61,0xc09070],
    quetta: [0xceac89,0xc79f7e,0xbda086,0xd2b69e,0xb89073,0xaf845b],
    murree: [0xcebd98,0xe4dbc5,0xcbb799,0xeee7d7,0xddd0ba,0xc6b8a7]
  };
  // Eight floors of occupied and unoccupied rooms. Match the glazing, blind
  // and mullion silhouettes in both material masks to avoid glowing walls.
  function facade(T,id) {
    function layer(width,height) {
      const canvas=document.createElement('canvas');
      canvas.width=width; canvas.height=height;
      return {canvas,ctx:canvas.getContext('2d')};
    }
    const mobile=/Android|iPhone|iPad|iPod/i.test(root.navigator?.userAgent||'') ||
      (root.navigator?.deviceMemory||8)<=4;
    const scale=mobile?1:2;
    const surface=layer(512*scale,1024*scale), coating=layer(256,512), lights=layer(256,512);
    const ctx=surface.ctx;if(scale!==1)ctx.scale(scale,scale);
    const glassTower=id==='islamabad', balcony=id==='karachi';
    const brick=id==='lahore'||id==='peshawar';
    function rect(x,y,w,h,c) {ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
    function mask(layer,x,y,w,h,c) {
      layer.ctx.fillStyle=c;
      layer.ctx.fillRect(x*.5,y*.5,w*.5,h*.5);
    }
    const plaster='#00ed02', glassFinish='#004885';
    mask(lights,0,0,512,1024,'black');
    mask(coating,0,0,512,1024,plaster);
    let random=583;
    const rand=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296);
    for (let j=0;j<8;j++) {
      const y=j*128;
      const wall=ctx.createLinearGradient(0,y,0,y+128);
      wall.addColorStop(0,'#736e66');wall.addColorStop(.25,'#d7d3c6');
      wall.addColorStop(.86,'#f2efdd');wall.addColorStop(1,'#c2bfb3');
      rect(0,y,512,128,wall);
      const scanned=root.GTPhotoMaterials?.get()?.plaster?.image;
      if(scanned && !brick){
        // Bake real chipped plaster into the existing facade atlas before
        // laying in window, balcony and light masks; no extra GPU pass.
        ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.57;
        const crop=128,sy=(j*111)%(scanned.height-crop);
        ctx.drawImage(scanned,0,sy,scanned.width,crop,0,y,512,128);
        ctx.restore();
      }
      if(brick) {
        for(let row=0;row<32;row++) {
          rect(0,y+row*4,512,.7,'rgba(255,246,226,.43)');
          for(let x=(row%2)*5;x<512;x+=10)rect(x,y+row*4,.7,4,'rgba(58,27,21,.17)');
        }
      }
      for (let i=0;i<4;i++) {
        const x=i*128;
        const tile=i*7+j*3, warm=rand()<.28;
        const margin=glassTower ? (i===2 ? 16 : 8) : brick ? 27 : 14+(i%3)*4;
        const left=x+margin, w=128-margin*2;
        // Salt streaks, drain stains and reveal shadows.
        for(let k=0;k<28;k++) rect(x+rand()*126,y,1+rand()*2,10+rand()*72,'rgba(63,48,40,.095)');
        for(let k=0;k<42;k++)rect(x+rand()*126,y+rand()*128,.5+rand()*1.4,.6+rand()*1.3,'rgba(75,61,45,.10)');
        const runoff=ctx.createLinearGradient(0,y+92,0,y+128);
        runoff.addColorStop(0,'rgba(81,62,43,0)');runoff.addColorStop(1,'rgba(81,62,43,.26)');
        rect(x,y+92,128,36,runoff);
        // Recessed top and side returns with a dark drip groove under the
        // sill. Bake once so even the most distant rows have depth cues.
        rect(left-5,y+14,w+10,82,'#c1b8a6');
        rect(left-4,y+17,w+8,81,'#766b5e');
        rect(left-2,y+18,w+4,78,'#383837');
        const glass=ctx.createLinearGradient(x,y+22,x,y+88);
        glass.addColorStop(0,'#293640');glass.addColorStop(.28,'#7c929f');glass.addColorStop(.64,'#34414d');glass.addColorStop(1,'#202b3a');
        rect(left,y+22,w,70,glass);
        mask(coating,left,y+22,w,70,glassFinish);
        if(warm) {
          const lamp=rand()<.28?'#acc4ce':rand()<.35?'#ffad53':'#ffce83';
          mask(lights,left,y+22,w,70,lamp);
          if(rand()<.66) mask(lights,left+(rand()<.5?0:w*.5),y+22,w*.5,70,'rgba(16,14,12,.82)');
        }
        if(tile%3===1 || (glassTower && tile%5!==3)) {
          for(let k=0;k<2+tile%14;k++) {
            rect(left,y+22+k*4,w,2.7,'rgba(236,230,210,.44)');
            mask(lights,left,y+22+k*4,w,2,'rgba(0,0,0,.63)');
          }
        } else {
          const curtain=w*(.09+rand()*.28);
          rect(left,y+22,curtain,70,'rgba(245,235,213,.33)');
          rect(left+w-curtain,y+22,curtain,70,'rgba(245,235,213,.43)');
          mask(lights,left,y+22,curtain,70,'rgba(52,28,19,.42)');
          mask(lights,left+w-curtain,y+22,curtain,70,'rgba(52,28,19,.42)');
        }
        function solid(x,y,w,h,c) {
          rect(x,y,w,h,c);
          mask(coating,x,y,w,h,plaster);
          mask(lights,x,y,w,h,'black');
        }
        solid(x+62,y+20,4,74,'#383e42');
        solid(left,y+42,w,3,'#353637');
        const run=ctx.createLinearGradient(0,y+102,0,y+128);
        run.addColorStop(0,'rgba(47,38,29,.56)');run.addColorStop(1,'rgba(47,38,29,0)');
        rect(left-5,y+100,w+14,25,run);
        rect(left-6,y+94,w+12,11,'#ada799');
        rect(left-6,y+94,w+12,4,'#f6f3e9');
        if (balcony && i!==2 || brick && j%2===1) {
          solid(x+5,y+72,118,4,'#48382d');
          for(let k=0;k<12;k++)solid(x+6+10*k,y+76,3,27,'#4a382d');
          rect(x+3,y+102,122,16,'#534a40');
          rect(x+3,y+102,122,9,'#ede8d9');
        } else if (!glassTower && (i+j*7)%3===0) {
          solid(x+70,y+79,35,24,'#34373d');
          solid(x+73,y+77,35,24,'#c0c0b8');
          for(let n=0;n<5;n++) rect(x+76,y+80+n*4,26,2,'#575c62');
        }
        if(glassTower) {
          solid(x,y,9,128,'#efe9e0');
          solid(x+9,y,6,128,'rgba(39,43,48,.51)');
          rect(x,y+109,128,8,'#515b5e');
        }
      }
    }
    function texture(layer,srgb) {
      const tex=new T.CanvasTexture(layer.canvas);
      if (srgb) {
        if ('colorSpace' in tex) tex.colorSpace=T.SRGBColorSpace;
        else tex.encoding=T.sRGBEncoding;
      }
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=4;
      return tex;
    }
    const packed=texture(coating,false);
    return new T.MeshStandardMaterial({
      map:texture(surface,true),vertexColors:true,side:T.DoubleSide,
      roughness:1,roughnessMap:packed,metalness:1,metalnessMap:packed,
      emissive:0xffffff,emissiveMap:texture(lights,true),emissiveIntensity:0
    });
  }
  // Roofs/chajjas share a repeating aggregate mapped per face in metres.
  function roofSurface(T){
    const cv=document.createElement('canvas');cv.width=cv.height=256;
    const ctx=cv.getContext('2d');let seed=967;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    ctx.fillStyle='#e0ded7';ctx.fillRect(0,0,256,256);
    const scanned=root.GTPhotoMaterials?.get()?.plaster?.image;
    if(scanned){ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.65;ctx.drawImage(scanned,0,0,256,256);ctx.restore();}
    for(let i=0;i<8500;i++){
      ctx.fillStyle=i%4?'rgba(75,67,54,.14)':'rgba(255,251,236,.4)';
      ctx.fillRect(random()*256,random()*256,.65+random()*1.8,.65+random()*1.8);
    }
    for(let i=0;i<22;i++){
      const x=random()*256,y=random()*256,r=5+random()*26;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'rgba(87,76,61,.22)');g.addColorStop(1,'rgba(87,76,61,0)');
      ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;
    else if(T.sRGBEncoding)tex.encoding=T.sRGBEncoding;
    tex.anisotropy=4;return tex;
  }
  function roofUV(positions){
    const uv=new Float32Array(positions.length/3*2);
    for(let i=0;i<positions.length;i+=9){
      const ax=positions[i+3]-positions[i],ay=positions[i+4]-positions[i+1],az=positions[i+5]-positions[i+2];
      const bx=positions[i+6]-positions[i],by=positions[i+7]-positions[i+1],bz=positions[i+8]-positions[i+2];
      const x=Math.abs(ay*bz-az*by),y=Math.abs(az*bx-ax*bz),z=Math.abs(ax*by-ay*bx);
      const axisA=x>y&&x>z?2:0,axisB=y>=x&&y>=z?2:1;
      for(let j=0;j<3;j++){
        const a=i+j*3,k=(i/3+j)*2;
        uv[k]=positions[a+axisA]*.31;uv[k+1]=positions[a+axisB]*.31;
      }
    }
    return uv;
  }
  // Select the street-facing edge using the winding of each OSM ring.
  // Coordinates are left and forward, in metres relative to the centreline.
  // Ground a surveyed shape on the exact rendered terrain, rather than
  // the road centreline altitude at its anchor. Retain the footprint & stated
  // above-foundation building height. In steep terrain an uphill wall may
  // blend into a small cut/retaining base; reject cliffs, water or unsupported
  // sites rather than inventing towering stilts or relocating the polygon.
  function foundationPlan(surface,coords,height) {
    if(!surface||coords.length<3||!Number.isFinite(height)||height<=0)return {ok:false,reason:'unsupported'};
    let lo=Infinity,hi=-Infinity,samples=0,bad='';const edges=[];
    function at(x,z){
      const q=surface(x,z);samples++;
      if(!q||!Number.isFinite(q.y)){bad='unsupported';return null;}
      if(q.water){bad='water';return null;}
      lo=Math.min(lo,q.y);hi=Math.max(hi,q.y);return q.y;
    }
    for(let i=0;i<coords.length;i++){
      const a=coords[i],b=coords[(i+1)%coords.length],len=a.distanceTo(b),count=Math.max(1,Math.ceil(len/.72));
      let edgeLow=Infinity;
      for(let k=0;k<=count;k++){const f=k/count,q=at(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f);if(q!=null)edgeLow=Math.min(edgeLow,q);
        // Reserve a narrow dry/support buffer around the perimeter; cell-level
        // water classification is conservative at slanted tile boundaries.
        for(const [dx,dz] of [[.28,0],[-.28,0],[0,.28],[0,-.28]]){
          const guard=surface(a.x+(b.x-a.x)*f+dx,a.y+(b.y-a.y)*f+dz);
          if(!guard||!Number.isFinite(guard.y))bad='unsupported';else if(guard.water)bad='water';
        }}
      edges.push(edgeLow);
    }
    if(bad)return {ok:false,reason:bad,samples};
    const x0=Math.min(...coords.map(v=>v.x)),x1=Math.max(...coords.map(v=>v.x));
    const z0=Math.min(...coords.map(v=>v.y)),z1=Math.max(...coords.map(v=>v.y));
    // Sample interior as well: a high terrain vertex can lie behind all
    // corners. A bounded grid is independent of footprint edge orientation.
    const step=Math.max(.85,Math.sqrt((x1-x0)*(z1-z0)/9000));
    function inside(x,z){let found=false;for(let i=0,j=coords.length-1;i<coords.length;j=i++){
      const a=coords[j],b=coords[i];if((a.y>z)!==(b.y>z)&&x<(b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x)found=!found;
    }return found;}
    for(let z=z0+step*.5;z<z1;z+=step)for(let x=x0+step*.5;x<x1;x+=step)if(inside(x,z))at(x,z);
    if(bad)return {ok:false,reason:bad,samples};
    const spread=hi-lo;
    if(!Number.isFinite(spread)||spread>8.)return {ok:false,reason:'cliff',spread,samples};
    // Moderate slopes use a level plinth. For 4.5–8 m terrain, a partial
    // uphill retaining wall/cut avoids a full two-storey exposed plinth.
    // The roof must still clear the highest sampled terrain by at least 65%
    // of the intended height or 0.8 m, whichever is larger.
    const cut=spread>4.5?Math.min(spread-4.5,2.4,height*.35):0;
    const base=hi+.10-cut;
    const skirt=base-lo;
    if(skirt>5.5||base+height-hi<Math.max(.80,height*.65))return {ok:false,reason:'unrealistic',spread,samples};
    return {ok:true,base,min:lo,max:hi,spread,skirt,cut,edges,samples};
  }

  function streetEdge(ring) {
    let area=0;
    for(let i=0;i<ring.length;i+=2)
      area+=ring[i]*ring[(i+3)%ring.length]-ring[i+1]*ring[(i+2)%ring.length];
    const winding=Math.sign(area);
    let best=0, edge=-1;
    for(let i=0;i<ring.length;i+=2) {
      const j=(i+2)%ring.length;
      const dx=ring[j]-ring[i], dz=ring[j+1]-ring[i+1];
      const facing=-Math.sign(ring[i])*winding*dz;
      if(facing<4 || facing<.65*Math.hypot(dx,dz)) continue;
      const score=facing/(Math.abs(ring[i]+ring[j])+1);
      if(score>best) { best=score;edge=i/2; }
    }
    return {edge,winding,area:Math.abs(area)*.5};
  }
  // Deep chajjas and verandas have a visible soffit from the road. Keep
  // them in the roof batch, with a draw range that can skip them on low.
  function sunbreaks(batch,v,w,winding,y,h,floors,wall,trim,rail,seed,id,residential=false) {
    const {detailP,detailC}=batch;
    const width=v.distanceTo(w), ux=(w.x-v.x)/width, uz=(w.y-v.y)/width;
    const nx=winding*uz,nz=-winding*ux;
    function point(u,dy,d) {
      return [v.x+ux*u+nx*d, y+dy, v.y+uz*u+nz*d];
    }
    function quad(a,b,c,d,color,shade) {
      detailP.push(...a,...b,...c,...a,...c,...d);
      for(let i=0;i<6;i++)detailC.push(color.r*shade,color.g*shade,color.b*shade);
    }
    function slab(l,r,b,t,depth,col) {
      const a=point(l,t,depth),b0=point(l,b,depth),c=point(r,b,depth),d=point(r,t,depth);
      const ai=point(l,t,0),bi=point(l,b,0),ci=point(r,b,0),di=point(r,t,0);
      quad(a,b0,c,d,col,.96);
      quad(ai,a,d,di,col,1);
      quad(bi,ci,c,b0,col,.36);
      quad(ai,bi,b0,a,col,.74);
      quad(di,d,c,ci,col,.74);
    }
    const bayCount=Math.max(1,Math.round(width/3.2)), storey=h/floors;
    // Twin Streets RC1-inspired low-rise treatments. Use the existing
    // close-detail batch and textured materials; no additional draw calls,
    // no new shaders, no altered road or terrain. Broad modern buildings
    // keep the original corporate frontage. Form varies deterministically.
    if(residential && width>=4.5 && floors<=4) {
      const form=seed%6, closeWidth=Math.min(width-.46,width*.86);
      const l=(width-closeWidth)/2, r=width-l, mid=(l+r)/2;
      const brick=new wall.constructor(0xa96548), warm=new wall.constructor(0xd9c7a8);
      const border=form===1?brick:form===3?warm:trim;
      // Flat parapets with restrained coping, and a shallow chajja.
      slab(.04,width-.04,-.08,.34,.24,wall);
      slab(.02,width-.02,.31,.43,.34,trim);
      const porch=form===2||form===4, depth=porch?1.12:.77;
      slab(l,r,-h+storey-.13,-h+storey+.10,depth,border);
      const pierCount=form===4?3:2;
      for(let j=0;j<pierCount;j++) {
        const u=l+j*closeWidth/(pierCount-1);
        slab(Math.max(.03,u-.10),Math.min(width-.03,u+.10),-h+.10,-h+storey-.13,depth-.10,border);
      }
      // Balcony balustrade and a recessed dark reveal. Nothing extends
      // farther than the prevalidated 1.2m visual safety margin.
      if(floors>1) {
        const floor=-h+storey, top=floor+.96;
        const a=l+(form===5?closeWidth*.42:.10), b=r-.10;
        if(b>a+.8) {
          if(form===1)quad(point(a,floor+.12,depth),point(b,floor+.12,depth),
            point(b,top,depth),point(a,top,depth),brick,.78);
          if(form!==1) {
            // Opaque low rail base, thin posts on the open upper band.
            quad(point(a,floor+.12,depth+.018),point(b,floor+.12,depth+.018),
              point(b,floor+.42,depth+.018),point(a,floor+.42,depth+.018),wall,.92);
            for(let u=a;u<b;u+=Math.max(.5,(b-a)/9))
              quad(point(u,top,depth+.025),point(Math.min(u+.045,b),top,depth+.025),
                point(Math.min(u+.045,b),floor+.42,depth+.025),point(u,floor+.42,depth+.025),rail,1);
          }
          slab(a,b,top-.065,top+.025,depth+.04,trim);
        }
      }
      if(form===1||form===4) {
        // Coarse perforated jaali suggestion, expressed in silhouette rather
        // than hundreds of holes. Keep full-resolution baked glazing behind.
        const x=l+.16, w=Math.min(closeWidth*.35,2.1);
        for(let j=0;j<5;j++) {
          const u=x+j*w/5;
          slab(u,u+.11,-h+storey*.55,-h+storey*1.58,.20,brick);
        }
        for(let j=0;j<4;j++) {
          const dy=-h+storey*(.55+j*.34);
          slab(x,x+w,dy,dy+.10,.21,brick);
        }
      } else if(porch) {
        // Small fascia and shade, not an exaggerated glass office.
        const a=mid-closeWidth*.24,b=mid+closeWidth*.24;
        slab(a,b,-h+storey-.32,-h+storey-.13,depth+.08,warm);
      }
      return;
    }
    const terrace=id==='karachi' && seed%3!==0;
    const depth=terrace ? 1.18 : id==='islamabad' ? .39 : .72;
    const inset=bayCount>=4 ? width/bayCount*(seed%2) : .16;
    const left=seed%4===1 ? inset : .16, right=width-(seed%4===3 ? inset : .16);
    slab(.03,width-.03,-.24,.04,depth+.15,trim);
    // A raised stair head and half-landing lights break up long flat
    // elevations. Their geometry shares the existing close roof batch.
    if(floors>2 && bayCount>=3 && seed%3!==0 && !terrace) {
      const step=width/bayCount, bay=1+(seed>>3)%(bayCount-2);
      const x=(bay+.5)*step, half=step*.49;
      const face=depth+.23, cap=.84+seed%4*.35;
      slab(x-half,x+half,-h,cap,face,wall);
      slab(x-half-.14,x+half+.14,cap,cap+.19,face+.19,trim);
      for(let f=1;f<floors;f++) {
        const y=-f*storey, a=x-half*.55, b=x+half*.55;
        quad(point(a,y+.7,face+.02),point(b,y+.7,face+.02),
          point(b,y-.58,face+.02),point(a,y-.58,face+.02),rail,.67);
      }
    }
    for(let f=1;f<floors;f++) {
      const floor=-f*storey;
      slab(left,right,floor-.05,floor+.14,depth,trim);
      if (terrace) {
        const bottom=floor+.14, top=floor+1.12;
        const railing=(d,t)=>[point(left,t,d),point(right,t,d)];
        const [a,b]=railing(depth,bottom), [c,d]=railing(depth,bottom+.57);
        quad(a,b,d,c,wall,.86);
        quad(a,c,point(left,bottom+.57,0),point(left,bottom,0),wall,.64);
        quad(b,point(right,bottom,0),point(right,bottom+.57,0),d,wall,.64);
        const [p,q]=railing(depth,top), [r,s]=railing(depth,top-.085);
        quad(p,q,s,r,rail,1);
        for(let u=left;u<right;u+=2.45)
          quad(point(u,top,depth),point(u+.07,top,depth),point(u+.07,bottom+.57,depth),point(u,bottom+.57,depth),rail,.82);
      }
    }
    // Brise-soleil fins follow the real wall axis even on diagonal streets.
    if(terrace || id==='islamabad') {
      const gap=width/bayCount;
      const step=terrace ? 3 : 2;
      for(let bay=step;bay<bayCount;bay+=step) {
        const x=gap*bay;
        slab(x-.105,x+.105,-h,.01,depth+.08,wall);
      }
    }
  }
  // Plan only the space behind the authored streets. Reserve the map first,
  // including period omissions (a cleared plot must stay clear) and other
  // legs of the circuit. All coordinates are projected metres, never camera-relative.
  function neighbourhoods(route,mod,id,rows,extra,surface,low){
    const {N,heading,east,north}=route;
    const used=new Set(),woods=new Map(),bases=new Map();
    const pine=id==='murree',dry=id==='quetta';
    const dryCoast=mod.id==='gwadar',riverValley=mod.id==='swat';
    const parks=new Set(['shakarparian','margalla','faisalave','iqbal_park']);
    const wet=new Set(route.layout==='authentic'?[]:['clifton','dodarya','hanna-lake']);
    function cells(x,z,w,d,write){
      for(let j=Math.floor((z-d)/5);j<=Math.floor((z+d)/5);j++)
        for(let i=Math.floor((x-w)/5);i<=Math.floor((x+w)/5);i++){
          const key=j*65536+i;
          if(write)used.add(key);
          else if(used.has(key))return true;
        }
      return false;
    }
    for(const [n,,...ring] of rows){
      const c=Math.cos(heading[n]),s=Math.sin(heading[n]);
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(let i=0;i<ring.length;i+=2){
        const x=-east[n]+c*ring[i]-s*ring[i+1],z=north[n]+s*ring[i]+c*ring[i+1];
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z);
      }
      cells((l+r)/2,(t+b)/2,(r-l)/2,(b-t)/2,true);
    }
    // A return leg can be hundreds of segments away. Protect it and
    // rasterise the full water bank even where its nearest sample changes.
    for(let n=0;n<N;n+=2){
      cells(-east[n],north[n],33,33,true);
      if(wet.has(mod.zones.find(a=>n/N>=a.startFrac&&n/N<a.endFrac)?.id))
        for(let d=25;d<166;d+=10)cells(-east[n]+Math.cos(heading[n])*d,north[n]+Math.sin(heading[n])*d,8,8,true);
    }
    for(const l of mod.landmarkPlacements||[]){
      const n=Math.round(l.frac*N)%N;
      cells(-east[n],north[n],58,58,true);
    }
    for(let n=0;n<N;n+=6){
      const zone=mod.zones.find(a=>n/N>=a.startFrac&&n/N<a.endFrac)?.id;
      if(!zone)continue;
      const c=Math.cos(heading[n]),s=Math.sin(heading[n]);
      const wild=route.surveySettled?!route.surveySettled[n]:(mod.id==='gwadar' && zone!=='harbour')||parks.has(zone)||pine&&zone!=='mall-road'||dry&&zone!=='jinnah-road';
      const exposedHunza=mod.id==='hunza'&&(!/jinnah-road|urak-valley|hanna-lake/.test(zone)||route.surveySettled&&wild&&Math.abs(route.pitch[n])>.065);
      const orchard=zone==='urak-valley'||mod.id==='hunza'&&zone==='jinnah-road'||mod.id==='swat'&&zone==='orchard';
      const margalla=id==='islamabad'&&(zone==='margalla'||zone==='shakarparian');
      for(const side of [-1,1]){
        if(side>0&&wet.has(zone))continue;
        const sparse=Number(extra?.period?.verge?.[n/6])&(side>0?2:1);
        const lane=side>0?1:2;
        const limit=(side>0?route.left:route.right)[n];
        let seed=(Math.imul(n+N*side,0x45d9f3b)^0xa341316c)>>>0;
        const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        const realForest=route.layout==='authentic'&&(pine||margalla)&&!riverValley;
        // Compact clusters on mapped settled terraces only. Keep the
        // existing regional selection, road, parcel and return-leg tests.
        const terrace=mod.id==='hunza'&&route.layout==='authentic'&&!wild&&!exposedHunza;
        const bands=terrace?(low?[53,75,99,125]:[53,75,99,128,157,188]):realForest?(low?[53,75,103,135,175,220]:[53,75,99,128,158,192,228,258,300,340]):margalla&&!low?[53,75,99,128,158,192,228,258]:[53,75,99,128];
        for(const band of bands){
          const u=side*(band+random()*9),v=(random()-.5)*11;
          if((Math.abs(u)+9>limit&&!((margalla||realForest)&&band>128)) || (low&&band===128))continue;
          const x=-east[n]+c*u-s*v,z=north[n]+s*u+c*v;
          const ground=surface(x,z);
          if(ground?.water)continue;
          if(!ground||Math.abs((ground.k-n+N*1.5)%N-N*.5)>15)continue;
          const plot=!route.surveySettled&&!wild&&!sparse&&!(route.gap[n]&lane)&&Math.abs(route.turn[n])<.019;
          if(plot&&random()<(id==='islamabad'?.42:.73)){
            const a=4+random()*3,b=4.7+random()*3.9;
            const w=Math.abs(c)*a+Math.abs(s)*b,d=Math.abs(s)*a+Math.abs(c)*b;
            if(!cells(x,z,w,d,false)){
              const ring=[u-a,v-b,u+a,v-b,u+a,v+b,u-a,v+b];
              let high=ground.y,base=ground.y;
              for(let i=0;i<8;i+=2){
                const y=surface(-east[n]+c*ring[i]-s*ring[i+1],north[n]+s*ring[i]+c*ring[i+1])?.y;
                high=Math.max(high,y);base=Math.min(base,y);
              }
              if(high-base<3.5){
                const floors=1+Math.floor(random()*(dry?2:id==='karachi'?5:3));
                cells(x,z,w,d,true);
                bases.set(rows.length,high);
                rows.push([n,3.25*floors,...ring]);
                continue;
              }
            }
          }
          if(random()>(terrace?.74:dryCoast?.12:exposedHunza?.21:riverValley?(wild?.53:.28):wild?.93:.45)||cells(x,z,2,2,false))continue;
          const chunk=Math.floor(n/40);
          if(!woods.has(chunk))woods.set(chunk,[]);
          const count=terrace?(low?3:4):dryCoast||exposedHunza?1:riverValley?(wild?3:1):band>128?4:wild?(low?3:6):2;
          const h=terrace?8+random()*6:dryCoast?1.2+random()*2.1:riverValley?5+random()*6:pine?13+random()*12:dry&&!orchard?1.4+random()*2.6:6+random()*8;
          for(let i=0;i<count;i++){
            const tx=i?x+random()*17-8:x,tz=i?z+random()*17-8:z;
            if(cells(tx,tz,1,1,false))continue;
            const g=surface(tx,tz);
            if(!g||g.water)continue;
            if(terrace){
              const a=surface(tx+5,tz),b=surface(tx,tz+5);
              if(!a||!b||a.water||b.water||Math.hypot(a.y-g.y,b.y-g.y)>2.1)continue;
            }
            const size=h*(.66+.5*random());
            const angle=random()*Math.PI,tint=random();
            const r=root.GTRegionalTrees?.choose(mod.id,exposedHunza?'exposed':zone,Math.floor(tint*65535),wild);
            woods.get(chunk).push([tx,g.y-.45,tz,size*(r?.height||1),angle,tint,r?.form,r?.width,r?.tint]);
          }
        }
      }
    }
    return {woods,bases};
  }

  // Two silhouettes share a cutout atlas. Draw branches and sunlit leaf
  // clusters once, then use crossed planes only beyond the detailed trees.
  function groveMaterial(T,id,hunzaBlend=null,photo=null){
    const cv=document.createElement('canvas');cv.width=1024;cv.height=512;
    const ctx=cv.getContext('2d');
    let seed=811;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    // Eight original silhouettes share one bounded distant-canopy atlas.
    // Shape differences survive fog and low detail; no raw photos are embedded.
    for(const [i,form] of ['broad','conifer','chir','thorn','juniper','orchard','column','palm'].entries()){
      const cx=128+i%4*256, top=Math.floor(i/4)*256;
      const conifer=form==='conifer'||form==='chir',column=form==='column',thorn=form==='thorn',palm=form==='palm',juniper=form==='juniper';
      const colors=conifer?['#243831','#304b3d','#46634e','#647a63']:thorn||juniper?['#4e4d2a','#626836','#858449','#aea565']:['#293e29','#40583a','#5c7246','#7c8b60'];
      ctx.fillStyle='#514332';ctx.fillRect(cx-(palm?5:3),top+42,palm?10:6,214);
      const count=palm?16:conifer?44:column?35:thorn?24:33;
      for(let j=0;j<count;j++){
        const t=j/count,side=j%2?1:-1;
        const y=top+(palm?46:form==='chir'?113-88*t:conifer?193-181*t:column?195-171*t:thorn?126-75*t:juniper?168-151*t:form==='orchard'?140-113*t:141-112*t)+rand()*10;
        const w=palm?105:form==='chir'?72*(.6+.4*Math.sin(Math.PI*t)):conifer?104*(1-t)**.77+5:column?46*Math.sin(Math.PI*(.12+.77*t))+8:thorn?105*Math.sqrt(1-(t-.48)**2*3.45):juniper?70*Math.sin(Math.PI*(.13+.78*t))+12:90*Math.sqrt(1-(t-.48)**2*3.45);
        const x=cx+w*side*(.36+.64*rand()),end=y+(palm?12+rand()*44:conifer?8+rand()*24:thorn?rand()*17-4:rand()*25-15);
        ctx.strokeStyle='#403421';ctx.lineWidth=palm?2.8:1.7;ctx.beginPath();ctx.moveTo(cx,y);ctx.lineTo(x,end);ctx.stroke();
        for(let k=0;k<(thorn?44:palm?38:68);k++){
          const f=rand(),r=(conifer?2:thorn?2.2:palm?2.0:4)+rand()*(conifer?4:thorn?4:5);
          const px=cx+(x-cx)*f+rand()*12-6,py=y+(end-y)*f+(rand()-.5)*(conifer?11:palm?9:thorn?21:31);
          ctx.fillStyle=colors[Math.min(3,Math.floor(t*.76+rand()*1.8+(k>47?1:0)))];ctx.beginPath();ctx.ellipse(px,py,r*(palm?2.6:1.45),conifer||palm?r*.53:r,side*(conifer?.57:.31),0,Math.PI*2);ctx.fill();
        }
      }
    }
    // Preserve the existing CC0 photo source for the matching archetype;
    // other silhouettes in this atlas remain original procedural foliage.
    const image=photo?.map?.image;
    if(image?.width&&image?.height){
      const j=id==='murree'?1:id==='quetta'||id==='peshawar'?3:0;
      const x=j%4*256,y=Math.floor(j/4)*256,a=photo.userData.anchors?.[0]||[.5,.959],size=236;
      ctx.save();ctx.beginPath();ctx.rect(x,y,256,256);ctx.clip();ctx.clearRect(x,y,256,256);
      ctx.drawImage(image,0,0,image.width/4,image.height/2,x+128-a[0]*size,y+253-a[1]*size,size,size);ctx.restore();
    }
    const tex=new T.CanvasTexture(cv);
    if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;else tex.encoding=T.sRGBEncoding;
    const mat=new T.MeshLambertMaterial({map:tex,vertexColors:true,alphaTest:.39,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;');
      if(hunzaBlend){
        // These crossed-plane canopies belong to the fine terrain, not the
        // distance-compressed mountain. Fade them slightly ahead of the
        // cut so they cannot appear as unsupported, opaque sky-coloured dots.
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 gtGroveOffset;').replace('#include <project_vertex>','#include <project_vertex>\ngtGroveOffset=((modelMatrix*vec4(transformed,1.0)).xz-cameraPosition.xz);');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 gtGroveOffset;').replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
          float gtGroveCoverage=1.0-smoothstep(${hunzaBlend},length(gtGroveOffset));
          float gtGroveThreshold=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(0.06711056,0.00583715))));
          if(gtGroveCoverage<=gtGroveThreshold)discard;`).replace('#include <fog_fragment>',T.ShaderChunk.fog_fragment.replace(/,\s*fogFactor\s*\)/,', min(fogFactor, 0.45))'));
      }
    };
    if(hunzaBlend)mat.customProgramCacheKey=()=> 'gt-hunza-grove-'+hunzaBlend;
    return mat;
  }

  function groveGeometry(T,trees,pine,id,photo=false){
    const p=[],uv=[],colors=[],indices=[];
    for(const [x,y,z,h,angle,tint,form,width=1,hue] of trees){
      const f=form||(pine?'conifer':'broad'),i0=['broad','conifer','chir','thorn','juniper','orchard','column','palm'].indexOf(f);
      const conifer=f==='conifer'||f==='chir',w=h*(conifer?.24+tint*.14:f==='column'?.25:f==='palm'?.44:.44+tint*.12)*width;
      const u=(Math.max(0,i0)%4)*.25,v=i0<4?.5:0,light=.75+tint*.39;
      const color=new T.Color(hue||0xffffff);
      for(let i=0;i<2;i++){
        const a=angle+i*Math.PI*.5,dx=w*Math.cos(a),dz=w*Math.sin(a),j=p.length/3;
        p.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx,y+h,z+dz,x-dx,y+h,z-dz);
        uv.push(u,v,u+.25,v,u+.25,v+.5,u,v+.5);
        for(const l of [.52,.52,light,light])colors.push(l*(.75+color.r*.25),l*(.75+color.g*.25),l*(.75+color.b*.25));
        indices.push(j,j+1,j+2,j,j+2,j+3);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    // Use upward canopy normals on both crossed cards. This avoids a
    // hard lighting split down the centre as the sun passes behind them.
    const normals=new Float32Array(p.length);
    for(let i=1;i<normals.length;i+=3)normals[i]=1;
    g.setAttribute('normal',new T.BufferAttribute(normals,3));
    return g;
  }


  // Concrete stair heads, tank plinths and pitched tin roofs silhouette
  // against the sky. Emit into the same opaque roof buffer as the map.
  function roofline(batch,coords,y,finishes,seed,hill){
    const {roofP,roofC}=batch;
    function face(a,b,c,d,tint){
      for(const v of [a,b,c,a,c,d]){
        roofP.push(...v);
        roofC.push(tint.r,tint.g,tint.b);
      }
    }
    function point(i,h){return [coords[i].x,y+h,coords[i].y];}
    if(hill){
      const ridge=i=>[(coords[i].x+coords[i+1].x)/2,y+2.8,(coords[i].y+coords[i+1].y)/2];
      const r=ridge(0),s=ridge(2),metal=finishes[seed%2?1:3];
      face(point(0,0),point(3,0),s,r,metal);
      face(point(2,0),point(1,0),r,s,metal);
      for(const i of [0,2]){
        roofP.push(...point(i,0),...point(i+1,0),...ridge(i));
        for(let j=0;j<3;j++)roofC.push(.36,.29,.23);
      }
      return;
    }
    const x=(coords[0].x+coords[2].x)*.5,z=(coords[0].y+coords[2].y)*.5;
    function box(x,z,w,d,base,h,col){
      const ring=[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]];
      const top=ring.map(([a,b])=>[a,y+base+h,b]);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([ring[i][0],y+base,ring[i][1]],[ring[j][0],y+base,ring[j][1]],top[j],top[i],col);
      }
      face(top[0],top[3],top[2],top[1],col);
    }
    if(seed%3!==1)box(x,z,1.65,1.35,0,2.23,finishes[seed%3?0:4]);
    if(seed%2)box(x,z,.72,.76,seed%3===1?0:2.23,1.25,finishes[3]);
  }

  // v87 middle-distance layer: the OpenCities city base map is identical
  // to RC1. Its farther residential fabric is drawn as ground-aligned,
  // low-rise merged tiles, separate from the existing foreground system.
  function farCity(T,scene,route,surface,low,generated,woods) {
    const data=root.GTRC2City;
    if(!surface || !data || data.N!==route.N || data.start!==route.start ||
       Math.abs(data.origin[0]-route.originE)>.01 || Math.abs(data.origin[1]-route.originN)>.01) return null;
    const colors=[0xd7d1c2,0xc3c8c0,0xc4b59b,0xded6be,0xbeb8ab,0xd6d8d0].map(x=>new T.Color(x));
    // A small neutral repeating panel adds restrained distant window/roof
    // cues. It cannot compete with the existing textured near architecture.
    const cv=document.createElement('canvas');cv.width=128;cv.height=128;
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#ddddcf';ctx.fillRect(0,0,128,128);
    ctx.fillStyle='#c4bead';ctx.fillRect(0,0,128,7);ctx.fillRect(0,64,128,7);
    for(let y=17;y<120;y+=64)for(let x=5;x<127;x+=44){
      ctx.fillStyle='#b6afa0';ctx.fillRect(x,y,33,29);
      ctx.fillStyle='#777e79';ctx.fillRect(x+3,y+3,27,22);
      ctx.fillStyle='#aeb2a3';ctx.fillRect(x+15,y+3,2,22);
      ctx.fillStyle='#ded9ca';ctx.fillRect(x,y+28,33,4);
    }
    ctx.fillStyle='#ddddcf';ctx.fillRect(112,0,16,128); // roof swatch
    const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;else tex.encoding=T.sRGBEncoding;
    const mat=new T.MeshLambertMaterial({map:tex,vertexColors:true,side:T.DoubleSide});
    const active=new Map(), tiles=data.tiles, tileSize=data.tileSize;
    // Do not erase the original individual homes or foliage to fit actual
    // additional middle-distance candidates. Reserve their conservative
    // AABBs (tree trunks only; canopy overlap is natural).
    const reserved=new Map(), cell=32;
    function insert(l,r,t,b){
      for(let iz=Math.floor(t/cell);iz<=Math.floor(b/cell);iz++)
        for(let ix=Math.floor(l/cell);ix<=Math.floor(r/cell);ix++){
          const k=ix+':'+iz;if(!reserved.has(k))reserved.set(k,[]);
          reserved.get(k).push([l,r,t,b]);
        }
    }
    for(const [n,,...ring] of generated){
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      const c=Math.cos(route.heading[n]),s=Math.sin(route.heading[n]);
      for(let i=0;i<ring.length;i+=2){
        const x=-route.east[n]+c*ring[i]-s*ring[i+1],z=route.north[n]+s*ring[i]+c*ring[i+1];
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z);
      }
      if(Number.isFinite(l))insert(l-1.5,r+1.5,t-1.5,b+1.5);
    }
    for(const trees of woods.values())for(const [x,y,z] of trees)insert(x-1.1,x+1.1,z-1.1,z+1.1);
    function conflicts(ring){
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
      for(let i=0;i<ring.length;i+=2){l=Math.min(l,ring[i]);r=Math.max(r,ring[i]);t=Math.min(t,ring[i+1]);b=Math.max(b,ring[i+1]);}
      for(let iz=Math.floor(t/cell);iz<=Math.floor(b/cell);iz++)
        for(let ix=Math.floor(l/cell);ix<=Math.floor(r/cell);ix++)
          for(const [a,z,c,d] of reserved.get(ix+':'+iz)||[])
            if(l<z&&r>a&&t<d&&b>c)return true;
      return false;
    }
    // Each tile is one combined mesh. Only terrain-supported sites with a
    // coherent ground envelope are admitted. Walls follow each corner's
    // terrain height, avoiding floating building foundations.
    function create(tx,tz,rows){
      const ps=[],uv=[],cs=[];let accepted=0;
      const color=(col,shade)=>cs.push(col.r*shade,col.g*shade,col.b*shade);
      const vert=(x,y,z,u,v,col,shade)=>{ps.push(x,y,z);uv.push(u,v);color(col,shade);};
      for(let index=0;index<rows.length;index++){
        const [h,hint,...ring]=rows[index];
        if(ring.length<6||ring.length%2||conflicts(ring)||!roadClear(route,ring))continue;
        const coords=[],ground=[];
        for(let i=0;i<ring.length;i+=2){
          const g=surface(ring[i],ring[i+1]);
          if(!g||g.water||!Number.isFinite(g.y))break;
          coords.push(new T.Vector2(ring[i],ring[i+1]));ground.push(g.y);
        }
        if(coords.length!==ring.length/2)continue;
        const lo=Math.min(...ground),hi=Math.max(...ground);
        if(hi-lo>4.5)continue;
        const roof=hi+h,seed=Math.abs(Math.imul(Math.round(ring[0])*31+Math.round(ring[1]),0x45d9f3b))%colors.length;
        const col=colors[(seed+hint)%colors.length],floors=Math.max(1,Math.round(h/3.25));
        for(let i=0;i<coords.length;i++){
          const j=(i+1)%coords.length,a=coords[i],b=coords[j],len=a.distanceTo(b);
          if(len<.3)continue;
          const u=Math.max(.4,len/8),v=floors*.5,shade=i%2?.92:1;
          const lowA=ground[i]-.25,lowB=ground[j]-.25;
          vert(a.x,roof,a.y,0,v,col,shade);vert(b.x,roof,b.y,u,v,col,shade);vert(a.x,lowA,a.y,0,0,col,.83*shade);
          vert(b.x,roof,b.y,u,v,col,shade);vert(b.x,lowB,b.y,u,0,col,.83*shade);vert(a.x,lowA,a.y,0,0,col,.83*shade);
        }
        for(const tri of T.ShapeUtils.triangulateShape(coords,[]))
          for(const i of tri){const a=coords[i];vert(a.x,roof,a.y,.96,.5,col,.9);}
        accepted++;
      }
      if(!ps.length)return null;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(cs,3));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,mat);
      mesh.name='OpenCities middle-distance tile';mesh.userData.buildings=accepted;
      mesh.visible=false;scene.add(mesh);return mesh;
    }
    function update(base,x,y,z,yaw){
      const bx=-route.east[base],bz=route.north[base],radius=low?375:510;
      const nearest=(tx,tz)=>Math.hypot(Math.max(tx*tileSize-bx,0,bx-(tx+1)*tileSize),
        Math.max(tz*tileSize-bz,0,bz-(tz+1)*tileSize));
      // One tile band of preparation/retention prevents repeated allocations.
      // Distance is genuine world-space, so a nearby return-leg never blends
      // into a distant station or stretches a building along the route.
      for(const tile of tiles){
        const [tx,tz,rows]=tile,key=tx+':'+tz,d=nearest(tx,tz);
        if(d<radius+48&&!active.has(key))active.set(key,{tile,mesh:create(tx,tz,rows)});
      }
      for(const [key,entry] of active){
        const [tx,tz]=entry.tile, d=nearest(tx,tz), mesh=entry.mesh;
        if(d>radius+130){if(mesh){scene.remove(mesh);mesh.geometry.dispose();}active.delete(key);continue;}
        if(!mesh)continue;
        mesh.visible=d<radius;mesh.rotation.y=yaw;mesh.position.set(x,y,z);
      }
    }
    function dispose(){
      for(const {mesh} of active.values())if(mesh){scene.remove(mesh);mesh.geometry.dispose();}
      active.clear();tex.dispose();mat.dispose();
    }
    return {update,dispose,low};
  }

  function build(scene,track,T,surface,low) {
    const route=track.route, id=track.stage.region||track.stage.id, chunks=new Map();
    const mat=facade(T,id);
    const photoFacade=root.GTBenchmark?.active(id,0)&&root.GTBenchmark.facade(T,id);
    const artVersion=root.GTBenchmark?.version?.(id)||0;
    const mod=root.NFSTracks[track.stage.id];
    const roofs=root.GTBlockModels?.[track.stage.id];
    const roofMat=new T.MeshStandardMaterial({map:roofSurface(T),vertexColors:true,roughness:.88,side:T.DoubleSide});
    const finishes=[0xaaa295,id==='murree'?0x874c39:0x6b777d,0xdfd0b7,0x38454a,0x908679].map(hex=>new T.Color(hex));
    // Append only, preserving positional references into the Blosm roof export.
    const extra=root.GTInfill?.[track.stage.id];
    const matched=extra && extra.N===route.N && extra.start===route.start;
    const sourceRows=route.buildings.concat(matched?extra.buildings:[]);
    const originalRows=route.shift?sourceRows.map(([n,...row])=>[(n+route.N-route.shift)%route.N,...row]):sourceRows;
    // v87 enables the verified low-rise near/middle-distance layers only
    // on the authentic Islamabad route. Comparison flags are local QA aids:
    // city-infill=off restores the predecessor, city-infill=near omits far tiles.
    const rc=root.GTRC1Islamabad;
    const query=new URLSearchParams(root.location?.search||'');
    const variant=query.get('city-infill') || (query.has('rc1-pilot')?'near':'full');
    const pilot=id==='islamabad' && route.layout==='authentic' && rc?.N===route.N &&
      rc.start===route.start && Math.abs(rc.origin[0]-route.originE)<.01 &&
      Math.abs(rc.origin[1]-route.originN)<.01 && variant!=='off';
    const rc2=pilot && variant!=='near';
    const rows=pilot?originalRows.concat(rc.buildings):originalRows;
    const {woods,bases}=surface ? neighbourhoods(route,mod,id,rows,matched?extra:null,surface,low)
      : {woods:new Map(),bases:new Map()};
    const hunzaBlend=track.stage.id==='hunza'?(route.layout==='authentic'?(low?'125.0,245.0':'165.0,320.0'):(low?'80.0,165.0':'125.0,230.0')):null;
    const leaves=woods.size?groveMaterial(T,id,hunzaBlend,root.GTBenchmark?.active(id,0)&&root.GTBenchmark.groveMaterial(T,id)):null;
    // Index cheaply once. Allocate geometry only for the moving window.
    const byChunk=new Map(), grounded=new Map();
    for(const chunk of woods.keys())byChunk.set(chunk,[]);
    const retired=new Set(matched?extra.period?.omit:[]);
    for (const [index,row] of rows.entries()) {
      if (retired.has(index) || !roadClear(route,row.slice(2),row[0])) continue;
      const chunk=Math.floor(row[0]/40);
      if (!byChunk.has(chunk)) byChunk.set(chunk,[]);
      byChunk.get(chunk).push(index);
    }
    function materialize(chunk) {
      const batch={p:[],uv:[],col:[],roofP:[],roofC:[],detailP:[],detailC:[]}, photoBatch={p:[],uv:[],col:[]};
      for (const index of byChunk.get(chunk)) {
        const [n,height,...ring]=rows[index];
        const zone=mod.zones.find(z=>n/route.N>=z.startFrac && n/route.N<z.endFrac)?.id;
        if(route.layout!=='authentic' && ring[0]>0 && ['clifton','dodarya','hanna-lake'].includes(zone)) continue;
        if (Math.abs(route.turn[n])>.027 || (route.gap[n] & (ring[0]>0 ? 1 : 2))) continue;
        if(route.layout==='authentic'){
          const side=ring[0]>0?1:-1, limit=(side>0?route.left:route.right)[n];
          // Layout revisions must never relocate roadside buildings into
          // another leg of the road on a hairpin or tighter switchback.
          if(ring.some((v,i)=>i%2===0&&(v*side<17||v*side>limit-2)))continue;
          const c=Math.cos(route.heading[n]),s=Math.sin(route.heading[n]);
          if(ring.some((v,i)=>i%2===0&&surface?.(-route.east[n]+c*v-s*ring[i+1],route.north[n]+s*v+c*ring[i+1])?.water))continue;
        }
        const {roofP,roofC}=batch;
        const a=route.heading[n], s=Math.sin(a), c=Math.cos(a);
        // Keep the survey side in the hash. Mirrored lots should not select
        // identical masonry, blind patterns and canopies. Preserve heights.
        const seed=(Math.imul(n+index*37+Math.round(ring[0])*13,0x45d9f3b)>>>0)%103;
        const {edge,winding,area}=streetEdge(ring);
        // Keep recorded heights. For missing tags, avoid a tower on a shed lot.
        const dense=id==='islamabad'||id==='karachi';
        const hSeed=(n*13+Math.abs(ring[0])*19)%103;
        const estimate=area<85 ? 1+hSeed%2 : dense ? Math.min(6,Math.floor(area/135)+1)+hSeed%4 : 2+hSeed%3;
        const floors=height?Math.max(1,Math.round(height/3.25)):estimate;
        const h=height||floors*3.25;
        let y=(bases.get(index)??route.elevation[n])+h;
        // Keep actual building shape. Corporate tall blocks retain their
        // modern glazing atlas, period residential/market bays use photos.
        const modern=(id==='islamabad'&&(zone==='bluearea'||floors>5))||
          (id==='karachi'&&floors>7)||(id==='lahore'&&zone==='gulberg'&&floors>4);
        const usePhoto=!!photoFacade&&!modern&&floors<=7;
        const {p,uv,col}=usePhoto?photoBatch:batch;
        const color=new T.Color(wallPalettes[id][seed%6]);
        const vertexColor=usePhoto?color.clone().lerp(new T.Color(0xffffff),.72):color;
        const phase=(seed%4)*.25, level=((seed>>2)%8)*.125;
        const coords=[];
        for (let i=0;i<ring.length;i+=2) {
          const x=ring[i], z=ring[i+1];
          coords.push(new T.Vector2(-route.east[n]+c*x-s*z,route.north[n]+s*x+c*z));
        }
        // Generated plots already have terrain-approved bases. Surveyed rows
        // get a surveyed terrain support test, including every roof interior.
        let foundation=null;
        if(surface&&index<originalRows.length+(pilot?rc.buildings.length:0)){
          if(!grounded.has(index))grounded.set(index,foundationPlan(surface,coords,h));
          foundation=grounded.get(index);
          if(!foundation.ok)continue;
          y=foundation.base+h;
        }
        function vertex(v,dy,u,t,shade) {
          p.push(v.x,y+dy,v.y); uv.push(u+phase,t+level);
          col.push(vertexColor.r*shade,vertexColor.g*shade,vertexColor.b*shade);
        }
        for(let i=0;i<coords.length;i++) {
          const v=coords[i], w=coords[(i+1)%coords.length];
          const len=v.distanceTo(w);
          if (len<.3) continue;
          const u=Math.max(.25,Math.round(len/3.2)*.25);
          const brick=id==='lahore'||id==='peshawar';
          // Stable per-frontage limewash age and shaded plinths on
          // mapped buildings. Both triangles share the same exposure.
          const weather=.87+.13*((seed*31+i*17)%23)/22;
          const tint=(((seed+i)&1) ? 1 : brick ? .81 : .87)*weather;
          const foot=foundation?.69*weather:.38;
          const base=foundation?-h:-h-6, v0=base*floors/(h*8);
          const edgePhase=(i*3%4)*.25;
          vertex(v,0,edgePhase,0,tint); vertex(w,0,u+edgePhase,0,tint); vertex(v,base,edgePhase,v0,foot);
          vertex(w,0,u+edgePhase,0,tint); vertex(w,base,u+edgePhase,v0,foot); vertex(v,base,edgePhase,v0,foot);
          if(foundation && foundation.edges[i]<foundation.base-.065){
            // A weathered masonry retaining skirt uses the existing roof
            // material, never a vertically stretched window atlas. Extend
            // slightly into the sampled edge ground to preclude floating.
            const bottom=Math.min(foundation.base,foundation.edges[i]-.22),top=foundation.base;
            const stone=finishes[4];
            roofP.push(v.x,top,v.y,w.x,top,w.y,v.x,bottom,v.y,w.x,top,w.y,w.x,bottom,w.y,v.x,bottom,v.y);
            for(const shade of [.76,.76,.56,.76,.56,.56])roofC.push(stone.r*shade,stone.g*shade,stone.b*shade);
          }
          if(i===edge && Math.abs(ring[2*i]+ring[(2*i+2)%ring.length])<158 && floors>1)
            sunbreaks(batch,v,w,winding,y,h,floors,color,finishes[2],finishes[3],seed,id,
              !!pilot && index>=originalRows.length && h<=12);
        }
        const roof=index<originalRows.length?roofs?.[index]:null;
        if (roof?.[1]?.length) {
          // The Blosm/PyMeshLab export is in local road metres. Put it at the
          // same eave height as its wall extrusion and preserve face finishes.
          const [vertices,indices,classes]=roof;
          const shade=.74+seed*.0024;
          for (let j=0;j<indices.length;j++) {
            const k=indices[j]*3, x=vertices[k], z=vertices[k+2];
            roofP.push(-route.east[n]+c*x-s*z,y+vertices[k+1],route.north[n]+s*x+c*z);
            const finish=finishes[classes?.[Math.floor(j/3)]] || finishes[0];
            roofC.push(finish.r*shade,finish.g*shade,finish.b*shade);
          }
        } else {
          if(bases.has(index))roofline(batch,coords,y,finishes,seed,id==='murree');
          // Cap supplemental footprints where no exported roof is available.
          const finish=finishes[seed%2 ? 0 : 4];
          for (const face of T.ShapeUtils.triangulateShape(coords,[])) {
            for (const i of face) {
              roofP.push(coords[i].x,y,coords[i].y);
              roofC.push(finish.r*.85,finish.g*.85,finish.b*.85);
            }
          }
        }
      }
      const meshes=[];
      chunks.set(chunk,meshes);
      const {p,uv,col,roofP,roofC,detailP,detailC}=batch;
      const trees=woods.get(chunk);
      if(trees?.length){
        const grove=new T.Mesh(groveGeometry(T,trees,id==='murree',id),leaves);
        grove.name='Hillside canopy';
        grove.visible=false;
        scene.add(grove);
        meshes.push({n:chunk*40+20,mesh:grove});
      }
      if(!p.length&&!photoBatch.p.length)return;
      function walls(data,material,name){
        if(!data.p.length)return;
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
        geo.setAttribute('color',new T.Float32BufferAttribute(data.col,3));
        geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.receiveShadow=true;mesh.visible=false;
        scene.add(mesh);meshes.push({n:chunk*40+20,mesh});
      }
      walls(batch,mat,'Mapped façades');
      if(photoFacade)walls(photoBatch,photoFacade,'Regional photographic façades');
      if (roofP.length || detailP.length) {
        const roofs=new T.BufferGeometry();
        const allRoof=roofP.concat(detailP);
        roofs.setAttribute('position',new T.Float32BufferAttribute(allRoof,3));
        roofs.setAttribute('uv',new T.Float32BufferAttribute(roofUV(allRoof),2));
        roofs.setAttribute('color',new T.Float32BufferAttribute(roofC.concat(detailC),3));
        roofs.computeVertexNormals();
        const tiles=new T.Mesh(roofs,roofMat);
        tiles.name='Blosm roof batch';
        tiles.visible=false;
        scene.add(tiles);
        meshes.push({n:chunk*40+20,mesh:tiles,roofCount:roofP.length/3});
      }
    }
    return {route,mat,roofMat,leaves,extra,byChunk,chunks,materialize,surface,artVersion,rc1Added:pilot?rc.buildings.length:0,far:rc2?farCity(T,scene,route,surface,low,rows.slice(originalRows.length+rc.buildings.length),woods):null};
  }
  function update(scene,track,path,base,behind,low) {
    const surface=root.GTTerrain?.surface?.(scene);
    let pool=pools.get(scene);
    if(pool && (pool.route!==track.route || pool.surface!==surface || pool.extra!==root.GTInfill?.[track.stage.id]||pool.artVersion!==(root.GTBenchmark?.version?.(track.stage.id)||0))) {
      for (const group of pool.chunks.values()) for (const {mesh} of group) {scene.remove(mesh); mesh.geometry.dispose();}
      pool.far?.dispose();
      pool.leaves?.map.dispose();pool.leaves?.dispose();
      pool.mat.map.dispose(); pool.mat.emissiveMap.dispose(); pool.mat.roughnessMap.dispose();
      pool.mat.dispose();pool.roofMat.map?.dispose();pool.roofMat.dispose();pools.delete(scene);pool=null;
    }
    if (!track.route) return;
    if (!pool) {pool=build(scene,track,root.THREE,surface,low); pools.set(scene,pool);}
    const night=root.NFSThreeRace?.getTimeOfDay?.()?.nightFactor || 0;
    pool.mat.emissiveIntensity=.035+1.65*night;root.GTBenchmark?.setNight(night);
    const route=track.route, yaw=route.heading[base]+path.yaws[behind];
    const c=Math.cos(yaw), s=Math.sin(yaw);
    const x=path.xs[behind]+c*route.east[base]-s*route.north[base];
    const z=path.zs[behind]-s*route.east[base]-c*route.north[base];
    pool.far?.update(base,x,path.ys[behind]-route.elevation[base],z,yaw);
    // Prefetch a chunk beyond both ends, including the last partial chunk.
    const ahead=low?86:160;
    for (const chunk of pool.byChunk.keys()) {
      const k=(chunk*40+20-base+route.N+96)%route.N-96;
      if(k<ahead+44 && !pool.chunks.has(chunk))pool.materialize(chunk);
    }
    for(const [chunk,group] of pool.chunks) {
      const rel=(chunk*40+20-base+route.N+130)%route.N-130;
      if(rel>ahead+86) {
        for(const {mesh} of group){scene.remove(mesh);mesh.geometry.dispose();}
        pool.chunks.delete(chunk);
        continue;
      }
      for(const {mesh,n,roofCount} of group) {
        const k=(n-base+route.N+48)%route.N-48;
        mesh.visible=k<ahead;
        if (!mesh.visible) continue;
        if(roofCount!==undefined) mesh.geometry.setDrawRange(0,low || k>68 ? roofCount:Infinity);
        mesh.rotation.y=yaw;
        mesh.position.set(x,path.ys[behind]-route.elevation[base],z);
      }
    }
  }
  root.GTCityBlocks={update,load,roadClear,foundationPlan};
})(window);
