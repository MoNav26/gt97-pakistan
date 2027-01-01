"""Browser tests and matched GT97 garage snapshots for the consolidated appearance controls."""
from pathlib import Path
import functools, http.server, threading, subprocess, json, os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
baseline=subprocess.check_output(['git','show','6ecfd25:index.html'],cwd=root)
integration=os.environ.get('GT88_INTEGRATION')=='1'
out=root/'screenshots'/('v88-appearance' if integration else 'garage-color-ui')
out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/?baseline=1':
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(baseline)));self.end_headers();self.wfile.write(baseline)
  else:super().do_GET()
def wait(pg,predicate):
 for _ in range(180):
  if pg.evaluate(predicate):return
  pg.wait_for_timeout(200)
 raise AssertionError(predicate)
def launch(pg,url):
 errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.goto(url,wait_until='domcontentloaded',timeout=60000)
 wait(pg,'!!window.NFS_GAME')
 pg.evaluate("""()=>{Object.assign(NFS_GAME.save.settings,{music:false,sfx:false,quality:'low',reducedMotion:true});const old=NFSThreeShowroom.render;NFSThreeShowroom.render=function(...args){const ok=old.apply(this,args);if(ok)window.lastGarage={id:args[1].id,color:args[2],livery:args[3].livery};return ok;}}""")
 pg.locator('#splashStart').click(timeout=45000)
 pg.locator('#btnGarage').click(timeout=45000)
 wait(pg,"NFS_GAME.screen==='garage'")
 pg.evaluate("NFS_GAME.setCar(NFS_GAME.cars.findIndex(c=>c.id==='civic96'))")
 wait(pg,"window.lastGarage?.id==='civic96'")
 return errors
def capture(pg,tag):
 pg.locator('.preview-paint-bay').scroll_into_view_if_needed()
 pg.screenshot(path=out/(tag+'.jpg'),quality=88,animations='disabled')
 dims=pg.locator('.preview-paint-bay').bounding_box()
 pg.locator('.preview-paint-bay').screenshot(path=out/(tag+'-panel.jpg'),quality=88,animations='disabled')
 return {"panelHeight":round(dims['height']),"viewport":pg.viewport_size}
def color(pg,hex):
 el=pg.locator('#appearanceHex')
 el.fill(hex);el.press('Tab')
 assert el.input_value()==hex,el.input_value()
def target(pg,name):
 pg.locator('#appearanceTarget').select_option(name)
 assert pg.locator('#appearanceTarget').input_value()==name
