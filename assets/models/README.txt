Grand Trunk ’97 · GT Pakistan — 3D Car Models (`assets/models/*.glb`)

All 32 roster cars use GLBs normalized by vendor/car-models.js.

Original replacements (v86.5, 2026-12-31)
- e30-original.glb: Original period compact sport saloon from the repository’s procedural Blender E30 builder, with no badges.
- city03-original.glb: Independently designed tall compact hatchback, generated from hand-authored dimensions and loft stations, with no badges.
Rebuild with Blender 4.5 LTS in background mode: `blender --background --python tools/blender/build_e30.py` and `blender --background --python tools/blender/build_city03.py`.
- lancer-original.glb, accord-original.glb, potohar-original.glb: Original compact sport sedan, period saloon, and off-road SUV from the local procedural builders.
- lancer03-original.glb, e46-original.glb, w210-original.glb: Three independent period sedans from distinct local station recipes in `tools/blender/build_original_sedans.py`. Build with `blender --background --python tools/blender/build_lancer.py`, `build_accord.py`, `build_potohar.py` and `build_original_sedans.py` in the same folder.
All eight use our local `nfs_style_lib.py`; no imported third-party mesh or textures. The game preserves the roster/handling identifiers and supplies the animated driver steering and single live rearview mirror. The earlier imported assets for these eight slots were withdrawn because their claimed permissions did not establish reliable authorization for underlying commercial-game-derived or otherwise insufficiently authorized geometry. The former source files and prior attribution are preserved only in the repository’s existing history, not shipped in the current release.

Original 1990 Suzukis (v75)
Run npm ci and node tools/build-suzukis.mjs from the project root.
The script builds both files from local geometry and compresses them with gltfpack.
The renderer supplies the regional plates, glass, and selected paint colour.
- swift.glb     Three-door sport hatch, ICT-90, 2.265 m wheelbase
- margalla.glb  Four-door saloon, LHR-90, 2.365 m wheelbase

Photo references for the shapes and trim, excluded from the models
https://commons.wikimedia.org/wiki/File:Suzuki_Swift_1.3_GTi_1990_(14477887076).jpg
https://www.pakwheels.com/used-cars/suzuki-margalla-1995-for-sale-in-abbottabad-6583503
https://www.pakwheels.com/used-cars/suzuki-margalla-1990-for-sale-in-lahore-4061126

Previous versions of these cars through v74
- swift.glb    : "Chevrolet OLD Geo Metro" (Suzuki Swift EA) by zairiq zairiq (@zairiqzairiq) — CC Attribution
                 https://sketchfab.com/3d-models/chevrolet-old-geo-metro-164fcdf845d5452297e0b2369423af0e
- margalla.glb : "Suzuki Esteem 1993" by BML Palms Authority (@arjun.sajin28) — CC Attribution
                 https://sketchfab.com/3d-models/suzuki-esteem-1993-f6b4a325e36347e48c9bbc26aa88c4b6

Community Pack (from pedrosoandre/carros):
- civic96.glb (Civic EK)
- pajero.glb  (Mitsubishi Pajero)

Sketchfab Era-Matched Additions (aligned & optimized in Blender 4.5.10 LTS):
- mehran.glb   : "PS1-Style Maruti 800 - Game Ready" by PROJEKTSANSSTUDIOS (@projektsansstudios) — CC Attribution
                 https://sketchfab.com/3d-models/ps1-style-maruti-800-game-ready-07af5bfb6f484e3d93d97743ef04dfd0
- fx.glb       : "Low poly old maruti800 car" by sujoypaul5 (@sujoypaul5) — Free Standard
                 https://sketchfab.com/3d-models/low-poly-old-maruti800-car-7678e849d21640e1814d4345b8e1b9d8
- khyber.glb   : "Suzuki Khyber (Swift MK1) – Game-Ready 3D Model" by Saad Khalid (@xaadxhaudhary) — CC Attribution
                 https://sketchfab.com/3d-models/suzuki-khyber-swift-mk1-game-ready-3d-model-243f5cdc81854979921af4c00609e4a0
- starlet.glb  : "Low poly 89 Toyota Starlet Turbo S" by ANDRIESvdHEIDE (@ANDRIESvdHEIDE) — CC Attribution
                 https://sketchfab.com/3d-models/low-poly-89-toyota-starlet-turbo-s-f04c1b2d6459497e8923d3b6c3e3b6a
