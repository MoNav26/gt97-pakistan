import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{sv.server_port}/'
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
   page=browser.new_page(viewport={'width':1440,'height':900})
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(url,wait_until='domcontentloaded')
   page.locator('#splashStart').wait_for(state='visible')
   assert page.locator('meta[name=application-version]').get_attribute('content')=='89.0'
   assert len(page.evaluate('Object.keys(NFSCarModels.rimStyles)'))==10
   def check(predicate,tries=180):
    for _ in range(tries):
     if page.evaluate(predicate):return
     page.wait_for_timeout(250)
    raise AssertionError(predicate)
   check("()=>navigator.serviceWorker && caches.keys().then(keys=>keys.includes('nfs2pk-offline-v89.0'))")
   check('()=>navigator.serviceWorker.controller!==null')
   bad=[]
   for id in page.evaluate('NFS_GAME.cars.map(c=>c.id)'):
    result=page.evaluate("""async id=>{const c=NFS_GAME.cars.find(c=>c.id===id),livery={bodyFinish:'matte',rimFinish:'polished',rimColor:'#ffbb00'};await NFSCarModels.preloadCars([id]);let out={paintable:NFSCarModels.isPaintable(id),rimable:NFSCarModels.isWheelPaintable(id)};for(const detail of ['high','race']){const g=NFSCarModels.buildCar(c,'#1255cc',{detail,livery});let body=0,rim=0,bad=[];g.traverse(o=>{if(!o.isMesh)return;for(const m of(Array.isArray(o.material)?o.material:[o.material])){if(m?.userData?.gtBodyPaint){body++;if(m.transparent||m.opacity!==1||Math.abs(m.roughness-.82)>.01)bad.push('body '+m.name+' '+m.roughness);}if(m?.userData?.gtRimPaint){rim++;if(m.transparent||m.opacity!==1||Math.abs(m.roughness-.12)>.01||m.color.getHexString()!=='ffbb00')bad.push('rim '+m.name+' '+m.color.getHexString());}}});out[detail]={body,rim,bad};}return out;}""",id)
    print(id,result,flush=True)
    for detail in ['high','race']:
     q=result[detail];bad += [id+':'+x for x in q['bad']]
     if result['paintable'] and q['body']==0:bad.append(id+' missing body '+detail)
     if result['rimable'] and q['rim']==0:bad.append(id+' missing rim '+detail)
   assert not bad,bad
   page.locator('#splashStart').click()
   page.locator('#btnGarage').click()
   page.evaluate("NFS_GAME.setCar(NFS_GAME.cars.findIndex(c=>c.id==='civic96'))")
   page.locator('#appearanceTarget').select_option('color')
   page.locator('#appearanceHex').fill('#1255cc')
   page.locator('#appearanceHex').press('Tab')
   page.locator('#appearanceOption').select_option('matte')
   page.locator('#appearanceTarget').select_option('rimColor')
   page.locator('#appearanceHex').fill('#ffbb00')
   page.locator('#appearanceHex').press('Tab')
   page.locator('#appearanceOption').select_option('polished')
   styles=page.locator('#rimStylePicker option').evaluate_all('options=>options.map(o=>o.value)')
   assert len(styles)==11 and styles[0]=='factory'
   for style in styles:
    page.locator('#rimStylePicker').select_option(style)
    assert page.evaluate('NFS_GAME.save.liveries.civic96.rimStyle')==style
   page.locator('#rimStylePicker').select_option('split-five')
   page.wait_for_timeout(1000)
   page.evaluate("NFS_GAME.setCar(NFS_GAME.cars.findIndex(c=>c.id==='mehran'));NFS_GAME.setCar(NFS_GAME.cars.findIndex(c=>c.id==='civic96'))")
   assert page.locator('#appearanceHex').input_value()=='#ffbb00'
   assert page.locator('#appearanceOption').input_value()=='polished'
   assert page.locator('#rimStylePicker').input_value()=='split-five'
   page.locator('#appearanceTarget').select_option('color')
   assert page.locator('#appearanceHex').input_value()=='#1255cc'
   assert page.locator('#appearanceOption').input_value()=='matte'
   page.locator('#appearanceTarget').select_option('underColor')
   page.locator('#appearancePalette [data-appearance-color="#ff00ff"]').click()
   page.locator('#appearanceOption').select_option('music')
   page.locator('#appearanceTarget').select_option('cabinColor')
   page.locator('#appearancePalette [data-appearance-color="#00ffff"]').click()
   page.locator('#appearanceOption').select_option('pulse')
   page.locator('#appearanceTarget').select_option('tintColor')
   page.locator('#appearanceHex').fill('#703b9c')
   page.locator('#appearanceHex').press('Tab')
   assert page.locator('#glassTintStrength').input_value()=='45'
   page.reload(wait_until='domcontentloaded')
   page.locator('#splashStart').click()
   page.evaluate("NFS_GAME.save.settings.camera='hood';NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='civic96'),0,{seed:970321})")
   page.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
   page.locator('#ostKey').wait_for(state='visible',timeout=120000)
   state=page.evaluate("({color:NFS_GAME.race.player.color,livery:NFS_GAME.race.player.livery,screen:NFS_GAME.screen})")
   assert state['color']=='#1255cc' and state['livery']['rimColor']=='#ffbb00' and state['livery']['bodyFinish']=='matte' and state['livery']['rimStyle']=='split-five',state
   assert state['livery']['underMode']=='music' and state['livery']['underColor']=='#ff00ff' and state['livery']['cabinMode']=='pulse' and state['livery']['cabinColor']=='#00ffff' and state['livery']['tintStrength']==.45,state
   check('()=>GTDriverCockpit.viewStatus().active===true')
   out=root/'screenshots'/'v89-release';out.mkdir(parents=True,exist_ok=True)
   page.screenshot(path=out/'driver-seat.jpg',quality=88)
   page.keyboard.press('c')
   check('()=>!GTDriverCockpit.viewStatus().active')
   page.screenshot(path=out/'chase.jpg',quality=88)
   assert not page.evaluate('NFSThreeRace.getError()')
   assert not errors,errors
   print('v88: all supported materials + 11 style options + per-car save/reload + race livery + real driver-seat camera and restoration passed.',flush=True)
   browser.close()
 finally:sv.shutdown()
