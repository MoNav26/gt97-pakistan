from pathlib import Path
import functools,http.server,threading,json
from playwright.sync_api import sync_playwright
root=Path.cwd(); out=root/'scratch';out.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
metrics=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required'])
 c=b.new_context(viewport={'width':960,'height':540},service_workers='block');p=c.new_page();p.set_default_timeout(60000);err=[];p.on('pageerror',lambda e:err.append(str(e)))
 p.add_init_script('''(()=>{const ac=AudioContext, con=AudioNode.prototype.connect;window.probes=[];AudioNode.prototype.connect=function(dest,...args){if(dest===this.context.destination){const a=this.context.createAnalyser();a.fftSize=2048;con.call(this,a);window.probes.push({ctx:this.context,a});}return con.call(this,dest,...args)};window.measure=()=>probes.map(({ctx,a})=>{const f=new Float32Array(a.fftSize);a.getFloatTimeDomainData(f);return {state:ctx.state,rms:Math.sqrt(f.reduce((s,x)=>s+x*x,0)/f.length)}});})();''')
 p.goto(f'http://127.0.0.1:{s.server_port}/',wait_until='domcontentloaded');p.locator('#splashStart').click(force=True);p.locator('#mainMenu.show').wait_for();p.evaluate('''()=>{window.g=NFS_GAME;Object.assign(g.save.settings,{music:false,sfx:true,volume:.8,sfxVol:.9,ambVol:.75,quality:'low'});NFSAudio.setSettings(g.save.settings);NFSPlatform.set('quality','low');g.startRace('quick',0,0,{layout:'arcade',seed:970321})}''');p.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
 p.evaluate("()=>{g.race.state='racing';g.race.countdown=0;g.race.player.speed=75}");p.keyboard.down('ArrowUp');p.wait_for_timeout(600);p.keyboard.up('ArrowUp')
 def measure(label,paused,audible):
  p.wait_for_timeout(350);m=p.evaluate('()=>({screen:g.screen,stats:NFSAudioExt.getStats(),rms:measure(),z:g.race?.player.z})');metrics.append([label,m]);print(label,m,flush=True);assert m['stats']['racePaused']==paused,m
  ext=m['rms'][-1]['rms'];assert (ext>.001 if audible else ext<.000001),(label,ext)
 measure('moving',False,True)
 p.keyboard.press('Escape');p.locator('#pause.show').wait_for();measure('keyboard pause',True,False);p.screenshot(path=out/'pause-audio-paused.jpg',quality=90)
 p.keyboard.press('ArrowUp');p.evaluate("()=>window.dispatchEvent(new PointerEvent('pointerdown'))");p.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))");measure('gesture and visibility while paused',True,False)
 p.locator('#pauseOptions').click(force=True);p.locator('#options.show').wait_for();p.locator('[data-options-view=audio]').click(force=True);p.locator('#optSfx').click(force=True);p.locator('#optSfx').click(force=True);p.locator('#optVolume').evaluate("el=>{el.value='70';el.dispatchEvent(new Event('input',{bubbles:true}))}");measure('Options change while paused',True,False);assert p.evaluate('()=>g.save.settings.sfx')
 p.locator('#optionsBack').click(force=True);p.locator('#pause.show').wait_for();p.locator('#pauseResume').click(force=True);measure('resume',False,True);p.screenshot(path=out/'pause-audio-resumed.jpg',quality=90)
 p.locator('#hudPauseDesk').click(force=True);measure('HUD pause',True,False);p.locator('#pauseRestart').click(force=True);p.locator('#raceLoading').wait_for(state='hidden',timeout=120000);p.evaluate("()=>{g.race.state='racing';g.race.countdown=0;g.race.player.speed=60}");measure('restart from pause',False,True)
 p.keyboard.press('Escape');measure('pause before Quit',True,False);p.locator('#pauseQuit').click(force=True);p.locator('#mainMenu.show').wait_for();measure('Quit from pause',True,False)
 assert not err,err
 c.close();b.close()
(out/'pause-audio-native.json').write_text(json.dumps(metrics,indent=2));s.shutdown()
