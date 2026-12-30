"""Mobile input and overlap checks. Called by mobile-scroll.py with the same browser."""

def layout(p,mode):
    return p.evaluate("""mode=>{
 document.body.classList.toggle('touch-scheme-buttons',mode==='buttons')
 const selectors='.hud-top>*,#hudPause,#hudCam,.hud-gauge-wrap,.hud-map,#hudModePill,#hudAssist,#hudStyle,#hudDamage,#hudTurnCue,#hudLiveBadge,#hudNitroWrap,#zonePopup,#eventAlert,#countdown,#raceMsg,#raceMsg2,#raceHint,#tWheel,#touch button,.hud-pad-hint,#toast';
 const shown={},errors=[];
 for(const a of document.querySelectorAll(selectors)){
  const s=getComputedStyle(a),{x,y,width:w,height:h}=a.getBoundingClientRect(),name=a.id||a.classList[a.classList.length-1];
  if(!w||!h||s.visibility==='hidden'||Number(s.opacity)<.1)continue;
  if(x< -1 || y< -1 || x+w>innerWidth+1||y+h>innerHeight+1)errors.push(name+' outside');
  if (a.matches('#touch button,#tWheel,#hudPause,#hudCam') && !a.contains(document.elementFromPoint(x+w/2,y+h/2)))errors.push(name+' obscured');
  for(const [key,[l,t,b,d]] of Object.entries(shown))if(Math.min(x+w,l+b)-Math.max(l,x)>1&&Math.min(y+h,t+d)-Math.max(t,y)>1)errors.push(key+'/'+name);
  shown[name]=[x,y,w,h].map(Math.round);
 }
 return {shown,errors}
 }""",mode)


def menu_overlaps(p):
    return p.evaluate("""()=>{const result={};
 for(const el of document.querySelectorAll('section.screen')){
    NFS_GAME.showScreen(el.id);
    const name=a=>a.id||a.classList[0]||a.localName, nodes=[];
    const errs=[];
    for(const a of el.querySelectorAll('button,input,select,a[href]')){
     let {x,y,width:w,height:h}=a.getBoundingClientRect();
     if(!w||!h||getComputedStyle(a).visibility==='hidden')continue;
     const clip=a.closest('.garage-list,.mp-roster');
     if(clip){
       const rect=clip.getBoundingClientRect();
       if(y<rect.top || y+h>rect.bottom)continue;
     }
     // Exclude content clipped by the scrolling panel behind the fixed action bar.
     if(getComputedStyle(a.parentElement).position!=='fixed' && getComputedStyle(a).position!=='fixed'){
       const bottom=el.getBoundingClientRect().bottom;
       if(y>=bottom || y+h<=0)continue;
       h=Math.min(h,bottom-y);
     }
     if(x< -2||x+w>innerWidth+2)errs.push(name(a)+' outside');
     for(const [id,l,t,b,d] of nodes)if(Math.min(x+w,l+b)-Math.max(l,x)>2&&Math.min(y+h,t+d)-Math.max(t,y)>2)errs.push(id+'/'+name(a));
     nodes.push([name(a),x,y,w,h]);
    }
    if(errs.length)result[el.id]=errs.slice(0,6);
   }return result}""")


def stress(p):
    p.evaluate("""()=>{for(const id of ['hudTurnCue','hudModePill','hudAssist','hudStyle','hudLiveBadge','zonePopup'])document.getElementById(id).classList.add('show');
 zonePopupName.textContent='Shahrah-e-Faisal';zonePopupSub.textContent='Neon Traffic & Harbour Glow';
 hudAssistV.textContent='BRAKE · HARD RIGHT';hudTurnSpd.textContent='105';hudNitroVal.textContent='CHARGING 15%';
 hudModeK.textContent='Gate 11/12 · 1220 m';hudModeV.textContent='13.1s';
 hudLiveBadge.textContent='SLINGSHOT!';
 raceMsg.textContent='STREET CRED 1.25x';raceMsg2.textContent='RIVAL NEAR MISS! +18 NOS · +PKR 150';raceHint.textContent='';
 countdown.textContent='';toast.classList.remove('show');hudTime.textContent='12:59.58';hudStylePts.textContent='12,375 pts';
 }""")
    p.wait_for_timeout(350)



def tap(p,selector):
    el=p.locator(selector)
    el.evaluate("a=>a.scrollIntoView({block:'center'})")
    box=el.bounding_box()
    assert box, selector
    p.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)



