# FORGE milestone tracker
- Alpha 1–3: native raster, project format, close gate, installer; user screenshot confirms Alpha 3 opens on their Windows machine; hosted GPU smoke failed.
- Alpha 4: CPU hot path, sparse dirty invalidation, repeating checker, theme enforcement, CPU timings, reference-pixel tests and synthetic CPU benchmark. Committed; qualification pending.
- Next: high-rate pointer event stream and workload scheduling, GPU adapter diagnostics and compute, UI component/command system. Do not claim latency or FPS targets until measured on real hardware.

- Alpha 4 qualification: 11 core tests passed; synthetic 4-dab 512px p95 3.149ms, composite p95 0.547ms; Windows binary/installer built, both hosted GPU startup paths failed (no compatible adapter/OpenGL version). User machine performance still unmeasured.
- Alpha 5: ordered mouse event replay including release positions, pure sampler with frequency/corner tests, native vector icon rail, dedicated color controls, wheel numeric adjustments. Windows compilation/qualification pending; no full event budget/Windows Ink yet.

Initial sampler test detected a 0.000004px floating-point discrepancy for one long segment compared with many short collinear segments. Accumulate distance/interpolation in f64 and convert only final dab coordinates to f32; rerun exact regression.

- Alpha 5: corrected sampler, 13 core tests passed; Windows installer and user launch confirmed; brush lag persists. Hosted GPU smoke failed.
- Alpha 6: exact changed-pixel bounds, region compositing, partial texture updates, first-layer row-copy fast path, one-frame presentation queue, optional no-vsync launch mode, upstream PhotoCraft review/notice; qualification pending. Native updater and GPU brush compute still outstanding.

- Engine overhaul P0.1 (Alpha 6 development baseline): conservative circular scanline clipping eliminates unnecessary corner traversal in raster dabs; exact squared-distance coverage and alpha math retained. Added fractional, clipped-edge and tile-boundary reference tests. Build, regression run, Windows installer and measured speedup pending; no release version increment yet.

- P0.2a: persistent damage queue merges changes across updates; soft 3 ms CPU composition/upload-preparation budget, at least one tile per refresh, cursor-local priority for queues up to 32 tiles, repaint until drained. Document replacement clears pending damage. Stroke rasterization remains synchronous; hard deadline, fairness under continuous edits, GPU timings and GUI regression qualification remain open. No GitHub Actions requested; manual/local qualification only.

- P0.2b preparation: alternate FIFO and cursor-local refresh service, including across frames, to avoid starvation; finalize gestures before layer addition, deletion prompt, visibility or opacity changes. Independent raster worker remains outstanding. No GitHub Actions; compile and GUI verification pending.

- P0.3a: reuse up to 64 zeroed coverage masks (1 MiB retained); recycle on finish/cancel/begin; exclude absent tiles from eraser allocation preflight. Added pointer reuse, opacity/cancel and pool-bound regressions. Independent raster worker still outstanding. No GitHub Actions; compile/test qualification pending.

- P0.3b foundation: document-owning raster thread, bounded command channel, ordered begin/dabs/finish/cancel/undo/redo, nonblocking submission returning original command on backpressure, explicit join returning document. Added direct equivalence and cancellation tests. GUI integration, bounded reply credits, damage transport, lifecycle barriers and qualification outstanding. No Actions used.

- P0.3c transport: bounded outstanding credits cover commands and unread replies; ordered preview returns up to eight full tile replacements/removals and remaining count; retain unsent damage; invalidate populated tiles on ownership recovery (UI must clear cache). Added credit and cancellation-preview tests. Live GUI connection and build qualification still pending. No Actions used.

- P0.3d: live canvas worker handoff during gestures, ordered input batches, polling and full tile previews, synchronous ownership recovery at existing end/cancel barriers. Lightweight layer metadata placeholder avoids copying raster buffers. Texture cache reset on recovery. UI pending queue not yet bounded; release/save barriers can stall, full cache rebuild may cause transient flicker, per-gesture thread startup cost unmeasured. CPU paint diagnostics no longer represent worker timings. Compile and GUI qualification outstanding; no Actions used.

- P0.3e: ordinary pointer release queues Finish and polls worker completion without blocking; worker input closes after accepted commands drain. Targeted invalidation of previewed and pending tile keys preserves unaffected textures and transparent removals across ownership recovery. Explicit save/layer/cancel and rapid next stroke still use synchronous barriers; per-gesture thread and unbounded UI pending remain. Compile and runtime qualification pending. No Actions used.

- P0.3f: keep raster worker across consecutive gestures; queue Finish/Begin in order; suppress idle repaint polling after outstanding work drains. UI FIFO limited to 64 commands with blocking lossless overload fallback; retain latest preview per tile when reclaiming credits. Explicit document operations still drain and join. Compile, GUI, latency, and overload qualification pending; no Actions used.

- Qualification preparation: expanded CPU benchmark to 8/32/128/256/512px and assert successful painting operations. Added direct Windows qualification script (locked core tests, release profile, desktop check/build, optional Inno Setup, SHA256). Current execution environment lacks rustc/Cargo; no tests or builds executed, no installer produced. Interactive GPU and latency verification remains required. No Actions used.

- Owner Windows report: Alpha 06 launches and paints but remains laggy; visible outline and missing tablet pressure; fails creative acceptance. Switch to full upstream PhotoCraft native candidate (v0.24.6, pinned revision), preserving Alpha 6 as legacy. Added portable SHA-256 verification and direct source build bootstrap plus browser reference acceptance gates. Upstream baseline is not a MangoShot-branded fork; source build, tablet/latency tests, migration, licensing asset review and actual parity remain open. No MangoShot GitHub Actions used.

- Forge Next P1: added isolated pinned source build overlay for hover-wheel numeric options and process-only Windows Ink/WinTab selection using existing upstream tablet service. Verified exact source anchors and craft-libs WheelScope enum from pinned revisions; published asset digests match existing portable bootstrap. Source build and GUI/tablet verification pending; no Actions used. Upstream branding retained for development evaluation; no distribution or parity claim.

- Forge Next P2: reviewed pinned upstream AGENTS.md; no MangoShot AGENTS.md located at active branch root/native paths. Reviewed upstream issues #19747, #22398, #2046 and #15493. Preserve upstream focus-aware Bar wheel scope by default; Free becomes explicitly experimental via -HoverWheel. Added exact previous-overlay upgrade and opt-in direct local qualification (two crate test/clippy sets, layers, panel-commands, wasm). No upstream writes, Actions, release or new executable. Rust/Cargo/PowerShell absent in current environment; all qualification and physical tablet tests remain pending.
