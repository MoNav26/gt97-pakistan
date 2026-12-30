"""Measure countdown and touch launch at both orientations on an HTTP build.

Run python -B tests/mobile-pace.py http://127.0.0.1:4187/ --out screenshots/pace
Requires Playwright and Chrome. Do not run alongside another GPU benchmark.
"""
import argparse
import json
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from mobile_hud import layout

OBSERVER = """()=>{
    const g=NFS_GAME;
     window.m=null;
     new PerformanceObserver(list=>{if(m?.go)for(const t of list.getEntries())if(t.startTime>=m.go)m.long.push([t.startTime-m.go,t.duration])}).observe({type:'longtask'});
     new MutationObserver(()=>{if(m){m.prog.push([performance.now(),+loadValue.textContent,g.race?.time,g.race?.countdown,hud.classList.contains('show')])}}).observe(loadValue,{childList:true});
     new MutationObserver(()=>{if(!m || !raceLoading.hidden || !g.race)return;
     const r=g.race;m.go=performance.now();
     m.ready=[+loadValue.textContent,r.time,r.countdown,!!GTInfill[r.stage.id],!!Districts.surfaceMap(r.stage.id,'cover'),NFSPeopleModels.readyCount()===NFSPeopleModels.totalModels,[r.player,...r.rivals].every(v=>NFSCarModels.getModelVersion(v.car.id)>0)];
     }).observe(raceLoading,{attributes:true,attributeFilter:['hidden']});
     function monitor(t){
      const r=g.race;
      if(m && r && m.go && !m.done){
       // Make the otherwise random high-rpm pop repeatable for the GPU
       // regression check. Drive normally and wait for an actual upshift.
       const p=r.player;
       if(m.exerciseShift && !m.shift && p.speed>45 && p.gear>m.gear) {
         m.shift={time:r.time,gear:p.gear,natural:p.backfire>0};
         if(!m.shift.natural)p.backfire=.16;
       }
       m.gear=p.gear;
       let q=NFSThreeRace.getPerf();
       m.frames.push([performance.now()-m.go,t,r.time,r.player.speed,q.drawCalls,q.triangles,q.dpr,q.tier]);
       if(r.time>=7.5)m.done=true;
      }
      requestAnimationFrame(monitor);
     }
     requestAnimationFrame(monitor);
}"""
PHONE = dict(is_mobile=True, has_touch=True, device_scale_factor=2,
             user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 '
                        '(KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')


def measure(page, session, city, width, height, out, threshold, exercise_shift=False):
    page.set_viewport_size(dict(width=width, height=height))
    page.wait_for_timeout(230)
    page.evaluate("""([i,exerciseShift])=>{
      const g=NFS_GAME;
      window.m={start:performance.now(),frames:[],prog:[],long:[],exerciseShift};
      g.startRace('quick',g.cars.findIndex(v=>v.id==='civic96'),i,{seed:970321});
      m.city=g.race.stage.id;
      m.cars=g.race.rivals.map(v=>v.car.id);
    }""", [city, exercise_shift])
    page.locator('#raceLoading').wait_for(state='hidden', timeout=120000)
    btn = page.locator('#tAccel').bounding_box()
    session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[
        dict(x=btn['x']+btn['width']/2, y=btn['y']+btn['height']/2, id=1)]))
    try:
        # Poll in the driver. Playwright's in-page wait_for_function uses
        # eval, which is intentionally blocked by the production CSP.
        for _ in range(350):
            page.wait_for_timeout(170)
            if page.evaluate('m.done'):
                break
        else:
            raise TimeoutError('Race failed to advance')
    finally:
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    data = page.evaluate("""()=>{
      m.late=performance.getEntriesByType('resource')
        .filter(t=>t.responseEnd>m.go&&t.name.includes('/assets/')).map(t=>t.name);
      return m;
    }""")
    data['overlaps'] = layout(page, 'wheel')['errors']
    name = data['city'] + str(width)
    (out / (name+'.json')).write_text(json.dumps(data))
    page.screenshot(path=out / (name+'.jpg'), scale='css', quality=92)
    page.evaluate("window.m=null;NFS_GAME.quitToMenu()")
    frames = data['frames']
    errors = list(data['overlaps']) + list(data['late'])
    if exercise_shift:
        shift = data.get('shift')
        if not shift:
            errors.append('no high-rpm upshift')
        else:
            gaps = [b[0]-a[0] for a, b in zip(frames, frames[1:])
                    if shift['time'] <= b[2] <= shift['time']+.6]
            print(f"  gear {shift['gear']} at {shift['time']:.2f} s, peak {max(gaps):.1f} ms")
    if data['ready'] != [100, 0, 3, True, True, True, True]:
        errors.append(f"grid {data['ready']}")
    if max(row[3] for row in frames) < 20:
        errors.append('touch acceleration failed')
    if len({row[7] for row in frames}) != 1:
        errors.append('tier switched after reveal')
    print(name, round((data['go']-data['start'])/1000, 1), 's load, final', frames[-1][4:])
    for desc, lo, hi in [('grid', -1, 0), ('launch', 0, 3), ('road', 3, 10)]:
        gaps = sorted(b[0]-a[0] for a, b in zip(frames, frames[1:]) if lo < b[2] <= hi)
        if not gaps:
            errors.append('missing '+desc)
            continue
        print(f'  {desc} {len(gaps)} frames, median {statistics.median(gaps):.1f} ms, '
              f'p95 {gaps[int(.95*len(gaps))]:.1f}, max {max(gaps):.1f}, '
              f'{sum(v > 50 for v in gaps)} over 50 ms')
        if threshold and max(gaps) > threshold:
            errors.append(f'{desc} over {threshold} ms')
    return [name+' '+e for e in errors]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out', type=Path, default=Path('screenshots/pace'))
    parser.add_argument('--cities', default='012345')
    parser.add_argument('--exercise-shift', action='store_true',
                        help='Guarantee a backfire on the first upshift above 45 km/h')
    parser.add_argument('--max-ms', type=float, help='Optional hard frame gap limit for a known device')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True, args=[
            '--enable-gpu', '--use-angle=d3d11', '--force-high-performance-gpu'])
        ctx = browser.new_context(**PHONE, viewport=dict(width=390, height=844))
        page = ctx.new_page()
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.on('response', lambda r: failures.append(str(r.status)+' '+r.url) if r.status >= 400 else None)
        page.goto(args.url, wait_until='domcontentloaded', timeout=120000)
        print(page.evaluate("[document.querySelector('script[src*=three-race]').src,NFS_GAME.save.settings.quality]"))
        page.locator('#splashStart').tap()
        page.wait_for_timeout(450)
        session = ctx.new_cdp_session(page)
        page.evaluate(OBSERVER)
        for i in map(int, args.cities):
            for w, h in [(390, 844), (844, 390)]:
                failures.extend(measure(page, session, i, w, h, args.out, args.max_ms, args.exercise_shift))
        print('Caches', page.evaluate('caches.keys()'))
        browser.close()
    if failures:
        raise SystemExit('\n'.join(failures))


if __name__ == '__main__':
    main()
