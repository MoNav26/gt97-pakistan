# Bake all six cities with the installed, offline Windows toolchain.
[CmdletBinding()]
param(
    [string] $Blender = "$env:ProgramFiles\Blender Foundation\Blender 4.5\blender.exe",
    [string] $Art = "$env:LOCALAPPDATA\GT97Art"
)
$ErrorActionPreference = 'Stop'
$MeshPython = Join-Path $Art 'meshpy\Scripts\python.exe'
$Cache = Join-Path $Art 'bake'
foreach ($program in @($Blender, $MeshPython)) {
    if (-not (Test-Path -LiteralPath $program -PathType Leaf)) { throw "Missing tool $program" }
}
& $Blender --background --offline-mode --python-exit-code 1 --python (Join-Path $PSScriptRoot 'blosm_roofs.py') -- $Cache
if ($LASTEXITCODE -ne 0) { throw 'Blosm import failed' }
& $MeshPython (Join-Path $PSScriptRoot 'mesh_roofs.py') $Cache
if ($LASTEXITCODE -ne 0) { throw 'MeshLab processing failed' }
& node (Join-Path $PSScriptRoot 'check.cjs')
if ($LASTEXITCODE -ne 0) { throw 'Roof geometry checks failed' }
