# Forge Next native derivative developer preview. No GitHub Actions.
[CmdletBinding()]
param(
 [ValidateSet('Default','WindowsInk','WinTab')][string]$Tablet='Default',
 [switch]$NoLaunch,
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
 $allowed=@($edits | ForEach-Object { $_.Path })
 $changed=@(git diff --name-only HEAD)
 if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect source tree.' }
 foreach ($path in $changed) {
  if ($allowed -notcontains $path) { throw "Unexpected source modification: $path" }
 }
 $encoding=New-Object System.Text.UTF8Encoding($false)
 $lf=[string][char]10
 $crlf=[string][char]13+$lf
 foreach ($group in ($edits | Group-Object Path)) {
  $relative=$group.Name
  $path=Join-Path $source $relative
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
  # Recognize exact earlier overlays or unmodified source, never overwrite other edits.
  $expected=$base
  $variants=@($base)
  foreach ($edit in $group.Group) {
   $old=$edit.Old.Replace($crlf,$lf).TrimEnd([char]10)
   $new=$edit.New.Replace($crlf,$lf).TrimEnd([char]10)
   if ([regex]::Matches($base,[regex]::Escape($old)).Count -ne 1) { throw "Pinned anchor changed: $relative" }
   $expected=$expected.Replace($old,$new)
   $next=@()
   foreach ($v in $variants) {
    $next+=@($v,$v.Replace($old,$new))
    if ($edit.ContainsKey('Previous')) { $next+=@($v.Replace($old,$edit.Previous)) }
   }
   $variants=$next
  }
  if ($actual -ceq $expected) { continue }
  if ($variants -cnotcontains $actual) { throw "Refusing to overwrite a local modification: $relative" }
  [IO.File]::WriteAllText($path,$expected,$encoding)
 }
 foreach ($packName in @('mango-brush-pack-v1.pcpresets','mango-shape-pack-v1.json')) {
  $packSource=Join-Path $PSScriptRoot $packName
  $packTarget=Join-Path $source "apps\photocraft\src\$packName"
  if (Test-Path -LiteralPath $packTarget) {
   if ((Get-FileHash -LiteralPath $packSource).Hash -ne (Get-FileHash -LiteralPath $packTarget).Hash) { throw "Existing pack differs: $packName; refusing to overwrite." }
  } else {
   Copy-Item -LiteralPath $packSource -Destination $packTarget
  }
 }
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
 $exe=Join-Path $source 'target\release\photocraft.exe'
 if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Executable missing: $exe" }
 Get-FileHash -LiteralPath $exe -Algorithm SHA256
 if (!$NoLaunch) {
  $env:PHOTOCRAFT_CONFIG_DIR=Join-Path $root 'mangoshot-source-settings'
  New-Item -ItemType Directory -Path $env:PHOTOCRAFT_CONFIG_DIR -Force | Out-Null
  $env:MANGO_FORGE_TABLET=switch ($Tablet) {
   'WinTab' { 'wintab' }
   'WindowsInk' { 'windows-ink' }
   default { '' }
  }
  $env:MANGO_FORGE_HOVER_WHEEL=if ($HoverWheel) { '1' } else { '0' }
  $env:MANGO_FORGE_BRUSH_PACK=if ($NoBrushPack) { '0' } else { '1' }
  $env:MANGO_FORGE_SHAPE_PACK=if ($NoShapePack) { '0' } else { '1' }
  $env:MANGO_FORGE_ORIGINAL_PEN_RELEASE=if ($OriginalPenRelease) { '1' } else { '0' }
  $mode=if ($NoVsync) { 'novsync' } else { 'autovsync' }
  $trace=Join-Path $root ("source-stroke-"+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.csv')
  Write-Host "Source preview: $exe"
  Write-Host "Tablet override: $Tablet; experimental hover wheel: $HoverWheel; trace: $trace"
  Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -ArgumentList @('--new-instance','--frame-latency','1','--present-mode',$mode,'--stroke-trace',('"'+$trace+'"'))
 }
} finally { Pop-Location }
