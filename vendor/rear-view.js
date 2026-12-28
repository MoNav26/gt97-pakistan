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
    const night=(root.NFSThreeRace?.getTimeOfDay?.()?.nightFactor||0)>.36;
    const hill=race.stage.id==='murree', dry=race.stage.id==='quetta';
    const sky=ctx.createLinearGradient(0,0,0,48);
    sky.addColorStop(0,night?'#182135':'#7eaac7');
    sky.addColorStop(1,night?'#a37876':'#f7e7cd');
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,420,88);
    ctx.fillStyle=night?'#242835':dry?'#998168':'#647054';
    ctx.fillRect(0,horizon,420,88-horizon);
    const road=night?'#282634':'#50545b', pale=night?'#a39b8d':'#d8d2bf';
    const tint=night?'#1c2c2b':dry?'#787046':hill?'#284439':'#425d38';
    const shade=night?'#100f1a':dry?'#c9aa7b':hill?'#526a50':'#9b9584';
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
        band(-1.42,1.42,shade);
        band(-1,1,road);
        for(const s of [-1,1]){
          band(.957*s,.977*s,pale);
          if(n%4<2)band(.308*s,.325*s,pale);
          const px=x+s*w*1.29;
          if(px < -50 || px>470)continue;
          if((n+(s>0?3:0))%6===0 && !route.gap[n]){
            const h=4.1+(n%7)*.32;
            ctx.fillStyle=night?'#201e20':'#534e42';
            ctx.fillRect(px-k*.14,y-h*k,k*.28,h*k);
            ctx.fillStyle=tint;
            ctx.beginPath();ctx.ellipse(px,y-h*k,1.82*k,(hill?3.8:1.95)*k,0,0,Math.PI*2);ctx.fill();
            ctx.fillStyle=night?'#24372e':dry?'#8a834f':hill?'#345343':'#5f7849';
            ctx.beginPath();ctx.ellipse(px+s*.79*k,y-(h+.6)*k,1.25*k,(hill?2.6:1.58)*k,0,0,Math.PI*2);ctx.fill();
          } else if(n%14===0){
            ctx.fillStyle=night?'#4d4745':'#605953';
            ctx.fillRect(px,y-5.7*k,Math.max(.7,k*.11),5.7*k);
            ctx.fillStyle=night?'#ffdf9f':'#958878';
            ctx.fillRect(px-(s===1?1.3*k:0),y-5.7*k,1.3*k,Math.max(1,k*.18));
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
          if(night) {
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
