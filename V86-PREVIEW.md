# v86 preview — people, maps, NOS and driver seat

> Historical v86.0 preview QA: its original 32-car test counts are preserved below. The live v86.7 roster is 24 cars after the retirement of eight models.

- Shared CC0 MakeHuman anatomical faces, eyes, hands and finger articulation on existing driver rigs; lower-detail geometry for distant drivers. Driver Studio retains profile-local feature locks, customization, save/export, non-rigid steering motion and rival continuity. All 64 tested driver/car combinations fit the 32 cabins.
- Regionally styled pedestrian wardrobe, walking/idle motion, detailed nearby hands/heads, capped 7/4/2 nearby character pool at high/medium/low; far/seated low-cost fallback retained. Six-city outfit fixture and actual Karachi, Lahore, Islamabad browser captures passed.
- Map-derived road/locality text for both circuit families; authentic signs use nearest verified road names, generic locality labels where no name is mapped. Gameplay zone and audio IDs unchanged. All 12 maps have fixed north-up compass, heading/yaw-aware player marker.
- Per-model exhaust points aligned to 39 outlets on 32 meshes, including twins and quad. Missing visual outlet modeled minimally. One batched particle render. Player/rival NOS share heat and cooldown: short bursts improve acceleration; sustained/repeated abuse overheats and temporarily cuts power 24%, limits speed and locks boost until cool. Recovery is gradual.
- Driver Seat replaces hood camera while retaining the internal saved camera ID. Real-time view from each actual car's measured eye position with original unscaled cabin and animated steering; small gauge/dash details only where missing. As requested, unconvincing close-up hands/arms are hidden only in Driver Seat view; the full animated avatar is restored in external cameras. Three obstructing opaque windshield meshes handled locally and original visibility restored on exit. All 32 real car models passed center road visibility tests; desktop/mobile actual gameplay and return-to-chase verified. The original model interiors vary in fidelity.
- New tests: minimap, geographic signage, exhaust, NOS thermal, driver realism, driver seat. Original season, drivetrain, online-grid, pacing, competition, car models and offline checks passed.

Released as v86 after approval.