- bolan.glb    : "Suzuki Carry Minivan" by ProPolyModels (@ProPolyModels) — CC Attribution
                 https://sketchfab.com/3d-models/suzuki-carry-minivan-5c0007c0c6ed4d298b8c80646efa09d2
- merc70.glb   : "Mercedes- Benz W114 coupe 1969" by Nieve5677 (@niev) — CC Attribution
                 https://sketchfab.com/3d-models/mercedes-benz-w114-coupe-1969-c1fb7c4bdf9c4a30b95bbc48601eb9a1
- w123.glb     : "Mercedes- Benz W123 sedan 1975" by Nieve5677 (@niev) — CC Attribution
                 https://sketchfab.com/3d-models/mercedes-benz-w123-sedan-1975-1c04ef6c80924903bcc7194eef375394
- hilux.glb    : "Toyota Hilux" (5th-gen N80) by David_Holiday (@David_Holiday) — CC Attribution
                 https://sketchfab.com/3d-models/toyota-hilux-417915f419f945c8a424b2a7943eb25a
- sunny.glb    : "2004 Nissan Tsuru" (Nissan Sunny B13) by OUTPISTON (@outpiston, source @niev) — CC BY-NC-SA
                 https://sketchfab.com/3d-models/2004-nissan-tsuru-6f6f6c22b2d44745ac4e94368a94017b
- audi100.glb  : "Audi 100 C3 (1985) — Low Poly 3D Model" by Yuriy Melnikov (@melnikov.yuriy) — CC Attribution
                 https://sketchfab.com/3d-models/audi-100-c3-1985-low-poly-3d-model-824a625302d94b5d841c93e522ff4edc
- civic95.glb  : "1993 Honda Civic Hatchback" (EG) by kingtinee (@kingtinee) — CC Attribution
                 https://sketchfab.com/3d-models/1993-honda-civic-hatchback-18e956bcf53b4f1191a9fb6b5b70efe2
- corolla.glb  : "Toyota Corolla 1995 White" (AE100/101) by LEON elenaisakova248 (@elenaisakova248) — CC Attribution
                 https://sketchfab.com/3d-models/toyota-corolla-1995-white-dd8291114c2444ff8e234b67bbe1952c

1997-2005 Expansion (12 cars — aligned, cleaned & optimized in Blender 4.5.10 LTS):
- alto2000.glb   : Original Pakistan-market 2000 VXR model. Rebuild with node tools/build-alto.mjs.
                   Dimensions reference https://www.pakwheels.com/new-cars/suzuki/alto/2000-2012/
- cultus2000.glb : "Suzuki Cultus 3D Car Model – Game Ready" by Saad Khalid (@xaadxhaudhary) — CC Attribution
                   https://sketchfab.com/3d-models/suzuki-cultus-3d-car-model-game-ready-54c710029ecb47e19615d0bab019c9e2
- cuore2000.glb  : "1997 Daihatsu Mira TR-XX Avanzato R L502S" by Game_mode (@Game_mode) — CC BY-NC
                   https://sketchfab.com/3d-models/1997-daihatsu-mira-tr-xx-avanzato-r-l502s-9ebaece4eba04602973d7a9b4745f7d2
- santro2000.glb : "Hyundai Santro Xing" by Prasad_bhushi (@Prasad_bhushi) — CC Attribution
                   https://sketchfab.com/3d-models/hyundai-santro-xing-36b682c730644263b395ff9ab9e6c249
- civic01.glb    : "2001 Honda Civic EX Sedan" by ImperialBlue3D (@ImperialBlue3D) — CC Attribution
                   https://sketchfab.com/3d-models/2001-honda-civic-ex-sedan-c85044cb3e294bd5a1043a20afd3e263
- corolla02.glb  : "2005 Toyota Corolla X Assista Package" by OUTPISTON (@outpiston) — CC BY-NC-SA
                   https://sketchfab.com/3d-models/2005-toyota-corolla-x-assista-package-4b0a4d146d334f2ba81b36ae16aea3e6
