"""Actual WebGL scene proof; controlled speed and matched scene/pose, no physics edits.
Run from checkout root: python -B tests/speed-feedback-browser.py
Screenshots under scratch/speed-feedback. Uses existing local browser/dependencies.
"""
import http.server,threading,json,os,time,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
import numpy as np
legacy='--legacy' in sys.argv
quality='med' if legacy else 'high'
out=Path('scratch/speed-feedback')/('legacy' if legacy else 'desktop');out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel=os.environ.get('GT_BROWSER_CHANNEL','chrome'),headless=True,args=(['--disable-webgl2'] if legacy else [])+['--mute-audio','--enable-gpu','--force-high-performance-gpu']+(['--use-angle=d3d11'] if os.name=='nt' else []))
  p=browser.new_page(viewport={'width':844 if legacy else 1280,'height':390 if legacy else 720},is_mobile=legacy,has_touch=legacy,service_workers='block',**({'user_agent':pw.devices['Pixel 7']['user_agent']} if legacy else {}))
  p.set_default_timeout(90000);errors=[];consoleErrors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:consoleErrors.append(m.text) if m.type=='error' and any(x in m.text for x in ('Shader Error','GL_INVALID','WebGL','THREE.WebGL')) else None)
  p.route('**/*',lambda route:route.continue_() if route.request.url.startswith((f'http://127.0.0.1:{sv.server_port}/','data:','blob:')) else route.abort())
  p.add_init_script("""Object.defineProperty(window,'NFSThreePostFX',{configurable:true,set(api){
    const original=api.create;api.create=function(renderer){
      const inst=original(renderer),render=inst.render.bind(inst);
      inst.render=function(...args){window.__speedFeedbackLast={args,render};return render(...args);};
      return inst;
    };
    Object.defineProperty(window,'NFSThreePostFX',{value:api,writable:true,configurable:true});
  }});""")
  p.goto(f'http://127.0.0.1:{sv.server_port}/?speed-feedback-proof',wait_until='domcontentloaded')
  p.wait_for_function('()=>window.NFS_GAME&&window.NFSThreePostFX?.motionProfile')
  p.locator('#splashStart').click(force=True)
  p.locator('#mainMenu.show').wait_for()
  p.evaluate("""quality=>{NFS_GAME.save.settings.quality=quality;NFSPlatform.set('quality',quality);NFS_GAME.save.settings.mirror=true;
    NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='civic96'),0,{seed:970321,laps:3,layout:'arcade'});}""",quality)
  p.locator('#raceLoading').wait_for(state='hidden',timeout=180000)
  p.wait_for_function('()=>window.__speedFeedbackLast&&NFS_GAME.race&&!NFS_GAME.race.loading')
  # Stop only this test page animation loop. No gameplay code is modified.
  p.evaluate('()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>cb.name==="frame"?0:raf(cb);}')
  p.wait_for_timeout(150)
  # Fixed actual game station/speed, then render repeatedly to allow the visual
  # envelope to reach steady state without moving the car along the route.
  setup=p.evaluate("""()=>{let r=NFS_GAME.race; r.state='racing';r.countdown=0;
    r.time=5; r.player.speed=160; r.player.braking=false;r.player.nitroActive=false;
    r.player.z=r.track.length*.065;r.player.x=0;r.player.drift=0;r.player.skid=0;r.player.wreckTimer=0;r.shake=0;
    for(let i=0;i<43;i++)NFSThreeRace.render(r,'chase',false,5000,200,.05,false);
    const L=window.__speedFeedbackLast,o=L.args[3];return {speed:o.speed,top:o.topSpeed,tier:o.tier,zone:o.action.zone,flow:o.action.flow,actualProfile:NFSThreePostFX.motionProfile(o),race:r.state,station:r.player.z/200,engine:String(THREE.REVISION),mobile:!!o.mobile,depth:!!(window.GTGeospatial&&L.args[0].capabilities.isWebGL2),webgl:L.args[0].capabilities.isWebGL2};}""")
  assert setup['zone']>.5 and setup['webgl']!=legacy and setup['tier']==quality and setup['engine']==('149' if legacy else '187') and setup['mobile']==legacy,setup
  # Freeze the exact same scene/camera object and compare only the postFX inputs.
  results=[]
  for label,speed,zone,boost,brake,reduced in [('00-stop',0,0,0,0,False),('01-80',80,0,0,0,False),('02-160-zone-off',160,0,0,0,False),('03-160-zone-on',160,setup['zone'],0,0,False),('04-200-plus',210,1,0,0,False),('05-80-boost',80,0,1,0,False),('06-160-brake',160,setup['zone'],0,1,False),('07-160-reduced',160,setup['zone'],0,0,True)]:
   perf=p.evaluate("""([speed,zone,boost,brake,reduced])=>{const L=window.__speedFeedbackLast,base=L.args[3],o={...base,speed,reduced,action:{...base.action,flow:Math.min(1,speed/150),zone,boost,brake,impact:0}};
     const t=performance.now();L.render(L.args[0],L.args[1],L.args[2],o);
     return {speed,zone,boost,brake,reduced,profile:NFSThreePostFX.motionProfile(o),submitMs:performance.now()-t};}""",[speed,zone,boost,brake,reduced])
   p.screenshot(path=str(out/(label+'.png')))
   results.append(dict(label=label,**perf))
  # Actual driver-seat and reduced-motion/low render, independent of synthetic
  # same-scene comparison. Verify a live mirror remains an independent element.
  cabin=p.evaluate("""()=>{const r=NFS_GAME.race;for(let i=0;i<12;i++)NFSThreeRace.render(r,'hood',false,5000,200,.05,false);
    const o=window.__speedFeedbackLast.args[3],m=document.getElementById('rearView');
    return {cockpit:o.cockpit,profile:NFSThreePostFX.motionProfile(o),mirror:!!m,mirrorVisible:m?getComputedStyle(m).display!=='none':false};}""")
  p.screenshot(path=str(out/'08-cockpit.png'))
  p.emulate_media(reduced_motion='reduce')
  reduced=p.evaluate("""()=>{const r=NFS_GAME.race;NFSThreeRace.render(r,'hood',false,5000,200,.05,false);
    const o=window.__speedFeedbackLast.args[3];return {reduced:o.reduced,zone:o.action.zone,profile:NFSThreePostFX.motionProfile(o)};}""")
  p.screenshot(path=str(out/'09-cockpit-reduced.png'))
  p.emulate_media(reduced_motion='no-preference')
  low=p.evaluate("""()=>{NFS_GAME.save.settings.quality='low';NFSPlatform.set('quality','low');const r=NFS_GAME.race;NFSThreeRace.render(r,'chase',false,5000,200,.05,false);
    const o=window.__speedFeedbackLast.args[3];return {tier:o.tier,profile:NFSThreePostFX.motionProfile(o),reduced:o.reduced};}""")
  p.screenshot(path=str(out/'10-low.png'))
  browser.close()
 sv.shutdown()
