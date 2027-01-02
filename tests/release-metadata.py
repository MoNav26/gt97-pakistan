"""Verify current release counts and existing attract assets at the real entry point."""
import http.server, threading, re, json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('scratch/release-metadata'); out.mkdir(parents=True,exist_ok=True)
ids=['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza']
s=Path('index.html').read_text(encoding='utf-8')
c=Path('credits.html').read_text(encoding='utf-8')
m=json.loads(Path('manifest.webmanifest').read_text(encoding='utf-8'))
assert '20' in m['description'] and '24' in m['description']
assert len(list(Path('assets/ost').glob('*.m4a')))==22
assert '22 asset records' in c
for i,z in enumerate(ids,1):
 assert Path('assets/attract/'+z+'.webp').exists()
 assert f'assets/attract/{z}.webp' in c
 assert re.search(fr'attract-shot attract-{z}.*?CIRCUIT {i:02d} / 10',s)
assert '6 real city routes' not in s and ' / 06</span><strong>' not in s
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-gpu','--force-high-performance-gpu','--use-angle=d3d11'])
  for name,w,h,mobile in [('desktop',1280,720,False),('mobile',390,844,True)]:
   p=browser.new_page(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
   p.locator('#splashStart').wait_for()
   assert p.locator('.attract-shot').count()==10
   assert p.locator('.attract-shot .attract-photo').evaluate_all("(els)=>els.every(e=>getComputedStyle(e).backgroundImage.startsWith('url('))")
   assert p.evaluate('NFS_GAME.stages.length')==10 and p.evaluate('NFS_GAME.cars.length')==24
   # Capture the actual Hunza slide, retaining the app's gallery classes.
   p.evaluate("""()=>{document.querySelectorAll('.attract-shot').forEach(e=>e.classList.remove('is-current'));document.querySelector('.attract-hunza').classList.add('is-current')}""")
   p.wait_for_timeout(400)
   p.screenshot(path=str(out/f'splash-{name}.jpg'),quality=90)
   assert p.locator('.splash-mast').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   p.locator('#splashStart').click(force=True)
   p.locator('#mainMenu.show').wait_for()
   p.screenshot(path=str(out/f'menu-{name}.jpg'),quality=90)
   p.locator('#btnOptions').click()
   p.locator('#btnCredits').click()
   assert p.locator('#credits.show').is_visible()
   assert '22 original soundtrack recordings' in p.locator('#credits').inner_text()
   assert '24 cars, 10 regions, 20 layouts' in p.locator('#credits').inner_text()
   p.screenshot(path=str(out/f'credits-{name}.jpg'),quality=90)
   assert not errors,errors
   print(name,'10 regions, 20 layouts, 24 cars, 22 recordings, complete artwork, no JS errors',flush=True)
   p.close()
  browser.close()
 server.shutdown()
