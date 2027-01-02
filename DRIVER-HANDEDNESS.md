# v91.4.1 — Source-car driver handedness

GT97's car-local forward axis is +Z; +X is the vehicle's left, and −X its right. Before this repair, every added driver avatar, separate animated steering wheel and cabin camera used negative X, regardless of the source car. This could put the driver on the passenger side of an imported model and introduce a second steering wheel.

The 24 IDs and their fitted side are explicit. The supplied model geometry takes precedence even when its market variant differs from the Pakistan-market model name. Coordinates below are normalized source measurements (metres, rounded; driver fit retains the previously calibrated seat, longitudinal reach and stature). Source titles are those already credited in the release; no new models were downloaded.

| Vehicle ID | Fitted side | Evidence |
|---|---|---|
| fx | RHD | Object_69 source rim/hub x≈−.29; Object_66 steering column x≈−.29 |
| mehran | RHD | Material3015/Color_M04 rim x≈−.32; Material3004 hub/column |
| khyber | RHD | Named Movsteer101_lambert2_0 x≈−.30 |
| bolan | LHD | Source Suzuki Carry Minivan, Object_96 Black, parent Wheel Stee, source wheel x≈+.32 |
| starlet | RHD (fallback) | No verified asymmetric source steering component; period Pakistan-localized shell |
| hilux | RHD (fallback) | No verified asymmetric source steering component; period Pakistan-localized shell |
| margalla | RHD (fallback) | First-party original shell with symmetrical dashboard/seats, no factory steering |
| swift | RHD (fallback) | First-party original shell with symmetrical dashboard/seats, no factory steering |
| civic95 | RHD (fallback) | Baked hatchback cabin; no verified asymmetric wheel component, local fit |
| civic96 | LHD | Honda_Civic_Body_Black_MAT_0 wheel x≈+.36, column x≈+.35 |
| corolla | LHD (source evidence) | Credited 1996 EU export; MATTE_GREY gauge/column x≈+.37; no complete ring verified |
| sunny | LHD | Credited Nissan Tsuru; Object_10 source wheel x≈+.32 and column |
| pajero | LHD | Object_4 source rim/hub/column x≈+.44 |
| merc70 | LHD | W114 source Object_51 rim/hub x≈+.41 |
| w123 | LHD | W123 Object_30 source rim x≈+.44 |
| audi100 | LHD | Audi 100 C4 Object_6 source steering component x≈+.43 |
| alto2000 | RHD (fallback) | First-party original shell, no factory steering component |
| cultus2000 | RHD (fallback) | Pakistan-source baked shell, no verified asymmetric steering component |
| cuore2000 | LHD | BODY_black_0 source wheel x≈+.31 and column despite source Mira variant title |
| santro2000 | RHD (fallback) | Credited Santro Xing shell, no verified asymmetric steering component |
| baleno99 | LHD | Credited Suzuki Esteem; named steer_wheel_l_interior_low_0 x≈+.40, pedals x≈+.30 |
| corolla02 | RHD | Credited Corolla X Assista; Object_842/850/871 wheel/hub x≈−.40, gauge 815/818 x≈−.40 |
| civic01 | LHD | Object_57 source rim/hub x≈+.33–.34, Object_58 steering column |
| accord03 | RHD | Credited Accord UK; Object_47 wheel x≈−.42; Object_45 cluster x≈−.43 |

A named standalone steering node can be hidden only after confirming its side and cabin bounds. For combined source meshes, the repair welds vertices in normalized car-local space at 1/3000 m and identifies actual connected components matching their surveyed six bounds. It removes only those selected wheel/hub/column indices when the animated driver is installed: the dashboard, instruments, doors, body and window geometry remain. Its cache does not edit the original shared GLB geometry. No pre-existing whole-material masks, exterior mirroring or steering-physics changes are introduced.

Generated steering and camera use the same fitted seat X. The inboard hand (right for LHD, left for RHD) reaches toward the center tunnel; the right-foot brake/throttle relation remains unchanged. The central physical rear-view mirror and actual windshield wipers are unchanged; camera-specific gauge augmentation is positioned on the fitted side. Existing cockpit-only local-avatar fallback is retained when hand rendering is not suitable for first person, and restored in exterior cameras.
