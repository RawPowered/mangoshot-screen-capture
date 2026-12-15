//! MangoAnimator: bounded, non-destructive adjacent drawing-frame ghosts.
//! The native frame surfaces are read only. The display is never exported or saved.
use craft::behavior::{CanvasView, kurbo::Point};
use egui::{Color32, Mesh, TextureHandle, TextureOptions, pos2};
use photocraft_geom::Rect;
use photocraft_raster::Surface;
use crate::PhotocraftApp;

const MAX_PIXELS: u64 = 4_194_304;
pub(crate) const DEFAULT_OPACITY: u8 = 28;
pub(crate) const MAX_RANGE: u8 = 3;
const PREVIOUS: [u8; 3] = [238, 91, 109];
const NEXT: [u8; 3] = [72, 181, 235];

#[derive(Clone)]
struct Ghost {
    key: (Vec<u64>, Rect, u8),
    texture: TextureHandle,
}

#[derive(Clone, Default)]
struct Cache {
    previous: Option<Ghost>,
    next: Option<Ghost>,
}

fn cache_id() -> egui::Id { egui::Id::new("mango-onion-frame-cache-v2") }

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

fn color(alpha: f32, tint: [u8; 3], opacity: u8) -> Color32 {
    let a = if alpha.is_finite() { alpha.clamp(0.0, 1.0) } else { 0.0 };
    Color32::from_rgba_unmultiplied(tint[0], tint[1], tint[2], (a * f32::from(opacity.min(100)) * 2.55).round() as u8)
}

/// Nearest frame is strongest. Max coverage prevents overlapping identical
/// drawings from becoming more opaque simply because the range was increased.
fn coverage(alpha: f32, distance: usize) -> f32 {
    if alpha.is_finite() { alpha.clamp(0.0, 1.0) / (distance + 1) as f32 } else { 0.0 }
}

fn neighbors(frames: &[Surface], current: usize, previous: bool, range: u8) -> Vec<&Surface> {
    (1..=usize::from(range.clamp(1, MAX_RANGE))).filter_map(|n| {
        let index = if previous { current.checked_sub(n) } else { current.checked_add(n) }?;
        frames.get(index)
    }).collect()
}

fn ghost(ctx: &egui::Context, cached: &mut Option<Ghost>, frames: &[&Surface], b: Rect, tint: [u8; 3], opacity: u8) {
    if frames.is_empty() || opacity == 0 { *cached = None; return; }
    let key = (frames.iter().map(|f| f.generation()).collect(), b, opacity);
    if cached.as_ref().is_some_and(|c| c.key == key) { return; }
    let w = b.width() as usize;
    let h = b.height() as usize;
    let mut pixels = Vec::with_capacity(w*h);
    // Composite each side into a single guide texture; scratch is bounded by 32 rows,
    // independently of the number of neighboring drawings.
    for y in (0..h).step_by(32) {
        let rows = (h-y).min(32);
        let mut rgba = vec![[0.0; 4]; w*rows];
        let mut alpha = vec![0.0_f32; w*rows];
        let area = Rect::new(b.x0, b.y0+y as i32, b.x1, b.y0+(y+rows) as i32);
        for (distance, frame) in frames.iter().enumerate() {
            frame.read_rgba_into(area, &mut rgba);
            for (out, p) in alpha.iter_mut().zip(&rgba) {
                *out = out.max(coverage(p[3], distance));
            }
        }
        pixels.extend(alpha.into_iter().map(|a| color(a, tint, opacity)));
    }
    let image = egui::ColorImage::new([w,h], pixels);
    let texture = if let Some(old) = cached.as_mut() {
        old.texture.set(image, TextureOptions::LINEAR);
        old.texture.clone()
    } else {
        ctx.load_texture("mango-onion-frame", image, TextureOptions::LINEAR)
    };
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
    let previous = if settings.onion_previous { neighbors(&video.frames, tl.current, true, settings.onion_range) } else { Vec::new() };
    let next = if settings.onion_next { neighbors(&video.frames, tl.current, false, settings.onion_range) } else { Vec::new() };
    ghost(ctx, &mut cache.previous, &previous, b, PREVIOUS, settings.onion_opacity);
    ghost(ctx, &mut cache.next, &next, b, NEXT, settings.onion_opacity);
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
        assert_eq!(color(0.0, PREVIOUS, DEFAULT_OPACITY).a(), 0);
        assert_eq!(color(f32::NAN, NEXT, DEFAULT_OPACITY).a(), 0);
        assert_eq!(color(1.0, PREVIOUS, DEFAULT_OPACITY).a(), 71);
        assert_eq!(color(0.5, NEXT, DEFAULT_OPACITY).a(), 36);
        assert_eq!(color(2.0, NEXT, DEFAULT_OPACITY).a(), 71);
        assert_eq!(color(1.0, NEXT, 0).a(), 0);
        assert_eq!(color(1.0, NEXT, 100).a(), 255);
        assert_eq!(coverage(1.0, 0), 1.0);
        assert_eq!(coverage(1.0, 1), 0.5);
        assert_eq!(coverage(f32::NAN, 2), 0.0);
    }
}
