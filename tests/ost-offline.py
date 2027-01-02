"""Real service worker: recording requests bypass partial cache, offline regional radio still works."""
from pathlib import Path
import functools,http.server,threading,json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'scratch'/'ost-expansion-proof';OUT.mkdir(exist_ok=True,parents=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,ConnectionAbortedError,BrokenPipeError):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
expected={'gwadar':('18 Midnight on the Makran',112),'saltrange':('19 Salt Range Sprint',72),'swat':('20 Passage Through the Bazaar',86),'hunza':('22 Velocity at Altitude',84)};seen=[];fallbacks=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader']);ctx=b.new_context(viewport={'width':900,'height':590},reduced_motion='reduce');p=ctx.new_page();cdp=ctx.new_cdp_session(p);cdp.send('Network.setCacheDisabled',{'cacheDisabled':True});p.on('response',lambda r:seen.append({'url':r.url.split('/')[-1],'status':r.status}) if '/assets/ost/' in r.url else None)
 p.goto(url,wait_until='domcontentloaded',timeout=120000);p.wait_for_function('()=>!!window.NFS_GAME');p.evaluate("Object.assign(NFS_GAME.save.settings,{music:true,sfx:false,quality:'low'})");p.locator('#splashStart').click(timeout=90000)
 p.evaluate('navigator.serviceWorker.ready');p.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=180000)
 def check(title):
  p.wait_for_function('title=>{let s=NFSAudio.getTrackerState();return s.track===title && s.recording && s.seconds>.1}',arg=title,timeout=25000)
 p.evaluate("NFSAudio.playRadio('menu')");check('01 Sunlight on Chrome');p.evaluate("NFSAudio.transport('next')");check('17 Midnight on the Grand Trunk')
 for id,(title,bpm) in expected.items():p.evaluate('id=>NFSAudio.playRadio(id)',id);check(title)
 p.evaluate("NFSAudio.playRadio('gwadar')");check(expected['gwadar'][0]);p.evaluate("NFSAudio.transport('next')");check('11 Salt Spray Chase');p.evaluate("NFSAudio.transport('next')");check('21 Blacked Out Mirrors')
 expected_files={'midnight.m4a','gwadar.m4a','saltrange.m4a','swat.m4a','hunza.m4a','blacked.m4a'};assert expected_files<={r['url'] for r in seen if r['status'] in (200,206)},seen
 keys=p.evaluate("async()=>{let all=[];for(const name of await caches.keys()){let c=await caches.open(name);all.push({name,paths:(await c.keys()).map(r=>new URL(r.url).pathname)})}return all}");assert len(keys)>0 and any('/index.html' in k['paths'] for k in keys),keys;assert not any('/assets/ost/' in path for k in keys for path in k['paths'])
 print('SW controlled, all six new recorded media loaded online; no OST partial/full cache records.',flush=True)
 p.close();server.shutdown();server.server_close();ctx.set_offline(True);p=ctx.new_page();cdp=ctx.new_cdp_session(p);cdp.send('Network.setCacheDisabled',{'cacheDisabled':True});
 # Some Chromium/Playwright network simulations keep navigator.onLine true
 # because the host NIC is still connected. The server is genuinely stopped;
 # explicitly model the browser's physical-disconnect flag, not its network.
 p.add_init_script("Object.defineProperty(Navigator.prototype,'onLine',{get:()=>false,configurable:true})");p.goto(url,wait_until='domcontentloaded',timeout=90000);p.wait_for_function('()=>!!window.NFS_GAME && !!navigator.serviceWorker.controller',timeout=90000);p.evaluate("Object.assign(NFS_GAME.save.settings,{music:true,sfx:false,quality:'low'})");p.locator('#splashStart').click(timeout=90000);assert p.evaluate('navigator.onLine') is False
 for id,(title,bpm) in expected.items():
  p.evaluate('id=>NFSAudio.playRadio(id)',id);print('Offline',id,p.evaluate('NFSAudio.getTrackerState()'),flush=True);p.wait_for_function('bpm=>{let s=NFSAudio.getTrackerState();return s.active && !s.recording && s.bpm===bpm}',arg=bpm,timeout=20000);fallbacks.append({'stage':id,**p.evaluate('NFSAudio.getTrackerState()')})
 p.locator('#ostMenu').click();p.screenshot(path=OUT/'sw-offline-fallback.jpg',quality=90);ctx.close();b.close()
(OUT/'offline-results.json').write_text(json.dumps({'onlineMediaResponses':seen,'cacheNames':[k['name'] for k in keys],'cachedRecordedMedia':False,'testServerStopped':True,'browserOfflineStatusModelled':True,'offlineFallbacks':fallbacks},indent=2)+'\n',encoding='utf8');print('Actual offline navigation and 4 expansion synth fallbacks passed.',flush=True)