def controls(p,session):
    def press(*selectors):
        points=[]
        for i,selector in enumerate(selectors):
            box=p.locator(selector).bounding_box()
            points.append(dict(x=box['x']+box['width']*(.17 if selector=='#tWheel' else .5),
                               y=box['y']+box['height']*.5,id=i+1))
        session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=points))

    def release():
        session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        assert not p.evaluate("Object.values(NFS_GAME.keys).some(Boolean)")
    for key,selector in [('up','#tAccel'),('down','#tBrake'),('handbrake','#tHand')]:
        press(selector)
        assert p.evaluate('k=>NFS_GAME.keys[k]',key), key
        release()
    press('#tWheel','#tAccel')
    assert p.evaluate("NFS_GAME.keys.left && NFS_GAME.keys.up")
    assert int(p.locator('#tWheel').get_attribute('aria-valuenow'))<0
    release()
    assert p.locator('#tWheel').get_attribute('aria-valuenow')=='0'
    for state in ['true','false']:
        tap(p,'#tNitro')
        assert p.locator('#tNitro').get_attribute('aria-pressed')==state
    for camera in ['close','hood','chase']:
        tap(p,'#hudCam')
        assert p.evaluate("NFS_GAME.save.settings.camera")==camera, camera
    tap(p,'#hudPause')
    assert p.evaluate("NFS_GAME.screen")=='pause'
    tap(p,'#pauseOptions')
    tap(p,'[data-options-view="controls"]')
    tap(p,'[data-opt="scheme"][data-value="buttons"]')
    tap(p,'#optionsBack')
    tap(p,'#pauseResume')
    assert p.evaluate("NFS_GAME.screen")=='race'
    for side in ['left','right']:
        press('#t'+side.title(),'#tAccel','#tHand')
        assert p.evaluate('side=>NFS_GAME.keys[side] && NFS_GAME.keys.up && NFS_GAME.keys.handbrake',side),side
        release()
    tap(p,'#hudPause')
    tap(p,'#pauseOptions')
    tap(p,'[data-options-view="controls"]')
    tap(p,'[data-opt="scheme"][data-value="wheel"]')
    tap(p,'#optionsBack')
    tap(p,'#pauseResume')
    assert p.evaluate("NFS_GAME.screen")=='race'
    print('controls passed',p.viewport_size)

def test_hud(p,session):
    # Drive the actual UI handlers, with animation paused by the menu fixture.
    p.evaluate("""()=>{
      const g=NFS_GAME;
      Object.assign(g.save.settings,{music:false,sfx:false,camera:'chase'});
      // Pin readback to one backend throughout this pixel comparison.
      document.getElementById('rearView').getContext('2d',{willReadFrequently:true});
      g.startRace('quick',0,0);
      g.race.state='racing';
      g.race.time=10;
    }""")
    for w,h in [(390,844),(844,390),(320,568),(568,320)]:
        p.set_viewport_size({'width':w,'height':h})
        controls(p,session)
        # The mirror must change when a rival pulls behind, then clear again.
        assert p.evaluate("""()=>{
          const r=NFS_GAME.race, v=r.rivals[0], mirror=document.getElementById('rearView');
          const frame=gap=>{
            r.time+=.2;
            v.x=r.player.x;
            v.z=(r.track.length+r.player.z-gap)%r.track.length;
            GTRearView.draw(mirror,r,200,'low');
            return mirror.getContext('2d').getImageData(0,0,420,88).data;
          };
          frame(-800);  // Warm the canvas before taking the reference frame.
          const clear=frame(-800), following=frame(800);
          const returned=frame(-800);
          // Ignore rasterizer rounding and check for a substantial, reversible silhouette.
          const changed=pix=>pix.reduce((n,v,i)=>n+(Math.abs(clear[i]-v)>48),0);
          return changed(following)>200 && changed(returned)<30;
        }"""), 'rear view failed to update'
    stress(p)
    sizes=[(390,844),(844,390),(320,568),(568,320),(667,375),(932,430),
           (412,915),(740,360),(1024,768),(768,1024),(360,640),(812,375),
           (375,667),(896,414),(414,896)]
    for w,h in sizes:
        p.set_viewport_size({'width':w,'height':h})
        notch={'left':44,'right':44,'top':0,'bottom':21} if w>h else {'left':0,'right':0,'top':47,'bottom':34}
        for safe in (dict.fromkeys(notch,0),notch):
            session.send('Emulation.setSafeAreaInsetsOverride',{'insets':safe})
            for mode in ['wheel','buttons']:
                result=layout(p,mode)
                assert not result['errors'], (w,h,mode,safe,result['errors'])
                shown=result['shown']
                for control in ['rearView','hudPause','hudCam','tAccel','tBrake','tHand','tNitro',
                                'hud-map','hud-gauge-wrap','hudNitroWrap','tWheel' if mode=='wheel' else 'tLeft']:
                    assert control in shown, (w,h,control)
                for name,(x,y,ew,eh) in shown.items():
                    assert x>=safe['left'] and y>=safe['top'], (w,h,name,x,y,safe)
                    assert x+ew<=w-safe['right']+1 and y+eh<=h-safe['bottom']+1, (w,h,name,x,y,safe)
    print('Mirror and 60 touch HUD layouts passed')
