# Forge Next — adopt, don't rebuild
## Decision
Preserve Forge Alpha 6 and its file format as a legacy track. Adopt the upstream PhotoCraft native Rust application as the candidate base for the new creative editor, rather than porting isolated algorithms into the miniature Forge editor. The initial qualification runs the original upstream application under its own name; this is not a rebranded or integrated MangoShot release.
- Source: https://github.com/storytold/photocraft
- Release: v0.24.6 (2026-12-10), commit 3d66f4ef4448acd3ff969884df052d4b8cacf2f7.
- MIT OR Apache-2.0 code; retain LICENSE-MIT, LICENSE-APACHE, NOTICE and asset/dependency attribution as applicable. Upstream trademark assets are not licensed for modified distributions. Audit bundled assets before a MangoShot-branded fork; no redistribution in this pass.
- Source evidence: apps/photocraft/Cargo.toml imports craft-tablet (Windows Ink and WinTab), photocraft-engine, photocraft-compose, photocraft-ui-egui and codecs; apps/photocraft/src/main.rs exposes presentation and stroke tracing. Upstream README describes GPU compositor, editable layers/masks, brush dynamics, PSD and command routing. Hardware behavior is not verified.
## Browser parity reference
Read browser/v0.9.52-release manifest.json, editor.html, editor.js and README. The manifest identifies 0.9.52; editor.html exposes Art Studio Pro 2027 and art-animation styles; editor.js references MangoArtDocumentEngine, MangoArtStack, MangoPenInputV0616, MangoBrushV0725, MangoImageVectorV0615, MangoSelectionV0728, advanced compositor, transforms and tool/layer inspectors. These references prove integration points, not full feature behavior.
| Capability | Upstream candidate | Acceptance required |
| --- | --- | --- |
| Brush pressure, tilt, eraser | Native craft-tablet dependency | Wacom physical pressure ramp, eraser, no duplicate mouse stroke |
| Painting | GPU compositor and raster engine | Fast curves, 8/32/128/256/512px; no cursor lag or halo |
| Keyboard | Command-based native UI | B/E/V/T, Ctrl+Z, Ctrl+Shift+Z, Ctrl+T, bracket size, focus routing |
| Layers/selection/transform/type | Upstream engine/UI/format crates | Compare to MangoArtStack, browser tools, arrow stroke invariance |
| Brush presets/controls | Upstream brush dynamics documented | Browse presets, adjust pressure, flow, spacing, wheel fields |
| Native format | PSD/ORA and pcraft documented | Save/reopen layers, mask, opacity; legacy mforge migration not yet implemented |
| Vector and animation | Separate evaluation | Editable paths, arrows, onion skin, timeline; not assumed from PhotoCraft |
## Test sequence
1. Run forge-next.ps1 to download the pinned official portable archive, verify SHA-256, extract separately and launch with stroke tracing and one queued frame. Existing Forge installation is not modified.
2. Test the physical tablet and keyboard, Photoshop-style brush controls, layers and saves; close application and retain stroke trace.
3. Run with -NoVsync only as a comparison (possible tearing).
4. Run -BuildSource -NoLaunch to verify reproducible local source build, or -BuildSource to launch it. Requires the pinned Rust toolchain and Windows native build prerequisites.
5. Only after acceptance adopt the source as the fork, remove upstream trademarks from modified distribution, port MangoShot-specific commands/assets, add migration, then qualify distribution. Do not label this baseline as MangoShot or claim parity.

## Source derivative preview (P1)
Run build-forge-next.ps1 on the Windows development machine. A dedicated upstream clone at the pinned revision receives exactly two source transformations: options-bar WheelScope::Bar to WheelScope::Free (from the pinned craft-libs enum, allows hover stepping for controls that sense wheel input), and a process-local Windows Ink/WinTab override at tablet service initialization. Both reuse native infrastructure, not custom input drivers. Use -Tablet WinTab only with Windows Ink disabled in the tablet driver's settings; tilt/rotation depend on hardware and driver. -CheckOnly runs cargo check; -NoLaunch builds without opening. Source build and portable evaluation use separate settings paths. No upstream marks are changed or redistributed. This is a derivative developer preview, not an installed MangoShot suite. Test that a focused field does not capture unintended canvas wheel events; test tablet pressure and eraser tip on hardware. Upstream acknowledges incomplete Windows pressure/tilt/rotation parity. Source patch and compilation remain unqualified in this environment.
