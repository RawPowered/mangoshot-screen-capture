# MangoShot Live Capture Foundation v0.9.0

Development preview. Apply the delta over v0.8.0 Architecture Recovery. Back up extension and project files first. This release adds a separate Windows native surface, not the full Windows Graphics Capture replacement engine.

## Installation (Windows 10 2004+ / Windows 11, Chrome or Edge)

1. Close active recording sessions. Extract the overlay into the existing unpacked extension directory, overwriting matching files. Reload MangoShot.
2. Open the browser's extensions page and copy the actual MangoShot extension ID.
3. Run `native/live-host/Install-LiveCapture.cmd`, select Chrome or Edge and enter the extension ID. It compiles the supplied source using the local Windows .NET Framework compiler (if available); no Rust or Visual Studio install is requested. If that compiler is absent or the build fails, do not register a broken binary. The Windows CI workflow can produce an unsigned compiled artifact after passing its build and smoke gates. Runtime desktop qualification remains required.
4. Registration uses a separate host name, com.rawpowered.mangoshot_live, under HKCU. It does not overwrite the legacy cursor host. Binaries are versioned under LocalAppData/MangoShot/LiveCapture. No admin privileges, startup task or service.
5. Restart the browser if needed. Uninstall only this registration with Install-Windows.ps1 -Browser Chrome -Uninstall (or Edge). No media or other host registration is removed.

## Recording workflow

- Enable Clean Master and select an entire screen in the browser's share picker. The browser still owns media permission, video and audio encoding.
- In Tracking, leave Live toolbar and desktop annotations checked; connect Windows companion, select the exact captured monitor, check the match, enable live surface and approve the native consent window.
- The companion requests and verifies WDA_EXCLUDEFROMCAPTURE for its top-level windows. Before drawing is enabled, verify that the actual desktop's magenta/lime marker and toolbar do not appear (or become black rectangles) in the uncomposited raw-source preview. If either appears, stop and discard the test capture. API success alone is not proof of capture exclusion. A verification recording already in progress can contain test pixels on an incompatible backend.
- Once confirmed, work directly in the original application. Interact is click-through; Pen, Highlight and Arrow temporarily intercept pointer input on the authorized display. Choose color/width in the toolbar. Clear and Undo end the corresponding visible interval; earlier history stays in the recording. Spotlight, Ring and Follow zoom use the existing browser settings. Zoom affects recorded framing rather than magnifying the OS. Pause and Stop operate the current browser recording.
- Optional registered Ctrl+Alt+I (interact), D (pen), 1 (spotlight), 2 (ring), E (clear), P (pause/resume) shortcuts require separate native consent. Collisions disable the registered shortcut group; the toolbar remains usable. Plain keys are not globally hooked. No keyboard logging.
- In Clip Studio, recorded annotations are visible on INK / CALLOUTS. Select a chip or choose an item in Cursor > Live annotations to change visibility, color, stroke width and visible-until source time. Save the editable v2 project and preserve original source media. Preview and render share the annotation compositor; instant copy is not eligible with enabled recorded ink. Existing per-layer graphics remain separate.

## Scope and limits

Entire-screen capture only; monitor geometry is matched by explicit user confirmation and aspect ratio, not by a browser-provided monitor identifier. Mixed DPI, rotated monitors and real screen identity remain hardware qualification gates. The overlay is limited to 8.3 megapixels, 512 strokes and 30,000 points per session, with 30 Hz sampled pointer telemetry and receipt-time recording timestamps. No native region picker or crop, WGC/D3D11 video encoder, WASAPI replacement, window tracking, webcam overlay, text overlay, pen pressure, arbitrary keyframed ink paths or certified A/V sync in this first increment. The toolbar uses Windows Forms and a layered window; the browser compositor is the authoritative recorded appearance. Native preview can differ slightly from composed output. Legacy composite mode is still available by disabling Clean Master and selecting the legacy native companion.

Pause hides the drawing/effect surface and suspends samples. Stop, disconnect, source changes, invalid messages, geometry changes and heartbeat expiry close the windows. Native capture is not silently restarted. Reconfirm after source switching.

## Qualification

Run tests/live-capture-v0900.cjs, then the Windows build and protocol-only smoke workflow. The focused model checks cover source-time progressive drawings, clear/undo history, retained cuts, camera mapping, serialization, recovery tail trimming, input validation and missing-annotation warnings. A Windows compile/smoke test and actual capture are distinct gates. On real Windows Chrome/Edge, test click-through, both exclusion windows, annotation mode, toolbar actions, shortcuts, pause/resume, stop, monitor changes, save/reopen, decoded MP4/WebM appearance, and A/V sync. Do not certify stable recording until these pass.
