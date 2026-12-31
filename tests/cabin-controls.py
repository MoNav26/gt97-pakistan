"""Actual game cockpit controls, rain and rear-view regression."""
import functools,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  page=browser.new_page(viewport={'width':1280,'height':800},service_workers='block')
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  page.add_init_script("""Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>window.__testPad?[window.__testPad]:[]});""")
  url=f'http://127.0.0.1:{sv.server_port}/'
  page.goto(url,wait_until='domcontentloaded',timeout=180000);page.locator('#splashStart').click(timeout=120000)
  page.evaluate("NFS_GAME.save.settings.camera='hood';NFS_GAME.save.settings.mirror=true;NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='civic96'),NFS_GAME.stages.findIndex(s=>s.id==='murree'),{seed:970321})")
  page.locator('#raceLoading').wait_for(state='hidden',timeout=180000)
  page.locator('#cabinLookHint').wait_for(state='visible',timeout=30000)
  page.wait_for_timeout(400)
  state=page.evaluate("GTDriverCockpit.viewStatus()")
  assert state['active'] and state['wipers'],state
  page.screenshot(path=str(root/'scratch/cabin-rain-desktop.jpg'))
  values=[]
  for i in range(5):
   page.wait_for_timeout(130);values.append(page.evaluate("GTDriverCockpit.viewStatus().wiperPhase"))
  assert max(values)-min(values)>.20,values
  # Existing one-frame canvas feed contains real rendered color, not blank.
  mirror=page.evaluate("""()=>{const c=document.getElementById('rearView'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return {colors:new Set(Array.from(d).filter((_,i)=>i%4===0)).size,hidden:c.style.visibility==='hidden',physical:GTDriverCockpit.viewStatus().mirror};}""")
  assert mirror['colors']>20 and mirror['hidden']==mirror['physical'],mirror
  page.mouse.move(740,410)
  for i in range(8):page.mouse.wheel(0,150)
  page.wait_for_timeout(450)
  yaw=page.evaluate("GTDriverCockpit.lookState().yaw")
  assert .38<yaw<.515,yaw
  page.screenshot(path=str(root/'scratch/cabin-look-right.jpg'))
  for i in range(15):page.mouse.wheel(0,-150)
  page.wait_for_timeout(450)
  yaw=page.evaluate("GTDriverCockpit.lookState().yaw");assert -.515<yaw<-.38,yaw
  page.screenshot(path=str(root/'scratch/cabin-look-left.jpg'))
  page.evaluate("window.__testPad={id:'Test standardized pad',mapping:'standard',connected:true,axes:[0,0,1,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}")
  page.wait_for_timeout(650)
  q=page.evaluate("({look:GTDriverCockpit.lookState(),axes:NFSPlatform.getAxes()})")
  assert q['look']['yaw']>.35 and q['axes']['lookX']>.9 and q['axes']['steer']==0 and not q['axes']['active'],q
  page.evaluate("window.__testPad.axes[2]=0")
  page.wait_for_timeout(650)
  assert abs(page.evaluate("GTDriverCockpit.lookState().yaw"))<.08
  assert page.locator('#cabinLookHint').evaluate('e=>Number(getComputedStyle(e).opacity)')<.05
  # Resize the real game for portrait/mobile field of view in the same rain
  # session (no second 3-D race/load while parallel trailers are rendering).
  page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(500)
  page.screenshot(path=str(root/'scratch/cabin-rain-portrait.jpg'))
  m=page.evaluate("({v:GTDriverCockpit.viewStatus(),h:document.getElementById('rearView').style.visibility})")
  assert m['v']['wipers'] and (m['v']['mirror']==(m['h']=='hidden'))
  page.set_viewport_size({'width':1280,'height':800})
  page.keyboard.press('c');page.wait_for_timeout(350)
  assert not page.evaluate("GTDriverCockpit.lookState().active") and not page.evaluate("GTDriverCockpit.viewStatus().wipers")
  assert page.locator('#rearView').evaluate('e=>e.style.visibility')==''
  assert page.locator('#cabinLookHint').evaluate("e=>e.style.display")=='none'
  assert page.evaluate("""()=>{const e=new WheelEvent('wheel',{deltaY:120,cancelable:true});window.dispatchEvent(e);return !e.defaultPrevented}""")
  page.screenshot(path=str(root/'scratch/cabin-look-exit-chase.jpg'))
  assert not errors, errors
  print('Actual Murree rain, live shared rear view, fading cabin hint, limited wheel look, independent right stick with recenter, portrait resize and restored chase passed.',flush=True)
  browser.close()
