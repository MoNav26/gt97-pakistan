"""Verify real streamed audio, region queues, controls, fallback and provenance."""
from pathlib import Path
import functools, http.server, threading, json, re, hashlib, sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'scratch'/'ost-expansion-proof';OUT.mkdir(exist_ok=True,parents=True)
manifest=json.loads((ROOT/'assets/ost/expansion-source.json').read_text('utf8'))
for track in manifest['tracks']:
 p=ROOT/track['asset'];assert hashlib.sha256(p.read_bytes()).hexdigest()==track['assetSHA256']
 assert track['decodedPeakDbFS']<0 and track['waveformCorrelation']>.985
assert len(list((ROOT/'assets/ost').glob('*.m4a')))==22
html=(ROOT/'index.html').read_text('utf8'); assert "!['menu','recap','midnight'].includes(k)" in html
assert "menu:['midnight','horizon','suite']" in html
assert 'assets/ost/' in (ROOT/'nfs-sw.js').read_text('utf8') # original range-aware no-partial cache policy
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def handle(self):
  try:super().handle()
  except (ConnectionResetError,ConnectionAbortedError,BrokenPipeError):pass
handler=functools.partial(Quiet,directory=str(ROOT)); server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler);threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
regions={'gwadar':('18 Midnight on the Makran','11 Salt Spray Chase'),'saltrange':('19 Salt Range Sprint','21 Blacked Out Mirrors'),'swat':('20 Passage Through the Bazaar','16 Rubab at Redline'),'hunza':('22 Velocity at Altitude','14 Crest of the Ridge')}
results=[]
def song(page,title,play=True):
 page.wait_for_function("title=>NFSAudio.getTrackerState().track===title && NFSAudio.getTrackerState().recording",arg=title,timeout=20000)
 if play:page.wait_for_function("()=>NFSAudio.getTrackerState().seconds>.12",timeout=20000)
 return page.evaluate('NFSAudio.getTrackerState()')
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1280,'height':720},service_workers='block',reduced_motion='reduce');p=ctx.new_page();errs=[];bad=[]
 p.on('pageerror',lambda e:errs.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and '/assets/ost/' in r.url else None)
 p.add_init_script("""(()=>{const Original=window.Audio;window.__audioDecks=[];window.Audio=function(...args){const el=new Original(...args);window.__audioDecks.push(el);return el;};window.Audio.prototype=Original.prototype;})()""")
 p.goto(url,wait_until='domcontentloaded',timeout=90000);p.wait_for_function('()=>!!window.NFS_GAME');p.evaluate("Object.assign(NFS_GAME.save.settings,{music:true,sfx:false,quality:'low',musicVol:.7,reducedMotion:true})");p.locator('#splashStart').click(timeout=90000)
 song(p,'01 Sunlight on Chrome');p.locator('#ostMenu').click();p.locator('#ostPanel [data-song=next]').click();song(p,'17 Midnight on the Grand Trunk');p.screenshot(path=OUT/'menu-vocal-alternate.jpg',quality=90);p.locator('#ostPanel [data-song=prev]').click();song(p,'01 Sunlight on Chrome');p.locator('#ostPanel [data-song=close]').click()
 for city,(primary,alternate) in regions.items():
  p.evaluate("id=>NFS_GAME.startRace('time',0,NFS_GAME.stages.findIndex(s=>s.id===id),{layout:'arcade',seed:970321,laps:1})",city)
  p.locator('#raceLoading').wait_for(state='hidden',timeout=140000);p.locator('#ostKey').wait_for(state='visible',timeout=140000);state=song(p,primary);assert p.evaluate('NFS_GAME.race.stage.id')==city
  p.wait_for_function('()=>NFS_GAME.race.time>.35',timeout=20000);p.locator('#ostKey').click();p.wait_for_function("title=>document.querySelector('#ostTitle').textContent===title",arg=primary,timeout=10000);p.screenshot(path=OUT/(city+'-primary.jpg'),quality=90)
  p.locator('#ostPanel [data-song=next]').click();song(p,alternate)
  p.locator('#ostPanel [data-song=toggle]').click();p.wait_for_function('()=>NFSAudio.getTrackerState().paused');before=p.evaluate('NFSAudio.getTrackerState().seconds');p.wait_for_timeout(500);after=p.evaluate('NFSAudio.getTrackerState().seconds');assert abs(after-before)<.1,(city,before,after)
  p.keyboard.press('Backslash');p.wait_for_function('()=>!NFSAudio.getTrackerState().paused');p.wait_for_function('t=>NFSAudio.getTrackerState().seconds>t+.05',arg=after)
  p.keyboard.press('BracketLeft');song(p,primary)
  p.keyboard.press('BracketRight');song(p,alternate)
  # Actual media element ended-event wiring drives the same continuation path.
  p.evaluate("window.__audioDecks[0].dispatchEvent(new Event('ended'))")
  p.wait_for_function("name=>NFSAudio.getTrackerState().track!==name && NFSAudio.getTrackerState().recording",arg=alternate,timeout=10000)
  nextstate=p.evaluate('NFSAudio.getTrackerState()');assert not nextstate['track'].startswith(('01 ','08 ','17 ')),nextstate
  if city=='hunza':
   # Local queue is now exhausted; the next end must enter the full race pool.
   assert nextstate['track']=='21 Blacked Out Mirrors';p.evaluate("window.__audioDecks[0].dispatchEvent(new Event('ended'))");p.wait_for_function("()=>NFSAudio.getTrackerState().track!=='21 Blacked Out Mirrors' && NFSAudio.getTrackerState().recording",timeout=10000);shuffled=p.evaluate('NFSAudio.getTrackerState()');assert not shuffled['track'].startswith(('01 ','08 ','17 '));print('Race-wide shuffle after local queue:',shuffled['track'],flush=True)
   p.set_viewport_size({'width':844,'height':390});p.wait_for_timeout(400);p.screenshot(path=OUT/'hunza-mobile-landscape.jpg',quality=90);p.set_viewport_size({'width':1280,'height':720})
  results.append({'city':city,'primary':state['track'],'alternate':alternate,'nextAfterEnded':nextstate['track'],'secondsAtPrimary':state['seconds'],'pauseResume':True,'keyboard':True})
  print(results[-1],flush=True);p.evaluate('NFS_GAME.quitToMenu()');p.wait_for_function("()=>NFS_GAME.screen==='mainMenu'",timeout=20000)
 assert not errs,errs;assert not bad,bad;ctx.close()
 # New context: a failed network recording must use the mapped regional synth,
 # never stall or fetch protected or third-party audio.
 ctx=b.new_context(viewport={'width':900,'height':590},service_workers='block');p=ctx.new_page();p.route('**/assets/ost/**',lambda route:route.abort())
 p.goto(url,wait_until='domcontentloaded',timeout=90000);p.wait_for_function('()=>!!window.NFS_GAME');p.evaluate("Object.assign(NFS_GAME.save.settings,{music:true,sfx:false,quality:'low'})");p.locator('#splashStart').click(timeout=90000)
 p.evaluate("NFSAudio.playRadio('hunza')");p.wait_for_function('()=>{let s=NFSAudio.getTrackerState();return s.active&&!s.recording&&s.bpm===84}',timeout=20000);fallback=p.evaluate('NFSAudio.getTrackerState()');assert fallback['active'] and fallback['bpm']==84
 ctx.close();b.close()
(OUT/'results.json').write_text(json.dumps({'regions':results,'fallback':fallback,'pageErrors':errs,'failedAudioResponses':bad},indent=2)+'\n',encoding='utf8');server.shutdown();print('Streamed expansion audio and transport passed; regional synth fallback works.',flush=True)
