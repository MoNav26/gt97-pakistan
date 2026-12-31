"""Actual local GT97 entrypoint, reproducible screenshots and renderer stats. Never acts on the signed-in user browser."""
from pathlib import Path
import http.server,threading,json
from playwright.sync_api import sync_playwright
out=Path("screenshots/rc2-city");out.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader","--disable-gpu-vsync"])
 for low, enabled in ((False,False),(False,True),(True,False),(True,True)):
  pg=b.new_page(viewport={"width":1280,"height":720},service_workers="block")
  errors=[];pg.on("pageerror",lambda e:errors.append(str(e)))
  q="?visual-test&rc2-pilot=1" if enabled else "?visual-test&rc1-pilot=1"
  pg.goto(f"http://127.0.0.1:{server.server_port}/index.html{q}",wait_until="domcontentloaded",timeout=90000)
  pg.wait_for_function("!!window.NFS_GAME",timeout=90000)
  pg.evaluate("""quality=>{let g=NFS_GAME;Object.assign(g.save.settings,{music:false,sfx:false,quality,routeLayout:'authentic'});g.startRace('time',g.cars.findIndex(c=>c.id==='civic96'),g.stages.findIndex(s=>s.id==='islamabad'),{layout:'authentic',seed:9703,laps:1})}""","low" if low else "high")
  pg.locator("#raceLoading").wait_for(state="hidden",timeout=150000)
  pg.wait_for_function("NFS_GAME.race && NFS_GAME.race.track.route.layout==='authentic'",timeout=90000)
  for station in (768,1824,2904):
   pg.evaluate("""n=>{const r=NFS_GAME.race;r.player.z=n*200;r.player.speed=0;r.player.x=0;r.player.steer=0;r.countdown=0;r.state='racing';r.time=15;}""",station)
   pg.wait_for_timeout(2500)
   perf=pg.evaluate("NFSThreeRace.getPerf()")
   assert perf["drawCalls"]>0 and perf["triangles"]>0,perf
   pg.screenshot(path=out/f"{'low' if low else 'high'}-{'rc2' if enabled else 'rc1'}-{station}.jpg",quality=93,timeout=90000)
   results.append({"rc2":enabled,"low":low,"station":station,"perf":perf,"error":pg.evaluate("NFSThreeRace.getError()")})
  assert not errors,errors
  pg.close()
 b.close()
(out/'stats.json').write_text(json.dumps(results,indent=2));print(json.dumps(results,indent=2))
server.shutdown()
