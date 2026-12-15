# MangoPaint v0.9.35 preview

Select a visible ink layer before opening Fill. Sample → Pinned selected layer renders it alone at document resolution onto transparency (its own appearance, not parent group effects). Reference stays pinned through commits; changing source requires a clean patch. Defaults to placement below reference when selected; composite sampling is default. Other tracks and onion skins are excluded.

Commit → On release is optional; Apply batch is the initial default. Click or drag regions and release to commit one new editable layer and undo transaction. Direct mode keeps the panel open and refreshes the source. Done/Escape exits. Clean Ctrl+Z closes Fill for undo. Drag deduplicates components before edge treatment, samples moves at most every 40 ms and caps attempts at 32. No interpolation; pointer cancellation restores pre-gesture draft. Palette swatches and HEX set fill color without changing selected ink; advanced color lab disabled while filling.

Limitations: one new layer per gesture, no persistent raster destination, multi-reference set, protected brush, alpha lock, clipping, palette recolor, worker offload or cross-track sampling. Draft preview above artwork. Timeline requires Done first. No schema or permission changes. Browser qualification added; Windows testing pending.
