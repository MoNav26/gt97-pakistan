# GT97 v87.1 driver footwell fit

The previous pose interpreted the foot target as a shoe sole; in reality it is the ankle joint, and the full-sized shoe extends below it. The floor height was also shared across most cars, despite differences in the normalized chassis height. The old rig could leave feet and lower legs visible underneath the car, especially on the Hilux, Pajero, Corolla and W123. Starlet and Santro had open front-cabin undersides.

The fix uses measured per-model ankle-floor targets and one recessed opaque open-top floor tray on the two incomplete source shells. The seat anchors, true adult avatar scale, skeletal pose system, wheel and camera calibration remain intact. This is a targeted car-local underbody fit, rather than a replacement cabin or the removal of feet.

## Browser regression

Run `python tests/driver-fit.py` from the actual served game root. It loads all 24 current GLBs, runs eight profile configurations with actual player and rival avatars (adult shortest/tallest, clothing and accessories), and four driving poses (relaxed, hard steering in either direction, braking). The 768 measured poses sample low shoe/leg vertices against actual floor triangles, check precise transformed actor roof and side extents, and restore driver-seat camera/car scale. The measured floor-ray grid is bounded; it does not certify every surface or arbitrary pose. Four rendered angles per model (96 images) are saved to scratch/. Matched underside, side and direct-underbody images for six affected models are in scratch/driver-fit-compare/.

The full matrix was run on the capture candidate, then rerun for the only two cars whose ankle floors received additional clearance in the final source (Bolan and Corolla). All 192 profiles, 768 poses pass the final combined matrix: positive sampled leg, roof and side clearance, at least 12 mm sampled sole clearance, zero missing floor hits. These are sample-based measurements, not an exhaustive collision solver. Original model/driver/offline tests and all 24 original direct driver-seat central roadway/visibility tests also pass.

## Sampled margins (millimetres)

| Car | v87 lowest sole minus sampled underbody, static | v87.1 worst sole margin, animated | v87.1 worst leg margin | Roof margin | Side margin |
|---|---:|---:|---:|---:|---:|
| accord03 | -14 | 34 | 143 | 42 | 354 |
| alto2000 | 20 | 39 | 157 | 40 | 230 |
| audi100 | -26 | 37 | 158 | 43 | 260 |
| baleno99 | -29 | 37 | 160 | 43 | 298 |
| bolan | -216 | 31 | 5 | 41 | 84 |
| civic01 | 26 | 44 | 167 | 42 | 311 |
| civic95 | -56 | 36 | 128 | 42 | 311 |
| civic96 | 11 | 30 | 111 | 44 | 362 |
| corolla | -74 | 24 | 108 | 43 | 261 |
| corolla02 | -94 | 44 | 170 | 42 | 326 |
| cultus2000 | 17 | 38 | 149 | 41 | 294 |
| cuore2000 | -13 | 35 | 147 | 42 | 189 |
| fx | -60 | 45 | 120 | 42 | 178 |
| hilux | -236 | 32 | 42 | 90 | 222 |
| khyber | 76 | 73 | 95 | 42 | 174 |
| margalla | 26 | 40 | 164 | 41 | 222 |
| mehran | -59 | 37 | 151 | 41 | 139 |
| merc70 | -82 | 38 | 149 | 41 | 232 |
| pajero | -115 | 33 | 137 | 93 | 265 |
| santro2000 | open underside | 56 | 168 | 44 | 152 |
| starlet | open underside | 55 | 66 | 42 | 156 |
| sunny | -81 | 29 | 63 | 42 | 220 |
| swift | 16 | 30 | 105 | 41 | 233 |
| w123 | -101 | 41 | 167 | 42 | 268 |

Baseline values used conservative static floor maxima; the final values sample animated lower limb vertices against the actual surface. The different sampling bounds are explicit and should not be treated as exact per-vertex differences.

Capture candidate SHA256: B457E3E462E08354DBA5AE15B3ED1EF1BDE920FE0B513360F510285DB51BF7D3 (all sampled soles above the floor; narrow positive margins on Bolan/Corolla). Final SHA256: 423BE373DB82932DFEB5EF748B37FF52CBA0D3DAB2400DE5991FC90816842B60.
