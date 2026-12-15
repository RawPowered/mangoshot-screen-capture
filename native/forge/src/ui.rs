//! Small native component layer; all graphics are painted vector primitives.
use eframe::egui::{self,Color32,Pos2,Rect,Stroke,Vec2,Shape};
pub const MUTED:Color32=Color32::from_rgb(147,156,171);
const AMBER:Color32=Color32::from_rgb(255,179,86);
const PANEL:Color32=Color32::from_rgb(29,32,40);
pub fn theme(ctx:&egui::Context){
 ctx.set_theme(egui::Theme::Dark);let mut v=egui::Visuals::dark();
 v.panel_fill=PANEL;v.window_fill=PANEL;v.extreme_bg_color=Color32::from_rgb(18,20,27);
 v.selection.bg_fill=Color32::from_rgb(100,67,32);v.selection.stroke=Stroke::new(1.,AMBER);
 v.widgets.active.bg_fill=Color32::from_rgb(95,65,35);v.widgets.hovered.bg_fill=Color32::from_rgb(57,62,76);
 v.widgets.inactive.bg_fill=Color32::from_rgb(40,44,54);v.widgets.inactive.weak_bg_fill=Color32::from_rgb(40,44,54);
 v.override_text_color=Some(Color32::from_rgb(224,229,238));ctx.set_visuals(v);
 ctx.style_mut(|s|{s.spacing.item_spacing=egui::vec2(8.,6.);s.spacing.interact_size.y=27.;s.spacing.button_padding=egui::vec2(9.,5.);});
}
pub fn panel()->egui::Frame{egui::Frame::new().fill(PANEL).inner_margin(8.)}
#[derive(Clone,Copy)]pub enum Icon{Brush,Eraser,Hand,Fit}
pub fn tool_button(ui:&mut egui::Ui,icon:Icon,selected:bool,tooltip:&str)->bool{
 let (r,response)=ui.allocate_exact_size(Vec2::splat(36.),egui::Sense::click());let p=ui.painter();
 if selected||response.hovered(){p.rect_filled(r,4.,if selected{Color32::from_rgb(85,58,30)}else{Color32::from_rgb(45,50,62)});}
 if selected{p.line_segment([Pos2::new(r.left()+1.,r.top()+5.),Pos2::new(r.left()+1.,r.bottom()-5.)],Stroke::new(2.,AMBER));}
 let color=if selected{AMBER}else{Color32::from_rgb(204,211,224)};let stroke=Stroke::new(1.6,color);
 let at=|x:f32,y:f32|r.center()+Vec2::new(x-12.,y-12.);
 let line=|pts:&[(f32,f32)]|p.add(Shape::line(pts.iter().map(|&(x,y)|at(x,y)).collect(),stroke));
 match icon{
 Icon::Brush=>{line(&[(7.,16.),(16.,5.),(20.,4.),(20.,8.),(10.,19.)]);line(&[(7.,16.),(5.,17.),(4.,21.),(8.,20.),(10.,19.)]);},
 Icon::Eraser=>{line(&[(4.,14.),(13.,4.),(20.,11.),(12.,20.),(9.,20.),(4.,15.),(4.,14.)]);line(&[(8.,10.),(16.,17.)]);line(&[(12.,20.),(21.,20.)]);},
 Icon::Hand=>{line(&[(7.,12.),(7.,6.),(9.,5.),(10.,6.),(10.,11.),(10.,4.),(12.,3.),(14.,4.),(14.,11.),(14.,6.),(16.,5.),(18.,6.),(18.,12.),(19.,9.),(21.,10.),(21.,16.),(17.,21.),(10.,21.),(4.,14.),(5.,12.),(7.,12.)]);},
 Icon::Fit=>{for pts in [&[(4.,10.),(4.,4.),(10.,4.)][..],&[(14.,4.),(20.,4.),(20.,10.)],&[(4.,14.),(4.,20.),(10.,20.)],&[(14.,20.),(20.,20.),(20.,14.)]]{line(pts);}p.rect_stroke(Rect::from_min_max(at(9.,9.),at(15.,15.)),0.,stroke,egui::StrokeKind::Inside);}
 }
 response.on_hover_text(tooltip).clicked()
}
pub fn number(ui:&mut egui::Ui,value:&mut f32,min:f32,max:f32,step:f32,suffix:&str){
 let r=ui.add(egui::DragValue::new(value).range(min..=max).speed(step*0.5).max_decimals(0).suffix(suffix));
 if r.hovered(){let delta=ui.input(|i|i.raw_scroll_delta.y);if delta.abs()>0.01{*value=(*value+delta.signum()*step).clamp(min,max);}}
 r.on_hover_text("Scroll to adjust · drag to scrub · click to enter");
}
