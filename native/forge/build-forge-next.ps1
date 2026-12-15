# Forge Next native derivative developer preview. No GitHub Actions.
[CmdletBinding()]
param(
 [ValidateSet('Default','WindowsInk','WinTab')][string]$Tablet='Default',
 [ValidateSet('Current','Essentials','Photography','Painting','PixelArt','GraphicAndWeb','Motion')][string]$Workspace='Current',
 [switch]$NoLaunch,
 [switch]$LaunchOnly,
 [switch]$RecoverBuild,
 [switch]$CheckOnly,
 [switch]$Qualify,
 [switch]$HoverWheel,
 [switch]$NoBrushPack,
 [switch]$NoShapePack,
 [switch]$OriginalPenRelease,
 [switch]$NoVsync
)
$ErrorActionPreference='Stop'
$version='0.24.6'
$revision='3d66f4ef4448acd3ff969884df052d4b8cacf2f7'
$root=Join-Path $env:LOCALAPPDATA "MangoShot\ForgeNext\$version"
$source=Join-Path $root 'mangoshot-source-preview'
$env:Path="$env:USERPROFILE\.cargo\bin;$env:Path"
New-Item -ItemType Directory -Path $root -Force | Out-Null
function Invoke-Checked {
 param([string]$Program,[string[]]$Arguments)
 & $Program @Arguments
 if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
$cargoExe=Join-Path $source 'target\release\photocraft.exe'
$exe=Join-Path $source 'target\release\MangoShot-Art-Studio.exe'
$receipt=Join-Path $root 'source-build.json'
function Start-ForgePreview {
  if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Build the source preview before launching: $exe" }
  if (!(Test-Path -LiteralPath $receipt -PathType Leaf)) { throw 'No build receipt; run the normal build first.' }
  $built=Get-Content -LiteralPath $receipt -Raw | ConvertFrom-Json
  if ($built.upstream -ne $revision) { throw 'Build receipt upstream mismatch; rebuild first.' }
  if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $built.sha256) { throw 'Preview executable differs from build receipt; rebuild first.' }
  Write-Host "MangoShot source revision: $($built.mangoshot)"
  $env:PHOTOCRAFT_CONFIG_DIR=Join-Path $root 'mangoshot-source-settings'
  New-Item -ItemType Directory -Path $env:PHOTOCRAFT_CONFIG_DIR -Force | Out-Null
  $env:MANGO_FORGE_TABLET=switch ($Tablet) {
   'WinTab' { 'wintab' }
   'WindowsInk' { 'windows-ink' }
   default { '' }
  }
  $env:MANGO_FORGE_WORKSPACE=switch ($Workspace) {
   'Essentials' { 'essentials' }
   'Photography' { 'photography' }
   'Painting' { 'painting' }
   'PixelArt' { 'pixelArt' }
   'GraphicAndWeb' { 'graphicAndWeb' }
   'Motion' { 'motion' }
   default { '' }
  }
  $env:MANGO_FORGE_HOVER_WHEEL=if ($HoverWheel) { '1' } else { '0' }
  $env:MANGO_FORGE_BRUSH_PACK=if ($NoBrushPack) { '0' } else { '1' }
  $env:MANGO_FORGE_SHAPE_PACK=if ($NoShapePack) { '0' } else { '1' }
  $env:MANGO_FORGE_ORIGINAL_PEN_RELEASE=if ($OriginalPenRelease) { '1' } else { '0' }
  $mode=if ($NoVsync) { 'novsync' } else { 'autovsync' }
  $trace=Join-Path $root ("source-stroke-"+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.csv')
  Write-Host "MangoShot Art Studio Pro 2027 (developer preview): $exe"
  Write-Host "Tablet override: $Tablet; experimental hover wheel: $HoverWheel; trace: $trace"
  Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -ArgumentList @('--new-instance','--frame-latency','1','--present-mode',$mode,'--stroke-trace',('"'+$trace+'"'))
}

# Publish the already-built Cargo artifact without risking the previous executable.
function Publish-ForgePreview {
 if (!(Test-Path -LiteralPath $cargoExe -PathType Leaf)) { throw "Cargo executable missing: $cargoExe" }
 $product=[System.Diagnostics.FileVersionInfo]::GetVersionInfo($cargoExe).ProductName
 if ($product -ne 'MangoShot Art Studio Pro 2027') { throw "Not a MangoShot derivative executable: $product" }
 $hash=(Get-FileHash -LiteralPath $cargoExe -Algorithm SHA256).Hash
 $token=[Guid]::NewGuid().ToString('N')
 $stage="$exe.$token.staging"
 $backup="$exe.$token.previous"
 try {
  Copy-Item -LiteralPath $cargoExe -Destination $stage
  if ((Get-FileHash -LiteralPath $stage -Algorithm SHA256).Hash -ne $hash) { throw 'Staged executable hash mismatch.' }
  if (Test-Path -LiteralPath $exe) {
   # Windows PowerShell 5.1 can marshal $null as an empty string here.
   # Supply a real backup path instead, preserving the last working build.
   [IO.File]::Replace($stage,$exe,$backup)
   Write-Host "Previous executable retained: $backup"
  } else {
   [IO.File]::Move($stage,$exe)
  }
 } finally {
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Force }
 }
 if ((Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash -ne $hash) { throw 'Published executable hash mismatch.' }
 return $hash
}
if ($RecoverBuild) {
 if ($LaunchOnly -or $CheckOnly -or $Qualify) { throw '-RecoverBuild cannot be combined with launch-only or qualification modes.' }
 $head=(git -C $source rev-parse HEAD | Out-String).Trim()
 if ($LASTEXITCODE -ne 0 -or $head -ne $revision) { throw 'Pinned upstream checkout mismatch.' }
 Write-Host 'Recovering existing Cargo output; no compilation. Exact MangoShot build revision is not known.'
 $buildHash=Publish-ForgePreview
 [ordered]@{upstream=$revision;mangoshot='unverified recovered Cargo output';sha256=$buildHash;recovered=$true;recoveredUtc=[DateTime]::UtcNow.ToString('o')} |
  ConvertTo-Json | Set-Content -LiteralPath $receipt -Encoding UTF8
 Write-Host "Recovered executable SHA256: $buildHash"
 & (Join-Path $PSScriptRoot 'sync-private-state.ps1')
 if (!$NoLaunch) { Start-ForgePreview }
 return
}

if ($LaunchOnly) {
 if ($NoLaunch -or $CheckOnly -or $Qualify) { throw '-LaunchOnly cannot be combined with build or qualification modes.' }
 Start-ForgePreview
 return
}
foreach ($cmd in @('git','cargo')) {
 if (!(Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "Missing $cmd. Install the Windows Rust/MSVC development prerequisites." }
}
if (!(Test-Path (Join-Path $source '.git'))) {
 if (Test-Path $source) { throw "Unexpected source directory: $source" }
 Invoke-Checked git @('clone','--depth','1','--branch',"v$version",'https://github.com/storytold/photocraft.git',$source)
}
Push-Location $source
try {
 $head=(git rev-parse HEAD | Out-String).Trim()
 if ($LASTEXITCODE -ne 0 -or $head -ne $revision) { throw 'Pinned upstream HEAD mismatch.' }
 $edits=@(
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old='set.wheel = Some(WheelScope::Bar)'
   Previous='set.wheel = Some(WheelScope::Free)'
   New='set.wheel = Some(if std::env::var_os("MANGO_FORGE_HOVER_WHEEL").as_deref() == Some(std::ffi::OsStr::new("1")) { WheelScope::Free } else { WheelScope::Bar })'
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old='let wintab = app.session.prefs().tools.tablet_input == photocraft_engine::prefs::TabletInput::WinTab;'
   New=@'
let saved_wintab = app.session.prefs().tools.tablet_input == photocraft_engine::prefs::TabletInput::WinTab;
            // MangoShot preview: override input backend for this process only.
            let wintab = if cfg!(windows) {
                match std::env::var("MANGO_FORGE_TABLET").as_deref() {
                    Ok("wintab") => true,
                    Ok("windows-ink") => false,
                    _ => saved_wintab,
                }
            } else {
                saved_wintab
            };
'@
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old='let mut app = PhotocraftApp::with_context(cc.egui_ctx.clone(), session, services);'
   New=@'
let mut app = PhotocraftApp::with_context(cc.egui_ctx.clone(), session, services);
            // Import only missing artist presets, once per isolated MangoShot profile.
            if std::env::var_os("MANGO_FORGE_BRUSH_PACK").as_deref() == Some(std::ffi::OsStr::new("1"))
                && let Some(dir) = services::config_dir()
            {
                let marker = dir.join("mango-artist-essentials-v1.installed");
                if !marker.exists() {
                    match serde_json::from_str::<serde_json::Value>(include_str!("mango-brush-pack-v1.pcpresets")) {
                        Ok(mut data) => {
                            if let Some(brushes) = data.get_mut("brushes").and_then(serde_json::Value::as_array_mut) {
                                brushes.retain(|b| b.get("name").and_then(serde_json::Value::as_str).is_some_and(|name|
                                    !app.session.tools.presets.iter().any(|p| p.name.eq_ignore_ascii_case(name))));
                            }
                            match app.run("edit.presets.exportImportPresets", serde_json::json!({"action":"import","kinds":["brushes"],"data":data})) {
                                Ok(_) => {
                                    if let Err(e) = std::fs::write(&marker, b"v1\n") {
                                        log::warn!("MangoShot artist preset marker: {e}");
                                    }
                                }
                                Err(e) => log::warn!("MangoShot artist preset import: {e}"),
                            }
                        }
                        Err(e) => log::warn!("MangoShot artist preset data: {e}"),
                    }
                }
            }
'@
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old='app.open_suite(&cc.egui_ctx);'
   New=@'
app.open_suite(&cc.egui_ctx);
            // Install the original MangoShot vector library using the engine's own
            // registered shape commands. Keep user-renamed and edited presets.
            if std::env::var_os("MANGO_FORGE_SHAPE_PACK").as_deref() == Some(std::ffi::OsStr::new("1"))
                && let Some(dir) = services::config_dir()
            {
                let marker = dir.join("mango-shape-essentials-v1.installed");
                if !marker.exists() {
                    let installed = (|| -> Result<(), String> {
                        let pack: Vec<serde_json::Value> = serde_json::from_str(include_str!("mango-shape-pack-v1.json"))
                            .map_err(|e| e.to_string())?;
                        let existing = app.run("shape.presets.list", serde_json::json!({}))?;
                        let mut ids = std::collections::BTreeSet::new();
                        let mut names = std::collections::BTreeSet::new();
                        for group in existing["groups"].as_array().into_iter().flatten() {
                            for shape in group["shapes"].as_array().into_iter().flatten() {
                                if let Some(id) = shape["id"].as_str() {
                                    ids.insert(id.to_owned());
                                }
                                if let Some(name) = shape["name"].as_str() {
                                    names.insert(name.to_ascii_lowercase());
                                }
                            }
                        }
                        for shape in existing["shapes"].as_array().into_iter().flatten() {
                            if let Some(name) = shape["name"].as_str() {
                                names.insert(name.to_ascii_lowercase());
                            }
                        }
                        for shape in pack {
                            let id = shape["id"].as_str().ok_or("missing MangoShot shape id")?.to_owned();
                            let name = shape["name"].as_str().ok_or("missing MangoShot shape name")?.to_ascii_lowercase();
                            if !ids.contains(&id) && !names.contains(&name) {
                                app.run("shape.presets.new", shape)?;
                                ids.insert(id);
                                names.insert(name);
                            }
                        }
                        Ok(())
                    })();
                    match installed {
                        Ok(()) => {
                            if let Err(e) = std::fs::write(&marker, b"v1\n") {
                                log::warn!("MangoShot shape marker: {e}");
                            }
                        }
                        Err(e) => log::warn!("MangoShot shape import: {e}"),
                    }
                }
            }
'@
  },
  @{
   Path='crates/ui-egui/src/panels/registry.rs'
   Old=@'
fn full_layout() -> Layout<String> {
    let toolbar = Column::new(vec![Group::new(vec![TOOLBAR.to_owned()], 0)]).with_steps(1);
    let expanded = Column::new(EXPANDED_GROUPS.iter().map(|key| legacy_group(key)).collect());
    let icons =
        Column::new(LEGACY_GROUPS.iter().map(|(key, _)| *key).filter(|key| !EXPANDED_GROUPS.contains(key)).map(legacy_group).collect()).with_iconic(true);
    let canvas =
        Node::split(Axis::Y, SplitSize::FixedSecond(TIMELINE_HEIGHT), Node::tabs(vec![CANVAS.to_owned()], 0), Node::tabs(vec!["timeline".to_owned()], 0));
    let beside = Node::split(Axis::X, SplitSize::Ratio(0.8), canvas, Node::dock(DockEdge::End, vec![expanded, icons]));
    let root = Node::split(Axis::X, SplitSize::FixedFirst(TOOLBAR_DOCK_WIDTH), Node::dock(DockEdge::Start, vec![toolbar]), beside);
    // Ids from the table order, so the built-in layout's windows are the same on every build of it.
    let floating = PANELS
        .iter()
        .filter_map(|panel| panel.float_size.map(|size| (panel.id, size)))
        .zip(1_u64..)
        .map(|((id, size), window)| Floating::single(window, vec![id.to_owned()], 0, float_rect(id, size)))
        .collect();
    Layout::new(Some(root), floating)
}

/// The panels a built-in workspace shows, by name; any other name is Essentials.
fn preset_panels(name: &str) -> Vec<&'static str> {
    let groups: &[&str] = match name {
        "Photography" => &["navigator", "history", "properties", "layers"],
        "Painting" => &["color", "layers"],
        // Room for typography beside Properties and Layers.
        "Graphic and Web" => &["properties", "character", "layers"],
        // Color includes Swatches; the Navigator keeps the pixel canvas easy to inspect.
        "Pixel Art" => &["color", "navigator", "layers"],
        "Motion" => &["properties", "layers"],
        _ => &["color", "properties", "layers", "navigator", "history", "brushes"],
    };
    let mut shown: Vec<&'static str> = vec![TOOLBAR];
    // Brush Settings shares the Brushes tab group but starts closed: `load_at_launch` still treats it as a
    // transient panel and closes it on a fresh launch, and Window › Brush Settings (F5) opens it into that group.
    shown.extend(
        LEGACY_GROUPS.iter().filter(|(key, _)| groups.contains(key)).flat_map(|(_, panels)| panels.iter().copied()).filter(|panel| *panel != "brushSettings"),
    );
    if name == "Motion" {
        shown.push("timeline");
    }
    shown
}
'@
   Previous=@'
fn full_layout(name: &str) -> Layout<String> {
    let toolbar = Column::new(vec![Group::new(vec![TOOLBAR.to_owned()], 0)]).with_steps(1);
    // Put the working tools in the expanded dock; secondary panels stay one click away.
    let expanded_keys: &[&str] = match name {
        "Painting" | "Motion" => &["color", "brushes", "layers"],
        "Graphic and Web" => &["color", "properties", "layers"],
        _ => &EXPANDED_GROUPS,
    };
    let shape_host = match name {
        "Painting" => Some("brushes"),
        "Graphic and Web" => Some("properties"),
        _ => None,
    };
    let make_group = |key: &str| {
        if shape_host == Some(key) {
            let mut panels: Vec<String> = LEGACY_GROUPS.iter()
                .find(|(group, _)| *group == key)
                .map_or(&[] as &[&str], |(_, panels)| *panels)
                .iter().map(|panel| (*panel).to_owned()).collect();
            panels.push("shapes".to_owned());
            Group::new(panels, 0)
        } else {
            legacy_group(key)
        }
    };
    let expanded = Column::new(expanded_keys.iter().map(|key| make_group(key)).collect());
    let icons = Column::new(LEGACY_GROUPS.iter().map(|(key, _)| *key)
        .filter(|key| !expanded_keys.contains(key)).map(make_group).collect()).with_iconic(true);
    let canvas =
        Node::split(Axis::Y, SplitSize::FixedSecond(TIMELINE_HEIGHT), Node::tabs(vec![CANVAS.to_owned()], 0), Node::tabs(vec!["timeline".to_owned()], 0));
    let beside = Node::split(Axis::X, SplitSize::Ratio(0.8), canvas, Node::dock(DockEdge::End, vec![expanded, icons]));
    let root = Node::split(Axis::X, SplitSize::FixedFirst(TOOLBAR_DOCK_WIDTH), Node::dock(DockEdge::Start, vec![toolbar]), beside);
    // Ids from the table order, so the built-in layout's windows are the same on every build of it.
    let floating = PANELS
        .iter()
        .filter_map(|panel| panel.float_size.map(|size| (panel.id, size)))
        .zip(1_u64..)
        .filter(|((id, _), _)| !(*id == "shapes" && shape_host.is_some()))
        .map(|((id, size), window)| Floating::single(window, vec![id.to_owned()], 0, float_rect(id, size)))
        .collect();
    Layout::new(Some(root), floating)
}

/// The panels a built-in workspace shows, by name; any other name is Essentials.
fn preset_panels(name: &str) -> Vec<&'static str> {
    let groups: &[&str] = match name {
        "Photography" => &["navigator", "history", "properties", "layers"],
        "Painting" => &["color", "brushes", "layers", "properties", "navigator"],
        // Room for typography beside Properties and Layers.
        "Graphic and Web" => &["color", "properties", "character", "layers"],
        // Color includes Swatches; the Navigator keeps the pixel canvas easy to inspect.
        "Pixel Art" => &["color", "navigator", "layers"],
        "Motion" => &["color", "brushes", "properties", "layers"],
        _ => &["color", "properties", "layers", "navigator", "history", "brushes"],
    };
    let mut shown: Vec<&'static str> = vec![TOOLBAR];
    // Brush Settings shares the Brushes tab group but starts closed: `load_at_launch` still treats it as a
    // transient panel and closes it on a fresh launch, and Window › Brush Settings (F5) opens it into that group.
    shown.extend(
        LEGACY_GROUPS.iter().filter(|(key, _)| groups.contains(key)).flat_map(|(_, panels)| panels.iter().copied()).filter(|panel| *panel != "brushSettings"),
    );
    if matches!(name, "Painting" | "Graphic and Web") {
        shown.push("shapes");
    }
    if name == "Motion" {
        shown.push("timeline");
    }
    shown
}
'@
   New=@'
fn full_layout(name: &str) -> Layout<String> {
    let toolbar = Column::new(vec![Group::new(vec![TOOLBAR.to_owned()], 0)]).with_steps(1);
    // Put the working tools in the expanded dock; secondary panels stay one click away.
    let expanded_keys: &[&str] = match name {
        "Painting" | "Motion" => &["color", "brushes", "layers"],
        "Graphic and Web" => &["color", "properties", "layers"],
        "Photography" => &["properties", "navigator", "layers"],
        "Pixel Art" => &["color", "navigator", "layers"],
        _ => &EXPANDED_GROUPS,
    };
    let shape_host = match name {
        "Painting" => Some("brushes"),
        "Graphic and Web" => Some("properties"),
        _ => None,
    };
    let make_group = |key: &str| {
        if shape_host == Some(key) {
            let mut panels: Vec<String> = LEGACY_GROUPS.iter()
                .find(|(group, _)| *group == key)
                .map_or(&[] as &[&str], |(_, panels)| *panels)
                .iter().map(|panel| (*panel).to_owned()).collect();
            panels.push("shapes".to_owned());
            Group::new(panels, 0)
        } else {
            legacy_group(key)
        }
    };
    let expanded = Column::new(expanded_keys.iter().map(|key| make_group(key)).collect());
    let icons = Column::new(LEGACY_GROUPS.iter().map(|(key, _)| *key)
        .filter(|key| !expanded_keys.contains(key)).map(make_group).collect()).with_iconic(true);
    let canvas =
        Node::split(Axis::Y, SplitSize::FixedSecond(TIMELINE_HEIGHT), Node::tabs(vec![CANVAS.to_owned()], 0), Node::tabs(vec!["timeline".to_owned()], 0));
    let beside = Node::split(Axis::X, SplitSize::Ratio(0.8), canvas, Node::dock(DockEdge::End, vec![expanded, icons]));
    let root = Node::split(Axis::X, SplitSize::FixedFirst(TOOLBAR_DOCK_WIDTH), Node::dock(DockEdge::Start, vec![toolbar]), beside);
    // Ids from the table order, so the built-in layout's windows are the same on every build of it.
    let floating = PANELS
        .iter()
        .filter_map(|panel| panel.float_size.map(|size| (panel.id, size)))
        .zip(1_u64..)
        .filter(|((id, _), _)| !(*id == "shapes" && shape_host.is_some()))
        .map(|((id, size), window)| Floating::single(window, vec![id.to_owned()], 0, float_rect(id, size)))
        .collect();
    Layout::new(Some(root), floating)
}

/// The panels a built-in workspace shows, by name; any other name is Essentials.
fn preset_panels(name: &str) -> Vec<&'static str> {
    let groups: &[&str] = match name {
        "Photography" => &["color", "navigator", "history", "properties", "layers"],
        "Painting" => &["color", "brushes", "layers", "properties", "navigator"],
        // Room for typography beside Properties and Layers.
        "Graphic and Web" => &["color", "properties", "character", "layers"],
        // Color includes Swatches; the Navigator keeps the pixel canvas easy to inspect.
        "Pixel Art" => &["color", "navigator", "layers"],
        "Motion" => &["color", "brushes", "properties", "layers"],
        _ => &["color", "properties", "layers", "navigator", "history", "brushes"],
    };
    let mut shown: Vec<&'static str> = vec![TOOLBAR];
    // Brush Settings shares the Brushes tab group but starts closed: `load_at_launch` still treats it as a
    // transient panel and closes it on a fresh launch, and Window › Brush Settings (F5) opens it into that group.
    shown.extend(
        LEGACY_GROUPS.iter().filter(|(key, _)| groups.contains(key)).flat_map(|(_, panels)| panels.iter().copied()).filter(|panel| *panel != "brushSettings"),
    );
    if matches!(name, "Painting" | "Graphic and Web") {
        shown.push("shapes");
    }
    if name == "Motion" {
        shown.push("timeline");
    }
    shown
}
'@
  },
  @{
   Path='crates/ui-egui/src/panels/registry.rs'
   Old=@'
    let mut workspace = Workspace::new(full_layout());
    // The built-in layout holds every registered panel once and each of them may close, so a refusal does not arise; the
    // full layout with every panel shown is the fallback.
    if workspace.apply_all(closes, false, |panel: &String| permissions(panel)).is_err() {
        workspace = Workspace::new(full_layout());
    }
'@
   New=@'
    let mut workspace = Workspace::new(full_layout(name));
    // The built-in layout holds every registered panel once and each of them may close, so a refusal does not arise; the
    // full layout with every panel shown is the fallback.
    if workspace.apply_all(closes, false, |panel: &String| permissions(panel)).is_err() {
        workspace = Workspace::new(full_layout(name));
    }
'@
  },
  @{
   Path='crates/ui-egui/tests/it/workspace_presets.rs'
   Old=@'
const PANELS: [&str; 6] = ["color", "properties", "navigator", "history", "character", "layers"];

const PRESETS: [(&str, &str, &[&str], bool); 6] = [
    ("essentials", "Essentials", &["color", "properties", "navigator", "history", "layers"], false),
    ("photography", "Photography", &["properties", "navigator", "history", "layers"], false),
    ("painting", "Painting", &["color", "layers"], false),
    ("graphicAndWeb", "Graphic and Web", &["properties", "character", "layers"], false),
    ("pixelArt", "Pixel Art", &["color", "navigator", "layers"], false),
    ("motion", "Motion", &["properties", "layers"], true),
];
'@
   Previous=@'
const PANELS: [&str; 8] = ["color", "properties", "navigator", "history", "character", "layers", "brushes", "shapes"];

const PRESETS: [(&str, &str, &[&str], bool); 6] = [
    ("essentials", "Essentials", &["color", "properties", "navigator", "history", "layers", "brushes"], false),
    ("photography", "Photography", &["properties", "navigator", "history", "layers"], false),
    ("painting", "Painting", &["color", "properties", "navigator", "layers", "brushes", "shapes"], false),
    ("graphicAndWeb", "Graphic and Web", &["color", "properties", "character", "layers", "shapes"], false),
    ("pixelArt", "Pixel Art", &["color", "navigator", "layers"], false),
    ("motion", "Motion", &["color", "properties", "layers", "brushes"], true),
];
'@
   New=@'
const PANELS: [&str; 8] = ["color", "properties", "navigator", "history", "character", "layers", "brushes", "shapes"];

const PRESETS: [(&str, &str, &[&str], bool); 6] = [
    ("essentials", "Essentials", &["color", "properties", "navigator", "history", "layers", "brushes"], false),
    ("photography", "Photography", &["color", "properties", "navigator", "history", "layers"], false),
    ("painting", "Painting", &["color", "properties", "navigator", "layers", "brushes", "shapes"], false),
    ("graphicAndWeb", "Graphic and Web", &["color", "properties", "character", "layers", "shapes"], false),
    ("pixelArt", "Pixel Art", &["color", "navigator", "layers"], false),
    ("motion", "Motion", &["color", "properties", "layers", "brushes"], true),
];
'@
  },
  @{
   Path='crates/ui-egui/tests/it/workspace_presets.rs'
   Old=@'
assert_eq!(shown(&app), ["color", "layers"]);
'@
   New=@'
assert_eq!(shown(&app), ["color", "properties", "navigator", "layers", "brushes", "shapes"]);
'@
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old=@'
app.min_frame_ms = uncapped.then_some(1000.0 / 240.0);
'@
   New=@'
// Explicit launch choice only; never reset a saved workspace on ordinary launch.
            if let Ok(workspace) = std::env::var("MANGO_FORGE_WORKSPACE")
                && matches!(workspace.as_str(), "essentials" | "photography" | "painting" | "pixelArt" | "graphicAndWeb" | "motion")
                && let Err(e) = photocraft_ui_egui::menus::workspace_ui::select(&mut app, &workspace)
            {
                log::warn!("MangoShot workspace selection: {e}");
            }
            app.min_frame_ms = uncapped.then_some(1000.0 / 240.0);
'@
  },
  @{
   Path='crates/ui-egui/src/os_window.rs'
   Old=@'
pub fn app_id() -> &'static str {
    id_for(identity())
}
'@
   New=@'
