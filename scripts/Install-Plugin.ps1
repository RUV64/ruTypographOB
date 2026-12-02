param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$PluginPath
)

$ErrorActionPreference = 'Stop'

$PluginPath = (Resolve-Path $PluginPath).Path
$PluginName = Split-Path $PluginPath -Leaf

if (-not (Test-Path $PluginPath -PathType Container)) {
    Write-Error "$PluginPath is not a directory"
    exit 1
}

# Папки, в которые не стоит заходить при поиске
$skipDirs = @(
    'AppData', 'Application Data', 'Local Settings',
    'node_modules', '.git', '.cache',
    'Library', '.npm', '.vscode', '.venv', 'venv', '__pycache__',
    '.nvm', '.gradle', '.m2', '.nuget', 'OneDrive'
)

function Find-ObsidianVaults {
    param([string]$Root)
    Get-ChildItem -Path $Root -Directory -Force -ErrorAction SilentlyContinue |
        ForEach-Object {
            if ($_.Name -in $skipDirs) { return }
            if ($_.Name -eq '.obsidian') {
                Split-Path $_.FullName -Parent
            } else {
                Find-ObsidianVaults -Root $_.FullName
            }
        }
}

$searchRoots = @(
    (Join-Path $env:USERPROFILE 'Documents'),
    (Join-Path $env:USERPROFILE 'Документы')
)

$count = 0

foreach ($root in $searchRoots) {
    if (-not (Test-Path $root)) { continue }

    $vaults = Find-ObsidianVaults -Root $root
    foreach ($vault in $vaults) {
        $pluginsDir = Join-Path $vault '.obsidian\plugins'
        $target     = Join-Path $pluginsDir $PluginName

        $targetReal = if (Test-Path $target) { (Resolve-Path $target).Path } else { $target }

        if ($PluginPath -eq $targetReal) {
            Write-Host "Skipping (source == target): $target"
            continue
        }

        Write-Host "Installing -> $target"
        New-Item -ItemType Directory -Path $pluginsDir -Force | Out-Null
        if (Test-Path $target) {
            Remove-Item -Path $target -Recurse -Force
        }
        Copy-Item -Path $PluginPath -Destination $target -Recurse -Force
        $count++
    }
}

Write-Host ""
Write-Host "Installed to $count vault(s)."
