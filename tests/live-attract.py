"""Real-browser live-attract lifecycle regression. Run from the checkout root with Playwright and a supported Chrome GPU; screenshots in scratch/live-attract-results."""
from pathlib import Path
import http.server,threading,json,time
from playwright.sync_api import sync_playwright
pout=Path("scratch/live-attract-results");pout.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(("127.0.0.1",0),Quiet) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel="chrome",headless=True,args=["--mute-audio","--enable-gpu","--use-angle=d3d11","--force-high-performance-gpu"])
  p=b.new_page(viewport={"width":1280,"height":720},service_workers="block");p.set_default_timeout(90000);errs=[]
  p.on("pageerror",lambda e:errs.append(str(e)))
  url=f"http://127.0.0.1:{sv.server_port}/?visual-test"
  p.goto(url,wait_until="domcontentloaded")
  p.wait_for_function("()=>window.NFS_GAME && NFS_GAME.screen==='splash'")
  baseline=p.evaluate("JSON.stringify(NFS_GAME.save)")
  p.wait_for_function("()=>NFS_GAME.attract.frames>=3 || NFS_GAME.attract.state==='fallback'",timeout=75000)
  print("attract state",p.evaluate("NFS_GAME.attract"),"page errors",errs,flush=True)
  assert p.evaluate("NFS_GAME.attract.state")=="live",p.evaluate("NFS_GAME.attract")
  p.wait_for_timeout(1100);p.screenshot(path=str(pout/"live-desktop.jpg"),quality=93)
  a=p.evaluate("""()=>({attract:NFS_GAME.attract,gameRace:!!NFS_GAME.race,canvasCount:document.querySelectorAll('#threeRaceCanvas').length,canvasParent:document.querySelector('#threeRaceCanvas').parentElement.className,perf:NFSThreeRace.getPerf(),splashScroll:Math.max(0,document.querySelector('#splash').scrollHeight-innerHeight)})""")
  assert not a["gameRace"] and a["canvasCount"]==1 and a["perf"]["dpr"]<=1 and a["canvasParent"]=="attract-live-layer" and baseline==p.evaluate("JSON.stringify(NFS_GAME.save)"),a
  p.wait_for_timeout(1000);assert p.evaluate("NFS_GAME.attract.frames")>a["attract"]["frames"]
  p.screenshot(path=str(pout/"live-desktop-next.jpg"),quality=93)
  p.locator("#splashStart").click();p.locator("#mainMenu.show").wait_for();p.wait_for_timeout(900)
  assert p.evaluate("NFS_GAME.attract.state")=="leaving"
  p.screenshot(path=str(pout/"main-desktop.jpg"),quality=91)
  assert p.evaluate("document.querySelector('#threeRaceCanvas').parentElement===document.body")
  p.locator("#btnQuick").click();p.locator("#garageConfirm").click();p.locator("#stageScreen.show").wait_for()
  p.locator("[data-stage='2']").click();p.locator("#routeLayout").select_option("authentic")
  p.locator("#stageGo").click();p.locator("#raceLoading").wait_for(state="hidden")
  p.wait_for_timeout(500)
  assert p.evaluate("NFS_GAME.race.track.recordKey")=="islamabad-authentic1-steer1-drift2"
  assert p.evaluate("document.querySelectorAll('#threeRaceCanvas').length") == 1 and p.evaluate("getComputedStyle(document.querySelector('#threeRaceCanvas')).display")=="block"
  p.screenshot(path=str(pout/"race-after-live.jpg"),quality=90)
  print("desktop",a,"race",p.evaluate("NFSThreeRace.getPerf()"),"errors",errs,flush=True);assert not errs
  p.context.close()
  m=b.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=1,service_workers="block")
  m.goto(url,wait_until="domcontentloaded");m.wait_for_function("()=>!!window.NFS_GAME")
  m.wait_for_timeout(500);first=m.locator(".attract-gallery").get_attribute("data-current")
  m.screenshot(path=str(pout/"mobile-fallback.jpg"),quality=91)
  assert m.evaluate("document.querySelectorAll('#threeRaceCanvas').length")==0
  m.wait_for_timeout(7800);second=m.locator(".attract-gallery").get_attribute("data-current")
  assert first!=second,(first,second)
  m.locator("#splashStart").tap();m.locator("#mainMenu.show").wait_for();m.wait_for_timeout(900);m.screenshot(path=str(pout/"mobile-menu.jpg"),quality=91)
  print("mobile static rotation",first,"->",second,"no race renderer",flush=True)
  b.close()
 sv.shutdown()
