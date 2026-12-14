# ASP-04 initial document engine — v0.9.2 development overlay

Baseline: a554eabdaec1f020024e0a21a892a6ff872d8cf7 (v0.9.1). The public main branch and recorder/clip runtimes are untouched.

## What is implemented
- File > New artwork and empty-editor landing action. Transparent or white, custom integer dimensions and common presets. 16 MP / 8192 px per side. New artwork while another document is open uses a separate extension tab, preserving the active project.
- Transparent artwork uses a layers-only source mode. White starts as a protected source. The original screenshot or white source can be converted to a normal unlocked image layer, at full source resolution, with original pixels retained separately for Copy Original and undo. Existing layer transforms, masks, opacity, effects and reorder apply to the promoted layer. No flattening of other layers.
- Document-space source composition is shared by preview/export and advanced composition preview. Promoted source is no longer composited behind the editable background. Existing source-only adjustment recipes and legacy erasers block conversion to prevent a changed appearance. Source-only adjustments are rejected in layers-only mode until arbitrary adjustment layers exist. Future legacy erasers can erase the editable background; prefer a layer mask for targeted editing.
- Stable document history snapshot includes source mode, crop, group composition and selection ID. Undo/redo restores the selected layer identity, not a stale stack index. Multi-selection still clears on history navigation. Existing 80 snapshot limit retained.
- Read-only hierarchy navigator derives actual isolated groups and layer order from authoritative model, with clickable layer rows. Flat editing stack remains authoritative. No parallel document store or full recursive editing tree.
- Native .mangoimage v14 stores sourceMode=layers and optional crop; v1–13 unchanged. Original base is deliberately retained even if converted/deleted; editable projects are not sanitized redacted exports. Previous readers reject v14. Blank transparent canvas remains a transparent base. No new permissions/native binaries.

## Qualification
Focused source/model tests and ZIP validation; full browser and actual Windows checks pending. Run tests/art-document-engine.cjs and tests/art-document-engine.browser.cjs from full source installation, plus earlier pixel, precision canvas, image project and compositing regression suites. No stable release. No full universal layer compositor, arbitrary adjustment layers, artboards, PSD, native font host, autosave or tiled rendering claim. Next: canonical layer tree migration and adjustment/clipping semantics with render parity.
