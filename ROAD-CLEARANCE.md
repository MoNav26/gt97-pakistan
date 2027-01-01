# Road clearance audit — v88 candidate

## Reproduction and root cause

Quetta arcade, z=186979.75047 game units (station 934.89875), car x=.015274, cinematic camera [5.94,3.844,-8.197]. All four prior cinematic variants encountered a large orange mound at this road location. With the expanded camera envelope, a scene ray hit `District / shelf` instance 2 at 3.298 m. Stock v88 at the same station did not instantiate that obstruction. Independent source comparison established the root cause: arcade clearance considered only ±155 traversal stations, and the nearby parallel road lay outside that window. The apparent side clearance jumped from approximately 8 m to 160 m at station 933, although the roads were approximately 17.8 m apart. The repaired value is approximately 7.7 m.

The fix uses physical spatial bins for **both** route types; no route centerline, grade, or steering/speed scale changed. A second oriented-footprint guard protects the actual irregular shelf mesh, including its tilt, and is cached by stationary recipe. Background atlas geometry is depth-clamped in both layouts so a compressed distant mesh cannot obscure near geometry. Roadside props, lights, landmarks (also after GLB replacement), grass and reflector posts are screened against the closed road. Unsafe mapped buildings are excluded by exact ring-to-road clearance, and eleven conflicting supplemental plots were removed from the derived metadata, retaining all other data and remapping indices. RC1/RC2 entries were retained.

Other confirmed independent findings addressed: Peshawar authentic Balahisar placement intersected the road, and Peshawar arcade low-quality compressed horizon could be up to 3.002 m above the nearby road. All visible roadside landmark placements now use the full-route guard rather than Murree alone.

## Verification

- `node tests/road-global-clearance.cjs`: 12 route fingerprints match the original v88; independent all-pairs comparison verifies 79,680 left/right clearance values; 1,434,240 lane-width terrain/water samples in both quality tiers, minimum surface clearance 1.258 m below road.
- `node tests/mapped-road-clearance.cjs`: independently verifies actual admitted building rings across 12 roads; 95 unsafe original entries conservatively excluded before materialization. Existing RC1/RC2 additions retained.
- `node tests/routes.cjs`, `node tests/districts.cjs`, `node tests/terrain.cjs`, `node tests/offline.cjs` pass. Original test expectations were not weakened.
- `node tests/authentic-race.cjs`: 18 completed continuous-drive regression races (six arcade timed, six authentic timed, six authentic AI) and separate records/saves verified.
- Independent GPU raycast and matched camera still show the original mound in the baseline and clear asphalt in the candidate. The original compressed atlas numerical ray remains an ordinary ray intersection, but candidate shader forces its background-only depth. Raycasting does not emulate that shader depth, so image evidence is important.

There are 12 selectable courses in this version (six cities × Arcade/Authentic). Planned additional route variants are not selectable and were not claimed as tested. The safety reserve intentionally does not reduce drivable width, change traffic behavior, or remove intact foreground elements. Near/outer terrain remains actual sampled geometry, not hidden or deleted. This is an isolated candidate; no release or trailer has been published by this audit.
