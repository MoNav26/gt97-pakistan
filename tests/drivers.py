import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{sv.server_port}/'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  errors=[]
  page=browser.new_page(viewport={'width':1440,'height':900},service_workers='block')
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda e:print('CONSOLE',e.text[:500],flush=True) if e.type=='error' else None)
  page.goto(url,wait_until='domcontentloaded')
  page.locator('#splashStart').click()
  page.locator('#btnGarage').click()
  page.locator('#garageDriver').click()
  page.locator('#driverStatus').filter(has_text='actual in-game').wait_for()
  page.wait_for_timeout(400)
  page.screenshot(path=str(root/'scratch/driver-creator-desktop.jpg'))
  print('desktop preview',flush=True)
  page.locator('#driverField_body').select_option('feminine')
  page.locator('[data-driver-tab="wardrobe"]').click()
  page.locator('#driverField_outfit').select_option('kurta')
  page.locator('[data-driver-tab="accessories"]').click()
  page.locator('#driverField_eyewear').select_option('aviator')
  page.locator('#driverField_headwear').select_option('dupatta')
  page.wait_for_timeout(750)
  page.screenshot(path=str(root/'scratch/driver-creator-female.jpg'))
  page.locator('#driverDone').click()
  page.reload(wait_until='domcontentloaded')
  page.locator('#splashStart').click()
  page.locator('#btnGarage').click()
  page.locator('#garageDriver').click()
  assert page.locator('#driverField_body').input_value()=='feminine'
  page.locator('#driverDone').click()
  print('saved creator',flush=True)
  mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1,service_workers='block')
  mobile.on('pageerror',lambda e:errors.append(str(e)))
  mobile.goto(url,wait_until='domcontentloaded')
  mobile.locator('#splashStart').click()
  mobile.locator('#btnGarage').click()
  mobile.locator('#garageDriver').click()
  mobile.locator('#driverStatus').filter(has_text='actual in-game').wait_for()
  mobile.wait_for_timeout(400)
  mobile.screenshot(path=str(root/'scratch/driver-creator-mobile.jpg'))
  mobile.close()
  print('mobile preview',flush=True)
  page.evaluate("GTDrivers.preload(GTDrivers.normalize())")
  for id in page.evaluate("NFS_GAME.cars.map(c=>c.id)"):
   fit=page.evaluate("""async id=>{const c=NFS_GAME.cars.find(c=>c.id===id);await NFSCarModels.preloadCars([id]);const g=NFSCarModels.buildCar(c,'#8b3030',{detail:'race',driver:true}); GTDrivers.install(g,c,GTDrivers.normalize(),{});const d=g.userData.driver;if(!d)return null;for(let i=0;i<18;i++)GTDrivers.update(d,{speed:95,gear:3,steer:0},.09,i*.09,'high',true);const relaxed=d.relax;for(let i=0;i<18;i++)GTDrivers.update(d,{speed:95,gear:3,steer:.85,drift:.5},.09,2+i*.09,'high',true);g.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(d.group,true);return {fit:d.fit,relaxed,hard:d.relax,head:d.bones.Head.getWorldPosition(new THREE.Vector3()).toArray(),bounds:[box.min.toArray(),box.max.toArray()]}}""",id)
   print(id,json.dumps(fit),flush=True)
   assert fit and fit['relaxed']>.45 and fit['hard']<.05,(id,fit)
   assert fit['bounds'][1][1]<fit['fit']['roof'] and fit['bounds'][0][0]>-fit['fit']['w']/2,(id,fit)
  page.evaluate("NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='civic96'),0,{seed:970321})")
  page.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
  page.locator('#ostKey').wait_for(state='visible',timeout=120000)
  page.wait_for_timeout(1500)
  print('race',page.evaluate("NFS_GAME.race.player.driverProfile"),flush=True)
  page.screenshot(path=str(root/'scratch/driver-race.jpg'))
  print('errors',errors,flush=True)
  assert not errors,errors
  browser.close()