def im(name):return np.asarray(Image.open(out/(name+'.png')).convert('RGB'),dtype=np.float32)
a=im('02-160-zone-off');b=im('03-160-zone-on');diff=np.abs(a-b);h,w=diff.shape[:2]
center=diff[int(h*.28):int(h*.75),int(w*.34):int(w*.66)].mean()
edges=np.concatenate([diff[int(h*.28):int(h*.75),int(w*.03):int(w*.14)].ravel(),diff[int(h*.28):int(h*.75),int(w*.86):int(w*.97)].ravel()]).mean()
boost_diff=np.abs(im('01-80')-im('05-80-boost'))
boost_center=boost_diff[int(h*.28):int(h*.75),int(w*.34):int(w*.66)].mean()
boost_edges=np.concatenate([boost_diff[int(h*.28):int(h*.75),int(w*.03):int(w*.14)].ravel(),boost_diff[int(h*.28):int(h*.75),int(w*.86):int(w*.97)].ravel()]).mean()
report=dict(boostCenterMeanPixelDelta=float(boost_center),boostEdgesMeanPixelDelta=float(boost_edges),setup=setup,matched=results,cockpit=cabin,reduced=reduced,low=low,matchCenterMeanPixelDelta=float(center),matchEdgesMeanPixelDelta=float(edges),pageErrors=errors,shaderErrors=consoleErrors)
(out/'actual-proof.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report),flush=True)
assert not errors and not consoleErrors,report
assert results[0]['profile']==0 and results[7]['profile']==0 and results[3]['profile']>results[2]['profile']*1.2,report
assert cabin['cockpit'] and reduced['reduced'] and reduced['profile']==0 and reduced['zone']==0 and low['tier']=='low' and low['profile']==0,report
assert edges>center*1.5+.05,(center,edges)
assert boost_edges>boost_center*1.3+.03,(boost_center,boost_edges)
names=[('00-stop','0 / no speed blur'),('01-80','80 km/h'),('02-160-zone-off','160 / zone off'),('03-160-zone-on','160 / zone on'),('04-200-plus','210 km/h / zone'),('06-160-brake','160 / braking'),('08-cockpit','Driver seat / zone'),('09-cockpit-reduced','Driver seat / reduced motion'),('10-low','Low tier / no shader blur')]
canvas=Image.new('RGB',(1536,3*320+40),(10,15,24));d=ImageDraw.Draw(canvas);font=ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf',18)
d.text((12,7),'ACTUAL GAME / MATCHED SCENE SPEED FEEDBACK / NO SIMULATION CHANGES',font=font,fill='white')
for n,(fn,title) in enumerate(names):
 image=Image.open(out/(fn+'.png'));image.thumbnail((512,288));x=n%3*512;y=40+n//3*320;canvas.paste(image,(x,y));d.text((x+8,y+291),title,font=font,fill='white')
canvas.save(out/'Speed feedback actual proof.jpg',quality=94)
