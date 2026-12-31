# Authentic circuits — six-city rollout

This local experimental branch retains all original arcade layouts and adds an independently selectable, geographically aligned version of each city circuit. Arcade remains the default. Multiplayer retains the supported arcade layout until exact route-key negotiation is implemented.

## Open geographic data and game-safe fitting

Road source: the stored OpenStreetMap/OSRM road polylines (`tools/osm_routes.json`; © OpenStreetMap contributors, ODbL). The solver corrects local curvature, redundant backtracking spurs and intersecting traversal artifacts to make the loops safe for the game's existing road widths. These are mapped-road-based **game circuits**, not exact surveys or a historical 1997 road reconstruction.

Elevation: AWS Terrain Tiles (Terrarium; underlying USGS SRTM/GMTED2010 and NOAA ETOPO1), sampled at a 30-m grid and encoded as signed decimetres relative to the route datum. Runtime interpolation and stitched LOD mesh smooth the displayed relief without adding survey precision. The road reserve blends smoothly into real terrain; the arcade projection and pre-existing route geometry are retained.

| Circuit | Authentic length | Arcade → authentic RMS distance from mapped centreline |
| --- | ---: | ---: |
| Karachi | 5.420 km | 105.4 → 2.5 m |
| Lahore | 6.106 km | 130.4 → 2.4 m |
| Islamabad | 6.929 km | 113.8 → 1.7 m |
| Peshawar | 6.504 km | 58.3 → 1.9 m |
| Quetta | 6.756 km | 135.6 → 3.5 m |
| Murree | 4.894 km | 107.8 → 2.4 m |

The RMS figure is a nearest-source-polyline fitting statistic, not geodetic survey accuracy. The final paths satisfy local curvature and road-width separation checks without globally shrinking districts. Maximum grades capped locally at 22%. Geographic road/DEM transformation is shared with terrain and road-clearance checks.

## Compatibility and limits

- Records, ghosts and medals use separate layout keys. Existing arcade save and record keys remain unchanged.
- Authentic Karachi uses sampled sea-level terrain water outside the dry road buffer. The old fictional road-following shoreline (including Quetta's displaced lake) is omitted in authentic mode. Arcade water and landmarks retain legacy placement.
- Objects identified as geographically distant from the authentic route are not presented as nearby roadside landmarks. Other scenery remains a stylized regional approximation, pending proper reprojected footprints and landmark models.
- The next phase is building detail, accurate geographic landmark placement, and two distinct alternate circuits per family for each city. See `CIRCUIT-VARIATIONS-PLAN.md` and `tools/landmark-candidates.json`.

Rebuild route data (standalone scripts; omit arguments for all six):
```
python -B tools/bake-authentic-dem.py
python -B tools/fit-authentic-route.py
node tests/authentic-cities.cjs
node tests/authentic-race.cjs
```

## Visual and performance checks

The near mesh uses stitched 11 m high / 16 m low vertex spacing with approximately 15,380 / 4,844 near terrain triangles; a geographically aligned mid/far DEM layer and subdued broad horizon avoid false occlusion. The authentic version removes the old flat ground plane and oversized fake rock/ridge props, blends road cuts into surveyed relief and extends shoulder aprons down to the sampled ground. Arcade keeps its established projection and scenery. Browser high/low checks loaded all six authentic circuits without JavaScript console errors; separate normal-start tests verified keyboard and touch acceleration. Synthetic facades, roadside signs and street activities are still representative, not fully georeferenced.
