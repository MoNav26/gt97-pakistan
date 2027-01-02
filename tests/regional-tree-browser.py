import http.server,threading,json,time,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
out=Path('scratch/vegetation-proof');out.mkdir(parents=True,exist_ok=True)
sha=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
ids=['karachi','lahore','islamabad','peshawar','quetta','murree','gwadar','saltrange','swat','hunza']
preferred={'karachi':'clifton','lahore':'iqbal_park','islamabad':'margalla','peshawar':'','quetta':'urak-valley','murree':'sunny-bank','gwadar':'harbour','saltrange':'kallar','swat':'orchard','hunza':'urak-valley'}
legacy='--legacy' in sys.argv
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet);threading.Thread(target=sv.serve_forever,daemon=True).start()
results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=(['--disable-webgl2'] if legacy else [])+['--mute-audio','--enable-gpu','--use-angle=d3d11','--force-high-performance-gpu'])
 context=b.new_context(viewport={'width':844 if legacy else 1280,'height':390 if legacy else 720},is_mobile=legacy,has_touch=legacy,service_workers='block')
 p=context.new_page();p.set_default_timeout(60000);errors=[];http=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text[:300]) if e.type=='error' else None)
 p.on('response',lambda r:http.append([r.status,r.url]) if r.status>=400 else None)
 p.goto(f'http://127.0.0.1:{sv.server_port}/',wait_until='domcontentloaded')
 p.locator('#splashStart').click(force=True);p.locator('#mainMenu.show').wait_for()
 p.evaluate("""()=>{window.g=NFS_GAME;Object.assign(g.save.settings,{music:false,sfx:false,camera:'chase',reducedMotion:true});
 const original=Districts.update;Districts.update=function(T,scene,...rest){const ret=original.call(this,T,scene,...rest);window.__treeCounts={};for(const m of scene.children){if(m.isInstancedMesh&&/District \\/ (spray|pine|leaf|trunk|stem|palmStem|regionTree_)/.test(m.name))window.__treeCounts[m.name]=[m.count,m.instanceMatrix.count]};return ret};
 const oldBlocks=GTCityBlocks.update;GTCityBlocks.update=function(scene,track,path,base,behind,low){const ret=oldBlocks.call(this,scene,track,path,base,behind,low);window.__groveCounts={low,route:track.route,surface:GTTerrain.surface(scene),visible:scene.children.filter(m=>m.name==='Hillside canopy'&&m.visible).length};return ret};}""")
 for city in (['hunza','gwadar'] if legacy else ['hunza','murree','swat','gwadar','saltrange','islamabad','quetta','peshawar','karachi','lahore']):
  i=ids.index(city)
  for layout in ('arcade','authentic'):
   start=time.monotonic();print(city,layout,'real race entry',flush=True);errors.clear();http.clear()
   p.set_viewport_size({'width':844 if legacy else 1280,'height':390 if legacy else 720})
   p.evaluate("""a=>{const q=a.legacy?'low':'high';NFSPlatform.set('quality',q);g.save.settings.quality=q;g.startRace('time',0,a.i,{layout:a.layout,seed:970321})}""",{'legacy':legacy,'i':i,'layout':layout})
   p.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
   actual=p.evaluate("()=>({id:g.race.stage.id,layout:g.race.track.route.layout,key:g.race.track.recordKey,error:NFSThreeRace.getError(),engine:THREE.REVISION})")
   assert actual['id']==city and actual['layout']==layout and str(actual['engine'])==('149' if legacy else '187'),actual
   # Real race entry, deterministic time-trial seed, no records completed. Matched camera station in both actual quality tiers.
   s=p.evaluate("""preferred=>{const r=g.race,zones=NFSTracks[r.stage.id].zones,z=zones.find(z=>z.id===preferred)||zones[Math.min(1,zones.length-1)];const k=Math.floor((z.startFrac+(z.endFrac-z.startFrac)*.43)*r.track.N);r.player.z=k*200;r.player.x=0;r.player.speed=0;r.startBanner=0;r.state='countdown';r.countdown=50;document.getElementById('countdown').style.visibility='hidden';NFSThreeRace.endShot();return {zone:z.id,k}}""",preferred[city])
   for tier in (['webgl1'] if legacy else ['high','low']):
    q='low' if legacy else tier;pref=f'{city}-{layout}-{tier}'
    if q=='low' and not legacy:
     # Runtime uses a genuine quality switch; GTTerrain rebuilds at low detail and GTCityBlocks follows its new surface identity.
     # Load the low texture variant too; not merely a smaller screenshot of a high-tier frame.
     p.evaluate("""async a=>{window.__highSurface=window.__groveCounts?.surface;NFSPlatform.set('quality','low');g.save.settings.quality='low';await GTBenchmark.load(THREE,g.race.stage.id);const r=g.race;r.player.z=a.k*200;NFSThreeRace.endShot()}""",s)
     p.set_viewport_size({'width':960,'height':540})
    p.wait_for_function("q=>NFSThreeRace.getPerf().tier===q&&window.__groveCounts?.low===(q==='low')&&window.__groveCounts?.route===g.race.track.route&&(q!=='low'||!window.__highSurface||window.__groveCounts?.surface!==window.__highSurface)",arg=q,timeout=30000)
    p.wait_for_timeout(250);p.screenshot(path=out/f'{pref}-zone.jpg',quality=87)
    metrics=p.evaluate("()=>({perf:NFSThreeRace.getPerf(),batches:window.__treeCounts,groves:window.__groveCounts?.visible,last_error:NFSThreeRace.getError()})")
    if city in ['gwadar','hunza']:
     other='makran' if city=='gwadar' else 'spur'
     p.evaluate("""id=>{const r=g.race,z=NFSTracks[r.stage.id].zones.find(z=>z.id===id);r.player.z=Math.floor((z.startFrac+(z.endFrac-z.startFrac)*.43)*r.track.N)*200;NFSThreeRace.endShot()}""",other)
     p.wait_for_timeout(250);p.screenshot(path=out/f'{pref}-exposed.jpg',quality=85)
     p.evaluate('k=>{g.race.player.z=k*200;NFSThreeRace.endShot()}',s['k'])
    case=dict(actual,**s,**metrics,tier=tier,errors=errors[:],http_errors=http[:],elapsed=round(time.monotonic()-start,1))
    assert not case['last_error'] and not case['errors'] and not case['http_errors'],case
    assert all(count<capacity for count,capacity in metrics['batches'].values()),metrics
    results.append(case);(out/('legacy-results.json' if legacy else 'results.json')).write_text(json.dumps({'commit':sha,'cases':results},indent=2));print(json.dumps(case),flush=True)
   p.evaluate("()=>{document.getElementById('countdown').style.visibility='';g.quitToMenu()}");p.locator('#mainMenu.show').wait_for()
 context.close();b.close()
sv.shutdown()
if legacy:sys.exit(0)
for layout in ['arcade','authentic']:
 for tier in ['high','low']:
  W=1760;cw=860;ch=480;gap=10;im=Image.new('RGB',(W,5*(ch+42)+70),'#101927');dr=ImageDraw.Draw(im)
  font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',24);title=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',30)
  dr.text((20,10),f'GT97 REGIONAL VEGETATION · {layout.upper()} · {tier.upper()} · NATIVE RENDER',font=title,fill='#f0d095')
  for j,city in enumerate(ids):
   f=out/f'{city}-{layout}-{tier}-zone.jpg';a=Image.open(f).convert('RGB');a.thumbnail((cw,ch));x=14+(j%2)*(cw+gap);y=58+(j//2)*(ch+42);dr.text((x,y),city.upper(),font=font,fill='white');im.paste(a,(x+(cw-a.width)//2,y+32))
  im.save(out/f'GT97-TREES-{layout.upper()}-{tier.upper()}.jpg',quality=90)