- baleno99.glb   : "Suzuki Esteem 1998" by temp0.crazy (@temp0.crazy) — CC Attribution
                   https://sketchfab.com/3d-models/suzuki-esteem-1998-d0ef65285179484191b75602d67804a1
- accord03.glb   : "Honda Accord Sedan UK 2003" by Nieve5677 (@niev) — CC Attribution
                   https://sketchfab.com/3d-models/honda-accord-sedan-uk-2003-baa08e5aea7a4f638d98db2050c21112

Wave 2 Fidelity Upgrade (v51 — 13 cars upgraded + lossless meshopt across all 33 GLBs):
- mehran.glb     : "Maruti 800 Type 3" by @som049411 — CC Attribution
- fx.glb         : "Suzuki Maruti 800 with HQ interior 1986" by Nieve5677 (@niev) — CC Attribution
- starlet.glb    : "Toyota Starlet KP61" — upgraded from low-poly box
- pajero.glb     : "Mitsubishi Pajero 1998 4x4" — cyclorama stripped, glass & interior intact
- corolla.glb    : "Toyota Corolla 1996 EU" by mgarageltd. — CC Attribution
- audi100.glb    : "Audi 100 C4" by Nieve5677 (@niev) — CC Attribution
- civic01.glb    : "Honda Civic Mk7 Sedan 2001" by Nieve5677 (@niev) — CC Attribution
- cuore2000.glb  : "1998 Daihatsu Mira 3-door L700" by Game_mode (@Game_mode) — CC BY-NC

Pedestrian Character Models (`assets/models/people/*.glb`):
Loaded on demand and pooled (16 nearest actors) by `vendor/people-models.js`.

Sketchfab Pakistani Traditional Models (2 — rigged & optimized in Blender 4.5.10 LTS via tools/blender/rig_people.py):
- pk_man.glb    : "Low poly Pakistani Man" (off-white shalwar kameez) by ALVID GD (@ALVIDGD) — CC BY 4.0
                  https://sketchfab.com/3d-models/low-poly-pakistani-man-c0dae983750543db809b9b992e53e6e7
- pk_baloch.glb : "Baloch men with turban realistic model" by ALVID GD (@ALVIDGD) — CC BY 4.0
                  https://sketchfab.com/3d-models/baloch-men-with-turban-realistic-model-3d4f57a2db224f19b0ab90ee9b09c94f

Quaternius Modular Characters (5 — CC0, rigged & procedurally animated, re-tinted):
- q_man_casual.glb, q_man_casual2.glb, q_man_worker.glb, q_woman_casual.glb, q_woman_formal.glb
  Source: https://github.com/trebeljahr/quaternius-showcase (Quaternius CC0)

Driver and pedestrian anatomy (2 shared compact GLBs):
- anatomy-male.glb, anatomy-female.glb: head/neck and hand geometry extracted from the MakeHuman base mesh and young-adult macro shape targets, CC0 (2020 release).
  Source geometry: https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
  Source targets: https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/macrodetails
  Asset license: https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md
  Adapted by tools/blender/build_driver_anatomy.py (meters, head/wrist extraction, procedural skin variation and contour-following scalp, compact LODs). Eyes, eyebrows, facial hair, skin pores, fabric weave, wardrobe and rig fitting are local procedural work. No MakeHuman executable, third-party plugins, or full-body nude assets are shipped.

Environment & Foliage GLBs (`assets/models/env/*.glb`):
- 15 city-specific hero landmarks/buildings/lamps built in Blender 4.5.10 LTS via `tools/blender/build_all_env_glbs.py`.
- 5 alpha-cutout organic tree/shrub GLBs (`tree_palm`, `tree_neem`, `tree_olive`, `tree_pine`, `bush_cluster`) built via `tools/blender/build_trees_and_props.py`.
- Note: 9 Gaon Banao SketchUp building GLBs (`gb_*.glb`) remain on disk unused; they are unwired from `vendor/env-models.js` to keep building art visually consistent across cities.

Real-World Route Data:
- All 6 street-loop routes fetched via OpenStreetMap / OSRM (ODbL 1.0, © OpenStreetMap contributors) with real SRTM/Copernicus elevation via Open-Meteo Elevation API (`tools/fetch_osm_routes.py`, `tools/convert_routes_to_game.py`).
