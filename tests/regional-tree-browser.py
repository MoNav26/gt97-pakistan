import http.server,threading,json,time,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
out=Path('scratch/vegetation-proof');out.mkdir(parents=True,exist_ok=True)
sha=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
ids=['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza']
preferred={'karachi':'clifton','lahore':'iqbal_park','islamabad':'margalla','peshawar':'','quetta':'urak-valley','murree':'sunny-bank','gwadar':'harbour','saltrange':'kallar','swat':'orchard','hunza':'urak-valley'}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet);threading.Thread(target=sv.serve_forever,daemon=True).start()
results=[]
def tier_run(b,mob,legacy=False):
 context=b.new_context(viewport={'width':844 if mob else 1280,'height':390 if mob else 720},is_mobile=mob,has_touch=mob,service_workers='block')
 p=context.new_page();p.set_default_timeout(60000);errors=[];http=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text[:300]) if e.type=='error' else None)
 p.on('response',lambda r:http.append([r.status,r.url]) if r.status>=400 else None)
 p.goto(f'http://127.0.0.1:{sv.server_port}/'+('?engine=webgl1' if legacy else ''),wait_until='domcontentloaded')
 p.locator('#splashStart').click(force=True);p.locator('#mainMenu.show').wait_for()
 p.evaluate("m=>{window.g=NFS_GAME;Object.assign(g.save.settings,{music:false,sfx:false,quality:m?'low':'high',camera:'chase',reducedMotion:true})}",mob)
 for city in ids:
  i=['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza'].index(city)
  for layout in ('arcade','authentic'):
   pref=f'{city}-{layout}-'+('webgl1' if legacy else 'low' if mob else 'high');print(pref,'loading',flush=True);errors.clear();http.clear()
   p.locator('#btnQuick').click();p.locator('#garageConfirm').click();p.locator('#stageScreen.show').wait_for()
   p.locator(f'[data-stage="{i}"]').click();p.locator('#routeLayout').select_option(layout)
   p.locator('#stageGo').click();p.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
   actual=p.evaluate("()=>({id:g.race.stage.id,layout:g.race.track.route.layout,key:g.race.track.recordKey,error:NFSThreeRace.getError(),perf:NFSThreeRace.getPerf(),engine:THREE.REVISION})")
   assert actual['id']==city and actual['layout']==layout,actual
   p.screenshot(path=out/f'{pref}-grid.jpg',quality=80)
   # Matched in each layout/tier: same deterministic zone and distance, with no actual save or time records.
   s=p.evaluate("""preferred=>{const r=g.race,zones=NFSTracks[r.stage.id].zones,zone=zones.find(z=>z.id===preferred)||zones[Math.min(1,zones.length-1)];const k=Math.floor((zone.startFrac+(zone.endFrac-zone.startFrac)*.43)*r.track.N);r.track.traffic=[];r.player.z=k*200;r.player.x=0;r.player.speed=0;r.startBanner=0;r.rivals.forEach(x=>x.finished=true);r.state='countdown';r.countdown=50;document.getElementById('countdown').style.visibility='hidden';NFSThreeRace.endShot();return {zone:zone.id,k}}""",preferred[city])
   p.wait_for_timeout(650);p.screenshot(path=out/f'{pref}-zone.jpg',quality=88)
   if city in ['gwadar','hunza']:
    other='makran' if city=='gwadar' else 'spur'
    p.evaluate("""id=>{const r=g.race,z=NFSTracks[r.stage.id].zones.find(z=>z.id===id);r.player.z=Math.floor((z.startFrac+(z.endFrac-z.startFrac)*.43)*r.track.N)*200;NFSThreeRace.endShot()}""",other)
    p.wait_for_timeout(450);p.screenshot(path=out/f'{pref}-exposed.jpg',quality=85)
   actual.update(s);actual.update({'tier':pref.split('-')[-1],'errors':errors[:],'http_errors':http[:],'last_error':p.evaluate('()=>NFSThreeRace.getError()'),'perf_after':p.evaluate('()=>NFSThreeRace.getPerf()')})
   print(json.dumps(actual),flush=True);results.append(actual);(out/('legacy-results.json' if legacy else 'results.json')).write_text(json.dumps({'commit':sha,'cases':results},indent=2))
   p.evaluate("()=>{document.getElementById('countdown').style.visibility='';g.quitToMenu()}");p.locator('#mainMenu.show').wait_for()
 context.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-gpu','--use-angle=d3d11','--force-high-performance-gpu'])
 if '--legacy' in sys.argv:
  ids[:]=['gwadar','hunza'];tier_run(b,True,True)
 else:
  for mob in [False,True]:tier_run(b,mob)
 b.close()
sv.shutdown()
if '--legacy' in sys.argv:sys.exit(0)
# One two-column proof per layout/tier, from actual game entry. Keep uncropped originals.
for layout in ['arcade','authentic']:
 for tier in ['high','low']:
  W=1760;cw=860;ch=480;gap=10;im=Image.new('RGB',(W,5*(ch+42)+70),'#101927');dr=ImageDraw.Draw(im)
  font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',24);title=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',30)
  dr.text((20,10),f'GT97 REGIONAL VEGETATION · {layout.upper()} · {tier.upper()} · NATIVE RENDER',font=title,fill='#f0d095')
  for j,city in enumerate(ids):
   f=out/f'{city}-{layout}-{tier}-zone.jpg';a=Image.open(f).convert('RGB');a.thumbnail((cw,ch));x=14+(j%2)*(cw+gap);y=58+(j//2)*(ch+42);dr.text((x,y),city.upper(),font=font,fill='white');im.paste(a,(x+(cw-a.width)//2,y+32))
  im.save(out/f'GT97-TREES-{layout.upper()}-{tier.upper()}.jpg',quality=90)
