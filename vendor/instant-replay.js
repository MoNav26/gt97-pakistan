// A short in-memory pose recorder. Never simulate the race a second time.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const panel = byId('gtReplay'), slider=byId('replayTime'), scrub=byId('replayDrag');
  const props=['z','x','speed','steer','bodyYaw','squat','lean','bounce','drift','braking',
    'nitroActive','skid','water','respawnGhost','wreckTimer','finished','eliminated','lap'];
  const flags=new Set(['braking','nitroActive','finished','eliminated']);
  const span=7, hz=24, rows=span*hz+2;
  let tape, session;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function vehicles(r){return [r.player,...r.rivals,...r.track.traffic];}
  function record(r,brake,force=false){
    if (!r || r.mode==='multiplayer' || r.loading || r.state!=='racing')return;
    if(tape?.source!==r || tape.cars.length!==1+r.rivals.length+r.track.traffic.length){
      const cars=vehicles(r), field=r.rivals.length+1;
      const stride=field*props.length+r.track.traffic.length*3;
      tape={source:r,cars,field,stride,values:new Float32Array(rows*stride),times:new Float64Array(rows),
        next:0,size:0,tick:-1};
    }
    const tick=Math.floor(r.time*hz);
    if(!force && tape.tick===tick)return;
    const row=tape.next;
    let at=row*tape.stride;
    tape.tick=tick;tape.times[row]=r.time;
    for(let i=0;i<tape.cars.length;i++){
      const car=tape.cars[i];
      for(let k=0;k<(i<tape.field?props.length:3);k++){
        const key=props[k];
        tape.values[at++]=i===0 && key==='braking' ? Number(!!brake) : Number(car[key])||0;
      }
    }
    tape.next=(row+1)%rows;
    tape.size=Math.min(rows,tape.size+1);
  }
  function frameAt(c){
    const t=c.tape;
    let b=t.next, a;
    do {
      b=(b+rows-1)%rows;
      a=(b+rows-1)%rows;
    }while(b!==c.first && t.times[a]>c.time);
    if(b===c.first)a=b;
    const u=a===b?0:clamp((c.time-t.times[a])/Math.max(.00001,t.times[b]-t.times[a]),0,1);
    const wrap=c.copy.track.length;
    let ia=a*t.stride,ib=b*t.stride;
    for(let i=0;i<c.cars.length;i++){
      const car=c.cars[i];
      for(let k=0;k<(i<t.field?props.length:3);k++){
        const key=props[k], x=t.values[ia++],y=t.values[ib++];
        if(flags.has(key))car[key]=!!(u<.5?x:y);
        else if(k===0){
          const d=(y-x+1.5*wrap)%wrap-.5*wrap;
          car.z=(x+d*u+wrap)%wrap;
        }else car[key]=x+(y-x)*u;
      }
    }
    c.copy.time=c.time;
  }
  function open(r,brake){
    if(!r || r.loading || r.mode==='multiplayer' || session)return;
    if(tape?.source!==r)record(r,brake,true);
    const t=tape?.source===r?tape:null;
    const first=t?(t.next+rows-t.size)%rows:0;
    const end=r.time;
    const start=t?Math.max(t.times[first],end-span):end;
    const copy={...r,player:{...r.player},rivals:r.rivals.map(v=>({...v})),
      track:{...r.track,traffic:r.track.traffic.map(v=>({...v}))},replaySource:r,
      roll:0,shake:0,sparks:[],cameraShot:{yaw:-.58,lift:1.22,radius:6.9,fov:49}};
    const playable=end-start>.25;
    session={tape:t,first,start,end,copy,cars:vehicles(copy),time:playable?start:end,playing:playable,
      dirty:true,last:performance.now(),rate:.5,shot:0,request:0};
    byId('replayPlay').disabled=slider.disabled=byId('replayRate').disabled=!playable;
    byId('replayVenue').textContent=r.stage.city+'  /  '+r.player.car.name;
    byId('replayRate').textContent='½×';
    byId('replayAngle').textContent='Rear ¾';
    panel.hidden=false;
    document.body.classList.add('replaying');
    byId('pause').inert=true;
    byId('replayExit').focus({preventScroll:true});
    draw(performance.now());
  }
  function close(){
    const c=session;
    if(!c)return;
    cancelAnimationFrame(c.request);
    session=null;
    panel.hidden=true;
    document.body.classList.remove('replaying');
    byId('pause').inert=false;
    byId('pauseReplay').focus({preventScroll:true});
    window.NFSThreeRace.endShot();
  }
  function draw(now){
    const c=session;
    if(!c)return;
    const elapsed=clamp((now-c.last)*.001,0,.1);
    c.last=now;
    if(c.playing){
      c.time=Math.min(c.end,c.time+elapsed*c.rate);
      if(c.time===c.end)c.playing=false;
      c.dirty=true;
    }
    if(c.dirty){
      c.dirty=false;
      if(c.tape)frameAt(c);
      const race=c.copy;
      slider.value=c.end>c.start ? 1000*(c.time-c.start)/(c.end-c.start) : 1000;
      byId('replayPlay').textContent=c.playing?'Hold':'Play';
      byId('replayClock').textContent='−'+(c.end-c.time).toFixed(2)+' s   /   '+Math.round(race.player.speed)+' km/h';
      try {
        if(!window.NFSThreeRace.render(race,'chase',race.player.braking||race.player.speed<5,c.time*1000,
            race.track.length/race.track.N,0,true))throw Error('Graphics unavailable');
      } catch(e) {
        console.error('Replay interrupted',e);
        close();return;
      }
      if(c.save){
        c.save=false;
        const name='GT97-'+race.stage.id+'-'+Math.round(c.time*1000)+'.jpg';
        byId('threeRaceCanvas').toBlob(blob=>{
          if(!blob)return;
          const link=document.createElement('a');
          link.href=URL.createObjectURL(blob);link.download=name;link.click();
          setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        },'image/jpeg',.97);
      }
    }
    c.request=requestAnimationFrame(draw);
  }
  byId('replayExit').onclick=close;
  byId('replayPlay').onclick=()=>{
    if(session.time>=session.end)session.time=session.start;
    session.playing=!session.playing;session.dirty=true;
  };
  byId('replayRate').onclick=e=>{
    session.rate=session.rate===1 ? .25:session.rate*2;
    e.currentTarget.textContent=({.25:'¼×',.5:'½×',1:'1×'})[session.rate];
  };
  byId('replaySave').onclick=()=>{session.save=session.dirty=true;session.playing=false;};
  byId('replayAngle').onclick=e=>{
    const shots=[['Rear ¾',-.58,1.22,6.9,49],['Kerb',.83,.46,7.6,44],['Crane',-.26,6.6,7.2,46],['Chase',0,1.88,7.4,52]];
    session.shot=(session.shot+1)%shots.length;
    const [name,yaw,lift,radius,fov]=shots[session.shot];
    session.copy.cameraShot={yaw,lift,radius,fov};
    e.currentTarget.textContent=name;
    session.dirty=true;
  };
  slider.oninput=()=>{
    session.time=session.start+(session.end-session.start)*Number(slider.value)/1000;
    session.playing=false;session.dirty=true;
  };
  let drag;
  scrub.onpointerdown=e=>{scrub.setPointerCapture(e.pointerId); drag={x:e.clientX,y:e.clientY,...session.copy.cameraShot};};
  scrub.onlostpointercapture=()=>{drag=null;};
  scrub.onpointermove=e=>{
    if(!drag||!session||!scrub.hasPointerCapture(e.pointerId))return;
    const a=session.copy.cameraShot;
    a.yaw=clamp(drag.yaw+(e.clientX-drag.x)*3/innerWidth,-1.36,1.36);
    a.lift=clamp(drag.lift+(e.clientY-drag.y)*8/innerHeight,.36,7);
    byId('replayAngle').textContent='Orbit';
    session.dirty=true;
  };
  function zoom(d){
    const s=session.copy.cameraShot;s.fov=clamp(s.fov+d,32,70);session.dirty=true;
  }
  byId('replayIn').onclick=()=>zoom(-4);
  byId('replayOut').onclick=()=>zoom(4);
  scrub.onwheel=e=>{e.preventDefault();zoom(Math.sign(e.deltaY)*3);};
  addEventListener('resize',()=>{if(session)session.dirty=true;});
  addEventListener('keydown',e=>{
    if(!session)return;
    e.stopImmediatePropagation();
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.code==='Space' && e.target.tagName!=='BUTTON'){e.preventDefault();byId('replayPlay').click();}
  },true);
  window.GTReplay={record,open,close,get active(){return !!session;},release(){close();tape=null;}};
})();
