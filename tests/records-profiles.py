import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root))) as sv:
 threading.Thread(target=sv.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
   ctx=browser.new_context(viewport={'width':360,'height':692},accept_downloads=True)
   page=ctx.new_page()
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script("""const origTimeout=window.setTimeout;window.setTimeout=(fn,ms,...args)=>origTimeout(fn,ms===6500?160:ms,...args);""")
   url=f'http://127.0.0.1:{sv.server_port}/'
   page.goto(url,wait_until='domcontentloaded')
   page.locator('#splashStart').wait_for()
   gallery=page.locator('.attract-gallery')
   initial=gallery.get_attribute('data-current')
   page.locator('.attract-shot.is-incoming.is-fading').wait_for(state='attached')
   page.wait_for_timeout(350)
   opacity=page.locator('.attract-shot.is-incoming').evaluate("e=>Number(getComputedStyle(e).opacity)")
   assert 0<opacity<1,opacity
   cities={initial,gallery.get_attribute("data-current")}
   for i in range(12):
    old=gallery.get_attribute('data-current')
    page.wait_for_function("old=>document.querySelector('.attract-gallery').dataset.current!==old",arg=old,timeout=5000)
    cities.add(gallery.get_attribute('data-current'))
    if len(cities)==6:break
   assert len(cities)==6,cities
   print('All six shuffled cities displayed with real opacity crossfade',cities,flush=True)
   page.emulate_media(reduced_motion='reduce')
   page.wait_for_timeout(500)
   fixed=gallery.get_attribute('data-current')
   page.wait_for_timeout(1700)
   assert gallery.get_attribute('data-current')==fixed
   page.locator('#splashStart').click()
   page.locator('#menuDriver').fill('First Driver')
   page.locator('#menuDriver').press('Enter')
   assert page.locator('#menuDriver').input_value()=='First Driver'
   page.evaluate("""()=>{NFS_GAME.save.cash=654321;NFS_GAME.save.runHistory=[{when:1700000000000,track:'karachi',mode:'quick',car:'civic96',driver:'QA',difficulty:'racer',total:123,bestLap:61,laps:2,completed:2,position:1,field:8,status:'Finished'},{when:1700000001000,track:'murree',mode:'time',car:'mehran',driver:'QA',difficulty:'racer',total:73,bestLap:73,laps:1,completed:1,position:1,field:1,status:'Finished'}]}""")
   page.locator('#btnRecords').click()
   assert page.locator('#recordsScreen').is_visible()
   assert page.locator('.record-row').count()==2
   page.locator('#recordTrack').select_option('murree')
   assert page.locator('.record-row').count()==1
   page.locator('#recordTrack').select_option('')
   page.locator('#recordSort').select_option('lap')
   assert 'Karachi' in page.locator('.record-row').first.inner_text()
   page.set_viewport_size({'width':1280,'height':720})
   page.locator('#recordTabProfiles').click()
   with page.expect_download() as d:
    page.locator('#profileExport').click()
   dl=d.value
   payload=json.loads(Path(dl.path()).read_text())
   assert payload['driver']=='First Driver'
   assert payload['save']['cash']==654321 and len(payload['save']['runHistory'])==2
   page.locator('#profileName').fill('Second Player')
   page.locator('#profileCreate').click()
   page.wait_for_function("()=>localStorage.getItem('nfs2pk_save_v1_active')?.startsWith('p-') && window.NFS_GAME?.save?.cash===350000")
   second=page.evaluate("localStorage.getItem('nfs2pk_save_v1_active')")
   page.locator('#splashStart').click()
   assert page.locator('#menuDriver').input_value()=='Second Player'
   page.locator('#menuDriver').fill('Second Driver');page.locator('#menuDriver').press('Enter')
   page.locator('#btnRecords').click()
   assert page.locator('.record-row').count()==0
   page.locator('#recordTabProfiles').click()
   page.evaluate("NFS_GAME.save.cash=444444")
   page.locator('#profileSelect').select_option('0')
   page.locator('#profileSwitch').click()
   page.wait_for_function("()=>localStorage.getItem('nfs2pk_save_v1_active')==='default' && window.NFS_GAME?.save?.cash===654321")
   page.locator('#splashStart').click()
   assert page.locator('#menuDriver').input_value()=='First Driver'
   page.locator('#btnRecords').click()
   assert page.locator('.record-row').count()==2
   page.locator('#recordTabProfiles').click()
   page.on('dialog',lambda d:d.accept())
   page.locator('#profileFile').set_input_files({'name':'export.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
   page.wait_for_function("()=>localStorage.getItem('nfs2pk_save_v1_active')?.startsWith('p-') && window.NFS_GAME?.save?.cash===654321")
   imported=page.evaluate("localStorage.getItem('nfs2pk_save_v1_active')")
   assert imported!=second
   assert page.evaluate("id=>JSON.parse(localStorage.getItem('nfs2pk_save_v1_slot_'+id)).cash",second)==444444
   assert page.evaluate("NFS_GAME.save.runHistory.length")==2
   page.locator('#splashStart').click();page.locator('#btnRecords').click()
   page.locator('#recordScope').select_option('all')
   assert page.locator('.record-row').count()==4
   page.locator('#recordScope').select_option('current')
   assert page.locator('.record-row').count()==2
   print('Profile create, independent progress, switch, export and import-as-new all passed',flush=True)
   assert not errors,errors
   browser.close()
 finally:sv.shutdown()