/// The locally built MangoShot derivative selects Stable before creating the UI.
pub fn mango_preview() -> bool {
    matches!(selected_identity(), Some(LaunchIdentity::Stable))
}

pub fn app_id() -> &'static str {
    if mango_preview() { "dev.rawpowered.mangoshot.studio" } else { id_for(identity()) }
}
'@
  },
  @{
   Path='crates/ui-egui/src/os_window.rs'
   Old=@'
pub const fn name_for(identity: LaunchIdentity) -> &'static str {
    match identity {
'@
   New=@'
pub fn name_for(identity: LaunchIdentity) -> &'static str {
    if identity == LaunchIdentity::Stable && mango_preview() {
        return "MangoShot Art Studio Pro 2027 — Forge Preview";
    }
    match identity {
'@
  },
  @{
   Path='apps/photocraft/src/app_icon.rs'
   Old=@'
    if flavor != crate::build_flavor::BuildFlavor::NightlyV1 {
        PNG
'@
   New=@'
    if crate::os_window::mango_preview() {
        include_bytes!("../../../assets/mangoshot-preview/mango-128.png")
    } else if flavor != crate::build_flavor::BuildFlavor::NightlyV1 {
        PNG
'@
  },
  @{
   Path='crates/ui-egui/src/panels/brand.rs'
   Old=@'
    let rgba = photocraft_codecs::decode(ICON_PNG).ok().map(|img| img.convert(ChannelLayout::Rgba, SampleType::U8));
'@
   New=@'
    let png = if crate::os_window::mango_preview() {
        include_bytes!("../../../../assets/mangoshot-preview/mango-128.png").as_slice()
    } else {
        ICON_PNG
    };
    let rgba = photocraft_codecs::decode(png).ok().map(|img| img.convert(ChannelLayout::Rgba, SampleType::U8));
'@
  },
  @{
   Path='apps/photocraft/build.rs'
   Old=@'
    res.set_icon(build_channel::windows_icon_path(nightly))
        .set("ProductName", if nightly { "PhotoCraft Nightly" } else { "PhotoCraft" })
        .set("FileDescription", if nightly { "PhotoCraft Nightly image editor" } else { "PhotoCraft image editor" })
        .set("CompanyName", "Learning Machines LLC")
'@
   New=@'
    println!("cargo:rerun-if-changed=../../assets/mangoshot-preview/mango.ico");
    let icon = if nightly { build_channel::windows_icon_path(nightly) } else { "../../assets/mangoshot-preview/mango.ico" };
    res.set_icon(icon)
        .set("ProductName", if nightly { "PhotoCraft Nightly" } else { "MangoShot Art Studio Pro 2027" })
        .set("FileDescription", if nightly { "PhotoCraft Nightly image editor" } else { "MangoShot Forge developer preview" })
        .set("CompanyName", if nightly { "Learning Machines LLC" } else { "MangoShot" })
'@
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old=@'
    if !launch_profile::current().is_nightly()
        && let Some(done) = craft_update::self_update::finish
'@
   New=@'
    if !os_window::mango_preview() && !launch_profile::current().is_nightly()
        && let Some(done) = craft_update::self_update::finish
'@
  },
  @{
   Path='apps/photocraft/src/main.rs'
   Old=@'
            if !launch_profile::current().is_nightly() {
                app.services.agent_switch =
'@
   New=@'
            if !os_window::mango_preview() && !launch_profile::current().is_nightly() {
                app.services.agent_switch =
'@
  },
  @{
   Path='crates/ui-egui/src/updates_ui.rs'
   Old=@'
            updater: stable_updater(crate::os_window::selected_identity(), || {
                craft::update::updater::Updater::new(&crate::UPDATE_APP, photocraft_engine::build_info::VERSION)
            }),
'@
   New=@'
            updater: if crate::os_window::mango_preview() {
                None
            } else {
                stable_updater(crate::os_window::selected_identity(), || {
                    craft::update::updater::Updater::new(&crate::UPDATE_APP, photocraft_engine::build_info::VERSION)
                })
            },
'@
  },
  @{
   Path='crates/ui-egui/src/updates_ui.rs'
   Old=@'
    let updater = app.updates_rt.updater.as_mut().ok_or_else(|| {
        if crate::os_window::stable_services_allowed()
'@
   New=@'
    let updater = app.updates_rt.updater.as_mut().ok_or_else(|| {
        if crate::os_window::mango_preview() { "MangoShot preview updates use the local build script" } else if crate::os_window::stable_services_allowed()
'@
  },
  @{
   Path='crates/ui-egui/src/app/prefs.rs'
   Old=@'
    pub fn open_suite(&mut self, ctx: &egui::Context) {
        self.framework.open_suite(ctx);
    }
'@
   New=@'
    pub fn open_suite(&mut self, ctx: &egui::Context) {
        if !crate::os_window::mango_preview() {
            self.framework.open_suite(ctx);
        }
    }
'@
  },
  @{
   Path='apps/photocraft/src/app_dirs.rs'
   Old=@'
            None => resolve(|k| std::env::var_os(k), exe.as_deref().and_then(Path::parent)),
'@
   New=@'
            None if cfg!(windows) && photocraft_ui_egui::os_window::mango_preview() && std::env::var_os("PHOTOCRAFT_CONFIG_DIR").is_none() => {
                DataDir {
                    dir: std::env::var_os("LOCALAPPDATA").map(|p| PathBuf::from(p).join("MangoShot").join("ForgeNext").join("0.24.6").join("mangoshot-source-settings")),
                    mode: Mode::Override,
                    warning: None,
                }
            }
            None => resolve(|k| std::env::var_os(k), exe.as_deref().and_then(Path::parent)),
'@
  },
  @{
   Path='crates/ui-egui/src/dialogs/credits.rs'
   Old=@'
    let nightly = identity == crate::os_window::LaunchIdentity::NightlyV1;
    let mut links = vec![
'@
   New=@'
    if crate::os_window::mango_preview() {
        return AboutInfo::new(
            crate::os_window::name_for(identity),
            "MangoShot developer preview, derived from PhotoCraft. Upstream code and contributor credits retained under MIT OR Apache-2.0.",
            format!("Forge Next P7 · PhotoCraft engine {version}"),
        )
        .links(vec![
            AboutLink::new("MangoShot source", "https://github.com/RawPowered/mangoshot-screen-capture"),
            AboutLink::new("PhotoCraft upstream", crate::links::GITHUB),
        ])
        .built_with("egui · wgpu · photocraft-engine");
    }
    let nightly = identity == crate::os_window::LaunchIdentity::NightlyV1;
    let mut links = vec![
'@
  },
  @{
   Path='apps/photocraft/build.rs'
   Old=@'
        .set("OriginalFilename", "photocraft.exe")
        .set("InternalName", "photocraft");
'@
   New=@'
        .set("OriginalFilename", if nightly { "photocraft.exe" } else { "MangoShot-Art-Studio.exe" })
        .set("InternalName", if nightly { "photocraft" } else { "mangoshot-art-studio" });
'@
  },
  @{
   Path='crates/ui-egui/src/canvas/start_screen.rs'
   Old=@'
.home_layout(Label::from(crate::native_menu::APP_NAME), &footer[..])
'@
   New=@'
.home_layout(Label::from(if crate::os_window::mango_preview() { "MangoShot Art Studio Pro 2027" } else { crate::native_menu::APP_NAME }), &footer[..])
'@
  },
  @{
   Path='crates/ui-egui/src/canvas/start_screen.rs'
   Old=@'
fn links() -> [StartLink; 2] {
    [
'@
   New=@'
fn links() -> Vec<StartLink> {
    if crate::os_window::mango_preview() {
        return vec![
            StartLink::command("Home", Some(IconId::new("home")), "window.home").selected(true),
            StartLink::command("Painting", Some(IconId::new("brush")), "window.workspace.painting"),
            StartLink::command("Photography", Some(IconId::new("adjustments")), "window.workspace.photography"),
            StartLink::command("Graphic Design", Some(IconId::new("pen_tool")), "window.workspace.graphicAndWeb"),
            StartLink::command("Motion", Some(IconId::new("split_horizontal")), "window.workspace.motion"),
            StartLink::command("Pixel Art", Some(IconId::new("grid")), "window.workspace.pixelArt"),
        ];
    }
    vec![
'@
  },
  @{
   Path='crates/ui-egui/src/canvas/start_screen.rs'
   Old=@'
fn footer_links() -> [StartLink; 3] {
    [
'@
   New=@'
fn footer_links() -> Vec<StartLink> {
    if crate::os_window::mango_preview() {
        return vec![
            StartLink::url("Studio Guide", Some(IconId::new("link")), crate::links::MANGO_GUIDE),
            StartLink::url("GitHub", Some(IconId::new("link_layers")), crate::links::MANGO_GITHUB),
            StartLink::url("Report an Issue", Some(IconId::new("note")), crate::links::MANGO_ISSUES),
        ];
    }
    vec![
'@
  },
  @{
   Path='crates/ui-egui/src/links.rs'
   Old=@'
pub fn url_for(id: &str) -> Option<&'static str> {
'@
   New=@'
pub const MANGO_GITHUB: &str = "https://github.com/RawPowered/mangoshot-screen-capture";
pub const MANGO_GUIDE: &str = "https://github.com/RawPowered/mangoshot-screen-capture/blob/feature/forge-engine-overhaul/native/forge/FORGE_NEXT.md";
pub const MANGO_ISSUES: &str = "https://github.com/RawPowered/mangoshot-screen-capture/issues";

pub fn url_for(id: &str) -> Option<&'static str> {
    if crate::os_window::mango_preview() {
        return match id {
            "help.discord" | "help.artcraftWebsite" => Some(MANGO_GUIDE),
            "help.website" | "help.github" => Some(MANGO_GITHUB),
            "help.reportIssue" => Some(MANGO_ISSUES),
            _ => None,
        };
    }
'@
  },
  @{
   Path='crates/ui-egui/src/dialogs/new_doc_ui.rs'
   Old=@'
.app_name("PhotoCraft")
'@
   New=@'
.app_name(if crate::os_window::mango_preview() { "MangoShot" } else { "PhotoCraft" })
'@
  },
  @{
   Path='crates/engine-core/src/shell_commands.rs'
   Old=@'
("help.discord", "Join the ArtCraft Discord…", &["Help"], None),
    ("help.website", "PhotoCraft Website", &["Help"], None),
    ("help.artcraftWebsite", "ArtCraft Website", &["Help"], None),
    ("help.github", "PhotoCraft on GitHub", &["Help"], None),
'@
   New=@'
("help.discord", "Studio Guide", &[], None),
    ("help.website", "Project Home", &[], None),
    ("help.artcraftWebsite", "Studio Guide", &["Help"], None),
    ("help.github", "MangoShot on GitHub", &["Help"], None),
'@
  },
  @{
   Path='crates/engine-core/src/shell_commands.rs'
   Old=@'
("help.about", "About PhotoCraft", &["Help"], None),
'@
   New=@'
("help.about", "About MangoShot", &["Help"], None),
'@
  },
  @{
   Path='crates/ui-egui/src/panels/layers.rs'
   Old=@'
    // While the drag shows another document, its rows take no drop.
    let foreign = crate::layer_transfer::source(app, &ctx).is_some_and(|source| source != st.doc.id);
'@
   New=@'
    // MangoArtStack: compact contextual tools, only when a multi-layer selection
    // or an isolated stack needs them. Keep the familiar Layers panel and its normal footer.
    let selected = st.selected_layers().len();
    let isolated = !st.isolated_layers.is_empty();
    let mut stack_action = None;
    if crate::os_window::mango_preview() && (selected > 1 || isolated) {
        ui.horizontal(|ui| {
            ui.small(format!("{selected} selected"));
            if selected > 1 && ui.add_enabled(crate::menus::is_enabled(app, "layer.groupLayers"), egui::Button::new("Group").small()).on_hover_text("Group selected layers (Ctrl+G)").clicked() {
                stack_action = Some("layer.groupLayers");
            }
            let label = if isolated { "Show All" } else { "Isolate" };
            if ui.add_enabled(crate::menus::is_enabled(app, "select.isolateLayers"), egui::Button::new(label).small()).on_hover_text("Toggle the layer list isolation filter; does not change artwork visibility").clicked() {
                stack_action = Some("select.isolateLayers");
            }
        });
    }
    // While the drag shows another document, its rows take no drop.
    let foreign = crate::layer_transfer::source(app, &ctx).is_some_and(|source| source != st.doc.id);
'@
  },
  @{
   Path='crates/ui-egui/src/panels/layers.rs'
   Old=@'
    super::layers_events::apply_layers_events(app, &ctx, out.events);
}
'@
   New=@'
    super::layers_events::apply_layers_events(app, &ctx, out.events);
    if let Some(id) = stack_action {
        if crate::menus::is_enabled(app, id) {
            super::layers_events::run_actions(app, &ctx, vec![(id.into(), serde_json::Value::Null)]);
        }
    }
}
'@
  },
  @{
   Path='crates/ui-egui/src/panels/layers_panel_ui.rs'
   Old=@'
    let words = Env::of_root(app.ctx()).words::<LayersPanelWords>();
    rows.extend(craft::layers::ui::panel::panel_rows(&words));
'@
   New=@'
    if crate::os_window::mango_preview() {
        rows.extend([
            PanelRow::Submenu("Selection".to_string().into(), vec![
                command("select.allLayers"),
                command("select.deselectLayers"),
                command("select.findLayers"),
                command("select.isolateLayers"),
                command("layer.selectLinkedLayers"),
            ]),
            PanelRow::Submenu("Arrange".to_string().into(), vec![
                command("layer.arrange.bringToFront"),
                command("layer.arrange.bringForward"),
                command("layer.arrange.sendBackward"),
                command("layer.arrange.sendToBack"),
                command("layer.arrange.reverse"),
            ]),
            PanelRow::Submenu("Masks".to_string().into(), vec![
                command("layer.layerMask.revealAll"),
                command("layer.layerMask.hideAll"),
                command("layer.layerMask.revealSelection"),
                command("layer.layerMask.hideSelection"),
                command("layer.layerMask.fromTransparency"),
            ]),
            PanelRow::Separator,
        ]);
    }
    let words = Env::of_root(app.ctx()).words::<LayersPanelWords>();
    rows.extend(craft::layers::ui::panel::panel_rows(&words));
'@
  },
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old=@'
    let workspaces = crate::workspace_ui::switcher_entries(&app.workspaces.set);
'@
   New=@'
    let workspaces = crate::workspace_ui::switcher_entries(&app.workspaces.set);
    let workspace_name = app.workspaces.set.find(&app.workspaces.set.current)
        .map(|w| w.name.clone()).unwrap_or_default();
'@
  },
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old=@'
        right_end(ui, searching, &workspaces, &mut ends);
'@
   New=@'
        right_end(ui, searching, &workspaces, &workspace_name, &mut ends);
'@
  },
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old=@'
fn right_end(ui: &mut egui::Ui, searching: bool, workspaces: &[Entry<crate::workspace_ui::SwitcherPick>], ends: &mut Vec<RightEnd>) {
'@
   New=@'
fn right_end(ui: &mut egui::Ui, searching: bool, workspaces: &[Entry<crate::workspace_ui::SwitcherPick>], workspace_name: &str, ends: &mut Vec<RightEnd>) {
'@
  },
  @{
   Path='crates/ui-egui/src/panels/options_bar.rs'
   Old=@'
    let tip = tl!("Choose a Workspace");
    let switcher = IconButton::new(IconId::new("app_window")).label(tip.to_owned()).tooltip(tip).popup(PopupKind::Menu).popup_mark(PopupMark::Menu).show(ui);
'@
   New=@'
    let tip = tl!("Choose a Workspace");
    // Compact workspace identity, with the existing native menu as the sole switcher.
    // Bound custom names to avoid stealing the active tool's controls.
    let name = if workspace_name == "Graphic and Web" { "Graphic Design" } else { workspace_name };
    if crate::os_window::mango_preview() && !name.is_empty() {
        let mut compact: String = name.chars().take(18).collect();
        if name.chars().count() > 18 { compact.push('…'); }
        ui.label(compact).on_hover_text(name);
    }
    let tooltip = if workspace_name.is_empty() { tip.to_owned() } else { format!("{tip}: {workspace_name}") };
    let switcher = IconButton::new(IconId::new("app_window")).label(tip.to_owned()).tooltip(tooltip).popup(PopupKind::Menu).popup_mark(PopupMark::Menu).show(ui);
'@
  },
  @{
   Path='crates/ui-egui/src/panels/registry.rs'
   Old=@'
const EXPANDED_GROUPS: [&str; 4] = ["color", "properties", "character", "layers"];
'@
   New=@'
const EXPANDED_GROUPS: [&str; 3] = ["color", "properties", "layers"];
'@
  },
  @{
   Path='crates/ui-egui/src/panels/swatches_ui.rs'
   Old=@'
pub fn panel(app: &mut PhotocraftApp, ui: &mut egui::Ui) {
    let foreground = Srgba::from_array(app.session.tools.foreground);
'@
   New=@'
pub fn panel(app: &mut PhotocraftApp, ui: &mut egui::Ui) {
    if crate::os_window::mango_preview() {
        mango_palettes(app, ui);
    }
    let foreground = Srgba::from_array(app.session.tools.foreground);
'@
  },
  @{
   Path='crates/ui-egui/src/panels/swatches_ui.rs'
   Old=@'
/// A swatch was clicked: select it and set the foreground, or the background with Alt or Cmd/Ctrl held.
'@
   New=@'
/// Install original MangoShot palettes by explicit artist request. No automatic
/// replacement of existing swatches, no foreground change and no document edit.
fn mango_palettes(app: &mut PhotocraftApp, ui: &mut egui::Ui) {
    use craft::ui::buttons::Button;
    use craft::ui::contract::clicked;
    const GROUPS: [&str; 6] = [
        "Mango Artist Neutrals", "Mango Portrait", "Mango Landscape",
        "Mango Editorial", "Mango Animation", "Mango Pixel",
    ];
    let complete = GROUPS.iter().all(|name| app.session.presets().swatches.iter()
        .any(|g| g.name == *name && g.entries.len() >= 8));
    if complete { return; }
    if !clicked(&Button::new("Add Artist Palettes").show(ui)) { return; }
    let result = (|| -> Result<usize, String> {
        let pack: Vec<Value> = serde_json::from_str(include_str!("mango-palettes-v1.json"))
            .map_err(|e| e.to_string())?;
        let mut names: std::collections::BTreeSet<String> = app.session.presets().swatches.iter()
            .flat_map(|g| g.entries.iter().map(|e| e.name.to_ascii_lowercase())).collect();
        let mut added = 0;
        for swatch in pack {
            let name = swatch["name"].as_str().ok_or("Missing palette name")?.to_ascii_lowercase();
            if names.contains(&name) { continue; }
            app.run("swatches.add", swatch)?;
            names.insert(name);
            added += 1;
        }
        Ok(added)
    })();
    match result {
        Ok(added) => {
            app.ui.status = format!("{added} artist swatches added");
            app.ui.status_error = false;
        }
        Err(e) => {
            app.ui.status = e;
            app.ui.status_error = true;
        }
    }
}

/// A swatch was clicked: select it and set the foreground, or the background with Alt or Cmd/Ctrl held.
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
                Text::new(tl!("30 frames @ 30 fps")).shade(Shade::Muted).show(ui);
'@
   New=@'
                Text::new(tl!("30 frames @ 30 fps")).shade(Shade::Muted).show(ui);
                if crate::os_window::mango_preview() {
                    for fps in [12, 24] {
                        if clicked(&Button::new(format!("Drawing Timeline · {fps} fps")).show(ui)) {
                            act = Some(("timeline.create", json!({"duration": 1, "fps": fps})));
                        }
                    }
                }
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
    // Scrubber: the playhead across the duration.
'@
   Previous=@'
    // Drawing frames use the native editable video-layer stack, not a
    // separate simulated animation model. Never operate on imported footage here.
    if crate::os_window::mango_preview() {
        let frame_count = app.session.active().and_then(|st| st.active_layer
            .and_then(|id| st.doc.layer(id)))
            .and_then(|layer| layer.video.as_ref())
            .filter(|v| matches!(v.source, photocraft_doc::VideoSource::Blank))
            .map(|v| v.frames.len());
        let frame_in_layer = frame_count.is_some_and(|n| current >= 0 && (current as usize) < n);
        Row::new().fill_width().show(ui, |ui, _| {
            for (label, cmd, available) in [
                ("Drawing Layer", "layer.videoLayers.newBlankVideoLayer", tl.duration <= 10_000),
                ("Blank Frame", "layer.videoLayers.insertBlankFrame", frame_in_layer),
                ("Duplicate Frame", "layer.videoLayers.duplicateFrame", frame_in_layer),
                ("Delete Frame", "layer.videoLayers.deleteFrame", frame_in_layer && frame_count.is_some_and(|n| n > 1)),
            ] {
                let enabled = !playing && available && app.session.is_enabled(cmd);
                ui.add_enabled_ui(enabled, |ui| {
                    if clicked(&Button::new(label).show(ui)) {
                        stop = true;
                        act = Some((cmd, json!({})));
                    }
                });
            }
        });
    }

    if crate::os_window::mango_preview() {
        let allowed = !playing && mango_onion::eligible(app);
        let mut previous = app.ui.timeline.onion_previous;
        let mut next = app.ui.timeline.onion_next;
        let mut changed = false;
        ui.horizontal(|ui| {
            ui.label("Onion skin");
            ui.add_enabled_ui(allowed, |ui| {
                changed |= ui.checkbox(&mut previous, "Previous").on_hover_text("Red guide · preceding drawing").changed();
                changed |= ui.checkbox(&mut next, "Next").on_hover_text("Blue guide · following drawing").changed();
            });
            if !allowed {
                ui.label("Unavailable").on_hover_text("Pause playback and select a visible drawing layer with at least two frames and a canvas up to 4,194,304 pixels.");
            }
        });
        if changed {
            app.ui.timeline.onion_previous = previous;
            app.ui.timeline.onion_next = next;
            ui.ctx().request_repaint();
        }
    }

    // Scrubber: the playhead across the duration.
'@
   Earlier=@'
    // Drawing frames use the native editable video-layer stack, not a
    // separate simulated animation model. Never operate on imported footage here.
    if crate::os_window::mango_preview() {
        let frame_count = app.session.active().and_then(|st| st.active_layer
            .and_then(|id| st.doc.layer(id)))
            .and_then(|layer| layer.video.as_ref())
            .filter(|v| matches!(v.source, photocraft_doc::VideoSource::Blank))
            .map(|v| v.frames.len());
        let frame_in_layer = frame_count.is_some_and(|n| current >= 0 && (current as usize) < n);
        Row::new().fill_width().show(ui, |ui, _| {
            for (label, cmd, available) in [
                ("Drawing Layer", "layer.videoLayers.newBlankVideoLayer", tl.duration <= 10_000),
                ("Blank Frame", "layer.videoLayers.insertBlankFrame", frame_in_layer),
                ("Duplicate Frame", "layer.videoLayers.duplicateFrame", frame_in_layer),
                ("Delete Frame", "layer.videoLayers.deleteFrame", frame_in_layer && frame_count.is_some_and(|n| n > 1)),
            ] {
                let enabled = !playing && available && app.session.is_enabled(cmd);
                ui.add_enabled_ui(enabled, |ui| {
                    if clicked(&Button::new(label).show(ui)) {
                        stop = true;
                        act = Some((cmd, json!({})));
                    }
                });
            }
        });
    }

    // Scrubber: the playhead across the duration.
'@
   New=@'
    // Drawing frames use the native editable video-layer stack, not a
    // separate simulated animation model. Never operate on imported footage here.
    if crate::os_window::mango_preview() {
        let frame_count = app.session.active().and_then(|st| st.active_layer
            .and_then(|id| st.doc.layer(id)))
            .and_then(|layer| layer.video.as_ref())
            .filter(|v| matches!(v.source, photocraft_doc::VideoSource::Blank))
            .map(|v| v.frames.len());
        let frame_in_layer = frame_count.is_some_and(|n| current >= 0 && (current as usize) < n);
        Row::new().fill_width().show(ui, |ui, _| {
            for (label, cmd, available) in [
                ("Drawing Layer", "layer.videoLayers.newBlankVideoLayer", tl.duration <= 10_000),
                ("Blank Frame", "layer.videoLayers.insertBlankFrame", frame_in_layer),
                ("Duplicate Frame", "layer.videoLayers.duplicateFrame", frame_in_layer),
                ("Delete Frame", "layer.videoLayers.deleteFrame", frame_in_layer && frame_count.is_some_and(|n| n > 1)),
            ] {
                let enabled = !playing && available && app.session.is_enabled(cmd);
                ui.add_enabled_ui(enabled, |ui| {
                    if clicked(&Button::new(label).show(ui)) {
                        stop = true;
                        act = Some((cmd, json!({})));
                    }
                });
            }
        });
    }

    if crate::os_window::mango_preview() {
        let allowed = !playing && mango_onion::eligible(app);
        let mut previous = app.ui.timeline.onion_previous;
        let mut next = app.ui.timeline.onion_next;
        let mut range = app.ui.timeline.onion_range;
        let mut opacity = app.ui.timeline.onion_opacity;
        let mut changed = false;
        ui.horizontal(|ui| {
            ui.label("Onion skin");
            ui.add_enabled_ui(allowed, |ui| {
                changed |= ui.checkbox(&mut previous, "Previous").on_hover_text("Red guide · preceding drawing").changed();
                changed |= ui.checkbox(&mut next, "Next").on_hover_text("Blue guide · following drawing").changed();
            });
            if !allowed {
                ui.label("Unavailable").on_hover_text("Pause playback and select a visible drawing layer with at least two frames and a canvas up to 4,194,304 pixels.");
            }
        });
        if allowed && (previous || next) {
            ui.horizontal(|ui| {
                changed |= ui.add(egui::Slider::new(&mut range, 1..=mango_onion::MAX_RANGE).text("Frames")).on_hover_text("Number of drawings on each enabled side").changed();
                changed |= ui.add(egui::Slider::new(&mut opacity, 0..=100).suffix("%").text("Opacity")).changed();
            });
        }
        if changed {
            app.ui.timeline.onion_range = range;
            app.ui.timeline.onion_opacity = opacity;
            app.ui.timeline.onion_previous = previous;
            app.ui.timeline.onion_next = next;
            ui.ctx().request_repaint();
        }
    }

    // Scrubber: the playhead across the duration.
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
    track_rows(app, ui, tl.duration, current.max(0) as usize);
'@
   Previous=@'
    egui::ScrollArea::vertical().id_salt("mango-timeline-tracks").show(ui, |ui| {
        track_rows(app, ui, tl.duration, current.max(0) as usize);
    });
'@
   New=@'
    let scrub = egui::ScrollArea::vertical().id_salt("mango-timeline-tracks").show(ui, |ui| {
        track_rows(app, ui, tl.duration, current.max(0) as usize)
    }).inner;
    if let Some(frame) = scrub {
        stop = true;
        act = Some(("timeline.setFrame", json!({"frame": frame})));
    }
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
    if let Some((cmd, p)) = act {
        let _ = app.run(cmd, p);
    }
}
'@
   New=@'
    if let Some((cmd, p)) = act {
        match app.run(cmd, p) {
            Ok(_) if crate::os_window::mango_preview() && matches!(cmd, "layer.videoLayers.insertBlankFrame" | "layer.videoLayers.duplicateFrame") => {
                if let Err(e) = app.run("timeline.nextFrame", json!({})) {
                    app.ui.status = e;
                    app.ui.status_error = true;
                }
            }
            Ok(result) if crate::os_window::mango_preview() && cmd == "layer.videoLayers.deleteFrame" => {
                // The native timeline can remain longer than this layer. Keep the
                // playhead on an existing drawing after deleting its last frame.
                if let Some(n) = result["frames"].as_u64().filter(|n| *n > 0) {
                    let frame = (current.max(0) as u64).min(n - 1);
                    if frame != current.max(0) as u64
                        && let Err(e) = app.run("timeline.setFrame", json!({"frame": frame}))
                    {
                        app.ui.status = e;
                        app.ui.status_error = true;
                    }
                }
            }
            Ok(_) => {}
            Err(e) => {
                app.ui.status = e;
                app.ui.status_error = true;
            }
        }
    }
}
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
        if let Some((cmd, p)) = act {
            let _ = app.run(cmd, p);
        }
        return;
'@
   New=@'
        if let Some((cmd, p)) = act {
            if let Err(e) = app.run(cmd, p) {
                app.ui.status = e;
                app.ui.status_error = true;
            }
        }
        return;
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
fn track_rows(app: &PhotocraftApp, ui: &mut egui::Ui, duration: usize, current: usize) {
    let Some(doc) = app.session.active().map(|d| d.doc.clone()) else { return };
    let tokens = crate::theme::Tokens::get(ui.ctx());
    for track in photocraft_doc::layer_tracks(&doc) {
        let first = track.clip_start + 1;
        let last = track.clip_start + track.clip_len;
        let described = crate::i18n::fmt(
            crate::i18n::t("{name}: clip from frame {first} to {last}"),
            &[("name", &track.name), ("first", &first.to_string()), ("last", &last.to_string())],
        );
        track_row(ui, &tokens, &track.name, &described, Some((track.clip_start, track.clip_len)), duration, current);
    }
    let audio = tl!("Audio Track");
    let described = crate::i18n::fmt(crate::i18n::t("{name}: no clips"), &[("name", audio)]);
    track_row(ui, &tokens, audio, &described, None, duration, current);
}

/// One track row: the name, then the lane with the clip (`start`, `len` in frames) and the playhead.
fn track_row(ui: &mut egui::Ui, t: &crate::theme::Tokens, name: &str, described: &str, clip: Option<(usize, usize)>, duration: usize, current: usize) {
    let (rect, response) = ui.allocate_exact_size(egui::vec2(ui.available_width(), TRACK_HEIGHT), egui::Sense::hover());
    response.widget_info(|| egui::WidgetInfo::labeled(egui::Role::ListItem, true, described));
    if !ui.is_rect_visible(rect) {
        return;
    }
    let painter = ui.painter_at(rect);
    let split = (rect.left() + TRACK_NAME_WIDTH).min(rect.right());
    let name_rect = egui::Rect::from_min_max(rect.min, egui::pos2(split, rect.bottom()));
    let lane = egui::Rect::from_min_max(egui::pos2(split, rect.top() + 1.0), egui::pos2(rect.right(), rect.bottom() - 1.0));
    let galley = painter.layout_no_wrap(name.to_owned(), egui::TextStyle::Body.resolve(ui.style()), t.text);
    painter.with_clip_rect(name_rect.shrink2(egui::vec2(4.0, 0.0))).galley(
        egui::pos2(name_rect.left() + 4.0, rect.center().y - galley.size().y / 2.0),
        galley,
        t.text,
    );
    painter.rect_filled(lane, t.radius_sm, t.field);
    let frames = duration.max(1) as f32;
    let x_of = |frame: usize| lane.left() + lane.width() * (frame as f32 / frames).min(1.0);
    if let Some((start, len)) = clip {
        let clip_rect = egui::Rect::from_min_max(egui::pos2(x_of(start), lane.top() + 2.0), egui::pos2(x_of(start + len), lane.bottom() - 2.0));
        painter.rect_filled(clip_rect, t.radius_sm, t.accent_soft);
        painter.rect_stroke(clip_rect, t.radius_sm, egui::Stroke::new(1.0, t.accent_border), egui::StrokeKind::Inside);
    }
    let x = x_of(current) + lane.width() / frames / 2.0;
    painter.vline(x, lane.y_range(), egui::Stroke::new(1.0, t.accent));
}
'@
   New=@'
fn track_rows(app: &PhotocraftApp, ui: &mut egui::Ui, duration: usize, current: usize) -> Option<usize> {
    let doc = app.session.active().map(|d| d.doc.clone())?;
    let mut scrub = None;
    let tokens = crate::theme::Tokens::get(ui.ctx());
    for track in photocraft_doc::layer_tracks(&doc) {
        let first = track.clip_start + 1;
        let last = track.clip_start + track.clip_len;
        let described = crate::i18n::fmt(
            crate::i18n::t("{name}: clip from frame {first} to {last}"),
            &[("name", &track.name), ("first", &first.to_string()), ("last", &last.to_string())],
        );
        if let Some(frame) = track_row(ui, &tokens, &track.name, &described, Some((track.clip_start, track.clip_len)), duration, current) {
            scrub = Some(frame);
        }
    }
    let audio = tl!("Audio Track");
    let described = crate::i18n::fmt(crate::i18n::t("{name}: no clips"), &[("name", audio)]);
    let _ = track_row(ui, &tokens, audio, &described, None, duration, current);
    scrub
}

/// One track row: the name, then the lane with the clip (`start`, `len` in frames) and the playhead.
fn track_row(ui: &mut egui::Ui, t: &crate::theme::Tokens, name: &str, described: &str, clip: Option<(usize, usize)>, duration: usize, current: usize) -> Option<usize> {
    let interactive = crate::os_window::mango_preview() && clip.is_some();
    let sense = if interactive { egui::Sense::click() } else { egui::Sense::hover() };
    let (rect, response) = ui.allocate_exact_size(egui::vec2(ui.available_width(), TRACK_HEIGHT), sense);
    response.widget_info(|| egui::WidgetInfo::labeled(egui::Role::ListItem, true, described));
    if !ui.is_rect_visible(rect) {
        return None;
    }
    let painter = ui.painter_at(rect);
    let split = (rect.left() + TRACK_NAME_WIDTH).min(rect.right());
    let name_rect = egui::Rect::from_min_max(rect.min, egui::pos2(split, rect.bottom()));
    let lane = egui::Rect::from_min_max(egui::pos2(split, rect.top() + 1.0), egui::pos2(rect.right(), rect.bottom() - 1.0));
    let galley = painter.layout_no_wrap(name.to_owned(), egui::TextStyle::Body.resolve(ui.style()), t.text);
    painter.with_clip_rect(name_rect.shrink2(egui::vec2(4.0, 0.0))).galley(
        egui::pos2(name_rect.left() + 4.0, rect.center().y - galley.size().y / 2.0),
        galley,
        t.text,
    );
    painter.rect_filled(lane, t.radius_sm, t.field);
    let frames = duration.max(1) as f32;
    let x_of = |frame: usize| lane.left() + lane.width() * (frame as f32 / frames).min(1.0);
    if let Some((start, len)) = clip {
        let clip_rect = egui::Rect::from_min_max(egui::pos2(x_of(start), lane.top() + 2.0), egui::pos2(x_of(start + len), lane.bottom() - 2.0));
        painter.rect_filled(clip_rect, t.radius_sm, t.accent_soft);
        painter.rect_stroke(clip_rect, t.radius_sm, egui::Stroke::new(1.0, t.accent_border), egui::StrokeKind::Inside);
    }
    let x = x_of(current) + lane.width() / frames / 2.0;
    painter.vline(x, lane.y_range(), egui::Stroke::new(1.0, t.accent));
    if interactive && response.clicked() && lane.width() > 0.0
        && let Some(at) = response.interact_pointer_pos()
        && lane.contains(at)
    {
        let fraction = ((at.x - lane.left()) / lane.width()).clamp(0.0, 1.0);
        return Some(((fraction * frames).floor() as usize).min(duration.saturating_sub(1)));
    }
    None
}
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
use crate::PhotocraftApp;
'@
   Previous=@'
use crate::PhotocraftApp;
#[path = "mango-onion.rs"]
pub(crate) mod mango_onion;
'@
   New=@'
use crate::PhotocraftApp;
#[path = "mango-onion-v2.rs"]
pub(crate) mod mango_onion;
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
    clock: PlaybackClock,
}
'@
   Previous=@'
    clock: PlaybackClock,
    // Session-only display preferences; never part of the artwork.
    #[serde(skip)]
    pub(crate) onion_previous: bool,
    #[serde(skip)]
    pub(crate) onion_next: bool,
}
'@
   New=@'
    clock: PlaybackClock,
    // Session-only display preferences; never part of the artwork.
    #[serde(skip)]
    pub(crate) onion_previous: bool,
    #[serde(skip)]
    pub(crate) onion_next: bool,
    #[serde(skip, default = "onion_default_range")]
    pub(crate) onion_range: u8,
    #[serde(skip, default = "onion_default_opacity")]
    pub(crate) onion_opacity: u8,
}
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
        self.playing() == other.playing()
'@
   Previous=@'
        self.playing() == other.playing()
            && self.onion_previous == other.onion_previous
            && self.onion_next == other.onion_next
'@
   New=@'
        self.playing() == other.playing()
            && self.onion_previous == other.onion_previous
            && self.onion_next == other.onion_next
            && self.onion_range == other.onion_range
            && self.onion_opacity == other.onion_opacity
'@
  },
  @{
   Path='crates/ui-egui/src/panels/region_versions.rs'
   Old=@'
        "color" | "swatches" | "gradients" | "gradientEditor" => version(app, colours(app)),
'@
   Previous=@'
        "color" | "swatches" | "gradients" | "gradientEditor" => version(app, colours(app)),
        "timeline" => version(app, (app.ui.timeline.playing(), app.ui.timeline.onion_previous, app.ui.timeline.onion_next)),
'@
   New=@'
        "color" | "swatches" | "gradients" | "gradientEditor" => version(app, colours(app)),
        "timeline" => version(app, (app.ui.timeline.playing(), app.ui.timeline.onion_previous, app.ui.timeline.onion_next, app.ui.timeline.onion_range, app.ui.timeline.onion_opacity)),
'@
  },
  @{
   Path='crates/ui-egui/src/panels/region_versions.rs'
   Old=@'
        crate::levels_clipping::canvas_key(app),
'@
   Previous=@'
        (crate::levels_clipping::canvas_key(app), app.ui.timeline.onion_previous, app.ui.timeline.onion_next, app.ui.timeline.playing()),
'@
   New=@'
        (crate::levels_clipping::canvas_key(app), app.ui.timeline.onion_previous, app.ui.timeline.onion_next, app.ui.timeline.playing(), app.ui.timeline.onion_range, app.ui.timeline.onion_opacity),
'@
  },
  @{
   Path='crates/ui-egui/src/canvas/document_display.rs'
   Old=@'
        let mut clipping = if primary { crate::levels_clipping::shapes(app, ctx, &space.view, idx) } else { Vec::new() };
'@
   New=@'
        let mut clipping = if primary {
            let mut shapes = crate::panels::timeline_ui::mango_onion::shapes(app, ctx, &space.view, idx);
            shapes.extend(crate::levels_clipping::shapes(app, ctx, &space.view, idx));
            shapes
        } else { Vec::new() };
'@
  },
  @{
   Path='crates/ui-egui/src/panels/timeline_ui.rs'
   Old=@'
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct TimelineUi {
'@
   New=@'
fn onion_default_range() -> u8 { 1 }
fn onion_default_opacity() -> u8 { mango_onion::DEFAULT_OPACITY }

impl Default for TimelineUi {
    fn default() -> Self {
        Self { clock: PlaybackClock::default(), onion_previous: false, onion_next: false,
            onion_range: onion_default_range(), onion_opacity: onion_default_opacity() }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct TimelineUi {
'@
  },
  @{
   Path='crates/ui-egui/src/canvas/paint_tool.rs'
   Old=@'
            app.stylus.record_pointer(pointer.time * 1000.0, Some(pointer.sample));
            stroke.track(pointer.mods);
            // A pen tap paints at its peak pressure; a mouse is unchanged.
'@
   New=@'
            // Do not let a synthesized mouse release inject a full-pressure sample
            // or a stray endpoint into a genuine pen stroke. Keep the last pen pose.
            let pen_handoff = stroke.pen && matches!(stroke.tool, Tool::Brush | Tool::Eraser)
                && pointer.kind == PointerKind::Mouse
                && std::env::var_os("MANGO_FORGE_ORIGINAL_PEN_RELEASE").as_deref() != Some(std::ffi::OsStr::new("1"));
            if !pen_handoff {
                app.stylus.record_pointer(pointer.time * 1000.0, Some(pointer.sample));
            }
            let at = if pen_handoff { None } else { at };
            stroke.track(pointer.mods);
            // A pen tap paints at its peak pressure; a mouse is unchanged.
'@
  }
 )
 # Hashtable keys are not reliable Group-Object property names on Windows PowerShell 5.1.
 # Build an ordered list of explicit paths, and validate every target before touching source.
 $allowed=@()
 foreach ($edit in $edits) {
  $relative=[string]$edit['Path']
  if ([string]::IsNullOrWhiteSpace($relative) -or $relative -notmatch '^[A-Za-z0-9_-]+(/[A-Za-z0-9_.-]+)+$' -or $relative.Split('/') -contains '..') {
   throw "Invalid source overlay path: '$relative'"
  }
  if (!(Test-Path -LiteralPath (Join-Path $source $relative) -PathType Leaf)) {
   throw "Pinned source file missing: $relative"
  }
  if ($allowed -cnotcontains $relative) { $allowed+= $relative }
 }
 if ($allowed.Count -eq 0) { throw 'No source overlay paths found.' }
 $changed=@(git diff --name-only HEAD)
 if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect source tree.' }
 foreach ($path in $changed) {
  if ($allowed -notcontains $path) { throw "Unexpected source modification: $path" }
 }
 $encoding=New-Object System.Text.UTF8Encoding($false)
 $lf=[string][char]10
 $crlf=[string][char]13+$lf
 $planned=@()
 foreach ($relative in $allowed) {
  $path=Join-Path $source $relative
  Write-Host "Checking source overlay: $relative"
  $psi=New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName=(Get-Command git -CommandType Application).Source
  $psi.Arguments="show HEAD:$relative"
  $psi.WorkingDirectory=$source
  $psi.UseShellExecute=$false
  $psi.RedirectStandardOutput=$true
  $psi.StandardOutputEncoding=$encoding
  $proc=[System.Diagnostics.Process]::Start($psi)
  try {
   $base=$proc.StandardOutput.ReadToEnd().Replace($crlf,$lf)
   $proc.WaitForExit()
   if ($proc.ExitCode -ne 0) { throw "Cannot read pinned source: $relative" }
  } finally { $proc.Dispose() }
  $actual=[IO.File]::ReadAllText($path).Replace($crlf,$lf)
  # Build non-overlapping spans in pinned source order. Recognize prior overlays
  # at their exact positions, without generating combinations of entire files.
  $segments=@()
  foreach ($edit in $edits) {
   if ($edit['Path'] -cne $relative) { continue }
   $old=$edit.Old.Replace($crlf,$lf).TrimEnd([char]10)
   $new=$edit.New.Replace($crlf,$lf).TrimEnd([char]10)
   $at=$base.IndexOf($old,[StringComparison]::Ordinal)
   if ($old.Length -eq 0 -or $at -lt 0 -or $base.IndexOf($old,($at+1),[StringComparison]::Ordinal) -ge 0) { throw "Pinned anchor changed: $relative" }
   $choices=@($old,$new)
   foreach ($priorKey in @('Previous','Earlier')) {
    if ($edit.ContainsKey($priorKey)) {
     $choices+= $edit[$priorKey].Replace($crlf,$lf).TrimEnd([char]10)
    }
   }
   $segments+= @{Start=$at;Length=$old.Length;New=$new;Choices=$choices}
  }
  $ordered=@($segments | Sort-Object { [int]$_['Start'] })
  $builder=New-Object System.Text.StringBuilder
  $baseAt=0
  $actualAt=0
  for ($i=0; $i -lt $ordered.Count; $i++) {
   $segment=$ordered[$i]
   $start=[int]$segment['Start']
   $end=$start+[int]$segment['Length']
   if ($start -lt $baseAt) { throw "Overlapping source overlays: $relative" }
   $unchanged=$start-$baseAt
   if ($actualAt+$unchanged -gt $actual.Length -or [string]::CompareOrdinal($actual,$actualAt,$base,$baseAt,$unchanged) -ne 0) {
    throw "Refusing to overwrite a local modification: $relative"
   }
   [void]$builder.Append($base,$baseAt,$unchanged)
   $actualAt+=$unchanged
   $following=if ($i+1 -lt $ordered.Count) { [int]$ordered[$i+1]['Start']-$end } else { $base.Length-$end }
   if ($following -lt 0) { throw "Overlapping source overlays: $relative" }
   $match=$null
   foreach ($candidate in @($segment['Choices'] | Sort-Object { $_.Length } -Descending)) {
    $len=$candidate.Length
    if ($actualAt+$len+$following -le $actual.Length -and
        [string]::CompareOrdinal($actual,$actualAt,$candidate,0,$len) -eq 0 -and
        [string]::CompareOrdinal($actual,($actualAt+$len),$base,$end,$following) -eq 0) {
     $match=$candidate
     break
    }
   }
   if ($null -eq $match) { throw "Unrecognized source overlay or local modification: $relative at offset $start" }
   $actualAt+=$match.Length
   $baseAt=$end
   [void]$builder.Append([string]$segment['New'])
  }
  $tail=$base.Length-$baseAt
  if ($actualAt+$tail -ne $actual.Length -or [string]::CompareOrdinal($actual,$actualAt,$base,$baseAt,$tail) -ne 0) {
   throw "Refusing to overwrite a local modification: $relative"
  }
  [void]$builder.Append($base,$baseAt,$tail)
  $expected=$builder.ToString()
  if ($actual -ceq $expected) { continue }
  $planned+= @{Path=$path;Content=$expected}
 }
 # All pinned anchors and existing overlays have now been checked.
 foreach ($write in $planned) {
  [IO.File]::WriteAllText($write['Path'],$write['Content'],$encoding)
 }
 foreach ($packName in @('mango-brush-pack-v1.pcpresets','mango-shape-pack-v1.json','mango-palettes-v1.json','mango-onion-v2.rs')) {
  $packSource=Join-Path $PSScriptRoot $packName
  $packTarget=if ($packName -in @('mango-palettes-v1.json','mango-onion-v2.rs')) {
   Join-Path $source "crates\ui-egui\src\panels\$packName"
  } else {
   Join-Path $source "apps\photocraft\src\$packName"
  }
  if (Test-Path -LiteralPath $packTarget) {
   if ((Get-FileHash -LiteralPath $packSource).Hash -ne (Get-FileHash -LiteralPath $packTarget).Hash) { throw "Existing pack differs: $packName; refusing to overwrite." }
  } else {
   Copy-Item -LiteralPath $packSource -Destination $packTarget
  }
 }
 & (Join-Path $PSScriptRoot 'prepare-mango-brand.ps1') -SourceRoot (Join-Path $PSScriptRoot '../..') -Destination (Join-Path $source 'assets/mangoshot-preview')
 $env:PHOTOCRAFT_REQUIRE_WINRES='1'
 Invoke-Checked git @('diff','--check')
 & (Join-Path $PSScriptRoot 'sync-private-state.ps1')
 if ($Qualify) {
  # AGENTS.md checks for the two changed crates; no CI workflows.
  Invoke-Checked cargo @('test','--locked','-p','photocraft')
  Invoke-Checked cargo @('test','--locked','-p','photocraft-ui-egui')
  Invoke-Checked cargo @('clippy','--locked','-p','photocraft','--all-targets','--','-D','warnings')
  Invoke-Checked cargo @('clippy','--locked','-p','photocraft-ui-egui','--all-targets','--','-D','warnings')
  Invoke-Checked cargo @('xtask','layers')
  Invoke-Checked cargo @('xtask','panel-commands')
  Invoke-Checked cargo @('xtask','wasm')
  Write-Host 'Selected repository checks completed; manual tablet, GPU, shortcut and wheel acceptance still required.'
 }
 if ($CheckOnly) {
  Invoke-Checked cargo @('check','--locked','-p','photocraft')
  return
 }
 Invoke-Checked cargo @('build','--locked','--release','-p','photocraft')
 if (!(Test-Path -LiteralPath $cargoExe -PathType Leaf)) { throw "Cargo executable missing: $cargoExe" }
 $buildHash=Publish-ForgePreview
 $mangoRev=(git -C $PSScriptRoot rev-parse HEAD | Out-String).Trim()
 if ($LASTEXITCODE -ne 0 -or $mangoRev -notmatch '^[0-9a-f]{40}$') { throw 'Cannot identify MangoShot source revision.' }
 $mangoDirty=@(git -C $PSScriptRoot status --porcelain)
 if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect MangoShot source state.' }
 [ordered]@{upstream=$revision;mangoshot=$mangoRev;dirty=($mangoDirty.Count -gt 0);sha256=$buildHash;builtUtc=[DateTime]::UtcNow.ToString('o')} |
  ConvertTo-Json | Set-Content -LiteralPath $receipt -Encoding UTF8
 Write-Host "Executable SHA256: $buildHash"
 if (!$NoLaunch) { Start-ForgePreview }
} finally { Pop-Location }
