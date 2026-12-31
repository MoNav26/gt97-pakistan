# Authentic circuit preview — Murree

This local experimental branch retains the original arcade layouts and adds an independently selectable, geographically aligned Murree circuit. Only Murree has authentic data in this preview. Championship/online behavior preserves the existing arcade layout for multiplayer until route negotiation is implemented.

- Road source: the stored OpenStreetMap/OSRM road polyline (`tools/osm_routes.json`; © OpenStreetMap contributors, ODbL). The fitted centreline removes redundant backtracking spurs and locally rounds tight turns for playable road width. It is not a surveyed road or an exact historic 1997 reconstruction.
- Elevation source: AWS Terrain Tiles (Terrarium; underlying USGS SRTM/GMTED2010 and NOAA ETOPO1), sampled every 30 metres and encoded as signed decimetres relative to the route datum. The Murree raster is 126 × 145 samples, approx. 1431–2270 m above sea level. Runtime interpolation does not add survey precision.
- Terrain: real elevation near and around the path with a local road-clearance blend; stitched near/mid distance mesh resolution; mobile/low uses fewer triangles. Old arcade geometry remains unchanged.
- Compared with the source road polyline, the arcade variant deviates ~108 m RMS and the fitted variant ~2.4 m RMS (nearest-source-road statistic, not survey accuracy). Approximate lengths: 6.05 km arcade, 4.89 km authentic.
- Records, ghosts and medals use separate layout keys. Existing arcade save/record keys remain unchanged.
- Future work: expand geographic routing to the other five cities, reconcile mapped building footprints in geographic coordinates, and georeference landmark footprints, orientation, scale and vistas.

Rebuild Murree data:
```
python -B tools/bake-authentic-dem.py murree
python -B tools/fit-authentic-route.py
node tests/authentic-route.cjs
node tests/authentic-race.cjs
```
