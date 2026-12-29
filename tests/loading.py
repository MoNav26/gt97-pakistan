from playwright.sync_api import sync_playwright
from pathlib import Path
out=Path("screenshots/loading")
out.mkdir(exist_ok=True,parents=True)
import http.server, threading, time
class Quiet(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if '/infill/karachi.js' in self.path: time.sleep(6.4)
  super().do_GET()
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,service_workers='block')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 def check_console(message):
  if message.type=='error' or 'failed' in message.text:
   print(message.type,message.text[:700])
   errors.append(message.text[:700])
 p.on('console',check_console)
 url=f'http://127.0.0.1:{server.server_port}/index.html?test-loading'
 p.goto(url,wait_until='domcontentloaded')
 p.evaluate('NFS_GAME.showScreen("options")')
 p.fill('#driverTag','Bolt 97')
 p.locator('#driverTag').press('Enter')
 p.reload(wait_until='domcontentloaded')
 p.evaluate('''()=>{
   Object.assign(NFS_GAME.save.settings,{music:false,sfx:false,quality:'low'});
   window.progress=[];
   new MutationObserver(()=>progress.push(+loadValue.textContent)).observe(loadValue,{childList:true});
 }''')
 # A cancelled launch must not later dismiss another city's overlay.
 p.evaluate("NFS_GAME.startRace('quick',0,1)")
 p.locator('#loadBack').click()
 assert p.evaluate("NFS_GAME.screen==='mainMenu' && !NFS_GAME.race && raceLoading.hidden")
 for i in range(6):
  if i==1:p.set_viewport_size(dict(width=740,height=360))
  if i==2:p.set_viewport_size(dict(width=960,height=540))
  p.evaluate('''i=>{
   progress.length=0;
   const g=NFS_GAME;
   g.startRace('quick',g.cars.findIndex(c=>c.id==='civic96'),i);
   if(!g.race.loading || g.race.player.name!=='Bolt 97')throw Error('loading/tag');
  }''',i)
  start=time.monotonic()
  if i==0:
   p.wait_for_timeout(1450)
   p.screenshot(path=out/'portrait.jpg',quality=94)
   p.set_viewport_size(dict(width=667,height=375))
   p.screenshot(path=out/'landscape.jpg',quality=94)
   p.wait_for_timeout(max(0,5800-(time.monotonic()-start)*1000))
   assert p.evaluate('''()=>NFS_GAME.race.countdown===3 && NFS_GAME.race.time===0 && !raceLoading.hidden &&
    !hud.classList.contains('show') && !touch.classList.contains('show') && +loadValue.textContent<100''')
  p.locator('#raceLoading').wait_for(state='hidden',timeout=90000)
  data=p.evaluate('''()=>{const r=NFS_GAME.race;return [r.stage.id,r.countdown,r.time,progress.at(-1),
   progress.every((n,i)=>!i||n>=progress[i-1]),!!GTInfill[r.stage.id],NFSPeopleModels.readyCount(),NFSThreeRace.getPerf()]}''')
  print(i,data,round(time.monotonic()-start,2),'seconds',errors)
  assert data[1]>2 and data[2:6]==[0,100,True,True] and not errors
  assert p.evaluate('''()=> {
    const r=NFS_GAME.race;
    return NFSPeopleModels.readyCount()===NFSPeopleModels.totalModels &&
      ['stone','cover','slope','gravel'].every(k=>Districts.surfaceMap(r.stage.id,k)?.image.width>0) &&
      [r.player,...r.rivals].every(v=>NFSCarModels.getModelVersion(v.car.id)>0);
  }''')
  p.screenshot(path=out/(data[0]+'.jpg'),quality=93)
  p.evaluate('NFS_GAME.quitToMenu()')
 b.close()
