"""Optional real-browser circuit-board regression. Run from repo root:
  python -m pip install playwright
  python -B tests/circuit-ui.py
Requires Chrome (or set GT_BROWSER_CHANNEL to an installed Playwright channel).
Artifacts are written under scratch/authentic-results.
"""
import http.server,threading,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path("scratch/authentic-results");out.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(("127.0.0.1",0),Quiet) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel=os.environ.get("GT_BROWSER_CHANNEL","chrome"),headless=True,args=["--mute-audio","--enable-gpu","--force-high-performance-gpu"]+(["--use-angle=d3d11"] if os.name=="nt" else []))
  results=[]
  for name,w,h,touch in [("desktop",1280,720,False),("phone",390,844,True),("compact-phone",360,640,True),("landscape",844,390,True)]:
   context=browser.new_context(viewport={"width":w,"height":h},is_mobile=touch,has_touch=touch,service_workers="block")
   p=context.new_page();p.set_default_timeout(90000);errors=[]
   p.on("pageerror",lambda e:errors.append(str(e)))
   p.goto(f"http://127.0.0.1:{sv.server_port}/?visual-test",wait_until="domcontentloaded")
   p.locator("#splashStart").click(force=True);p.locator("#mainMenu.show").wait_for()
   p.locator("#btnQuick").click();p.locator("#garageConfirm").click()
   p.locator("#stageScreen.show").wait_for()
   if name=="desktop":
    # Verify availability follows actual loaded route data, never a dummy variation.
    for n in range(6):
     p.locator(f"[data-stage='{n}']").click()
     available=p.evaluate("""n=>{let city=['karachi','lahore','islamabad','peshawar','quetta','murree'][n];return !!window.GTAuthenticDEM?.[city]&&!!window.GTAuthenticPaths?.[city]}""",n)
     assert p.locator("#routeLayout option[value=authentic]").is_enabled()==available
     if available:
      p.locator("#routeLayout").select_option("authentic")
      assert p.locator("#routeLayout").input_value()=="authentic"
   p.locator("[data-stage='5']").click()
   p.locator("#routeLayout").select_option("authentic")
   p.locator("#stageInfo").evaluate("(e)=>e.open=false") if name!='desktop' else None
   p.evaluate("document.getElementById('stageScreen').scrollTop=0")
   p.wait_for_timeout(500);p.screenshot(path=str(out/f"circuit-ui-{name}.jpg"),quality=90)
   result=p.evaluate("""()=>{const q=(id)=>document.querySelector(id);const r=(el)=>{let b=el.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]};const s=q('#stageScreen'),l=q('#stageList'),m=q('#mapCanvas'),d=q('.stage-detail'),c=q('#routeLayout'),g=q('#stageGo');return {viewport:[innerWidth,innerHeight],stage:r(s),stageScroll:Math.max(0,s.scrollHeight-s.clientHeight),detailScroll:Math.max(0,d.scrollHeight-d.clientHeight),cards:[...l.children].map(r),layout:r(c),map:r(m),race:r(g),cols:getComputedStyle(l).gridTemplateColumns,route:c.value,length:q('#stageLength').textContent,authenticAvailable:!c.options[1].disabled,errors:[]}}""")
   result["name"]=name;result["errors"]=errors[:]; print(json.dumps(result),flush=True)
   assert result["route"]=="authentic" and result["length"]=="4.9 km" and not errors
   assert len(result["cards"])==6
   assert all(x>=-1 and y>=-1 and x+cw<=w+1 and y+ch<=h+1 for x,y,cw,ch in result["cards"])
   assert result["race"][1]+result["race"][3]<=h+1
   assert result["layout"][1]+result["layout"][3]<=h+1
   assert result["stageScroll"]<=12 and result["detailScroll"]<=12
   if name=="desktop":
    assert p.locator("#stageFeatures").is_visible();p.locator("#stageInfo summary").click();assert not p.locator("#stageFeatures").is_visible()
    p.locator("[data-stage='4']").click();p.keyboard.press("ArrowRight")
    assert p.locator("[data-stage='5']").get_attribute("aria-selected")=="true"
    p.locator("#routeLayout").select_option("arcade");assert p.locator("#stageLength").text_content()=="6.0 km",p.locator("#stageLength").inner_text()
    p.locator("#routeLayout").select_option("authentic")
    p.locator("#stageGo").click();p.locator("#raceLoading").wait_for(state="hidden")
    assert p.evaluate("NFS_GAME.race.track.recordKey")=="murree-authentic1"
   results.append(result);context.close()
  browser.close()
 sv.shutdown()
 (out/"circuit-ui-test.json").write_text(json.dumps(results,indent=2))
