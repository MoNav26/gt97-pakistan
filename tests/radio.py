"""Render every station using Chromium's real Web Audio graph, without speakers."""
from pathlib import Path
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1] / 'index.html').read_text(encoding='utf-8')
end = html.index("  global.NFSAudio = NFSAudio;")
module = html[html.rindex('(function (global)', 0, end):html.index('</script>', end)]
# Feed each step explicitly so any instrument scheduling errors fail the test.
module = module.replace('  global.NFSAudio = NFSAudio;', """
  global.NFSAudio = NFSAudio;
  global.renderStation = async (id, volume) => {
    global.AudioContext = function() {
      return new OfflineAudioContext(1, Math.ceil(22050*(3840/TRACKS[id].bpm+.25)), 22050);
    };
    NFSAudio.init();
    NFSAudio.setSettings({musicVol:volume});
    NFSAudio.playRadio(id);
    if (NFSAudio.getTrackerState().track!==id) throw Error('Wrong station');
    clearInterval(radio.timer);
    if(radio.totalSteps!==256) throw Error('Unexpected arrangement length');
    for(let i=radio.step;i<radio.totalSteps;i++)
      radio.renderStep(i,.1+i*radio.stepDur+(i%2)*radio.swing*radio.stepDur);
    const samples=(await ctx.startRendering()).getChannelData(0);
    const peak=[0,0,0,0];
    samples.forEach((x,i)=>{
      const section=Math.floor(i*4/samples.length);
      peak[section]=Math.max(peak[section],Math.abs(x));
    });
    NFSAudio.setSettings({music:false});
    if(NFSAudio.getTrackerState().active) throw Error('Mute did not stop radio');
    return peak;
  };
""")
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    cities = ['karachi','lahore','islamabad','peshawar','quetta','murree']
    for city, volume in [(name, .8) for name in cities] + [('karachi', 0)]:
        page = browser.new_page()
        page.add_script_tag(content=module)
        peak = page.evaluate('args=>renderStation(...args)', [city, volume])
        print(city, volume, [round(p, 4) for p in peak])
        if volume:
            assert all(.001 < p < 1 for p in peak)
        else:
            assert max(peak[1:]) < .0001
        page.close()
    browser.close()
