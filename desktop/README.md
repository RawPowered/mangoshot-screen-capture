# MangoShot Desktop alpha 1 (Windows-first)
Separate desktop target, based on qualified 0.9.52 editor runtime. The browser extension stays intact. Electron 45.7.0 is pinned; review dependency lock and security patches before release. Native Chromium windows replace browser tabs; the existing validated editor, artwork and animation formats, timeline and renderer remain unchanged. Desktop runtime has a sandboxed, context-isolated renderer, narrow IPC for local editor windows, a local allowlisted asset protocol, no arbitrary filesystem API, no remote navigation and no remote network requests. Browser capture/record/video/resources are intentionally disabled in the initial port. Use explicit saved project export/import to migrate data; browser localStorage/IndexedDB do not transfer automatically. Clipboard direct read may be blocked; use Ctrl+V. Native Windows tablet input, audio, capture integration, global shortcuts, signing and installers are not qualified.
## Build from the repository
Install Python 3 and Node.js. From repository root:
```powershell
python desktop/prepare.py
cd desktop
npm install --ignore-scripts
npm test
npm start
```
Electron may download its pinned runtime on first launch. Use `npm run smoke` for startup qualification, and `npm run portable` on Windows after Electron has downloaded. The portable build contains MangoShot.exe and its required sibling files; keep the folder intact. Run with --animation to start Animation Studio. No installer/registration is performed. This is an unsigned alpha, not a production release.
## Desktop interaction work
Fixed semantic rail groups: Select, Paint, Design, Retouch. Existing buttons and variant flyouts retain their handlers. Mouse tool selection returns focus to the canvas; native app menu accelerators are removed. Desktop defaults use B brush, P pen path, M marquee, H hand, Ctrl+N new project, Ctrl+S save, Ctrl+D deselect, Ctrl+0 fit, Ctrl+plus/minus zoom and F5/F6 for animation hold/new drawing. Browser profile is unchanged. Existing editor dispatch is retained; full key-by-key qualification remains outstanding. Next priorities: desktop-specific command policy, contextual input routing, Windows pen/HiDPI, native Save/Open dialogs, portable document migration and actual capture bridge.
