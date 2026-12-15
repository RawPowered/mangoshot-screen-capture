# MangoShot Art Studio Pro 2027 — Studio interface specification

## One native application, task-specific interfaces
The current Forge Next native derivative uses the pinned PhotoCraft engine and its existing dock, command registry and document model. Each built-in workspace keeps its stable ID and uses the same document, history, shortcuts, foreground/background colors and layer engine. Switching interfaces must not create, flatten, convert or close a document. Existing custom workspaces remain supported. The visible Layers tab stays familiar; MangoArtStack is the shared workflow, not a separate competing layer system.

| Interface | Stable ID | Expanded dock, top to bottom | Supporting panels | Functional boundary |
|---|---|---|---|---|
| Image Studio / Essentials | essentials | Color, Properties, Layers | Navigator, History, Brushes | General raster editing, selection, text and compositing |
| Illustration / Painting | painting | Color, Brushes/Shapes, Layers | Properties, Navigator; F5 Brush Settings | Pressure-sensitive raster drawing and inking; native brush engine |
| Photography | photography | Properties/Adjustments, Navigator/Histogram, Layers | Color/Swatches, History/Actions | Retouch, tonal/color adjustment and nondestructive editing |
| Vector / Graphic Design | graphicAndWeb | Color, Properties/Shapes, Layers | Character/Paragraph; Paths in layer group | Editable vector shape and path layers; not a full independent Illustrator document engine |
| Pixel Art | pixelArt | Color, Navigator, Layers | Channels/Paths, Swatches | Pixel-focused work; independent snap, grid and pixel brush behavior require qualification |
| Animation / Motion | motion | Color, Brushes, Layers | Properties; timeline below canvas | Existing native timeline with P11 drawing-layer/frame controls and 12/24 fps setup; onion skin and exposure-sheet workflow still outstanding |

Names before the slash are product interface intent, not new runtime IDs. The P10 workspace indicator displays the current layout name next to the existing workspace selector in the options bar; Graphic and Web is displayed as Graphic Design. Home links and Window > Workspace remain the same command routes. The currently selected built-in or custom workspace is remembered by the existing preference system.

## Shared design rules
- Use the existing native theme, icons, menus, dock and focus system. No extra application launcher, duplicated color/layer panels, decorative cards or web runtime.
- Keep primary tool options above the canvas, contextual to the active tool. Group secondary controls in tabs or the icon dock. Preserve normal full-screen modes and keyboard focus behavior.
- Existing user-created workspace arrangements are not forcibly reset by a new build. Reset the chosen workspace explicitly when evaluating new defaults; save custom arrangements before resetting.
- An interface name does not imply missing capabilities are implemented. No dead buttons or simulated editor behavior.

## Next implementation boundaries
Painting and tablet hardware qualification remain release blockers. Extend MangoArtStack and unify native color and swatch operations through the existing command registry. Vector work must improve editable path workflows and independently verify repeated stroke-width behavior. Animation now reuses native drawing-frame storage, playback and native document persistence through P11 controls; these paths need interactive qualification. Exposure timing, onion skin compositing, advanced timing and export qualification remain open before it can be called a finished animation studio. Browser capture and video/Clip Studio are separate workflows, preserved on the browser track; a native port has not been authorized in this pass.

## Acceptance
Verify all six workspace selectors, resets, narrow/high-DPI display layout, saved custom workspace restoration, no document mutations on layout switch, normal shortcuts, brush/shape picker access, and timeline visibility only in the Motion default. Compare the actual workflows with the browser reference and established Adobe/Toon Boom expectations. P10 is source-level interface preparation; the owner reported the prior recovered preview looking better, but P10 native compilation and interaction remain pending.

## P11 shared color and animation controls
All interfaces share the native Swatches panel, with explicit Add Artist Palettes installing 48 named colors in six groups without replacing existing names. Motion exposes real native drawing-layer operations and clickable track scrubbing; frame editing is gated to valid active blank-source layers and stopped playback. This is source-level implementation pending compilation and interaction verification.

## P12 animation display
Motion now has independent Previous/Next onion-skin controls, using cached tinted raw alpha from adjacent native drawing frames. Guides are session-only, off by default, hidden during playback and excluded from the document and export paths by design. This initial overlay is restricted to a visible active blank-source drawing layer and a canvas up to 4,194,304 pixels; masks, effects, multiple layers, variable exposure and advanced onion skin settings remain future work. Runtime qualification pending.

## P13 animation display refinement
Independent previous/next toggles now support 1–3 drawing frames per side and 0–100% opacity (one frame and 28% by default). Distance-weighted maximum alpha merges same-side frames into one reusable guide texture without modifying the drawing. The active layer and canvas-size restrictions remain. Exposure timing, multilayer compositing, advanced timeline layout and hardware qualification remain open.
