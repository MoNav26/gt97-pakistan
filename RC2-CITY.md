# v87 authentic Islamabad city infill (RC2 comparison)

v87 enables the near and middle-distance city layers by default on **Islamabad → Authentic**. For matched local comparisons, `?city-infill=near` retains the earlier verified near-city geometry without middle-distance tiles; `?city-infill=off` restores the predecessor. No other stage/layout is changed. The original race, road surface, terrain, vehicles, physics, foreground and RC1 near detailing stay unchanged.

## Source and scope

OpenCities Twin Streets local RC2 is engine commit [8d6654d1](https://github.com/MoNav26/opencities/commit/8d6654d10e807d420352d35c9bd3aeb3b01ed81e). Local archive 31,168,230 bytes, SHA256 `a7ff18c2a767f62a52166d618b8cd7ed5c28f4f41b45ccf084abd7c5558284dd`, matches the supplied checksum. The Islamabad base map is exactly the same bytes as RC1, SHA256 `e120d361ce25466da5db09227451bcab1d133c4fdcfc34d1fd90b5244be37564`, 25,143 buildings. RC2 adds 1,233 screened decorative frontages in Islamabad, 15,567 in Rawalpindi, wider viewpoints, garden foliage and cached sun shadows, not an expanded base map. Do not attribute our broader middle-distance footprint selection to new RC2 map geometry.

The original renderer extracts 1,840 additional 3–18 m building shapes from that unchanged base map, 95–440 m away from all fitted road legs. Simplified at 0.85m, rejected against existing footprints (including period omissions), duplicate source polygons and invalid geometry. The runtime additionally reserves the existing procedural house and tree-trunk bounds rather than replacing foreground assets. No copies of RC2 photos or street shader. Only three distant candidates match RC2 screened façade footprints; those are modest color hints. The RC2 porch/shadow/foliage changes are appropriate near a walking viewer, not automatically useful at racing distance. Houses remain geographically informed visual estimates; no construction date verification of every mapped site. This is not a 1997 survey.

All building coordinates stay in the actual fitted world frame; 192m merged tiles, simple Lambert atlas, no new per-building materials, dynamic lighting passes, geometry shadows, collision, or foreground infrastructure. Ground heights come from the existing terrain renderer; terrain-supported sites only and ground spread at most 4.5m. Walls follow terrain base. Low/high use the same low-cost roofs and facades with bounded moving visibility radius, cache trimming and camera frustum culling.

## Credits and rebuild

Base map: [OpenCities Twin Streets RC1](https://github.com/MoNav26/opencities/releases/tag/v0.1.0-rc1); OpenCities code MIT, map inputs © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, [Overture Maps Foundation](https://docs.overturemaps.org/attribution/) including Microsoft Global ML Building Footprints (ODbL 1.0), [Google Open Buildings and 2.5D Temporal Dataset](https://sites.research.google/gr/open-buildings/temporal/) (CC BY 4.0, and ODbL where applicable). Adapted city pack under ODbL 1.0, source IDs preserved, independent renderer. RC2 package was verified locally during implementation and is not represented here as a published release. Keep source notices with all distributed data.

Rebuild from the verified RC2 data directory using `python tools/bake-rc2-city.py <RC2 data directory>`. No external network. Validate `node tests/rc2-city.cjs`, `node tests/offline.cjs`; actual browser comparison `python tests/rc2-city-browser.py` (headless Chrome separate from user browser). All screenshot results are in screenshots/rc2-city.

## Measured comparison

High and low renderer unit checks at ten stations (including lap seam): exactly matching visible foreground vertices and draw counts against RC1. The added candidates are 1,840 unique mapped outlines, including 163 in the middle band (95–154m), packed into 133 spatial tiles, 166,900 bytes. Actual accepted sites per candidate-visible neighborhood vary by terrain and occupancy (155–426 in sampled high/low neighborhoods; actual camera frustum culls more). No errors in the 12 matched actual game screenshots taken at stations 768, 1824, 2904 in high and low tiers. The additional actual render calls were:

| Tier | Extra draw calls | Extra triangles | Triangle increase |
|---|---:|---:|---:|
| High | 9–11 | 1,227–2,270 | 0.28–0.48% |
| Low | 7–9 | 1,170–2,013 | 0.69–1.01% |

These are stationary headless-game render counts, not measured FPS or a physical mobile benchmark. Existing high/low quality settings actually selected. The scene change is deliberately subtle: at the open Khayaban-e-Iqbal bend, station 768, the far-right previously empty horizon now contains lightweight city fabric; low tier also has small additions in the background at Street 45. Dense foreground offices and tree rows occlude most new far buildings, so do not oversell the change. Existing RC1 checks, all six offline city packs and all 18 arcade/authentic timed and authentic AI race regressions passed.

See screenshots/rc2-city/comparison-high.jpg, comparison-low.jpg, comparison-skyline-detail.jpg and stats.json (local evidence, not tracked in Git).

## v87 release gate

The default live route now enables the same verified geometry only on authentic Islamabad. The comparison flags remain available for diagnostic purposes. v87.0 cache and HTML application-version metadata identify the release; stage selection includes full map attribution and a link to the geographic credits, and the race HUD receives the short © OSM label where the sector kicker is visible.

The browser release smoke exercised the actual title/menu, garage, circuit controls, normal countdown and player acceleration (no teleport, race-state forcing or signed-in browser). Desktop high authentic: 27.3 km/h at 3.28s, 27 tile batches prepared; Android-size emulated low/touch authentic: 27.8 km/h at 3.35s, 20 tile batches prepared; desktop high arcade: 27.2 km/h at 3.32s, zero added tile batches. All returned to the main menu, no local HTTP asset failures or renderer/page errors. The two tier renderer tests, offline cache and all 18 race regressions passed again. Mobile test used browser emulation, not physical device FPS.
