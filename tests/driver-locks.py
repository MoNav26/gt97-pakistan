import functools,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
(root/'scratch').mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def open_studio(page):
 page.locator('#splashStart').click()
 page.locator('#btnGarage').click()
 page.locator('#garageDriver').click()
 page.locator('#driverStatus').filter(has_text='actual in-game').wait_for(timeout=60000)
def state(page):
 return page.evaluate('JSON.parse(JSON.stringify(NFS_GAME.save.driver))')
def tab(page,t):
 page.locator('[data-driver-tab="'+t+'"]').click()
def check_page(page,desktop):
 page.goto(url,wait_until='domcontentloaded')
 open_studio(page)
 page.locator('#driverField_body').select_option('feminine')
 page.locator('#driverField_skin').evaluate("(e)=>{e.value='#af8766';e.dispatchEvent(new Event('change',{bubbles:true}))}")
 page.locator('#driverLock_body').click()
 page.locator('#driverLock_skin').click()
 assert page.locator('#driverLock_skin').get_attribute('aria-pressed')=='true'
 tab(page,'wardrobe')
 page.locator('#driverField_outfit').select_option('kurta')
 page.locator('#driverLock_outfit').click()
 tab(page,'accessories')
 page.locator('#driverField_eyewear').select_option('aviator')
 page.locator('#driverLock_eyewear').click()
 old=state(page)
 assert set(old['locks'])=={'body','skin','outfit','eyewear'},old
 assert page.locator('#driverLockCount').inner_text()=='4 / 19 locked'
 page.locator('#driverRandom').click()
 rerolled=state(page)
 for k in old['locks']:
  assert rerolled[k]==old[k],(k,old,rerolled)
 assert rerolled['hair']!=old['hair'] and rerolled['nose']!=old['nose']
 tab(page,'appearance')
 page.wait_for_timeout(500)
 page.screenshot(path=str(root/'scratch'/('driver-locks-desktop.jpg' if desktop else 'driver-locks-mobile.jpg')))
 page.locator('#driverDone').click()
 page.reload(wait_until='domcontentloaded')
 open_studio(page)
 assert state(page)==rerolled
 assert page.locator('#driverLock_body').get_attribute('aria-pressed')=='true'
 assert page.locator('#driverLock_skin').get_attribute('aria-pressed')=='true'
 # Manual editing is never blocked by a randomizer lock.
 page.locator('#driverField_body').select_option('masculine')
 assert state(page)['body']=='masculine'
 assert 'body' in state(page)['locks']
 page.locator('#driverLockToggle').click()
 locked=state(page)
 assert len(locked['locks'])==19
 assert page.locator('#driverRandom').get_attribute('aria-disabled')=='true'
 page.locator('#driverRandom').evaluate('e=>e.click()')
 assert state(page)==locked
 page.locator('#driverLockToggle').click()
 assert not state(page)['locks']
 page.locator('#driverLock_skin').click()
 page.locator('#driverReset').click()
 assert state(page)==page.evaluate('GTDrivers.normalize()')
 print(('desktop' if desktop else 'mobile')+' actual lock UI, reroll, reload, manual edit, lock all and reset passed.',flush=True)
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{sv.server_port}/'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  errors=[]
  for desktop,v in [(True,{'width':1440,'height':900}),(False,{'width':390,'height':844})]:
   page=browser.new_page(viewport=v,is_mobile=not desktop,has_touch=not desktop,service_workers='block')
   page.on('pageerror',lambda e:errors.append(str(e)))
   check_page(page,desktop)
   page.close()
  assert not errors,errors
  browser.close()
