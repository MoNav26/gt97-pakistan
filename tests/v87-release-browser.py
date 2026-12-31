"""v87 actual menu and moving-race release smoke, isolated local Chrome.
No signed-in browser; no race teleport/forced state; default no query flags.
"""
from pathlib import Path
import http.server,threading,json
from playwright.sync_api import sync_playwright
out=Path('screenshots/v87-release');out.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
results=[]
def wait(pg,predicate,tries=150):
 for _ in range(tries):
  if pg.evaluate(predicate):return
  pg.wait_for_timeout(250)
 raise AssertionError(predicate)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--disable-gpu-vsync'])
 for low,layout in [(False,'authentic'),(True,'authentic'),(False,'arcade')]:
  args={'viewport':{'width':844 if low else 1280,'height':390 if low else 720},'service_workers':'block'}
  if low:args.update(is_mobile=True,has_touch=True,device_scale_factor=2,user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')
  pg=b.new_page(**args)
  errors=[];bad=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.on('response',lambda r: bad.append((r.status,r.url)) if r.status>=400 and r.url.startswith(url) else None)
  pg.goto(url,wait_until='domcontentloaded',timeout=90000)
  wait(pg,'!!window.NFS_GAME')
  assert pg.locator('meta[name="application-version"]').get_attribute('content')=='87.0'
  pg.evaluate("""quality=>{Object.assign(NFS_GAME.save.settings,{music:false,sfx:false,quality,routeLayout:'arcade'});
   window.v87Tiles=0;const add=THREE.Scene.prototype.add;
   THREE.Scene.prototype.add=function(...items){for(const item of items){if(item?.name==='OpenCities middle-distance tile')window.v87Tiles++;}return add.apply(this,items);};
  }""",'low' if low else 'high')
  pg.locator('#splashStart').click(timeout=90000);wait(pg,"NFS_GAME.screen==='mainMenu'")
  pg.locator('#btnTime').click();wait(pg,"NFS_GAME.screen==='garage'")
  pg.locator('#garageConfirm').click();wait(pg,"NFS_GAME.screen==='stageScreen'")
  idx=pg.evaluate("NFS_GAME.stages.findIndex(s=>s.id==='islamabad')")
  pg.locator(f'[data-stage="{idx}"]').click()
  pg.locator('#routeLayout').select_option(layout)
  assert pg.locator('#routeLayout').input_value()==layout
  assert pg.locator('#routeLayoutNote a').count()==(1 if layout=='authentic' else 0)
  if layout=='authentic':
   assert 'OpenStreetMap' in pg.locator('#routeLayoutNote').inner_text()
  name=('mobile-low' if low else 'desktop-high')+'-'+layout
  pg.screenshot(path=out/(name+'-menu.jpg'),quality=91)
  pg.locator('#stageGo').click();pg.locator('#raceLoading').wait_for(state='hidden',timeout=150000)
  wait(pg,"!!NFS_GAME.race && NFS_GAME.race.track.route")
  assert pg.evaluate("NFS_GAME.race.track.route.layout")==layout
  assert pg.evaluate("NFS_GAME.race.stage.id")=='islamabad'
  assert ('© OSM' in pg.locator('#hudMapKicker').inner_text())==(layout=='authentic')
  start=pg.evaluate('NFS_GAME.race.player.z')
  if low:
   session=pg.context.new_cdp_session(pg);box=pg.locator('#tAccel').bounding_box();assert box
   session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=1)]))
  else:pg.keyboard.down('ArrowUp')
  try:
   wait(pg,"NFS_GAME.race.time>=3.2 && NFS_GAME.race.player.speed>12",200)
  finally:
   if low:session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
   else:pg.keyboard.up('ArrowUp')
  data=pg.evaluate("""()=>({stage:NFS_GAME.race.stage.id,layout:NFS_GAME.race.track.route.layout,z:NFS_GAME.race.player.z,speed:NFS_GAME.race.player.speed,time:NFS_GAME.race.time,tiles:v87Tiles,perf:NFSThreeRace.getPerf(),rendererError:NFSThreeRace.getError()})""")
  assert data['z']>start+250 and data['perf']['drawCalls']>0 and data['perf']['triangles']>0,data
  assert data['perf']['tier']==('low' if low else 'high'),data
  assert (data['tiles']>0)==(layout=='authentic'),data
  assert not errors and not bad and not data['rendererError'],(errors,bad,data)
  pg.screenshot(path=out/(name+'-moving.jpg'),quality=91)
  pg.evaluate('NFS_GAME.quitToMenu()');wait(pg,"NFS_GAME.screen==='mainMenu'")
  results.append({'name':name,**data});print(json.dumps(results[-1]),flush=True)
  pg.close()
 b.close()
(out/'smoke.json').write_text(json.dumps(results,indent=2))
server.shutdown()
