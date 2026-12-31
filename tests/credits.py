"""Actual credits menu, responsive attribution table and offline navigation."""
import functools,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
  ctx=b.new_context(viewport={'width':1280,'height':800},reduced_motion='reduce')
  page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  url=f'http://127.0.0.1:{server.server_port}/'
  page.goto(url,wait_until='domcontentloaded',timeout=180000)
  page.locator('#splashStart').click(timeout=120000)
  page.evaluate("NFS_GAME.showScreen('credits')")
  a=page.locator('#credits a[href="./credits.html"]')
  assert a.is_visible()
  with page.expect_popup() as info:
   a.click()
  credit=info.value;credit.wait_for_load_state('domcontentloaded')
  assert credit.locator('h1').inner_text()=='Asset credits & licensing'
  assert credit.locator('tr[data-file^="assets/models/"]:not([data-file*="/people/"]):not([data-file*="/env/"])').count()==24
  assert credit.locator('tr[data-file="assets/models/sunny.glb"] a[href="https://creativecommons.org/licenses/by-nc-sa/4.0/"]').count()==1
  assert credit.locator('tr[data-file="assets/models/corolla02.glb"] a[href="https://creativecommons.org/licenses/by-nc-sa/4.0/"]').count()==1
  assert credit.locator('tr[data-file="assets/models/cuore2000.glb"] a[href="https://creativecommons.org/licenses/by-nc/4.0/"]').count()==1
  assert credit.locator('tr[data-file]').count()>=132
  for width,height in [(1280,800),(390,844),(360,640)]:
   credit.set_viewport_size({'width':width,'height':height});credit.wait_for_timeout(100)
   assert credit.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
  # Full service-worker install caches the plain HTML attribution register.
  page.evaluate("navigator.serviceWorker.ready")
  page.wait_for_function("!!navigator.serviceWorker.controller",timeout=180000)
  ctx.set_offline(True)
  offline=ctx.new_page();offline.goto(url+'credits.html',wait_until='domcontentloaded')
  assert offline.locator('h1').inner_text()=='Asset credits & licensing'
  assert offline.locator('tr[data-file]').count()>=132
  assert not errors,errors
  print('Actual menu link, desktop/mobile accessibility, 24 vehicle credit records, CC NC/SA exact links and offline HTML passed.',flush=True)
  b.close()
