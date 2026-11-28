# 0.7.60 — Capture render handoff

Baseline: v0.7.59 Professional Workspace. This is a regression hotfix, not a new renderer.

- Finalized captures persist their recording ID, source bytes, trace and master mode before a separate edit action is required.
- New source filenames identify the recording and master type. Imports attach a locally saved record only after exact byte comparison. Unrecognized filenames may match the latest recording by exact bytes. No metadata is guessed.
- Capture effect-frame counters survive the handoff. Clean-master imports reconstruct validated live FX and camera tracks; missing telemetry, failed reconstruction, zero FX coverage and uncommitted cursor drafts are exposed. Original-source download remains separate. Explicitly acknowledging incomplete capture permits rendering available effects, but never instant-copy export.
- The Cursor inspector can attach a legacy cursor JSON or versioned recorder sidecar to a fresh unedited original. Manual matching confirmation is required; sidecar byte size and source duration are checked, not a cryptographic identity. Existing edits are not replaced.
- Composite recordings retain their baked-pixel contract. A deliberate reapply command restores captured cursor FX from recorded-frame coordinates only when the user confirms effects are absent; it does not reapply camera motion. Do not use it if the effects already exist in source pixels.

## Validation
Run node tests/capture-render-handoff-v0760.cjs from repo root. The focused test exercises actual capture telemetry, reconstruction, shared Canvas2D composition callbacks, copy eligibility, exact source matching, missing metadata, gaps and recovery. Browser and native capture, playback, decoded output pixels, full regression suite and visual layout still require runtime qualification. No stable release or native binary changes.
