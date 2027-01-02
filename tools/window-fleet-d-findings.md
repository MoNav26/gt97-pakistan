# Fleet D glass rebuild

Base: e26aa7581756a97bf59296ea0866f24e507c496a (v91.11).

- Cuore, Civic01, Accord03: confirmed closed front/rear/side/quarter glass shells, opposing projected areas matched. Keep the largest connected outward sheet, reject duplicated/non-manifold/edge slivers, preserve original frame-edge vertices and reduce redundant transparency.
- Santro: original front/rear glazing and four side panes, plus 180 head/tail lens triangles sharing GLASS. Preserve those exact original indices/attributes and opt them out of window tint via GlassLights.
- Baleno: six panes, separate full-pane seal layer with alpha-mask texture (121,243 of 262,144 pixels alpha=0). Preserve and restore the original mask as GT_SealMask so it does not become a second window.
- Civic01: darkglass is a small black frit band (0.293 m² vs actual glazing 6.06 m²), preserve source geometry with opaque GT_PaneEdge rather than tint both layers.
- Corolla02: six existing panes, original high-slope vehicle transforms maintained.
- A robust measured quadratic fit supplies smooth analytical normals. Original outer boundary pins retained and edges subdivided, interior height corrections capped at 12 mm nominal vehicle scale. Closed rear/inner layers removed, not concealed with dark tint. All original GLB BIN data prefix, node transforms, previous accessors, all unrelated materials and primitives preserved. New glazing is a single double-sided transparent surface and uses existing runtime glass finish.

Run node tools/window-fleet-d-repair.cjs from repository root (requires base commit); node tests/window-fleet-d.cjs tests actual GLTFLoader, both showroom/race paths, same-pane inside/outside rays, connected pane counts, absence of degenerate/reversed/duplicate/nonmanifold faces, 180 Santro lens triangles, unmodified source assets. Existing node tests/models.cjs verified 24 models plus 24 wheel sets.

Native actual-game proof captured with shared browser harness: 6 cars × 8 angles, no page errors. Local scratch/window-audit/after/fleet-1.jpg, per-car *-comparison.jpg; matched against root baseline. Cuore windshield sawtooth/glare, Civic side webbing and Accord dark jagged patches are gone. Santro smooth, original dark cabin remains; unchanged car-body imperfections are outside glass-only scope. Interior ray tests are analytical; no direct inside-cabin screenshot in this batch. No changes to engine code or game tint options.
