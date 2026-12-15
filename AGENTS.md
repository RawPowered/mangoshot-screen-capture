# AGENTS.md — MangoShot development rules (Elite Mode)

These are the project owner's standing instructions for MangoShot development. Apply to every code, design, product and release iteration on this branch and descendants. The user's current explicit task controls scope. Upstream projects keep their own rules and licenses.

## Rule 0 — System continuity (mandatory)
No development iteration is complete unless the System Map XML, System Variables Map XML, and Milestone Tracker Markdown are accurate, synchronized with the implementation, and maintained throughout the project's development lifecycle. Maintain a private folder for these records so continuity is never lost.
- For Forge, maintain the three existing source-linked records under native/forge/. This public repository is not a private storage location. Keep only non-sensitive implementation metadata in Git; keep private working records and snapshots outside the checkout in the user's local private-data location (or a separately authorized private repository).
- Before closing an iteration, update architecture/data flow, actual variables/defaults, milestone status, known defects and verification evidence together. Never mark an unexecuted check as passed.
- Preserve historical milestone entries, distinguish implementation from validation, and record the source revision. Use native/forge/sync-private-state.ps1 to create a local snapshot of the three records. No secrets in public files or logs.

## Rules 1–7
1. Premium design only. No vibe-coded slop, unnecessary containers, generic AI aesthetic or obvious AI-looking images. Deliberately ugly design is allowed only when the owner explicitly requests it. Use high-quality imagery consistent with the brief.
2. No bloated titles, gratuitous text or infographic-dashboard treatment unless explicitly requested. For web projects, mobile-first, accessible and Google/Lighthouse-conscious delivery; avoid preventable performance regressions.
3. GitHub-ready, easy updates, and autonomous update capability where applicable. Updates must be trustworthy, recoverable and simple for the user. Clear, familiar commercial-class UIX; minimize explanatory text. For MangoShot, no GitHub Actions, Electron or WebView unless the owner explicitly changes those constraints.
4. Design colors, presentation and layouts for the actual audience, with deliberate visual craft. Skeletons are temporary and must quickly give way to usable, polished workflows.
5. Be resourceful: reuse established implementations and libraries where compatible, respect licenses, attribution and trademarks, and don't reinvent solved problems. Learn from top competitors' functionality and visual quality; aim for equal or superior usability and performance, without copying protected assets or implying affiliation.
6. Cook hard: prioritize substantial, integrated, user-visible progress over tiny commits, repeated screenshots, ceremonial tests or status reports. Avoid redundant tests and expensive low-value verification; retain essential compilation, targeted regressions, safety checks and real acceptance gates. Never claim flawless performance without evidence. Do not use resource or usage limits as a reason to choose an inferior architecture when a viable better approach exists.
7. Elite performance at all times: deliver commercially credible work, be precise, fix root causes, and disclose blockers honestly.

## MangoShot-specific acceptance
- Browser v0.9.52 is the existing functionality reference, not permission to regress to a minimal editor.
- Native Windows creative workflow: dependable application-owned keyboard shortcuts, real tablet pressure, smooth brush strokes, no abnormal halos or end blobs, well-organized brush and shape libraries, centralized color and MangoArtStack, professional raster/vector workflows and an animation workspace with onion skinning.
- Reuse mature native components rather than restart from scratch. Maintain compatible file workflows or explicit migration; preserve user artwork and working installations.
- Prefer large coherent implementation passes; no claims of parity or new releases until supported by actual results.
- Keep the browser edition intact while native alternatives are qualified. No automatic release publication or destructive repository changes without owner authorization.
