# GT Pakistan visual direction

The goal is a believable, lived-in automotive world, not a larger checklist of effects. The reference is a cinematic automotive film with directional sun, dark readable reflections, natural foliage, textured tarmac, atmospheric separation, and a restrained palette. This is a rendering target, not a reason to re-create its car, scenery or exact shots.

## v83 foundation

- Real metre-scaled asphalt albedo with normal and roughness maps. Preserve course markings, damp-road grip and wet reflection masks. Two orientations reduce repeated cracks.
- Photographic leaf and bark atlas on the **primary instanced district trees**, not only the hero GLB props. Muted leaf colours, uneven crowns, no extra render pass. The photographic atlas is reproducible with `tools/build-photo-foliage.py` and the source images listed in `assets/surfaces/SOURCES.md`.
- Real concrete plaster incorporated in the existing material/atlas paths. Keep window, brick, light and roughness masks intact. Sharper, greener terrain detail; the old synthetic Margalla cone landmark is no longer overlaid on actual elevation data.
- Calibrate sky and car materials around a physically directed key light, believable shade, and a photographic low-sun HDR. Do not add gratuitous bloom, chromatic aberration or blur. The existing WebGL legacy fallback remains.

## What to do next, in order

1. Select a 300–500 m Islamabad or Peshawar stretch. Lock a chase and a low-side camera, route station, time of day, selected car, and quality tier. Take actual game-render captures; do not grade comparison screenshots afterwards. Compare in daylight, golden hour, night and rain.
2. Replace the remaining primitive traffic and foreground architecture with coherent, region-specific assets: photograph-derived facade/roof materials, proper weathered bus/rickshaw silhouettes and believable glazing; preserve collision bounds. Fix repeating straight tree rows and clean edge transitions before adding any set dressing. Bake detail; use instancing and impostors for mid/far models. Replace weak assets rather than stacking them.
3. Tune exposure, roughness, depth, light direction, and shadows together. Preserve readability in chase view; depth of field and stronger cinematographic motion treatment belong only in replays and showcases. Keep time-of-day continuous and rain physically coherent.
4. Profile the same view and actual drive. Target sustained 60 fps desktop/30 fps mobile where hardware permits, with p95 frame gaps under 20/34 ms, respectively. Count texture memory, draw calls, triangles, download bytes and stage load times. Actual mobile devices are required for final claims, not just viewport emulation.
5. Consider a separate Three.js WebGPU+TSL prototype only if it provides a tangible quality or efficiency gain. Expeder successfully ran the native WebGPU backend on its NVIDIA Ampere adapter. A full migration needs custom GLSL/ShaderMaterial and onBeforeCompile ports (road water, terrain, atmosphere, reflections and postprocessing). Keep WebGL production until matched-view quality and performance justify the cost. Renderer selection alone does not improve artwork.

Do not globally raise resolution or scenery counts to chase a film still. Improve the visible image and budget first. Good > perfect.
