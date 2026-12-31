# Grand Trunk '97: circuit roster and variation plan

## Target roster

Six cities × two layout families × three distinct circuits = **36 playable circuits**. The current Arcade and Authentic circuits are layout 1 in each family. Add two genuine alternative courses per family, rather than relabeling weather, reversing the same track, or creating cosmetic clones. Names below are working route concepts; the geographic alternatives must be confirmed against connected mapped roads before shipping.

| City | 01 Existing classic | 02 Sprint / technical | 03 Grand tour / scenic |
| --- | --- | --- | --- |
| Karachi | Clifton Seafront | Clifton & Boat Basin | Coastal Boulevard |
| Lahore | Mall Road & Old City | Regal & Davis Road | Heritage Grand Loop |
| Islamabad | Blue Area & Margalla Road | Jinnah Avenue Sprint | Margalla Foothills Loop |
| Peshawar | Khyber Bazaar to Bala Hisar | Saddar Streets | Historic Fort Loop |
| Quetta | Zarghoon/Hanna Approach | Cantonment Sweep | Eastern Foothills Loop |
| Murree | Mall Road Hill Climb | Lower Cart Road Switchbacks | Kashmir Point Ridge |

Authentic layouts use verified drivable OSM/OSRM closed loops through these regions, corrected locally for collision-safe width and curvature. Arcade counterparts deliberately reinterpret the same themes for fast, flowing races; they may use shortened connectors, more generous run-off or adjusted grades. Each circuit retains its own hazards, traffic, elevation, road signs, landmark placements and difficulty profile. No automatic assumption about current roads being present in 1997: use historical source checks where possible; label approximate areas honestly.

## Data architecture

- Manifest: stable city ID, family (`arcade` or `authentic`), variant ID, display name, length in metres, grade summary, turn difficulty, route geometry reference, height raster reference, road widths, environmental zones, hazards and landmarks. Shared assets remain city-level and are loaded lazily.
- Preserve existing legacy keys for layout 1 (`murree-osm1` and `murree-authentic1`, etc.). New layouts use `-osm2`, `-osm3`, `-authentic2`, `-authentic3`. Ghosts, best laps, medals, records, replay data and championship progress never mix layouts.
- Terrain rasters and landmark data use a shared geographic coordinate reference per city. Route variants sample the same real-world elevation and water masks where their extents overlap. Cache common tiles; add new tiles only when the road network expands. Arcade keeps its stylized terrain.
- Build a route graph from actual mapped centre-lines. Avoid duplicated out-and-back spurs, grade-separated crossings incorrectly joined at ground level, roads through water, and unrealistic road widening that swallows buildings. Confirm race direction, start grid and grip/AI tuning for each circuit.
- Resolve authentic landmark footprints, elevations, orientation and scale from map data and verified reference imagery. Site them at their actual coordinates; choose route viewpoints where those vistas are legitimately visible, rather than moving landmarks beside the track. Use high/medium/low LOD and regional shared materials.

## Compact selection and random rotation

- Main flow: select city (six compact cards, 2 × 3 on desktop or responsively stacked), then family (Arcade / Authentic), then circuit (01 / 02 / 03 / Random). One circuit map, length, difficulty and terrain preview updates immediately in the dossier. Confirm race without scrolling on ordinary desktop; keep a reachable single scroll region on small/mobile viewports.
- Random picks a playable variant at race launch and reveals the choice before the countdown. Keep the selected city and family unless the player explicitly selects random city/family too. Exclude the last variant when practical. Seed the random choice for multiplayer/replays and store the resolved route, not just "Random".
- Championship can expose fixed or mixed variant rotation; establish the full seeded schedule at season start so reloads, rivals and records remain stable. Multiplayer lobby negotiates the exact route key before loading; until implemented it stays on supported arcade circuits.
- Preserve keyboard, controller, touch accessibility and existing saves. Never show an unfinished variant as playable.

## Ship gates

1. All six layout-1 Authentic pilots and old Arcade circuits remain playable, with no road overlap, submerged buildings, floating props or route-data mismatches. Verify known performance against the present v84 baseline.
2. Add one sprint and one grand tour in a representative city as a vertical slice. Test distinct route geometry, GPS/map alignment, terrain, AI full laps, collision/road clearances, separate records and random selection.
3. Expand the remaining cities in batches. Test each variant in desktop high and mobile low, all game modes, checkpoint placement, ghost playback, menus, and offline loading. Keep asset sizes lean by reusing regional texture sheets, meshes and heightfield data.
4. After route geometry is sound, complete the geographic landmark and vista pass city-by-city. Prioritize the visible skyline and roadside first; use actual footprints/scale and layered distance detail instead of overbuilding geometry.

Good > perfect: ship verified, meaningful improvements progressively; do not gate the existing six-city rollout on all 36 future circuits.

## First geographic landmark audit

The candidate file `tools/landmark-candidates.json` records source OSM object IDs, coordinates, mapped footprint bounds where available and nearest distance to the existing route polyline. Treat these as candidates until the actual building, facade orientation, elevation and line of sight are verified. Point-only records are not measured footprints.

Important results: real Hanna Lake is approximately 7.7 km from the current Quetta source loop; Bab-e-Khyber is about 16.2 km from Peshawar's present loop. Neither belongs on the authentic circuit as a nearby prop. Similarly Karachi's Mazar-e-Quaid is about 5.6 km from its present circuit. Use the planned alternate routes to bring credible vistas closer, or omit distant buildings if they are not visible. Islamabad's Faisal Mosque is roughly 900 m from the present loop: consider a correctly located vista instead of a small roadside model. Lahore's historic GPO and Peshawar's Mahabat Khan Mosque are within roughly 50 m of their existing route centre-lines and are promising first detailed landmark models.

For exact positioning use the final route coordinate reference, not old station fraction. Render each object on sampled terrain, with actual orientation and footprint, then test camera views and nearby roads. When a mapped feature intersects the widened race road, adjust the road or omit that view; do not shift the landmark and call it accurate.
