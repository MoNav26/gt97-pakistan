"""Check the real opened music transport layout on desktop and touch HUDs."""
import functools
import http.server
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(page, anchor, racing):
    button = page.locator(anchor)
    panel = page.locator('#ostPanel')
    button.click()
    assert button.get_attribute('aria-expanded') == 'true'
    panel.wait_for(state='visible')
    result = page.evaluate("""([anchor,racing])=>{
      const panel=document.querySelector('#ostPanel'), toggle=document.querySelector(anchor);
      const p=panel.getBoundingClientRect(), b=toggle.getBoundingClientRect(), errors=[];
      const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      if(p.left<0||p.top<0||p.right>innerWidth||p.bottom>innerHeight)errors.push('offscreen');
      if(Math.abs((p.top+p.bottom-b.top-b.bottom)/2)>5 || p.right>b.left || b.left-p.right>12)
        errors.push('not inline');
      if(racing){
        for(const el of document.querySelectorAll('.hud-map,.hud-gauge-wrap,#hudNitroWrap,#hudPause,#hudCam,#tWheel,#touch button')){
          const rect=el.getBoundingClientRect(), style=getComputedStyle(el);
          if(rect.width && rect.height && style.visibility!=='hidden' && style.display!=='none' &&
              Number(style.opacity)>.1 && intersects(p,rect))errors.push('overlap '+(el.id||el.className));
        }
      }
      for(const el of panel.querySelectorAll('button')){
        const rect=el.getBoundingClientRect();
        const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
        if(!el.contains(hit)||rect.right>p.right||rect.left<p.left)errors.push('blocked '+el.dataset.song);
      }
      return {errors,button:[b.x,b.y,b.width,b.height],panel:[p.x,p.y,p.width,p.height]};
    }""", [anchor,racing])
    print(anchor, page.viewport_size, result, flush=True)
    assert not result['errors'], result
    panel.locator('[data-song=next]').click()
    panel.locator('[data-song=prev]').click()
    panel.locator('[data-song=toggle]').click()
    panel.locator('[data-song=toggle]').click()
    panel.locator('[data-song=close]').click()
    assert panel.is_hidden() and button.get_attribute('aria-expanded') == 'false'
    button.click()
    assert panel.is_visible()
    button.click()
    assert panel.is_hidden()

handler = functools.partial(Quiet, directory=str(ROOT))
with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',headless=True,args=['--mute-audio'])
            for mobile, viewports in [(False,[(1920,900),(1280,720),(800,600),(720,480)]),
                                        (True,[(390,844),(320,568),(430,932),(844,390),(568,320)])]:
                context=browser.new_context(viewport=dict(width=viewports[0][0],height=viewports[0][1]),
                   is_mobile=mobile,has_touch=mobile,
                   **({'user_agent':'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'} if mobile else {}))
                page=context.new_page()
                page.goto(url,wait_until='domcontentloaded')
                page.locator('#splashStart').click()
                page.locator('#ostMenu').wait_for(state='visible')
                for width,height in viewports:
                    page.set_viewport_size(dict(width=width,height=height))
                    page.wait_for_timeout(100)
                    check(page,'#ostMenu',False)
                page.evaluate("NFS_GAME.startRace('quick',0,0,{seed:970321})")
                page.locator('#raceLoading').wait_for(state='hidden',timeout=120000)
                page.locator('#ostKey').wait_for(state='visible',timeout=120000)
                for width,height in viewports:
                    page.set_viewport_size(dict(width=width,height=height))
                    page.wait_for_timeout(100)
                    check(page,'#ostKey',True)
                context.close()
            browser.close()
    finally:
        server.shutdown()
print('Music controls: all inline layout checks passed.')
