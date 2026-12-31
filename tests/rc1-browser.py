"""Actual local GT97 entrypoint, reproducible screenshots and renderer stats. Never acts on the signed-in user browser."""
from pathlib import Path
import http.server,threading,json
from playwright.sync_api import sync_playwright
out=Path("screenshots/rc1-pilot");out.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader","--disable-gpu-vsync"])
 for enabled in (False,True):
  pg=b.new_page(viewport={"width":1280,"height":720},service_workers="block")
  errors=[];pg.on("pageerror",lambda e:errors.append(str(e)))
  q="?visual-test&city-infill=near" if enabled else "?visual-test&city-infill=off"
  pg.goto(f"http://127.0.0.1:{server.server_port}/index.html{q}",wait_until="domcontentloaded",timeout=90000)
  pg.wait_for_function("!!window.NFS_GAME",timeout=90000)
  pg.evaluate("""()=>{let g=NFS_GAME;Object.assign(g.save.settings,{music:false,sfx:false,quality:'high',routeLayout:'authentic'});g.startRace('time',g.cars.findIndex(c=>c.id==='civic96'),g.stages.findIndex(s=>s.id==='islamabad'),{layout:'authentic',seed:9703,laps:1})}""")
  pg.locator("#raceLoading").wait_for(state="hidden",timeout=150000)
  pg.wait_for_function("NFS_GAME.race && NFS_GAME.race.track.route.layout==='authentic'",timeout=90000)
  for station in (1539,3078):
   pg.evaluate("""n=>{const r=NFS_GAME.race;r.player.z=n*200;r.player.speed=0;r.player.x=0;r.player.steer=0;r.countdown=0;r.state='racing';r.time=15;}""",station)
   pg.wait_for_timeout(2500)
   perf=pg.evaluate("NFSThreeRace.getPerf()")
   assert perf["drawCalls"]>0 and perf["triangles"]>0,perf
   pg.screenshot(path=out/f"{'rc1' if enabled else 'base'}-{station}.jpg",quality=93,timeout=90000)
   results.append({"rc1":enabled,"station":station,"perf":perf,"error":pg.evaluate("NFSThreeRace.getError()")})
  assert not errors,errors
  pg.close()
 b.close()
print(json.dumps(results,indent=2))
server.shutdown()
