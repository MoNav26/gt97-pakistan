// A 112 m rear sightline sampled from the same circuit as the chase camera.
// Use the game's cached car models at a fixed front angle. No second WebGL
// scene, shadow map, particle pass or reflection target.
(function(root) {
  'use strict';
  const length=48, half=7.6, focal=236, cx=210, horizon=23;
  const path={};
  for(const key of ['xs','ys','zs','yaws','pitches'])path[key]=new Float32Array(length+1);
  const behind=[];
  let owner, last=-1;
  function draw(canvas,race,segLen,tier) {
    const {track,player}=race, route=track.route;
    if(!canvas || !route || !root.GTRouteGeometry)return;
    const t=race.time;
    if(owner===player && t>=last && t-last<(tier==='low'?1/12:1/24))return;
    owner=player;last=t;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const u=player.z/segLen, base=Math.floor(u)%route.N;
    root.GTRouteGeometry.sample(route,base,u%1,path,length);
    const {xs,ys,zs,yaws,pitches}=path;
    const slope=pitches[length], eye=player.x*half*.9;
    const id=race.stage.id, hill=id==='murree', dry=id==='quetta', coast=id==='karachi';
    const wet=Math.max(0,Math.min(1,race.fx?.rain||0));
    const dusk=root.NFSThreeRace?.getTimeOfDay?.()?.nightFactor || 0;
    const night=dusk>.45, lamps=dusk>.18 || wet>.3, low=tier==='low';
    const zones=root.NFSTracks?.[id]?.zones;
    const plan=track.segments && zones ? root.Districts?.layout(track,id) : null;
    const sky=ctx.createLinearGradient(0,0,0,38);
    sky.addColorStop(0,night?'#202942':wet>.45?'#8395a2':coast?'#7085a5':'#83afd0');
    sky.addColorStop(.72,night?'#955849':wet>.45?'#b2bec5':coast?'#e69465':'#f7e5c9');
    ctx.fillStyle=sky;ctx.fillRect(0,0,420,88);
    const pale=night?'#aca090':'#e3dfd1';
    const road=wet>.35?(night?'#222633':'#424c59'):(night?'#2c2a34':'#53565b');
    // Echo the sky and wet wheel paths on the actual projected ribbon.
    let sheen;
    if(wet>.2){
      sheen=ctx.createLinearGradient(0,horizon,0,88);
      sheen.addColorStop(0,night?'#48475b':'#8795a3');
      sheen.addColorStop(.55,night?'#303748':'#566373');
      sheen.addColorStop(1,road);
    }
    const shade=night?'#252335':dry?'#c3aa84':hill?'#626b50':'#a59788';
    const water=night?'#373a54':coast?'#686380':'#607c8a';
    const wall=night?'#43313a':id==='lahore'?'#944f3b':id==='peshawar'?'#896748':id==='islamabad'?'#acb4b3':'#b4a091';
    const tint=night?'#152627':dry?'#69733f':hill?'#204236':'#425d38';
    // The ridge stays on its geographic bearing as the car rounds bends.
    if(hill || dry || id==='islamabad'){
      ctx.fillStyle=night?'#34303f':dry?'#bfa17f':'#798d89';
      ctx.beginPath();ctx.moveTo(0,38);
      const bearing=route.heading[base]+route.turn[base]*(u%1);
      for(let px=0;px<=432;px+=12){
        const a=bearing+Math.atan((px-cx)/focal);
        ctx.lineTo(px,13+Math.sin(a*13)*4+Math.cos(a*27)*2+Math.sin(a*5)*4);
      }
      ctx.lineTo(432,38);ctx.fill();
    }
    ctx.fillStyle=night?'#252733':dry?'#a48a67':'#60684c';
    ctx.fillRect(0,horizon,420,88-horizon);
    function quad(x0,y0,x1,y1,x2,y2,x3,y3,color) {
      ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x3,y3);
      ctx.closePath();ctx.fill();
    }
    // The screen's right edge is the driver's right. Stop where a hairpin
    // doubles back so a parallel stretch cannot appear in front of a follower.
    let first=length-1;
    while(first>0 && zs[first-1]<zs[first] && Math.abs(yaws[first-1])<1.35)first--;
    behind.length=0;
    function queue(v) {
      if(v.ghost || v.eliminated || v.respawnGhost>0 || v.finished)return;
      let gap=(player.z-v.z+track.length)%track.length/segLen;
      const f=length+u%1-gap;
      if(gap*route.step<1.6 || f<first || f>=length)return;
      behind.push({v,f});
    }
    for(const v of race.rivals)queue(v);
    for(const v of track.traffic)queue(v);
    behind.sort((a,b)=>a.f-b.f);
    let car=0, x0=0,y0=0,w0=0;
    for(let i=first;i<=length;i++) {
      const n=(base+i-length+route.N)%route.N;
      const depth=Math.max(1.4,-zs[i]), k=focal/depth;
      const x=cx-(xs[i]+eye)*k, y=horizon+(1.34-ys[i]-slope*zs[i])*k;
      const w=half*k*Math.max(.45,Math.cos(yaws[i]));
      if(i>first) {
        const band=(a,b,color)=>quad(x0+a*w0,y0-.5,x0+b*w0,y0-.5,x+b*w,y+.5,x+a*w,y+.5,color);
        const zone=zones?.find(z=>n>=z.startFrac*route.N && n<z.endFrac*route.N)?.id;
        const coastSide=route.layout!=='authentic' && ['clifton','dodarya','hanna-lake'].includes(zone);
        const rural=(hill&&zone!=='mall-road')||(dry&&zone!=='jinnah-road')||
          zone==='margalla'||zone==='shakarparian'||zone==='iqbal_park';
        if(coastSide)band(-14,-1.31,water);
        band(-1.52,1.52,shade);
        band(-1,1,sheen||road);
        if(sheen && !low && depth<38){
          for(const lane of [-.64,0,.64]){
            band(lane-.14,lane-.065,'rgba(14,22,32,.18)');
            band(lane+.065,lane+.14,'rgba(14,22,32,.18)');
          }
        }
        if(n===0){
          for(let j=0;j<16;j++)band(j/8-1,(j+1)/8-1,j%2?'#27282b':pale);
        }
        const gap=route.gap[n];
        const market=id==='lahore'||id==='peshawar';
        for(const s of [-1,1]){
          band(.957*s,.977*s,pale);
          if(n%4<2)band(.308*s,.325*s,pale);
          if(gap & (s<0?1:2)) {
            band(.98*s,3.2*s,road);
            continue;
          }
          const quay=s<0&&coastSide, verge=rural||quay;
          const px=x+s*w*1.22;
          if(px < -90 || px>510)continue;
          if(verge){
            const rail=x+s*w*1.13, old=x0+s*w0*1.13;
            quad(old,y0-.69*w0/half,old,y0-.87*w0/half,rail,y-k*.87,rail,y-k*.69,night?'#4d515a':'#989b98');
            if(!(n%2)){
              ctx.fillStyle='#342e2e';ctx.fillRect(rail,y-k*.8,Math.max(1,.13*k),.84*k);
            }
          } else if(n%5===0 && (s<0?route.left[n]:route.right[n])>18) {
            const plot=plan?.sites[2*n+(s<0?1:0)];
            const xx=x+s*w*1.75;
            const sideWidth=k*(7+n%6), h=k*(7+3*((n+(s<0?1:3))%4));
            const left=xx-(s<0?sideWidth:0);
            if(!plot || plot==='gate') {
              ctx.fillStyle=wall;ctx.fillRect(left,y-h,sideWidth,h);
              ctx.fillStyle=night?'#261c28':'#5d5450';ctx.fillRect(left,y-2.7*k,sideWidth,2.7*k);
              ctx.fillStyle=n%2?(market?'#904137':'#315250'):'#624e3a';
              ctx.fillRect(left-k*.25,y-2.94*k,sideWidth+.5*k,.44*k);
              if(!low)for(let a=1;a<=3;a++){
                ctx.fillStyle=lamps&&(n+a)%3===1?'#ffca87':'#35383f';
                ctx.fillRect(left+sideWidth*(a*.26-.075),y-5.2*k,sideWidth*.14,1.7*k);
              }
            }
          }
          const spacing=coast?10:hill?5:9;
          if((n+(s<0?3:0))%spacing===2 && n%14 && n%48!==18) {
            const h=(coast?5:4)+(n%7)*.43;
            ctx.fillStyle=night?'#221e21':'#594439';
            ctx.fillRect(px-k*.13,y-h*k,.26*k,h*k);
            ctx.fillStyle=tint;
            // A single asymmetric silhouette per tree. The branch pattern
            // stays locked to the same side and route sample as we recede.
            const phase=(n*13+s*17)&31;
            if(hill) {
              const top=y-(h+3+phase*.08)*k;
              const tall=y-top;
              if(!night)ctx.fillStyle=depth>75?'#4a625b':depth>52?'#374f48':phase&2?'#233f37':'#203831';
              ctx.beginPath();
              ctx.moveTo(px,top);
              const steps=low?6:10;
              for(let d=-1;d<=1;d+=2){
                for(let q=0;q<steps;q++) {
                  const j=d<0?q:steps-q-1;
                  const f=(j+1)/steps, yy=top+tall*(.04+f*.77);
                  const width=d*tall*(.055+f*.22)*(.72+(((phase+7*j)*d)&7)*.047);
                  if(d<0)ctx.lineTo(px+width*.38,yy-tall*.09);
                  ctx.lineTo(px+width,yy);
                  if(d>0)ctx.lineTo(px+width*.38,yy-tall*.09);
                }
              }
              ctx.fill();
            } else if(coast) {
              ctx.beginPath();
              for(let j=-3;j<=3;j++) {
                const tipX=px+j*k*1.15,tipY=y-(h+1.42-Math.abs(j)*.94)*k;
                ctx.moveTo(px,y-h*k);
                ctx.quadraticCurveTo(px+j*.92*k,y-(h+2.85)*k,tipX,tipY);
                ctx.quadraticCurveTo(px+j*.90*k,y-(h+1.71)*k,px,y-h*k);
              }
              ctx.fill();
            } else {
              ctx.beginPath();
              for(let j=-1;j<=1;j++){
                const rx=px+j*k*1.18,ry=y-(h+(j===0?.9:0)+((phase+j)&3)*.24)*k;
                ctx.moveTo(rx+1.56*k,ry);
                ctx.ellipse(rx,ry,1.56*k,1.72*k,0,0,Math.PI*2);
              }
              ctx.fill();
            }
          } else if(n && n%14===0 && s===(n%28?-1:1)){
            ctx.fillStyle='#4d4745';ctx.fillRect(px,y-5.7*k,Math.max(.7,k*.1),5.7*k);
            ctx.fillStyle=lamps?'#ffe0a7':'#958878';
            ctx.fillRect(px-(s===1?1.6*k:0),y-5.7*k,1.6*k,Math.max(1,k*.18));
            if(wet>.2){
              band(.58*s,.89*s,'rgba(255,213,134,.12)');
              band(.69*s,.76*s,'rgba(255,227,166,.30)');
            }
          }
        }
        while(car<behind.length && behind[car].f<=i) {
          const {v,f}=behind[car++], j=i-1, mix=f-j;
          const local=arr=>arr[j]+(arr[i]-arr[j])*mix;
          const yaw=local(yaws), dx=v.x*half*(v.kind?1:.9);
          const z=local(zs)+Math.sin(yaw)*dx;
          if(z>=-1.5)continue;
          const scale=focal/(-z), px=cx+(dx*Math.cos(yaw)-local(xs)-eye)*scale;
          const py=horizon+(1.34-local(ys)-slope*z)*scale;
          const width=scale*(v.car?.dims?.[1] || (v.kind==='motorbike'?.8:v.kind==='rickshaw'?1.42:2.45));
          if(px+width<0 || px-width>420 || py<0 || py-width>88)continue;
          // The sprite sheet leaves room for a full side profile. Compensate
          // for its blank margins when showing an oncoming grille.
          const color=v.color||v.car?.colors?.[v.colorIdx];
          root.NFSArt.drawCarSprite(ctx,v.car||{id:'mirror-'+v.kind},color,px,py,width*(v.kind?1.65:2.55),
            {kind:v.kind||'car',yaw:Math.PI,shadow:.26});
          if(lamps) {
            if(wet>.24) {
              ctx.fillStyle='rgba(242,217,166,.25)';
              for(const side of [-1,1]) {
                const x=px+width*side*.32;
                quad(x-width*.09,py,x+width*.09,py,x+width*.035,py+width*.5,x-width*.035,py+width*.5,ctx.fillStyle);
              }
            }
            ctx.fillStyle='#fff4d7';
            for(const s of [-1,1])ctx.fillRect(px+width*(s*.34-.095),py-width*.32,
              Math.max(1,width*.19),Math.max(1,width*.075));
          }
        }
      }
      x0=x;y0=y;w0=w;
    }
    const glass=ctx.createLinearGradient(0,0,0,88);
    glass.addColorStop(0,'rgba(9,17,26,.32)');glass.addColorStop(.38,'rgba(190,218,231,.06)');
    glass.addColorStop(1,'rgba(6,15,24,.28)');
    ctx.fillStyle=glass;ctx.fillRect(0,0,420,88);
  }
  root.GTRearView={draw};
})(window);
