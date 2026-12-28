"""Optional touch integration test. Run with Python Playwright and local Chrome."""
from contextlib import ExitStack
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from mobile_hud import menu_overlaps, test_hud


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def swipe(page, session, selector):
    # Start inside the actual hit target. Assigning scrollTop would miss a
    # touch-action rule or pointer handler that prevents native scrolling.
    box = page.locator(selector).bounding_box()
    height = page.viewport_size['height']
    x = box['x'] + box['width'] * .35
    top = max(0, box['y'])
    bottom = min(height, box['y'] + box['height'])
    y = top+(bottom-top)*.65
    assert bottom > top and y > 60, (selector, box)
    assert page.eval_on_selector(selector, '(el,[x,y])=>el.contains(document.elementFromPoint(x,y))',
                                 [x,y]), (selector,'obscured')
    for i in range(9):
        point = {'x': x, 'y': y - min(270, y - 28) * i / 8}
        session.send('Input.dispatchTouchEvent', {
            'type': 'touchMove' if i else 'touchStart', 'touchPoints': [point]})
        page.wait_for_timeout(16)
    page.wait_for_timeout(100)
    session.send('Input.dispatchTouchEvent', {'type':'touchEnd', 'touchPoints':[]})
    page.wait_for_timeout(260)


def run(page, session, width, height):
    page.set_viewport_size({'width':width,'height':height})
    page.evaluate("""() => {
        NFS_GAME.goGarage('quick','menu');
        NFS_GAME.goStageSelect('quick');
        document.querySelectorAll('.screen,#garageList').forEach(el=>el.scrollTop=0);
    }""")
    swipe(page, session, '#mapCanvas')
    assert page.eval_on_selector('#stageScreen','el=>el.scrollTop') > 0, 'map blocked scrolling'
    page.locator('[data-stage="1"]').evaluate("el=>el.scrollIntoView({block:'center'})")
    pos=page.eval_on_selector('#stageScreen','el=>el.scrollTop')
    swipe(page,session,'[data-stage="1"]')
    assert page.eval_on_selector('#stageScreen','el=>el.scrollTop')>pos, 'city card blocked scrolling'
    # Tap each city through the browser rather than calling selectStage.
    for i in range(6):
        target = page.locator(f'[data-stage="{i}"]')
        target.evaluate("el=>el.scrollIntoView({block:'center'})")
        box = target.bounding_box()
        page.touchscreen.tap(box['x']+box['width']/2, box['y']+box['height']/2)
        assert target.get_attribute('aria-selected') == 'true', (i,width,height)
    assert page.locator('#stageList').evaluate('el=>el.scrollHeight<=el.clientHeight+1')
    page.evaluate("NFS_GAME.showScreen('garage');document.getElementById('garage').scrollTop=0")
    swipe(page, session, '#previewCanvas')
    assert page.eval_on_selector('#garage','el=>el.scrollTop') > 0, 'preview blocked scrolling'
    page.locator('#garageList').evaluate("el=>{el.scrollIntoView({block:'center'});el.scrollTop=0}")
    swipe(page, session, '#garageList')
    assert page.eval_on_selector('#garageList','el=>el.scrollTop') > 0, 'car list blocked scrolling'
    page.evaluate("NFS_GAME.showScreen('options');document.getElementById('options').scrollTop=0")
    swipe(page, session, '#options')
    assert page.eval_on_selector('#options','el=>el.scrollHeight<=el.clientHeight+1 || el.scrollTop>0'), 'options blocked scrolling'
    # Check the final action in each panel, including short landscape screens.
    for screen, target in [('stageScreen','stageGo'), ('garage','garageConfirm'),
                           ('mainMenu','btnCredits'), ('options','optionsBack'),
                           ('credits','creditsBack'), ('multiplayerScreen','mpBackBtn'),
                           ('pause','pauseQuit'), ('results','resultsQuit'),
                           ('champScreen','champContinue'), ('splash','splashStart')]:
        failure=page.evaluate("""([screen,target])=>{
          NFS_GAME.showScreen(screen);
          const el=document.getElementById(screen), action=document.getElementById(target);
          if(el.scrollHeight>el.clientHeight && getComputedStyle(el).overflowY==='auto')
            el.scrollTop+=action.getBoundingClientRect().top-innerHeight/2;
          const box=action.getBoundingClientRect();
          const hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);
          return action.contains(hit)?null:[box.top,box.bottom,hit?.outerHTML.slice(0,80),el.scrollTop,el.scrollHeight];
        }""",[screen,target])
        assert not failure, (width,height,screen,target,failure)
    print(width,height,'touch scrolling, six city taps and ten menu actions passed',flush=True)


def main():
    root=Path(__file__).resolve().parents[1]
    handler=partial(QuietHandler,directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, ExitStack() as cleanup, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        cleanup.callback(server.shutdown)
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
        page=browser.new_page(has_touch=True,is_mobile=True,service_workers='block')
        session=page.context.new_cdp_session(page)
        errors=[]
        page.on('pageerror',lambda exc: errors.append(str(exc)))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html?visual-test',wait_until='domcontentloaded')
        page.wait_for_function('!!window.NFS_GAME')
        # Only exercise the live menus and input handlers, skip 3D animation frames.
        page.evaluate('window.requestAnimationFrame = () => 0')
        for size in [(390,844),(844,390),(320,568),(932,430),(1024,768)]:
            run(page,session,*size)
            overlaps=menu_overlaps(page)
            assert not overlaps, (size, overlaps)
        test_hud(page,session)
        desktop=browser.new_page(viewport={'width':1050,'height':570},service_workers='block')
        desktop.goto(page.url,wait_until='domcontentloaded')
        desktop.wait_for_function('!!window.NFS_GAME')
        desktop.evaluate("NFS_GAME.goStageSelect('quick')")
        for _ in range(5):
            desktop.keyboard.press('ArrowDown')
        assert desktop.locator('[data-stage="5"].on').evaluate('''el=>
            el.getBoundingClientRect().bottom<=el.parentNode.getBoundingClientRect().bottom+1''')
        for screen, pane in [('mainMenu','.nav-list'),('options','.options-panel')]:
            desktop.evaluate('id=>NFS_GAME.showScreen(id)',screen)
            assert desktop.locator(pane).evaluate('''el=>
                el.scrollHeight<=el.clientHeight || getComputedStyle(el).overflowY==='auto' ''')
        print('Short desktop menus and arrow-key city selection passed')
        assert not errors, errors
        browser.close()



if __name__=='__main__':
    main()
