# Artist-first creative workspace
MangoShot should feel like the artist's own studio: a stable canvas, recognizable tools, a professional layer stack, a single foreground/background color system, and reusable creative materials. The goal is to make capture, raster painting, vector construction, typography, photo editing, animation and export accessible through shared document and rendering contracts rather than forcing a suite switch.

## v0.9.25 implementation
- Brush dock browsing, brush settings and personal collection management are separate pages. The preset grid no longer competes with the configuration panel for height. Existing tools and panel nodes are retained.
- 64 built-in brush profiles remain; personal collection expands from 12 to 128. Save a configured brush, delete a personal preset, and import/export versioned .mangobrush files. Imports are local, validated and bounded (256 KiB); duplicate identical entries skipped; name conflicts reject the entire import without replacement. Project files and existing strokes are unaffected.
- Actual v0.9.24 geometry browser suite passed: six arrows at three zoom levels, serialized widths, constraints and cancellation.
- Previous workspace browser failed due to preset card clipping/interception. This pass changes the actual dock layout and keeps a normal click regression. Old editor fixture gains prepend DOM support.
- New browser qualification includes saving and exchanging packs. Full CI and Windows/pen qualification remain open.

## Product direction (not implemented in this pass)
A Creative Resources workspace should manage named brush packs, shape packs, gradients, palettes, patterns, type styles, reusable symbols and reference boards. Add deterministic texture/stamp brushes with versioned recipes, pressure/velocity dynamics and replay/export parity; retain an immutable legacy renderer. Provide canvas tabs with recovery, a shared non-destructive layer engine, editable vector and raster masks, design/print guides, reusable components, and full-resolution animation exports. Keep every tool one click or shortcut away. Local-first exchange should precede any community publishing service. Adobe preset formats and texture emulation require separate compatibility work; no claim of ABR support or cross-suite parity.
