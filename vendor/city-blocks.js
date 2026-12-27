// Second row of buildings. Batch the actual footprint edges by road distance
// to avoid both a draw per building and showing overlapping return legs.
(function(root) {
  'use strict';
  const pools=new WeakMap();
  const wallPalettes = {
    karachi: [0xe6d9c5,0xdfc9a5,0xece8dc,0xb5cbca,0xd2bd99,0xc5d5d3],
    lahore: [0xca815a,0xb67457,0xdfc8af,0xd59d78,0xb56a54,0xdfbc97],
    islamabad: [0xd5dce0,0xe0dbcb,0xeeeae3,0xb2c5c8,0xe1d8c8,0xabc1cf],
    peshawar: [0xcc9466,0xe6b279,0xdbaf8c,0xa67953,0xc28b61,0xc09070],
    quetta: [0xceac89,0xc79f7e,0xbda086,0xd2b69e,0xb89073,0xaf845b],
    murree: [0xcebd98,0xe4dbc5,0xcbb799,0xeee7d7,0xddd0ba,0xc6b8a7]
  };
  function facade(T,id) {
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=512;
    const ctx=canvas.getContext('2d');
    const glassTower=id==='islamabad', balcony=id==='karachi';
    const brick=id==='lahore'||id==='peshawar';
    function rect(x,y,w,h,c) {ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
    for (let j=0;j<4;j++) {
      const y=j*128;
      const wall=ctx.createLinearGradient(0,y,0,y+128);
      wall.addColorStop(0,'#847e76');wall.addColorStop(.25,'#d7d3c6');wall.addColorStop(1,'#f2efdd');
      rect(0,y,512,128,wall);
      if(brick) {
        for(let row=0;row<32;row++) {
          rect(0,y+row*4,512,.7,'rgba(255,246,226,.43)');
          for(let x=(row%2)*5;x<512;x+=10)rect(x,y+row*4,.7,4,'rgba(58,27,21,.17)');
        }
      }
      for (let i=0;i<4;i++) {
        const x=i*128;
        const tile=i*7+j*3;
        const margin=glassTower?4:brick ? 27 : 17;
        const left=x+margin, w=128-margin*2;
        rect(left-4,y+17,w+8,81,'#514844');
        const glass=ctx.createLinearGradient(x,y+22,x,y+88);
        glass.addColorStop(0,'#506776');glass.addColorStop(.44,'#758794');glass.addColorStop(.46,'#34414d');glass.addColorStop(1,'#202b3a');
        rect(left,y+22,w,70,tile%5===1?'#f6cd84':glass);
        if(tile%3===1 || glassTower) {
          for(let k=0;k<3+tile%9;k++) rect(left,y+22+k*4,w,2.7,'rgba(236,230,210,.44)');
        } else {
          rect(left,y+22,w*.19,70,'rgba(245,235,213,.33)');
          rect(left+w*.82,y+22,w*.18,70,'rgba(245,235,213,.43)');
        }
        rect(x+62,y+20,4,74,'#383e42');
        rect(left,y+42,w,3,'#353637');
        rect(left-6,y+94,w+12,11,'#ada799');
        rect(left-6,y+94,w+12,4,'#f6f3e9');
        if (balcony || brick && j%2===1) {
          rect(x+5,y+72,118,4,'#48382d');
          for(let k=0;k<12;k++)rect(x+6+10*k,y+76,3,27,'#4a382d');
          rect(x+3,y+102,122,16,'#534a40');
          rect(x+3,y+102,122,9,'#ede8d9');
        } else if (!glassTower && (i+j*7)%3===0) {
          rect(x+70,y+79,35,24,'#34373d');
          rect(x+73,y+77,35,24,'#c0c0b8');
          for(let n=0;n<5;n++) rect(x+76,y+80+n*4,26,2,'#575c62');
        }
        if(glassTower) {
          rect(x,y,9,128,'#efe9e0');
          rect(x+9,y,6,128,'rgba(39,43,48,.51)');
          rect(x,y+109,128,8,'#515b5e');
        }
      }
    }
    const tex=new T.CanvasTexture(canvas);
    if ('colorSpace' in tex) tex.colorSpace=T.SRGBColorSpace;
    else tex.encoding=T.sRGBEncoding;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    return tex;
  }
  function build(scene,track,T) {
    const route=track.route, id=track.stage.id, chunks=new Map();
    const mat=new T.MeshLambertMaterial({map:facade(T,id),vertexColors:true,side:T.DoubleSide});
    const mod=root.NFSTracks[id];
    const roofs=root.GTBlockModels?.[id];
    const roofMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
    const finishes=[0xaaa295,id==='murree'?0x874c39:0x6b777d,0xdfd0b7,0x38454a,0x908679].map(hex=>new T.Color(hex));
    for (const [index,[n,height,...ring]] of route.buildings.entries()) {
      const zone=mod.zones.find(z=>n/route.N>=z.startFrac && n/route.N<z.endFrac)?.id;
      if (ring[0]>0 && ['clifton','dodarya','hanna-lake'].includes(zone)) continue;
      if (Math.abs(route.turn[n])>.027 || (route.gap[n] & (ring[0]>0 ? 1 : 2))) continue;
      const chunk=Math.floor(n/40);
      if (!chunks.has(chunk)) chunks.set(chunk,{p:[],uv:[],col:[],roofP:[],roofC:[]});
      const {p,uv,col,roofP,roofC}=chunks.get(chunk);
      const a=route.heading[n], s=Math.sin(a), c=Math.cos(a);
      const seed=(n*13+Math.abs(ring[0])*19)%103;
      const floors=height?Math.max(1,Math.round(height/3.25)):2+seed%(id==='islamabad'||id==='karachi'?7:3);
      const h=height||floors*3.25, y=route.elevation[n]+h;
      const color=new T.Color(wallPalettes[id][seed%6]);
      const phase=(seed%4)*.25, level=((seed>>2)%4)*.25;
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
        const base=-h-6, v0=-(floors+2)*.25;
        vertex(v,0,0,0,1); vertex(w,0,u,0,1); vertex(v,base,0,v0,.45);
        vertex(w,0,u,0,1); vertex(w,base,u,v0,.45); vertex(v,base,0,v0,.45);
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
      } else for (const face of T.ShapeUtils.triangulateShape(coords,[])) {
        for(const i of face) vertex(coords[i],0,0,0,.75);
      }
    }
    const meshes=[];
    for (const [chunk,{p,uv,col,roofP,roofC}] of chunks) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,mat);
      mesh.visible=false;
      scene.add(mesh);
      meshes.push({n:chunk*40+20,mesh});
      if (roofP.length) {
        const roofs=new T.BufferGeometry();
        roofs.setAttribute('position',new T.Float32BufferAttribute(roofP,3));
        roofs.setAttribute('color',new T.Float32BufferAttribute(roofC,3));
        roofs.computeVertexNormals();
        const tiles=new T.Mesh(roofs,roofMat);
        tiles.name='Blosm roof batch';
        tiles.visible=false;
        scene.add(tiles);
        meshes.push({n:chunk*40+20,mesh:tiles});
      }
    }
    return {route,mat,roofMat,meshes};
  }
  function update(scene,track,path,base,behind,low) {
    let pool=pools.get(scene);
    if(pool && pool.route!==track.route) {
      for (const {mesh} of pool.meshes) {scene.remove(mesh); mesh.geometry.dispose();}
      pool.mat.map.dispose(); pool.mat.dispose(); pool.roofMat.dispose(); pools.delete(scene); pool=null;
    }
    if (!track.route) return;
    if (!pool) {pool=build(scene,track,root.THREE); pools.set(scene,pool);}
    const route=track.route, yaw=route.heading[base]+path.yaws[behind];
    const c=Math.cos(yaw), s=Math.sin(yaw);
    const x=path.xs[behind]+c*route.east[base]-s*route.north[base];
    const z=path.zs[behind]-s*route.east[base]-c*route.north[base];
    for(const {mesh,n} of pool.meshes) {
      const k=(n-base+route.N+48)%route.N-48;
      mesh.visible=k<(low?86:160);
      if (!mesh.visible) continue;
      mesh.rotation.y=yaw;
      mesh.position.set(x,path.ys[behind]-route.elevation[base],z);
    }
  }
  root.GTCityBlocks={update};
})(window);
