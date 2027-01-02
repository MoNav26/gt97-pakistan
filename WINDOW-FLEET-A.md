# Window Fleet A: FX, Mehran, Khyber, Bolan, Starlet, Hilux

Baseline e26aa7581756a97bf59296ea0866f24e507c496a. Source window components were audited using decoded world-space vertices, connected topology and projected area versus union (overlap test). 30 components rebuilt, 15 pristine components retained.

- FX: 8 components, double-skinned projected coverage 2x; opposing faces / sidewall normals produced erratic 80–90° highlights. All eight now single-skin; continuous surface normals max 13.23° from fitted principal normal. Front, rear, side, quarter panes repaired.
- Mehran: ten components, nine of which had exactly doubled projected coverage. Rebuilt all ten while preserving individual opening silhouettes; distorted gray wedge in frontal showroom capture disappears, smooth glass and unchanged wipers. New normals max 7.68° from fitted principal normal. CPU rays detected the independent opaque Material2003 backing 11–15mm inside front glass; detached its 17-vertex/13-triangle dedicated node mesh link only, preserving source bytes and all other cabin geometry.
- Khyber: rebuilt front and rear curves; three existing side geometries and their mirrors remain planar/unaltered.
- Bolan: rebuilt windscreen and front pair, source windshield overlap/sliver artefacts and contradictory edge normals; retained five clean rear/side components. Dedicated windowglass material name ensures same glazing path in garage and race.
- Starlet: rebuilt faceted front windscreen; rear and four planar sides preserved.
- Hilux: six curved main panes refined, two planar quarter/vent modules preserved. Rear/side/front normal discontinuities reduced.

Repairs append standard float geometry accessors to original GLB buffers, leaving the entire original binary prefix, nodes, scenes, transforms, non-glass primitives, and source materials unchanged (except Bolan's material name and detaching Mehran’s dedicated opaque backing as specified). Boundary derived from actual source projected opening; max fit displacement capped at 0.5% of pane span relative to source interpolator. No new shape-replacing hull, material tint or mesh hiding. All repaired components measure projected union ratio 1.000.

## Reproduce and verify
From a clean checkout of the baseline:
1. node tools/window-fleet-a-dump.cjs
2. python tools/window-fleet-a-repair.py (numpy, scipy, shapely installed).
3. python tests/window-fleet-a-verify.py

All 24 actual models/wheel sets and 26 exhaust outlet regressions passed. Real game entry point loaded and rendered six supplied GLBs with 48 matched showroom angles using fleet browser capture; no browser errors. Actual in-cabin driving across all six is deferred to coordinated combined fleet regression.
