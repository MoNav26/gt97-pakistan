# v91 Authentic expansion — geographic provenance

## What changed

Four additional **Authentic** layouts are built on connected, legally traversable public road sequences from OpenStreetMap (OSM), retrieved 2027-01-02 via the public Overpass API. The original 4 v90 Arcade courses, 6 prior Arcade/Authentic pairs, 24 cars, tuned physics and saves remain unchanged. These are contemporary surveyed roads fitted for the existing racing envelope, not claims about the actual roads or buildings in 1997.

| Course | OSM road basis | Source / fitted lap | Fitted relief | Runtime RMS / p95 / max horizontal shift | Grid max shift |
|---|---|---:|---:|---:|---:|
| Gwadar Coastal Peninsula | Secondary and tertiary roads on the coastal peninsula | 6.454 / 6.338 km | 53 m | 1.22 / 1.13 / 10.52 m | 0.00 m |
| Kallar Kahar District Circuit | Choa Saidan Shah–Kallar Kahar Rd, Chakwal–Khushab Rd | 8.965 / 8.807 km | 31 m | 1.41 / 2.66 / 14.78 m | 0.001 m |
| Mingora Bypass Circuit | Mingora Bypass/Mingora Rd, N-95, Airport Rd | 7.923 / 7.866 km | 34 m | 0.92 / 0.98 / 13.90 m | 0.07 m |
| Aliabad–Karakoram Circuit | Karakoram Highway, Aliabad–Karimabad Rd, College Rd | 8.409 / 7.815 km | 148 m | 2.72 / 4.51 / 22.52 m | 0.89 m |

The Salt Range layout is explicitly the closed district-road loop, not a manufactured M-2 motorway turnaround. The original motorway-inspired Arcade layout remains. Hunza's tight mountain bends are locally fitted to a shorter lap; the largest offset remains approximately 22.5 m. No artificial connector was inserted between unconnected road nodes. A directed-graph audit independently checked 67, 265, 214 and 472 edges, respectively, including the closing edge and OSM one-way direction constraints. Grid stations −16 through +46 are straight, with no relocation to imaginary roads.

## Terrain and water

Elevation: [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (source-specific public SRTM/GMTED2010/ETOPO1 attribution). 30 m near raster using zoom 13, interpolated and road-cut for the arcade render; real 120 m far raster (180 m Hunza) at zoom 11 extends 12.5 km or 22.5 km from the layout. The game uses existing mesh LODs rather than new external assets or runtime geographic calls. The Hunza broader grid spans 1,800–7,685 m above sea level and is encoded at 0.2 m quantization to avoid signed-int16 overflow; all other new grids use 0.1 m. Runtime DEM sampling honors the actual layout ID, not the shared art region.

Verified OSM water polygons are separately rasterized into the near terrain mask. Gwadar's Arabian Sea is inferred from the zero-level coastal DEM, with the road shelf protected. Lake/river surfaces use mapped water outlines, with a conservative 36 m minimum distance from every road leg so the simulation never floods the traversed pavement. Minor rivers without a confirmed polygon do not acquire invented survey widths.

## Surroundings

- OSM build data is licensed [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) and attributed to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Source route vertices, selected way IDs, node IDs and tags are stored in `tools/osm_routes.json`.
- Existing road-marking renderer uses actual current OSM lane/one-way tags where available; missing or unusable tags use the existing conservative two-lane assumptions. The playable ribbon remains race-safe and is not an exact historical carriageway-width reconstruction.
- Actual mapped branch junction candidates, named roads and nearby places are projected onto new fitted geometry. Unnamed road sectors use geographic district labels rather than fictional names. Fictional Arcade landmarks are not placed on the Authentic paths.
- Safe geolocated building footprints: Gwadar 0 (only two mapped structures close to the chosen coastal path, both excluded by the reserve), Salt Range 10, Swat 2,000, Hunza 517. The mapped survey omits some local features; the existing period-inspired regional foreground art and trees remain interpretive. Mapped settlement density affects the existing placement system. No new external models or downloaded scripts were used.

## Reproducing the survey

The release bundles geometry, DEMs and screened map data, so gameplay and offline loading require no network calls. Python utilities under `tools/` implement the existing pipeline approach. Run from the game root with numpy, scipy, shapely, networkx and Pillow already installed. Create `scratch/`; retain the original local caches to reproduce the exact snapshot. Later OSM snapshots may change geometry and source tags; selecting again is a new survey requiring visual and numerical validation, never a blind replacement.

1. `python tools/fetch-expansion-roads.py`
2. `python tools/select-expansion-loops.py` (candidate list is reviewed before selecting; do not blindly rely on ranking after source updates)
3. `python tools/bake-expansion-survey.py gwadar saltrange swat hunza`
4. `python tools/fetch-expansion-surroundings.py`
5. `node tools/export-expansion-geometry.cjs`
6. `python tools/bake-expansion-surroundings.py`

The direct edge audit and original runtime fingerprint values guard this released snapshot. Re-run `node tests/circuits.cjs`, `node tests/authentic-expansion.cjs`, `npm test`, `node tests/authentic-race.cjs`, WebGL1 model/district and real-browser UI/render tests before any release.
