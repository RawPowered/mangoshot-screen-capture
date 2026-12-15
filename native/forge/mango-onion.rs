//! MangoAnimator: bounded, non-destructive adjacent drawing-frame ghosts.
//! The native frame surfaces are read only. The display is never exported or saved.
use craft::behavior::{CanvasView, kurbo::Point};
use egui::{Color32, Mesh, TextureHandle, TextureOptions, pos2};
use photocraft_geom::Rect;
use photocraft_raster::Surface;
use crate::PhotocraftApp;

const MAX_PIXELS: u64 = 4_194_304;
const OPACITY: f32 = 0.28;
const PREVIOUS: [u8; 3] = [238, 91, 109];
const NEXT: [u8; 3] = [72, 181, 235];

#[derive(Clone)]
struct Ghost {
    key: (u64, Rect),
    texture: TextureHandle,
}

#[derive(Clone, Default)]
struct Cache {
    previous: Option<Ghost>,
    next: Option<Ghost>,
}

fn cache_id() -> egui::Id { egui::Id::new("mango-onion-frame-cache-v1") }

/// Only drawing layers with a bounded canvas are eligible. Imported footage is excluded.
pub(crate) fn eligible(app: &PhotocraftApp) -> bool {
    let Some(st) = app.session.active() else { return false };
    let Some(layer) = st.active_layer.and_then(|id| st.doc.layer(id)) else { return false };
    let Some(video) = layer.video.as_ref() else { return false };
    let Some(tl) = st.doc.timeline.as_ref() else { return false };
    let b = st.doc.bounds();
    let max_side = app.ctx().input(|i| i.max_texture_side) as u64;
    let (w, h) = (u64::from(b.width()), u64::from(b.height()));
    layer.visible && matches!(video.source, photocraft_doc::VideoSource::Blank)
        && tl.current < video.frames.len() && video.frames.len() > 1
        && w > 0 && h > 0 && w <= max_side && h <= max_side && w*h <= MAX_PIXELS
}

fn color(alpha: f32, tint: [u8; 3]) -> Color32 {
    let a = if alpha.is_finite() { alpha.clamp(0.0, 1.0) } else { 0.0 };
    Color32::from_rgba_unmultiplied(tint[0], tint[1], tint[2], (a*OPACITY*255.0).round() as u8)
}

fn ghost(ctx: &egui::Context, cached: &mut Option<Ghost>, frame: Option<&Surface>, b: Rect, tint: [u8; 3]) {
    let Some(frame) = frame else { *cached = None; return };
    let key = (frame.generation(), b);
    if cached.as_ref().is_some_and(|c| c.key == key) { return; }
    let w = b.width() as usize;
    let h = b.height() as usize;
    let mut pixels = Vec::with_capacity(w*h);
    // Read strips, never allocate another full floating-point canvas.
    for y in (0..h).step_by(32) {
        let rows = (h-y).min(32);
        let mut rgba = vec![[0.0; 4]; w*rows];
        let area = Rect::new(b.x0, b.y0+y as i32, b.x1, b.y0+(y+rows) as i32);
        frame.read_rgba_into(area, &mut rgba);
        pixels.extend(rgba.into_iter().map(|p| color(p[3], tint)));
    }
    let image = egui::ColorImage::new([w,h], pixels);
    let texture = ctx.load_texture("mango-onion-frame", image, TextureOptions::LINEAR);
    *cached = Some(Ghost { key, texture });
}

fn mesh(texture: &TextureHandle, b: Rect, view: &CanvasView) -> egui::Shape {
    let mut m = Mesh::with_texture(texture.id());
    for (x,y,u,v) in [(b.x0,b.y0,0.,0.), (b.x1,b.y0,1.,0.), (b.x1,b.y1,1.,1.), (b.x0,b.y1,0.,1.)] {
        m.vertices.push(egui::epaint::Vertex {
            pos: view.to_screen(Point::new(f64::from(x),f64::from(y))),
            uv: pos2(u,v), color: Color32::WHITE,
        });
    }
    m.add_triangle(0,1,2);
    m.add_triangle(0,2,3);
    egui::Shape::mesh(m)
}

/// Draw only on the primary active canvas, in the picture slot below tool controls.
/// Adjacent raw layer alpha is tinted; masks, effects, group blending and other layers
/// are intentionally not included in this initial drawing guide.
pub(crate) fn shapes(app: &PhotocraftApp, ctx: &egui::Context, view: &CanvasView, idx: usize) -> Vec<egui::Shape> {
    let settings = &app.ui.timeline;
    if !crate::os_window::mango_preview() || !(settings.onion_previous || settings.onion_next)
        || settings.playing() || app.dialog_open() || app.ui.transform.is_some()
        || app.session.has_jobs() || app.session.active_index() != Some(idx)
        || !app.ui.docking.layout().contains(&"timeline".to_owned()) || !eligible(app)
    {
        ctx.data_mut(|d| d.insert_temp(cache_id(), Cache::default()));
        return Vec::new();
    }
    let Some(st) = app.session.active() else { return Vec::new() };
    let Some(video) = st.active_layer.and_then(|id| st.doc.layer(id)).and_then(|l| l.video.as_ref()) else { return Vec::new() };
    let Some(tl) = st.doc.timeline.as_ref() else { return Vec::new() };
    let b = st.doc.bounds();
    let mut cache = ctx.data_mut(|d| d.get_temp::<Cache>(cache_id())).unwrap_or_default();
    let previous = tl.current.checked_sub(1).and_then(|n| video.frames.get(n)).filter(|_| settings.onion_previous);
    let next = tl.current.checked_add(1).and_then(|n| video.frames.get(n)).filter(|_| settings.onion_next);
    ghost(ctx, &mut cache.previous, previous, b, PREVIOUS);
    ghost(ctx, &mut cache.next, next, b, NEXT);
    let result = [&cache.previous,&cache.next].into_iter().flatten()
        .map(|g| mesh(&g.texture,b,view)).collect();
    ctx.data_mut(|d| d.insert_temp(cache_id(), cache));
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tint_respects_alpha_and_rejects_nonfinite_values() {
        assert_eq!(color(0.0, PREVIOUS).a(), 0);
        assert_eq!(color(f32::NAN, NEXT).a(), 0);
        assert_eq!(color(1.0, PREVIOUS).a(), 71);
        assert_eq!(color(0.5, NEXT).a(), 36);
        assert_eq!(color(2.0, NEXT).a(), 71);
    }
}
