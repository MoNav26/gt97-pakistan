# Grand Trunk ’97 · GT Pakistan

A browser-based street racer with ten Pakistani regions, 20 Arcade/Authentic layouts and 24 cars. The local 3D models are shared between the garage and race. No build step is required.

**v91.12:** Dedicated 24-car glazing audit and model repairs: clean single-sheet curved glass, repaired normals and overlapping layers, restored real cabin apertures where the old model had opaque backing. Existing handling, silhouette, wheels and custom finishes retained.

**v91.11:** Restored Arcade handling is the default, with an optional Simulation preset. Solo Arcade rivals race using the same handling envelope, balance challenge by difficulty, and adapt passing and corner caution based on race-local outcomes. Engine and traffic audio goes silent during pause. [Rival strategy and tests](RIVAL-ADAPTATION.md).

**v91:** Adds mapped Authentic counterparts to the four v90 expansion regions, using connected public OSM road loops, actual DEM and surveyed surroundings. These are modern geographic references with period-inspired art and race-safe local road fitting, not exact 1997 infrastructure. Existing 16 layouts, physics and records are preserved. [Expansion provenance](AUTHENTIC-EXPANSION.md).

**v90:** Adds original Arcade circuits in Gwadar, Salt Range, Swat and Hunza with straight grids across 16 layouts.

**v89:** Full-circuit roadside and terrain clearance across all 12 Arcade/Authentic courses; route-specific road markings with contemporary OpenStreetMap tags where available, conservative period-inspired approximations elsewhere. Terrain-supported mapped foundations prevent floating and buried buildings on steep terrain; existing detailed foreground styles remain intact. A small native contact-shading atlas and regional daylight ground-bounce improve scene grounding without new textures, extra draw passes, or external assets. The 24-car roster, route geometry, driving physics and save formats remain unchanged. [Road audit](ROAD-CLEARANCE.md) · [Markings](ROAD-MARKINGS.md).

**v88:** Driver fit and floor clearance across the 24-car fleet; a single responsive appearance editor for paint, rims, tinted glass and neon; ten custom wheel designs plus original factory rims. Existing profile and race saves remain compatible.

