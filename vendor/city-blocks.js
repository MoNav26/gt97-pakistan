// Second row of buildings. Batch the actual footprint edges by road distance
// to avoid both a draw per building and showing overlapping return legs.
(function(root) {
  'use strict';
  const pools=new WeakMap(), pending=new Map();
  // A script also works when the game is opened directly from disk.
  function load(id) {
    if (root.GTInfill?.[id] || !Object.hasOwn(wallPalettes,id)) return Promise.resolve();
    if (pending.has(id)) return pending.get(id);
    const request=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='./vendor/infill/'+id+'.js?v=73';
      script.onload=script.onerror=()=>{script.remove();pending.delete(id);resolve();};
      document.head.appendChild(script);
    });
    pending.set(id,request);
    return request;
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
  function sunbreaks(batch,v,w,winding,y,h,floors,wall,trim,rail,seed,id) {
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
  function build(scene,track,T) {
    const route=track.route, id=track.stage.id, chunks=new Map();
    const mat=facade(T,id);
    const mod=root.NFSTracks[id];
    const roofs=root.GTBlockModels?.[id];
    const roofMat=new T.MeshStandardMaterial({map:roofSurface(T),vertexColors:true,roughness:.88,side:T.DoubleSide});
    const finishes=[0xaaa295,id==='murree'?0x874c39:0x6b777d,0xdfd0b7,0x38454a,0x908679].map(hex=>new T.Color(hex));
    // Append only, preserving positional references into the Blosm roof export.
    const extra=root.GTInfill?.[id];
    const rows=extra && extra.N===route.N && extra.start===route.start
      ? route.buildings.concat(extra.buildings) : route.buildings;
    // Index cheaply once. Allocate geometry only for the moving window.
    const byChunk=new Map();
    const retired=new Set(rows===route.buildings ? [] : extra.period?.omit);
    for (const [index,row] of rows.entries()) {
      if (retired.has(index)) continue;
      const chunk=Math.floor(row[0]/40);
      if (!byChunk.has(chunk)) byChunk.set(chunk,[]);
      byChunk.get(chunk).push(index);
    }
    function materialize(chunk) {
      const batch={p:[],uv:[],col:[],roofP:[],roofC:[],detailP:[],detailC:[]};
      for (const index of byChunk.get(chunk)) {
        const [n,height,...ring]=rows[index];
        const zone=mod.zones.find(z=>n/route.N>=z.startFrac && n/route.N<z.endFrac)?.id;
        if (ring[0]>0 && ['clifton','dodarya','hanna-lake'].includes(zone)) continue;
        if (Math.abs(route.turn[n])>.027 || (route.gap[n] & (ring[0]>0 ? 1 : 2))) continue;
        const {p,uv,col,roofP,roofC}=batch;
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
        const h=height||floors*3.25, y=route.elevation[n]+h;
        const color=new T.Color(wallPalettes[id][seed%6]);
        const phase=(seed%4)*.25, level=((seed>>2)%8)*.125;
        const coords=[];
        for (let i=0;i<ring.length;i+=2) {
          const x=ring[i], z=ring[i+1];
          coords.push(new T.Vector2(-route.east[n]+c*x-s*z,route.north[n]+s*x+c*z));
        }
        function vertex(v,dy,u,t,shade) {
          p.push(v.x,y+dy,v.y); uv.push(u+phase,t+level);
          col.push(color.r*shade,color.g*shade,color.b*shade);
        }
        for(let i=0;i<coords.length;i++) {
          const v=coords[i], w=coords[(i+1)%coords.length];
          const len=v.distanceTo(w);
          if (len<.3) continue;
          const u=Math.max(.25,Math.round(len/3.2)*.25);
          const brick=id==='lahore'||id==='peshawar';
          const tint=((seed+i)&1) ? 1 : brick ? .81 : .87;
          const base=-h-6, v0=base*floors/(h*8);
          const edgePhase=(i*3%4)*.25;
          vertex(v,0,edgePhase,0,tint); vertex(w,0,u+edgePhase,0,tint); vertex(v,base,edgePhase,v0,.38);
          vertex(w,0,u+edgePhase,0,tint); vertex(w,base,u+edgePhase,v0,.38); vertex(v,base,edgePhase,v0,.38);
          if(i===edge && Math.abs(ring[2*i]+ring[(2*i+2)%ring.length])<158 && floors>1)
            sunbreaks(batch,v,w,winding,y,h,floors,color,finishes[2],finishes[3],seed,id);
        }
        const roof=roofs?.[index];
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
          // Untextured concrete roof caps for the extra Overture outlines.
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
      if (!p.length) return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);
      mesh.name='Mapped façades';
      mesh.receiveShadow=true;
      mesh.visible=false;
      scene.add(mesh);
      meshes.push({n:chunk*40+20,mesh});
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
    return {route,mat,roofMat,extra,byChunk,chunks,materialize};
  }
  function update(scene,track,path,base,behind,low) {
    let pool=pools.get(scene);
    if(pool && (pool.route!==track.route || pool.extra!==root.GTInfill?.[track.stage.id])) {
      for (const group of pool.chunks.values()) for (const {mesh} of group) {scene.remove(mesh); mesh.geometry.dispose();}
      pool.mat.map.dispose(); pool.mat.emissiveMap.dispose(); pool.mat.roughnessMap.dispose();
      pool.mat.dispose();pool.roofMat.map?.dispose();pool.roofMat.dispose();pools.delete(scene);pool=null;
    }
    if (!track.route) return;
    if (!pool) {pool=build(scene,track,root.THREE); pools.set(scene,pool);}
    const night=root.NFSThreeRace?.getTimeOfDay?.()?.nightFactor || 0;
    pool.mat.emissiveIntensity=.035+1.65*night;
    const route=track.route, yaw=route.heading[base]+path.yaws[behind];
    const c=Math.cos(yaw), s=Math.sin(yaw);
    const x=path.xs[behind]+c*route.east[base]-s*route.north[base];
    const z=path.zs[behind]-s*route.east[base]-c*route.north[base];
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
  root.GTCityBlocks={update,load};
})(window);
