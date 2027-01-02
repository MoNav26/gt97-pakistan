# Grand Trunk ’97 OST · GT Pakistan

Current v91 uses 22 project-supplied recordings (21 instrumental, one vocal archive). The four new regions share their recordings across Arcade and Authentic layouts: Gwadar — Midnight on the Makran; Salt Range — Salt Range Sprint; Swat — Passage Through the Bazaar; Hunza — Velocity at Altitude. Blacked Out Mirrors is a shared race alternate. Midnight on the Grand Trunk is the menu-only vocal prototype. The original v79 instrumental assignments below remain in use. The original sixteen game cuts are stereo AAC at 112 kb/s; the six v91 additions are stereo AAC at 160 kb/s in assets/ost (see expansion-source.json). Only the selected track streams. The first start gesture unlocks playback. The music slider and master volume apply independently of engine and ambient effects. The recap starts on results. Use ♫ in the menu or HUD, or press [ for previous, ] for next and backslash to play or pause. Rebound driving controls take priority.

| Placement | Track | Kit BPM | Source MP3 stem |
| --- | --- | ---: | --- |
| Menu, showroom and garage | 01 Sunlight on Chrome | 108 | Sunlight_on_Chrome |
| Karachi | 02 Redline at the Harbor | 152 | Redline_at_the_Harbor |
| Lahore | 03 Iron Roads of Lahore | 150 | Iron_Roads_of_Lahore |
| Islamabad | 04 Dusk on Margalla | 128 | Margalla_Pursuit |
| Peshawar | 05 The Brass Bazaar Pursuit | 168 | The_Brass_Bazaar_Pursuit |
| Quetta | 06 Quetta Pass Pursuit | 160 | Quetta_Pass_Pursuit |
| Murree | 07 Murree Mountain Run | 160 | Murree_Mountain_Run |
| Results | 08 Sunset on the Trunk Road | 108 | Sunset_on_the_Trunk_Road |

BPM entries follow the release kit. Audio plays at its recorded speed. The Islamabad assignment is inferred. Dusk_on_Margalla has the 120 BPM pulse of archive track 12. Margalla_Pursuit measures nearer 136 BPM. The Lahore and Peshawar pulses also measure nearer 152 and 160 BPM respectively. After the local queue ends, the player picks a random instrumental without immediately repeating the current song. The original v79 release lacked the vocal file; v91 restores it for the menu only.

| Queue | Supplied alternates in order |
| --- | --- |
| Menu | 09 Chasing the Horizon, 10 Lahore Night Pursuit |
| Karachi | 11 Salt Spray Chase |
| Islamabad | 12 Dusk on Margalla (original), 13 The Grand Meridian |
| Murree | 14 Crest of the Ridge |
| Peshawar | 15 Tearing Through the Marketplace, 16 Rubab at Redline |

## Offline fallback

On file URLs, unsupported media or missing recordings, the existing synthesized radio is available. The service worker leaves soundtrack byte ranges to the browser, so offline playback of the recordings is not guaranteed.

The fallback generates all ten regional stations locally from the original six synthesized arrangements and the adapted regional variations with Web Audio. Each 16-bar arrangement has a main phrase, a second voice, a quieter call and response, and a return with percussion fills. The arrangements are original game music. No song downloads, sampled performances, or remote streaming are needed.

## Fallback listening guide

| Stage | BPM | Arrangement | Candidate recordings for future production |
| --- | ---: | --- | --- |
| Karachi | 112 | Swinging synth bass, clipped chords and a high plucked answer | [Raw Sitar Hits by jonsept](https://freesound.org/people/jonsept/sounds/418063/) |
| Lahore | 133 | Low and high dhol patterns, tumbi and an answering reed | [Dholak bass](https://freesound.org/people/curesforbrokenhearts/sounds/536872/) and [treble](https://freesound.org/people/curesforbrokenhearts/sounds/536871/) by curesforbrokenhearts for a lighter percussion layer |
| Islamabad | 100 | Bell arpeggios make room for sustained flute phrases | [Bansuri set by PhonosUPF](https://freesound.org/people/PhonosUPF/sounds/490809/) |
| Peshawar | 86 | Reeds, claps and a short rubab-inspired pluck | [Tabla na by Ninad_P](https://freesound.org/people/Ninad_P/sounds/418377/) for the percussion |
| Quetta | 72 | Wind, low drones and spaced plucks against a deeper drum | [Dholak bass by curesforbrokenhearts](https://freesound.org/people/curesforbrokenhearts/sounds/536872/) |
| Murree | 84 | Rain, worn electric keys and a soft flute response | [Low Bamboo Flute by PanPiper5](https://freesound.org/people/PanPiper5/sounds/659915/) |

The sources above are instrument recordings marked CC0 by their uploaders. None are included. The arrangements are creative interpretations for the stages. They do not claim to document a particular regional performance.

The most directly local find was [Damal drumming in Pakistan by nickcase](https://freesound.org/people/nickcase/sounds/553179/), recorded in Lahore. The uploader marks it CC0 and describes chanting and crowd noise. Keep it as a listening reference pending review of performer and third-party rights. The [CC0 deed](https://creativecommons.org/publicdomain/zero/1.0/deed.en) explains what the waiver covers. No claim of public-domain status is made for underlying compositions or third-party performances.

## Development

In `index.html`, stage IDs select entries in `TRACKS` and `RESPONSES`. Keep matching keys. Phrase entries contain the sixteenth-note offset, semitones above the chord root, duration in sixteenths and velocity. The radio runs on a timer independent of rendering. The Music bus slider adjusts the station before its echo send.

Run `python tests/radio.py` with Playwright and Chrome installed. It schedules all 256 steps for each station in an offline audio context, checks the peak in each four-bar section and verifies that the music slider mutes the output.
