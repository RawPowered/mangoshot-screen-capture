# v0.9.5 — Contextual workspace preview

Baseline b9628f78e1d0171edc287d3a6b1668d2a353be01 (v0.9.4). Adds a compact contextual strip above artwork, forwarding to existing editor controls and history. Drawing, shape, type, mask, selection/transform, fill and adjustment contexts choose relevant real controls. Editable numeric fields support existing wheel and label scrub gestures; continuous supported controls forward input/change to the original controller. Other fields commit per accepted update. The inspector remains available through a contextual button. X swaps primary/secondary paint colors; D resets black/white. Secondary color is a persisted local swatch, not an automatic erase/background tool. Existing color semantics apply to selected editable text and vector objects. Existing custom keymaps are migrated conflict-safely.

No new rendering backend, permission, project schema, floating panels, or full Photoshop toolbar parity. Browser and Windows visual tests pending. Existing source overlay, not installer. Install over v0.9.4.

Validation coverage: tests/art-context-core.cjs and tests/art-context.browser.cjs (real extension control forwarding, wheel, palette and undo). Browser test supplied but not run. Locked layer controls are disabled; invalid exact entries are restored on blur. No new keyboard action bypasses the browser reservation policy.
