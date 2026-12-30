# Margalla benchmark (development branch only)

This is an **opt-in, fully playable 480 m stretch** of the real Margalla circuit, route segments 2000–2199, 2.4 metres per segment. It uses the same road curve/elevation, physics and collision envelopes. The public main branch remains v83.

Serve the worktree via HTTP and open `/?visual-benchmark&phase=golden` (or `day`, `night`; omit phase for the game's normal day/night cycle). Use **MARGALLA 480m · TEST DRIVE** on the menu. It launches the actual game, moves the starting field to the beginning of the test stretch and uses an isolated visual-test save. The regular game URL does not activate these modifications. Low and medium presets retain smaller photo maps on mobile; keep all six cities compatible.

## Asset replacement rather than object count

- The primary street and secondary district trees now use eight views of the same actual 2.06M-triangle source model baked offline as albedo and surface-normal atlases. The rejected decimation tests erased most of the leaves. Camera-facing lit impostors preserve real silhouette and relighting for a handful of batched draws. Trunk anchors match at each discrete view angle; there can still be some transitions when walking close, and these are not full 3D trees.
- The distant tree bands use the same source silhouettes, and the actual elevation atlas receives a tiled aerial canopy map made from rendered tree tops. Near grass blade geometry uses one instanced batch; trim and shoulder color are constrained to the 480 m scope.
- Representative generated facade albedo was made specifically for the 1990s Islamabad residential style, with neutral lighting, windows, plaster, brick and metalwork. It is baked into the existing facade atlas; these are not exact surveyed photographs of individual buildings. Mapped footprint geometry and roof heights still apply.
- The benchmark bus body has shaped wheel arches, pane dividers and panel detail, with unchanged vehicle dimensions, lamp visibility and plate GT97. The preview now includes the independently tested Driver Studio, seated animated driver and seeded rival customization commits.

## Sources / reproduction

Tree source: [Poly Haven Tree Small 02](https://polyhaven.com/a/tree_small_02), Rico Cilliers (CC0). Full original glTF model and textures used for offline eight-direction albedo and normal rendering; **not shipped**. Each view rendered orthographically at 512x512, stable trunk anchor from alpha bottom. The albedo atlas is 2048x1024 WebP; normals 1024x512 WebP; mobile halves the dimensions. Aerial canopy composite uses the same rendered model and the existing CC0 aerial grass rock surface. Facade atlas is generated representative artwork, downsampled and encoded as JPEG. Do not imply building-specific photogrammetry.

## Performance bar

Compare the same game camera, route station, time and quality tier using actual game-render frames. Record render frame cadence, median and p95, draw calls, triangles, load time and texture payload. Hands-on low/medium mobile hardware testing is still needed; viewport emulation is not proof of phone FPS. Prioritize the image quality and preserve performance; do not ship the benchmark onto the live build without review.
