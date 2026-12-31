"""Real in-game rival HUD regression: caps, paired model label, no opaque badge,
distance culling and portrait/cockpit behavior."""
import functools,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  page=b.new_page(viewport={'width':1280,'height':800},service_workers='block',reduced_motion='reduce')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded',timeout=180000)
  page.locator('#splashStart').click(timeout=120000)
  page.evaluate("""NFS_GAME.save.settings.camera='chase';NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='civic96'),NFS_GAME.stages.findIndex(s=>s.id==='karachi'),{seed:970321})""")
  page.locator('#raceLoading').wait_for(state='hidden',timeout=180000)
  page.evaluate("""()=>{const c=document.querySelector('#threeRaceOverlay').getContext('2d'),fill=c.fillText.bind(c),rect=c.roundRect?.bind(c);window.probe=[];window.badges=0;c.fillText=function(t,x,y,...args){probe.push({t,x,y,a:this.globalAlpha,font:this.font});return fill(t,x,y,...args)};if(rect)c.roundRect=function(...args){badges++;return rect(...args)};window.sample=(mode,dist,xs)=>{const r=NFS_GAME.race,p=r.player;r.state='racing';r.time=8;p.z=0;p.speed=40;p.x=0;r.rivals.forEach((q,i)=>{q.z=dist[i]/2.4*200;q.x=xs[i];q.speed=40;q.eliminated=false;q.finished=false});probe=[];badges=0;NFSThreeRace.render(r,mode,false,performance.now(),200,1/60,true);return {probe,badges}}}""")
  for mode,dist,xs,limit in [('chase',[12,15,16,19,20,22,75],[-.45,.4,0,0,0,0,0],2),('hood',[13,16,19,20,22,25,75],[-.3,.3,0,0,0,0,0],1),('chase',[65,70,75,80,85,90,95],[0]*7,0)]:
   q=page.evaluate('([mode,dist,xs])=>sample(mode,dist,xs)',[mode,dist,xs])
   names=[v for v in q['probe'] if v['t'].startswith('#')]
   print(mode,q,flush=True)
   assert len(names)<=limit and len(q['probe'])==2*len(names),q
   assert not q['badges'],q
   if limit: assert names and all(.12<v['a']<=.85 and len(v['t'])<=18 for v in names),q
   if not limit: assert not names,q
  page.set_viewport_size({'width':390,'height':844})
  q=page.evaluate("sample('chase',[12,15,16,19,20,22,75],[-.25,.25,0,0,0,0,0])")
  print('portrait',q,flush=True);assert len([v for v in q['probe'] if v['t'].startswith('#')])<=1
  assert not errors,errors
  b.close()
print('Real race compact name/model labels, no box, distance cull and camera/mobile caps passed.',flush=True)
