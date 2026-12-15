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
| Animation / Motion | motion | Color, Brushes, Layers | Properties; timeline below canvas | Existing native timeline workspace; frame-by-frame onion skin and exposure-sheet workflow still outstanding |

Names before the slash are product interface intent, not new runtime IDs. The P10 workspace indicator displays the current layout name next to the existing workspace selector in the options bar; Graphic and Web is displayed as Graphic Design. Home links and Window > Workspace remain the same command routes. The currently selected built-in or custom workspace is remembered by the existing preference system.

## Shared design rules
- Use the existing native theme, icons, menus, dock and focus system. No extra application launcher, duplicated color/layer panels, decorative cards or web runtime.
- Keep primary tool options above the canvas, contextual to the active tool. Group secondary controls in tabs or the icon dock. Preserve normal full-screen modes and keyboard focus behavior.
- Existing user-created workspace arrangements are not forcibly reset by a new build. Reset the chosen workspace explicitly when evaluating new defaults; save custom arrangements before resetting.
- An interface name does not imply missing capabilities are implemented. No dead buttons or simulated editor behavior.

## Next implementation boundaries
Painting and tablet hardware qualification remain release blockers. Extend MangoArtStack and unify native color and swatch operations through the existing command registry. Vector work must improve editable path workflows and independently verify repeated stroke-width behavior. Animation needs actual drawing-frame storage, exposure and timing, playback, onion skin compositing, persistence, undo and export before it can be called an animation studio; the Motion layout is its interface starting point only. Browser capture and video/Clip Studio are separate workflows, preserved on the browser track; a native port has not been authorized in this pass.

## Acceptance
Verify all six workspace selectors, resets, narrow/high-DPI display layout, saved custom workspace restoration, no document mutations on layout switch, normal shortcuts, brush/shape picker access, and timeline visibility only in the Motion default. Compare the actual workflows with the browser reference and established Adobe/Toon Boom expectations. P10 is source-level interface preparation; the owner reported the prior recovered preview looking better, but P10 native compilation and interaction remain pending.
