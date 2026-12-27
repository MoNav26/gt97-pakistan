# Offline building meshes

The race uses the prebuilt `assets/terrain-pipeline/blocks.js` file. Players do not need the art tools. This folder rebuilds roof meshes from the six sets of mapped outlines in `vendor/street-data.js`.

## Rebuild on the installed Windows workstation

Run `./tools/terrain-pipeline/bake.ps1` from PowerShell after changing the street data. Run `node tools/terrain-pipeline/check.cjs` independently to validate the shipped file without Blender or MeshLab. The checker covers every city, roof count, vertex and triangle, plus projected footprint area and winding.

The script invokes [Blosm](https://github.com/vvoovv/blosm/tree/152cdd27128672ed4a6f45a32f25cf7122cc98df) 2.9.0 inside a separate, offline Blender 4.5.10 LTS background process. It supplies a local data directory to the extension for this run. For interactive Blosm imports select a data folder in the extension settings.

The next stage uses [PyMeshLab](https://pypi.org/project/pymeshlab/2025.7.post1/) 2025.7.post1, the MeshLab Python binding, to weld vertices, remove collapsed walls, deduplicate faces and compact the indices. The Python environment is isolated in `%LOCALAPPDATA%\GT97Art\meshpy`. A local inspection sheet for each city is saved as `%LOCALAPPDATA%\GT97Art\bake\<city>.ply`. Open a sheet with the portable [MeshLab 2025.07](https://github.com/cnr-isti-vclab/meshlab/releases/tag/MeshLab-2025.07) application at `%LOCALAPPDATA%\GT97Art\MeshLab\meshlab.exe`. In a sheet, roofs are separated on a grid so adjacent buildings never obscure one another.

## Recreate the build environment

1. Install Blender 4.5 LTS, Git, Node.js and 64-bit Python. The tested system has Python 3.14.
2. Clone the official Blosm release source and check out commit `152cdd27128672ed4a6f45a32f25cf7122cc98df`. Run `git archive --format=zip -o ../blosm-2.9.0.zip HEAD` inside that checkout. Install the local source archive with Blender's extension installer in the user default repository and enable Blosm. This workstation uses a developer source installation. No paid asset packs or online imagery are required.
3. Extract the MeshLab 2025.07 Windows x86-64 portable ZIP into `%LOCALAPPDATA%\GT97Art\MeshLab`. The verified release SHA-256 is `29d2108b57189a7bb8cda1138255f3e24017ee9beb1fcc5a821d0936574769d0`.
4. Run `python -m venv "$env:LOCALAPPDATA\GT97Art\meshpy"` followed by `& "$env:LOCALAPPDATA\GT97Art\meshpy\Scripts\python.exe" -m pip install --only-binary=:all: pymeshlab==2025.7.post1`. This installation used NumPy 2.5.5.
5. For alternate installations specify `-Blender` and `-Art` when starting the PowerShell script. On other systems run the two Python stages in the order given in the script using the same temporary directory for both.

## Geometry and provenance

The baker reconstructs local OSM XML from the game's resampled, metre-quantized footprints. Its temporary layout keeps lots separate during import. Those intermediate OSM files are synthetic work files and unsuitable for upload to OpenStreetMap. Roof profiles, parapets, utility structures and water tanks are art-directed. Individual building locations and elevations remain subject to the game's road alignment, terrain and visibility rules. Quetta and Murree have sparse building coverage.

Each `GTBlockModels[city][i]` corresponds to `GTStreetData[city].buildings[i]` and contains packed XYZ coordinates in the local road frame, triangle indices, and a surface class for each triangle. X is left, Y is height above the eave, and Z is along the tangent. Surface classes are 0 for concrete, 1 for pitched roofing, 2 for stucco, 3 for dark fixtures and 4 for metal trim.

Footprints and their derived data are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The development tools stay outside the game directory.