def livery(pg):return pg.evaluate("NFS_GAME.save.liveries.civic96")
def main():
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/';results={}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
   for name,size,mobile in [('desktop',{'width':1440,'height':900},False),('portrait',{'width':390,'height':844},True),('landscape',{'width':844,'height':390},True)]:
    opts={'viewport':size,'service_workers':'block','device_scale_factor':1}
    if mobile:opts.update(has_touch=True,is_mobile=True,user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')
    results[name]={}
    if not integration:
     pg=b.new_page(**opts);old_err=launch(pg,url+'?baseline=1')
     results[name]['before']=capture(pg,name+'-before')
     assert not old_err,old_err
     pg.close()
    pg=b.new_page(**opts);err=launch(pg,url)
    results[name]['after']=capture(pg,name+'-after-body')
    if not integration:assert results[name]['after']['panelHeight']<results[name]['before']['panelHeight'],results[name]
    if integration:assert pg.locator('meta[name=application-version]').get_attribute('content')=='88.0'
    assert pg.locator('#appearanceTarget').count()==1 and pg.locator('#appearancePalette').count()==1
    assert pg.locator('.preview-paint-bay input[type=color]').count()==0
    assert pg.locator('#appearanceContext label:visible').count()==1
    if mobile:
     # Tap through the real touch target, not a state-only change.
     swatch=pg.locator('#appearancePalette [data-color="4"]')
     swatch.scroll_into_view_if_needed();box=swatch.bounding_box()
     pg.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
     assert livery(pg)['preset']==4
     target(pg,'rimColor');pg.locator('#rimStylePicker').select_option('rally-disc')
     assert livery(pg)['rimStyle']=='rally-disc'
     assert pg.locator('#appearanceContext label:visible').count()==2
     capture(pg,name+'-after-wheels')
     target(pg,'tintColor');pg.locator('#appearancePalette [data-appearance-color="#ff0000"]').tap()
     assert livery(pg)['tintColor']=='#ff0000'
     assert pg.locator('#appearanceContext label:visible').count()==1
     pg.locator('#appearanceReset').tap()
     assert livery(pg)['tintStrength']==0
    else:
     p=pg.locator('#appearancePalette [data-color="1"]')
     p.click();assert livery(pg)['preset']==1 and livery(pg)['color'] is None
     color(pg,'#1255cc');pg.locator('#appearanceOption').select_option('matte')
     wait(pg,"window.lastGarage?.color==='#1255cc'&&window.lastGarage.livery.bodyFinish==='matte'")
     pg.locator('#appearanceH').fill('90');pg.locator('#appearanceH').press('ArrowUp');pg.locator('#appearanceH').press('Tab')
     assert pg.evaluate("NFS_GAME.screen==='garage'&&NFS_GAME.save.carId==='civic96'")
     assert livery(pg)['color']!='#1255cc'
     pg.locator('#appearanceWheel').focus();old=livery(pg)['color'];pg.keyboard.press('ArrowRight');assert livery(pg)['color']!=old
     color(pg,'#1255cc');target(pg,'rimColor')
     color(pg,'#ffbb00');pg.locator('#appearanceOption').select_option('polished');pg.locator('#rimStylePicker').select_option('split-five')
     assert pg.locator('#rimStylePicker option').count()==11
     wait(pg,"window.lastGarage?.livery.rimStyle==='split-five'&&window.lastGarage.livery.rimColor==='#ffbb00'")
     assert pg.locator('#appearanceContext label:visible').count()==2
     capture(pg,name+'-after-wheels')
     target(pg,'underColor');pg.locator('#appearancePalette [data-appearance-color="#ff00ff"]').click();pg.locator('#appearanceOption').select_option('music')
     assert livery(pg)['underMode']=='music'
     target(pg,'cabinColor');pg.locator('#appearancePalette [data-appearance-color="#00ffff"]').click();pg.locator('#appearanceOption').select_option('pulse')
     assert livery(pg)['cabinMode']=='pulse'
     target(pg,'tintColor');color(pg,'#703b9c');assert livery(pg)['tintStrength']==.45
     capture(pg,name+'-after-tint')
     target(pg,'rimColor');pg.locator('#rimStylePicker').focus()
     pg.evaluate("""()=>{const old=NFSPlatform.getMenuButtons;let count=0;NFSPlatform.getMenuButtons=()=>{if(count++===0)return {right:true};NFSPlatform.getMenuButtons=old;return {};}}""")
     wait(pg,"NFS_GAME.save.liveries.civic96.rimStyle==='rally-disc'")
     pg.locator('#rimStylePicker').select_option('split-five')
     pg.reload(wait_until='domcontentloaded')
     wait(pg,'!!window.NFS_GAME')
     assert livery(pg)['color']=='#1255cc' and livery(pg)['rimColor']=='#ffbb00' and livery(pg)['rimStyle']=='split-five'
     assert livery(pg)['underMode']=='music' and livery(pg)['cabinMode']=='pulse' and livery(pg)['tintStrength']==.45
     pg.locator('#splashStart').click();pg.locator('#btnGarage').click()
     target(pg,'rimColor');assert pg.locator('#rimStylePicker').input_value()=='split-five'
     pg.locator('#appearanceReset').click()
     assert livery(pg)['rimStyle']=='factory' and livery(pg)['rimColor'] is None and livery(pg)['rimFinish']=='factory'
    assert not err,err
    results[name]['passed']=True
    print(name,results[name],flush=True)
    pg.close()
   b.close()
 finally:server.shutdown()
 (out/'results.json').write_text(json.dumps(results,indent=2))
if __name__=='__main__':main()
