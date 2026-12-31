"""Actual browser legacy profile/24-car garage, race and credits regression."""
import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];(root/'scratch').mkdir(exist_ok=True)
retired=['e30','e46','city03','lancer','lancer03','w210','accord','potohar']
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as server:
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio']);p=b.new_page(viewport={'width':1024,'height':640},service_workers='block');errors=[];urls=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None);p.on('request',lambda r:urls.append(r.url));p.add_init_script("if(!localStorage.getItem('nfs2pk_save_v1'))localStorage.setItem('nfs2pk_save_v1',JSON.stringify({settings:{camera:'hood',mirror:true},carId:'e30',cash:275431,upgradeLevelVersion:2,upgrades:{e30:{engine:6}},liveries:{e30:{color:'#317342'}},champ:{active:true,round:2,carId:'w210',points:{You:5,Kamran:4},cars:{Kamran:'e46'}}}));");url=f'http://127.0.0.1:{server.server_port}/';p.goto(url,wait_until='domcontentloaded',timeout=180000);p.locator('#splashStart').wait_for(timeout=120000)
  state=p.evaluate("({ids:NFS_GAME.cars.map(c=>c.id),save:NFS_GAME.save})");assert len(state['ids'])==24 and not set(state['ids'])&set(retired);assert state['save']['carId']=='merc70' and state['save']['cash']==275431 and state['save']['retiredVehicles']['e30']['upgrades']['engine']==6 and state['save']['champ']['round']==2
  assert '24 real cars' in (p.locator('.splash').text_content() if p.locator('.splash').count() else p.locator('body').text_content()).lower()
  p.screenshot(path=str(root/'scratch/roster24-start.jpg'));p.locator('#splashStart').click(timeout=120000);p.locator('#btnGarage').click();p.locator('.garage-card').first.wait_for(timeout=30000);assert p.locator('.garage-card').count()==24;assert not p.locator('.garage-card').filter(has_text='BMW 320i').count();p.screenshot(path=str(root/'scratch/roster24-garage.jpg'))
  p.evaluate("NFS_GAME.save.settings.camera='hood';NFS_GAME.save.settings.mirror=true;NFS_GAME.startRace('quick',NFS_GAME.cars.findIndex(c=>c.id==='merc70'),0,{seed:970321})");p.locator('#raceLoading').wait_for(state='hidden',timeout=180000);p.locator('#cabinLookHint').wait_for(state='visible',timeout=30000);p.wait_for_timeout(400);r=p.evaluate("({player:NFS_GAME.race.player.car.id,rivals:NFS_GAME.race.rivals.map(r=>r.car.id),view:GTDriverCockpit.viewStatus()})");assert r['player']=='merc70' and all(x in state['ids'] for x in r['rivals']) and r['view']['active'];p.screenshot(path=str(root/'scratch/roster24-race.jpg'))
  assert not any(any(f'/assets/models/{id}.glb' in u or f'/assets/models/{id}-original.glb' in u for id in retired) for u in urls);assert not errors,errors
  p.goto(url+'credits.html',wait_until='domcontentloaded',timeout=30000);assert p.locator('tr[data-file^="assets/models/"]:not([data-file*="/people/"]):not([data-file*="/env/"])').count()==24
  print('Actual legacy profile migration, splash count, 24 garage cards, retained Murree/Karachi race grid and Credits records; no retired URLs or browser errors.',flush=True);b.close()