**v87:** Authentic Islamabad adds screened, geographically aligned low-rise city background and middle-distance infill, based on the unchanged OpenCities RC1/RC2 base scene. Existing foreground, handling, arcade circuits and other cities are unchanged. [Data provenance and validation](RC2-CITY.md) · [Map credits](https://monav26.github.io/gt97-pakistan/credits.html#section-6).

## Play

[Play Grand Trunk ’97 · GT Pakistan](https://monav26.github.io/gt97-pakistan/). Independent browser street racer.

Serve this folder with a local static web server and open `index.html` in a WebGL-enabled browser. For example, with Python installed, run `python -m http.server 4187 --bind 127.0.0.1` from this folder and visit [the local game](http://127.0.0.1:4187/). `NFS2PK.html` also links to the game.

Localhost and HTTPS support the offline cache. Open stages and cars while online to cache their models. Opening the HTML directly from disk can block model loading, so the game uses simpler 3D cars if the files are inaccessible. Multiplayer requires network access.

## Garage

Swipe sideways to rotate the car and vertically to scroll the garage. With a mouse, drag horizontally to rotate or vertically to tilt. Pinch, use the mouse wheel or tap the zoom buttons for a closer look. The Orbit button cycles through front, side, rear and elevated views. Fit restores the starting view. Use the Appearance target dropdown to select Body paint, Wheels & rims, Window tint, Underglow or Interior light. One palette, colour wheel, HSB and hexadecimal editor controls the chosen part. Finish, rim design, tint strength or light behavior appear only for the relevant target. The factory reset applies to the chosen target. Appearance options are retained separately for each car; previous saves default to the factory wheel design.

## Race

- **Ten regions and 20 layouts** span Karachi, Lahore, Islamabad, Peshawar, Quetta, Murree, Gwadar, Salt Range, Swat Valley and Hunza. Each has one Arcade and one mapped Authentic route; multiplayer uses Arcade.
- **Vehicle motion** includes body roll, suspension movement and four animated wheel pivots on all 24 local car models.
- **Roadside detail** includes district architecture, pedestrians, traffic, local landmarks, and light reflections that respond to weather and time of day.
- **Three cameras** include chase, close chase and cockpit. Use `C` or **CAM** to cycle views.
- **Rear-view mirror** follows the mapped road behind you and shows live vehicle positions. It uses cached vehicle sprites and simplified scenery, refreshed at up to 24 Hz or 12 Hz on low quality.
- **Starting grid** alternates sides with one car every 5.4 metres. With traffic enabled, Karachi and Lahore have 20 civilian vehicles each and the other circuits have 17 each. Time trials stay clear.
- **Rival upgrades** follow each of your four parts separately. Elite matches your levels, Racer runs level or one step behind and Rookie trails by one or two steps, down to stock. AI drivers can hesitate when they catch slower traffic.
- **Rival bonuses** kick in above 75 km/h. Stay tucked behind a rival without touching for 0.8 seconds to earn 12 NOS and keep drafting for a slingshot. Pull alongside and clear the rival at close range for another 18 NOS, PKR 150 and a near miss on the recap. Both moves earn Street Cred.
- **NOS** starts empty. Build charge by driving above 12 km/h, drafting, drifting or earning driving bonuses. You need 16 units to start a burst. Each NOS level adds 25 units of capacity, 30% of the base charge rate and 12% of the base boost power. Rivals also charge as they drive and look for open straights to use it.
- **Street Cred** — link drifts and near misses into a multiplier, earn a style bonus, and review the run in the post-race recap.
- **Race assistant** considers speed, braking, grip and weather. It prioritizes closing traffic, braking rivals, potholes and rockfalls in your lane.
- **Speed and corners** — camera shake, body roll, steering sensitivity and road curvature are wired into the driving model; steering at a standstill no longer slides the car sideways.
- **Track preview** and the in-race map use the same centreline as the road and opponent positions.

## Racing a season

Quick Race and Time Trial support one to five laps. The championship covers all ten regions in order, two laps each. Knockout eliminates the last driver each lap for five laps. Checkpoint Blitz runs for three laps, with four timed gates per lap. The time award depends on distance, car performance and difficulty.

Each city has four permanent medals. Finish in the top three in Quick Race or the championship, meet your car’s qualifying time in Time Trial, clear all 12 Blitz gates, and win Knockout. The first three medals pay Rs 5,000 each. Completing a city pays Rs 20,000 for the fourth medal. Repeating a medal still earns ordinary race rewards.

Time Trial removes traffic and random hazards. Watch for the braking guidance before bends and compare your position with your previous ghost at the same distance. The solo results show sector times and plot peak speed in 128 equal-distance sections of the fastest lap. The four figures below the trace are sector averages.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Accelerate | `↑` / `W` | ▲ pedal (hold) |
| Brake | `↓` / `S` | ▼ pedal (hold) |
| Steer | `←` `→` / `A` `D` | Drag wheel or hold steering buttons |
| Handbrake / drift | `Shift` or `Space` | **DRIFT** (hold) |
| Nitro boost | `N` / `X` / `Ctrl` | Tap **NOS** to toggle |
| Camera | `C` | **CAM** button |
| Horn | `H` | — |
| Restart race | `R` | Pause → Restart |
| Pause / back | `Esc` | **II** button |
| Mute | `M` | Options → Music / Effects |
| Menus | arrows + `Enter` | tap |

Touch devices get proportional wheel steering or optional buttons. Standard controllers use RT for gas, LT for braking and LB for nitro.

## Install and offline play

Keep the folder intact for local play. For offline caching, serve it over HTTPS or localhost. Installation depends on browser support.

## Audio

Live Web Audio effects include engine rpm/gear, tyre squeal, collisions and a two-tone truck horn. The game streams 22 project-supplied soundtrack cuts (AAC/M4A): menu and recap themes, ten circuit themes, region-appropriate alternates and a race-wide shuffle after local queues finish. The vocal archive is menu-only. Arcade and Authentic layouts share their circuit station. Use the inline Music controls or `[`, backslash and `]` for previous, pause/play and next. Offline/file play retains the original synthesized regional loops; full recordings stream online instead of bloating the offline shell. Music and effects have separate switches in Options.

## Saving

Best laps, car/paint choice and championship progress save automatically to the browser's `localStorage`. Clearing site data resets the garage.

## Under the hood

- `index.html` is the canonical entry point. It contains the UI, gameplay, procedural Canvas art, game data, and audio synthesis; `vendor/` provides local rendering/platform modules and `assets/models/` contains local 3D models.
- Races require WebGL. If graphics become unavailable, the race pauses. Choose Resume to retry.
- Touch detection uses coarse-pointer/touch-point capability, not just screen width; safe areas, gamepad, haptics, adaptive quality, reduced motion, color-safe HUD colors, and visual viewport changes are handled at runtime.

## Rendering and asset tools

The bundled WebGL 2 engine is Three.js r187 with the matching GLTF loader and Meshopt decoder. WebGL 1 devices keep the r149 renderer. The garage, city materials and route geometry work in both engines. The WebGL 2 path adds depth-based contact shading at medium and high detail. High detail adds wet-road reflections. Selecting High on desktop raises the internal race resolution limit to 2560 × 1440. Auto and mobile use up to 1920 × 1080.

Takram Three-Geospatial converts the route coordinates to WGS84 positions. Three-Atmosphere computes solar direction, sunlight transmittance and diffuse sky illumination for a compressed September 1997 race day. The game keeps its own cloud, weather and night shaders. Three locally stored HDR panoramas provide the sky and reflections, with a procedural fallback during loading. Their colours follow weather and daylight. The panoramas serve as lighting references and were photographed elsewhere.

Procedural noise generates asphalt relief, normal maps and roughness. Soft shadows and depth-based ambient occlusion ground the vehicles. Foliage approximates light passing through thin leaves. Rain spray, dust, haze, motion blur and filmic colour grading respond to conditions. Reduced motion disables speed blur. High detail adds shadowed volumetric sunlight and a mirrored camera near the sea in Karachi and the lake in Quetta. Nearby water reflects the scene about the closest strip of shoreline. This approximation can shift over changes in grade. Low detail skips the post-processing pass.

To rebuild the checked-in engine use Node 22, `npm ci` and `npm run build`. The bundle includes the atmospheric lookup tables. See [engine notices](vendor/ENGINE-LICENSES.txt) and [additional notices](vendor/gt-engine.js.LEGAL.txt).

[Blosm and MeshLab build instructions](tools/terrain-pipeline/README.md) describe the offline export from mapped polygons to `assets/terrain-pipeline/blocks.js`. MeshLab processing runs through PyMeshLab. Keep the roof export synchronized with `vendor/street-data.js`. The game places roofs on visible secondary buildings, using generated façade details and estimated heights where necessary.

`python tools/bake-terrain.py` refreshes the offline elevation atlas in `vendor/terrain.js`. Terrain data is derived from USGS SRTM and GMTED2010 with NOAA ETOPO1 via [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). The renderer compresses distant relief to fit the camera and uses road-relative slopes nearby.

## Reference photography

The showroom renders all 24 cars in live 3D. Former PakWheels reference photographs are no longer embedded or shown in the active game; listing pages were consulted for dimensions and shapes. This is not permission to redistribute photographs.

## Street data

The original six regions use OpenStreetMap routes sampled through OSRM and elevations from Open-Meteo. The four new Authentic layouts use closed directed OSM road loops and surveyed AWS Terrain Tiles elevations; see [expansion provenance](AUTHENTIC-EXPANSION.md). The game smooths turns, limits steep grades, moves starting grids to straighter sections and resamples every 2.4 metres. Lap times and ghosts for this geometry use separate save keys. Earlier records remain in the save.

Crossings use selected road intersections from Overpass, with simplified angles, signals and race barriers. The second row of buildings uses mapped footprints where there is space. Where heights are missing the game estimates floor counts. Near façades, signs, trees, landmarks, zone names and waterfronts are art directed. Coverage varies widely, especially in Quetta and Murree.

The generated files load offline. To refresh from the existing route samples, run `node tools/build-routes.cjs`, then `python tools/fetch-streets.py` and `node tools/build-streets.cjs`. The fetcher caches public Overpass responses in the system temporary directory under `gt97-osm`. The last command accepts a cache directory as its first argument.

## Mapped scenery in v73

Newspaper stands, public call offices, benches, courtyard entrances and planting occupy gaps in the street frontage. Walkers stop at some of these sites. Orchards, scrub and hillside ferns vary with the district. The renderer reuses the existing pedestrian pool and batches nearby props.

The counts below precede the 1997 scenery filter. The importer samples 3 × 3 neighbourhoods of the German Aerospace Center's [World Settlement Footprint Evolution](https://geoservice.dlr.de/web/datasets/wsf_evo) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A plot is hidden if at most one cell showed settlement by 1997 and at least three showed later settlement. Sparse roadsides favour planting. This approximates neighbourhood density. Individual construction dates and historical street layouts remain uncertain.

The race uses district-specific balconies, sunshades, window recesses, shop interiors and glowing occupied rooms. The highest detail adds railings and fins to mapped blocks. Palm fronds, tree crowns, pine branches and understory plants vary by region. Karachi's wide-canopy street trees give way to palms along the waterfront.

I built a 4 × 4 km extract around the Karachi circuit using [urbn3d](https://github.com/prabhat-gp/urbn3d) revision `806b9e4`. The builder returned 15,178 Overture outlines and generated 15,804 building volumes. Counts differ because the builder can split an outline. The standalone trial showed more plausible block spacing and a divided carriageway, with some tree canopies obscuring the route at driver height. The game keeps its hand-placed landmarks, smoothed turns, shopfronts and racing envelope. The waterfront and the position of Teen Talwar remain artistic choices.

Each of the original six regions uses its own [supplemental map](vendor/infill/). The six city extracts cover 4 × 4 km around each race. The five newer extracts run the building stages of urbn3d directly. They skip metro, airport and satellite imports. The driving line, elevation and hand-placed landmarks remain independent.

| Circuit | Additional footprints | Distant volumes |
| --- | ---: | ---: |
| Karachi | 162 | 350 |
| Lahore | 395 | 480 |
| Islamabad | 333 | 131 |
| Peshawar | 966 | 464 |
| Quetta | 498 | 40 |
| Murree | 206 | 184 |

The importer filters plots that overlap existing buildings, the race corridor, crossings and designated waterfronts. Heights come from tags, floor counts, 90 m settlement cells or estimates. Skyline ground heights approximate the nearby course grade. Tall silhouettes are prioritized within 100 m cells on the new circuits. These are racing interpretations of the neighbourhoods.

The service worker caches the six original compact infill datasets and the bundled v91 expansion data for offline use and selects the appropriate WebGL engine. Starting a race loads its city script. Only nearby chunks create meshes. Camera culling on district instances preserves nearby shadow casters. Each skyline is filtered in map coordinates before upload. The old random city backdrops and their building GLBs are retired. The art sources remain available for editing.

### Rebuild a city

The period filter needs NumPy and Pillow. The first rebuild downloads the relevant DLR tiles into `scratch/wsf-evolution/`. The game uses the derived flags bundled with each city and never downloads the source tiles.

Use an urbn3d checkout at revision `806b9e4` with its Python requirements installed. From the game root, run these commands with that Python environment and Node on PATH. Replace `lahore` with the desired city ID.

```sh
python tools/urbn3d-buildings.py lahore scratch/urbn3d-karachi
python tools/city-infill.py scratch/urbn3d-karachi/work/lahore
node tests/routes.cjs
```

For the original Karachi extract, run `python tools/make_city.py Karachi --at 24.816209,67.030054 --km 2` in the urbn3d checkout and use the second command above with `karachi`. The importer prefers the building-only `work/CITY/race-far.bin` when present, then the full viewer's `public/data/CITY/far.bin`. Later Overture releases can change the counts. The game itself requires no Python environment or map service.

[City infill data](vendor/infill/) is offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Source credits include [Overture Maps](https://docs.overturemaps.org/attribution/), [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Google Open Buildings and Microsoft. Heights are adapted from [World Settlement Footprint 3D](https://geoservice.dlr.de/web/maps/eoc:wsf3d) by the German Aerospace Center (DLR), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [urbn3d data credits](https://github.com/prabhat-gp/urbn3d/blob/main/DATA-LICENCES.md).

## Checks

Run `python tests/mobile-scroll.py` with Python Playwright and Chrome installed to test swipes, city taps, menu controls and keyboard navigation. It serves the game temporarily on loopback and uses an isolated browser session.

Run `node tests/grid.cjs` for the starting positions, traffic, rival parts, NOS and rear-view projection across the lap seam. Run `node tests/competition.cjs` for the AI pace, passing and braking tests.

`npm test` checks orbital lighting, terrain at both detail levels, rooftop geometry, district scenery, route continuity, vehicle models and race state. Set the environment variable `GT_WEBGL1=1` to run the model and district checks on the compatibility engine.

Run `node tests/season.cjs` for simulated keyboard driving through all ten regions, a championship, a timed Blitz and Knockout results. These tests stub rendering. For a visual check, serve `tests/visual.html` and use its route, gate and quality controls. The fixture advances the car to selected locations and writes synthetic results to its own test save.

Run `node tests/race.cjs` for race state, rewards, hazard guidance and graphics recovery. Run `node tests/models.cjs` to decode the roster and verify dimensions, ground contact and wheel pivots. Run `node tests/routes.cjs` for every segment, grid, lap seam and city geometry batch across the original six routes. Run `node tests/authentic-expansion.cjs`, `node tests/road-global-clearance.cjs` and `node tests/road-sign-spacing.cjs` for v91 geographic fit, all 20 layouts, and stretch-based signage; `node tests/authentic-race.cjs` exercises full Authentic races and layout-specific records.

## Credits

- [Poly Haven CC0](https://polyhaven.com/license) HDR skies include [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), [Kloofendal 43d Clear](https://polyhaven.com/a/kloofendal_43d_clear_puresky) and [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky).

- [Asset credits and per-file licensing register](credits.html) (current distribution)
- [Car model sources and provenance](assets/models/README.txt) (includes historical records)
- The original six routes, building outlines and cross streets are derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) through OSRM and Overpass. The derived datasets in `vendor/route-data.js` and `vendor/street-data.js` are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Elevation samples come from [Open-Meteo](https://open-meteo.com/en/docs/elevation-api).

- **Game engine, physics, AI, race flow, 3D car art, scenery and effects** — Lead
- **Interface, showroom, typography and responsive shell** — UI
- **Synthesised audio and city radio** — Audio
- **Car roster, stage data and copy** — Content

Independent, noncommercial game project. Not affiliated with or endorsed by any vehicle manufacturer or other game publisher.
