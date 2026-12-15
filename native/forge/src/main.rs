#![cfg_attr(all(windows,not(debug_assertions)),windows_subsystem="windows")]
use eframe::egui::{self,Color32,ColorImage,Context,Pos2,Rect,RichText,Sense,TextureHandle,TextureOptions,Vec2};
use mangoshot_forge::{Brush,CloseGate,Coord,Document,TILE,input::Sampler};
use mangoshot_forge::worker::{RasterWorker,Command,Reply,MAX_BATCH_DABS};
use std::sync::mpsc::TrySendError;
mod ui;
mod presentation;
use std::{collections::{BTreeMap,VecDeque},fs::File,io::{BufReader,BufWriter,Write},path::PathBuf,time::Instant};
const ACCENT:Color32=Color32::from_rgb(255,179,86);
const PANEL:Color32=Color32::from_rgb(29,32,40);
const BG:Color32=Color32::from_rgb(18,20,27);
const REFRESH_BUDGET_MS:f64=3.0;
const UI_PENDING_LIMIT:usize=64;
const TITLE:&str="MangoShot Forge • Native Alpha 6";
#[derive(PartialEq,Eq,Clone,Copy)]enum Tool{Brush,Eraser,Hand}
#[derive(Default)]
struct Perf{paint_ms:f64,compose_ms:f64,dabs:u32,tiles:u32,upload_bytes:usize,frame_ms:f64,peak_ms:f64,frames:u32,shown:String,epoch:Option<Instant>}
impl Perf{
 fn begin(&mut self){self.paint_ms=0.;self.compose_ms=0.;self.dabs=0;self.tiles=0;self.upload_bytes=0;}
 fn end(&mut self,start:Instant){let ms=start.elapsed().as_secs_f64()*1000.;self.frame_ms+=ms;self.peak_ms=self.peak_ms.max(ms);self.frames+=1;
 let epoch=*self.epoch.get_or_insert(start);if epoch.elapsed().as_secs_f64()>=0.5||self.shown.is_empty(){self.shown=format!("CPU UI {:.1} ms avg / {:.1} peak · UI raster {:.1} · tiles {:.1} ms ({}, {:.1} KiB)",self.frame_ms/self.frames.max(1) as f64,self.peak_ms,self.paint_ms,self.compose_ms,self.tiles,self.upload_bytes as f64/1024.);self.epoch=Some(Instant::now());self.frame_ms=0.;self.peak_ms=0.;self.frames=0;}}
}
struct Forge{
 doc:Document,worker:Option<RasterWorker>,worker_pending:VecDeque<Command>,worker_preview:bool,worker_dirty:bool,overflow_preview:BTreeMap<Coord,Option<Vec<u8>>>,tex:BTreeMap<Coord,TextureHandle>,pending_damage:BTreeMap<Coord,mangoshot_forge::damage::Damage>,damage_order:VecDeque<Coord>,prefer_oldest:bool,art:TextureHandle,checker:TextureHandle,perf:Perf,home:bool,tool:Tool,color:[u8;3],background:[u8;3],stroke_brush:Option<Brush>,fit_pending:bool,size:f32,hardness:f32,opacity:f32,zoom:f32,pan:Vec2,sampler:Sampler,stroke:bool,panning:bool,status:String,file:Option<PathBuf>,confirm:Option<&'static str>,close_gate:CloseGate,smoke:bool,started:Instant,
}
impl Forge{
 fn new(cc:&eframe::CreationContext<'_>,smoke:bool)->Self{
  let ctx=&cc.egui_ctx;ui::theme(ctx);
  let image=image::load_from_memory(include_bytes!("../../../desktop/prism.webp")).expect("Bundled Prism artwork").to_rgba8();let art=ctx.load_texture("Prism",ColorImage::from_rgba_unmultiplied([image.width() as usize,image.height() as usize],image.as_raw()),TextureOptions::LINEAR);
  let checker=ctx.load_texture("transparency-checker",ColorImage{size:[2,2],pixels:vec![Color32::from_gray(171),Color32::from_gray(192),Color32::from_gray(192),Color32::from_gray(171)]},TextureOptions::NEAREST_REPEAT);
  Self{doc:Document::new(1920,1080).unwrap(),worker:None,worker_pending:VecDeque::new(),worker_preview:false,worker_dirty:false,overflow_preview:BTreeMap::new(),tex:BTreeMap::new(),pending_damage:BTreeMap::new(),damage_order:VecDeque::new(),prefer_oldest:true,art,checker,perf:Perf::default(),home:true,tool:Tool::Brush,color:[245,176,80],background:[255,255,255],stroke_brush:None,fit_pending:true,size:32.,hardness:0.8,opacity:1.,zoom:0.5,pan:Vec2::ZERO,sampler:Sampler::default(),stroke:false,panning:false,status:"Native Rust raster engine ready".into(),file:None,confirm:None,close_gate:CloseGate::default(),smoke,started:Instant::now()}
 }
 fn replace(&mut self,d:Document,path:Option<PathBuf>){self.end();self.doc=d;self.tex.clear();self.pending_damage.clear();self.damage_order.clear();self.prefer_oldest=true;self.file=path;self.pan=Vec2::ZERO;self.zoom=0.5;self.fit_pending=true;self.home=false;}
 fn new_document(&mut self){self.replace(Document::new(1920,1080).unwrap(),None);self.status="New 1920 × 1080 artwork".into();}
 fn action(&mut self,action:&'static str){self.end();if self.doc.modified{self.confirm=Some(action);}else{self.perform(action)}}
 fn perform(&mut self,action:&str){match action{"new"=>self.new_document(),"open"=>self.open(),"home"=>self.home=true,"close"=>{},_=>{}}}
 fn open(&mut self){
  let Some(p)=rfd::FileDialog::new().add_filter("Forge project",&["mforge"]).add_filter("PNG image",&["png"]).pick_file()else{return};
  let result=(||->Result<Document,Box<dyn std::error::Error>>{if p.extension().and_then(|s|s.to_str())==Some("mforge"){return Ok(Document::read(BufReader::new(File::open(&p)?))?);}
   let reader=image::ImageReader::open(&p)?.with_guessed_format()?;let(w,h)=reader.into_dimensions()?;Document::new(w,h)?;let im=image::ImageReader::open(&p)?.with_guessed_format()?.decode()?.to_rgba8();Ok(Document::from_rgba(w,h,im.as_raw())?)})();
  match result{Ok(d)=>{let project=p.extension().and_then(|s|s.to_str())==Some("mforge");self.replace(d,if project{Some(p)}else{None});self.status="Opened artwork".into();},Err(e)=>self.status=format!("Open failed: {e}")}
 }
 fn save(&mut self,as_new:bool)->bool{self.end();let p=if as_new||self.file.is_none(){rfd::FileDialog::new().add_filter("Forge project",&["mforge"]).set_file_name("Untitled.mforge").save_file()}else{self.file.clone()};let Some(p)=p else{return false};let p=if p.extension().is_none(){p.with_extension("mforge")}else{p};let result=(||->Result<(),Box<dyn std::error::Error>>{let mut tmp=tempfile::NamedTempFile::new_in(p.parent().unwrap_or(std::path::Path::new(".")))?;{let mut w=BufWriter::new(tmp.as_file_mut());self.doc.write(&mut w)?;w.flush()?;}tmp.as_file().sync_all()?;tmp.persist(&p)?;Ok(())})();match result{Ok(())=>{self.file=Some(p);self.doc.modified=false;self.status="Project saved".into();true},Err(e)=>{self.status=format!("Save failed: {e}");false}}}
 fn export(&mut self){self.end();let Some(p)=rfd::FileDialog::new().add_filter("PNG image",&["png"]).set_file_name("Artwork.png").save_file()else{return};let p=if p.extension().is_none(){p.with_extension("png")}else{p};let result=(||->Result<(),Box<dyn std::error::Error>>{let mut tmp=tempfile::NamedTempFile::new_in(p.parent().unwrap_or(std::path::Path::new(".")))?;let pixels=self.doc.flatten();use image::ImageEncoder;image::codecs::png::PngEncoder::new(tmp.as_file_mut()).write_image(&pixels,self.doc.width,self.doc.height,image::ExtendedColorType::Rgba8)?;tmp.as_file().sync_all()?;tmp.persist(&p)?;Ok(())})();self.status=match result{Ok(())=>"Transparent PNG exported".into(),Err(e)=>format!("Export failed: {e}")};}
 fn begin_worker(&mut self)->bool{
  if !self.doc.layers[self.doc.active].visible{return false}
  if self.worker.is_some(){self.enqueue_worker(Command::Begin);return true}
  let mut placeholder=Document::new(self.doc.width,self.doc.height).unwrap();
  // Keep lightweight layer metadata available to UI; no pixel buffers are cloned.
  for _ in 1..self.doc.layers.len(){placeholder.add_layer();}
  for (dst,src) in placeholder.layers.iter_mut().zip(self.doc.layers.iter()){
   dst.name=src.name.clone();dst.visible=src.visible;dst.opacity=src.opacity;
  }
  placeholder.active=self.doc.active;placeholder.modified=self.doc.modified;
  self.doc.invalidate_tiles(self.pending_damage.keys().copied());self.pending_damage.clear();self.damage_order.clear();
  let document=std::mem::replace(&mut self.doc,placeholder);
  self.worker=Some(RasterWorker::spawn(document));self.enqueue_worker(Command::Begin);true
 }
 // Bounded FIFO; under extreme overload wait for one credit rather than drop artwork.
 fn enqueue_worker(&mut self,command:Command){
  if self.worker_pending.len()>=UI_PENDING_LIMIT{
   if let Some(worker)=self.worker.as_ref(){
    while let Some(c)=self.worker_pending.pop_front(){
     match worker.try_submit(c){
      Ok(())=>break,
      Err(TrySendError::Full(c))=>{self.worker_pending.push_front(c);if let Ok(reply)=worker.try_reply(){match reply{Reply::Preview{tiles,remaining}=>{self.worker_preview=false;self.worker_dirty|=remaining>0;for p in tiles{self.overflow_preview.insert(p.key,p.rgba);}},Reply::Applied(ok)=>{if !ok{self.status="Raster worker rejected an operation".into();}}}}else{std::thread::yield_now();}},
      Err(TrySendError::Disconnected(_))=>{self.status="Raster worker disconnected".into();return}
     }
    }
   }
  }
  self.worker_pending.push_back(command);self.worker_dirty=true;
 }
 fn pump_worker(&mut self,ctx:&Context){
  let Some(worker)=self.worker.as_ref() else{return};
  for (key,rgba) in std::mem::take(&mut self.overflow_preview){
   if let Some(data)=rgba{let image=ColorImage::from_rgba_unmultiplied([TILE,TILE],&data);if let Some(t)=self.tex.get_mut(&key){t.set(image,TextureOptions::LINEAR)}else{self.tex.insert(key,ctx.load_texture(format!("tile-{}-{}",key.0,key.1),image,TextureOptions::LINEAR));}}else{self.tex.remove(&key);}
  }
  while let Ok(reply)=worker.try_reply(){match reply{
   Reply::Applied(ok)=>{if !ok{self.status="Raster worker rejected an operation".into();}},
   Reply::Preview{tiles,remaining}=>{self.worker_preview=false;self.worker_dirty|=remaining>0;for patch in tiles{
    if let Some(data)=patch.rgba{
     self.perf.upload_bytes+=data.len();self.perf.tiles+=1;
     let image=ColorImage::from_rgba_unmultiplied([TILE,TILE],&data);
     if let Some(t)=self.tex.get_mut(&patch.key){t.set(image,TextureOptions::LINEAR)}
     else{self.tex.insert(patch.key,ctx.load_texture(format!("tile-{}-{}",patch.key.0,patch.key.1),image,TextureOptions::LINEAR));}
    }else{self.tex.remove(&patch.key);}
   }}
  }}
  while let Some(command)=self.worker_pending.pop_front(){match worker.try_submit(command){
   Ok(())=>{},Err(TrySendError::Full(c))=>{self.worker_pending.push_front(c);break},
   Err(TrySendError::Disconnected(_))=>{self.status="Raster worker disconnected".into();break}
  }}
  if self.worker_dirty&&!self.worker_preview&&self.worker_pending.is_empty()&&worker.try_submit(Command::Preview).is_ok(){self.worker_preview=true;self.worker_dirty=false;}
  if self.worker_preview||self.worker_dirty||!self.worker_pending.is_empty()||worker.outstanding()>0{ctx.request_repaint();}
 }
 fn recover_worker(&mut self,cancel:bool){
  if let Some(worker)=self.worker.take(){
   if self.stroke{self.worker_pending.push_back(if cancel{Command::Cancel}else{Command::Finish});}
   // Document mutation, save, export and close are explicit ownership barriers.
   while let Some(mut command)=self.worker_pending.pop_front(){loop{match worker.try_submit(command){
    Ok(())=>break,
    Err(TrySendError::Full(c))=>{command=c;let _=worker.try_reply();std::thread::yield_now();},
    Err(TrySendError::Disconnected(_))=>break,
   }}}
   self.doc=worker.join().expect("Raster worker panicked; refusing to overwrite authoritative artwork");
   self.pending_damage.clear();self.damage_order.clear();self.prefer_oldest=true;
   self.worker_preview=false;self.worker_dirty=false;self.overflow_preview.clear();
  }
 }
 fn finish_gesture(&mut self){
  if self.stroke{self.enqueue_worker(Command::Finish);}
  self.stroke=false;self.stroke_brush=None;self.panning=false;self.sampler.reset();
 }
 fn end(&mut self){self.recover_worker(false);if self.stroke{self.doc.finish();}self.stroke=false;self.stroke_brush=None;self.panning=false;self.sampler.reset();}
 fn brush(&self)->Brush{Brush{rgba:[self.color[0],self.color[1],self.color[2],255],diameter:self.size,hardness:self.hardness,opacity:self.opacity,erase:self.tool==Tool::Eraser}}
 fn line(&mut self,to:Pos2){
  let b=self.stroke_brush.unwrap_or_else(||self.brush());let step=(b.diameter*0.16).max(0.5);
  let mut points=Vec::new();self.sampler.point([to.x,to.y],step,|p|points.push(p));
  for chunk in points.chunks(MAX_BATCH_DABS){
   self.enqueue_worker(Command::Dabs{brush:b,points:chunk.to_vec()});
  }
 }
 fn refresh(&mut self,ctx:&Context,focus:Option<Pos2>){
 let start=Instant::now();
 for (key,damage) in self.doc.take_damage(){
  if let Some(old)=self.pending_damage.get_mut(&key){*old=old.union(damage);}
  else{self.pending_damage.insert(key,damage);self.damage_order.push_back(key);}
 }
 while !self.damage_order.is_empty(){
  if self.perf.tiles>0 && start.elapsed().as_secs_f64()*1000.>=REFRESH_BUDGET_MS{break}
  let index=if !self.prefer_oldest && self.damage_order.len()<=32{
   focus.map(|p|self.damage_order.iter().enumerate().min_by(|(_,a),(_,b)|{
    let distance=|(x,y):Coord|{let dx=(x as f32+0.5)*TILE as f32-p.x;let dy=(y as f32+0.5)*TILE as f32-p.y;dx*dx+dy*dy};
    distance(**a).total_cmp(&distance(**b))
   }).map(|(i,_)|i).unwrap_or(0)).unwrap_or(0)
  }else{0};
  self.prefer_oldest=!self.prefer_oldest;
  let key=self.damage_order.remove(index).unwrap();
  let damage=self.pending_damage.remove(&key).unwrap();self.perf.tiles+=1;
  let full=!self.tex.contains_key(&key)||damage.area()>TILE*TILE/2;
  let r=if full{mangoshot_forge::damage::Damage::FULL}else{damage};
  let data=self.doc.composite_region(key,r);
  if full&&data.is_none(){self.tex.remove(&key);continue}
  // A transparent partial patch must clear the old texture, not delete pixels outside the patch.
  let data=data.unwrap_or_else(||vec![0;r.area()*4]);self.perf.upload_bytes+=data.len();
  let image=ColorImage::from_rgba_unmultiplied([r.width(),r.height()],&data);
  if let Some(t)=self.tex.get_mut(&key){if full{t.set(image,TextureOptions::LINEAR)}else{t.set_partial([r.x0,r.y0],image,TextureOptions::LINEAR)}}else{self.tex.insert(key,ctx.load_texture(format!("tile-{}-{}",key.0,key.1),image,TextureOptions::LINEAR));}
 }if !self.pending_damage.is_empty(){ctx.request_repaint();}self.perf.compose_ms+=start.elapsed().as_secs_f64()*1000.;}
 fn shortcuts(&mut self,ctx:&Context){if self.confirm.is_some()||ctx.wants_keyboard_input(){return}let (cmd,shift,keys)=ctx.input(|i|(i.modifiers.command,i.modifiers.shift,[egui::Key::B,egui::Key::E,egui::Key::H,egui::Key::N,egui::Key::O,egui::Key::S,egui::Key::Z,egui::Key::OpenBracket,egui::Key::CloseBracket,egui::Key::Num0,egui::Key::X,egui::Key::D,egui::Key::Escape].map(|k|i.key_pressed(k))));
 if cmd{if keys[3]{self.action("new")}if keys[4]{self.action("open")}if keys[5]{self.save(shift);}if keys[6]{self.end();if shift{self.doc.redo();}else{self.doc.undo();}}if keys[9]{self.fit_pending=true;self.pan=Vec2::ZERO;}}else{if keys[0]{self.end();self.tool=Tool::Brush;}if keys[1]{self.end();self.tool=Tool::Eraser;}if keys[2]{self.end();self.tool=Tool::Hand;}if keys[7]{self.size=(self.size/1.12).max(1.)}if keys[8]{self.size=(self.size*1.12).min(512.)}if keys[10]{self.end();std::mem::swap(&mut self.color,&mut self.background);}if keys[11]{self.end();self.color=[0,0,0];self.background=[255,255,255];}if keys[12]&&self.stroke{self.recover_worker(true);self.stroke=false;self.end();self.status="Stroke cancelled".into();}}}
 fn canvas(&mut self,ui:&mut egui::Ui){let ctx=ui.ctx().clone();let(rect,response)=ui.allocate_exact_size(ui.available_size(),Sense::drag());let pointer=ctx.input(|i|i.pointer.interact_pos());let hover=response.hovered();if self.fit_pending&&rect.width()>32.&&rect.height()>32.{self.zoom=((rect.width()-28.)/self.doc.width as f32).min((rect.height()-28.)/self.doc.height as f32).clamp(0.01,8.);self.pan=Vec2::ZERO;self.fit_pending=false;}let scale=self.zoom;
 let size=Vec2::new(self.doc.width as f32,self.doc.height as f32)*scale;let mut canvas=Rect::from_center_size(rect.center()+self.pan,size);
 if hover&&!self.stroke&&!self.panning{let scroll=ctx.input(|i|i.smooth_scroll_delta.y);if scroll.abs()>0.01{if let Some(p)=pointer{let z=(scale*(scroll*0.002).exp()).clamp(0.05,8.);let rel=(p-canvas.center())/scale;self.zoom=z;self.pan=p-rect.center()-rel*z;canvas=Rect::from_center_size(rect.center()+self.pan,Vec2::new(self.doc.width as f32,self.doc.height as f32)*z);}}}
 let (space,middle,down,delta,events,focused)=ctx.input(|i|(i.key_down(egui::Key::Space),i.pointer.middle_down(),i.pointer.primary_down(),i.pointer.delta(),i.events.clone(),i.focused));
 // Replay ordered position and button events, not just the final position of the frame.
 // Do not initiate a canvas gesture through an overlapping popup or outside the workspace.
 if self.confirm.is_none()&&focused{
  if middle&&hover&&!self.stroke{self.panning=true;}
  if self.panning{if down||middle{self.pan+=delta;canvas=canvas.translate(delta);}else{self.end();}}
  for event in events{match event{
   egui::Event::PointerButton{pos,button:egui::PointerButton::Primary,pressed:true,..}=>{
    if !hover||!rect.contains(pos)||self.stroke||self.panning{continue}
    if self.tool==Tool::Hand||space{self.panning=true;continue}
    if canvas.contains(pos)&&self.begin_worker(){ctx.memory_mut(|mem|{if let Some(id)=mem.focused(){mem.surrender_focus(id);}});self.stroke=true;self.stroke_brush=Some(self.brush());self.sampler.reset();self.line(Pos2::new((pos.x-canvas.left())/self.zoom,(pos.y-canvas.top())/self.zoom));}
   },
   egui::Event::PointerMoved(pos)=>{if self.stroke{if rect.contains(pos)&&canvas.expand(self.size*self.zoom/2.).contains(pos){self.line(Pos2::new((pos.x-canvas.left())/self.zoom,(pos.y-canvas.top())/self.zoom));}else{self.sampler.reset();}}},
   egui::Event::PointerButton{pos,button:egui::PointerButton::Primary,pressed:false,..}=>{if self.stroke&&rect.contains(pos)&&canvas.expand(self.size*self.zoom/2.).contains(pos){self.line(Pos2::new((pos.x-canvas.left())/self.zoom,(pos.y-canvas.top())/self.zoom));}if !middle{self.finish_gesture();}},
   egui::Event::PointerGone=>{self.finish_gesture();},
   _=>{}
  }}
  if !down&&!middle{self.finish_gesture();}
 }else{self.finish_gesture();}

 let focus=pointer.map(|p|Pos2::new((p.x-canvas.left())/self.zoom,(p.y-canvas.top())/self.zoom));if self.worker.is_some(){self.pump_worker(&ctx);}else{self.refresh(&ctx,focus);}let painter=ui.painter().with_clip_rect(rect);painter.rect_filled(rect,0.,BG);
 let visible=canvas.intersect(rect);if visible.is_positive(){let step=(16.*self.zoom).max(8.);let uv=Rect::from_min_max(Pos2::new((visible.left()-canvas.left())/(2.*step),(visible.top()-canvas.top())/(2.*step)),Pos2::new((visible.right()-canvas.left())/(2.*step),(visible.bottom()-canvas.top())/(2.*step)));painter.image(self.checker.id(),visible,uv,Color32::WHITE);
 let tp=painter.with_clip_rect(visible);for (&(x,y),t) in &self.tex{let p=canvas.min+Vec2::new((x as usize*TILE) as f32,(y as usize*TILE) as f32)*self.zoom;let r=Rect::from_min_size(p,Vec2::splat(TILE as f32*self.zoom));if r.intersects(visible){tp.image(t.id(),r,Rect::from_min_max(Pos2::ZERO,Pos2::new(1.,1.)),Color32::WHITE);}}
 if hover&&self.tool!=Tool::Hand&&!space{if let Some(p)=pointer.filter(|p|visible.contains(*p)){ctx.set_cursor_icon(egui::CursorIcon::None);let r=(self.size*self.zoom/2.).max(2.);painter.circle_stroke(p,r,egui::Stroke::new(3.,Color32::BLACK));painter.circle_stroke(p,r,egui::Stroke::new(1.,Color32::WHITE));}}
 }}
}
impl eframe::App for Forge{
 fn update(&mut self,ctx:&Context,_:&mut eframe::Frame){
 let frame_started=Instant::now();self.perf.begin();
 if self.smoke{
 let elapsed=self.started.elapsed().as_secs_f32();
 if elapsed>2.5{assert!(!self.home&&!self.tex.is_empty(),"Native canvas did not upload a painted tile");ctx.send_viewport_cmd(egui::ViewportCommand::Close);return}
 if elapsed>0.6&&self.home{self.new_document();self.doc.begin();self.doc.dab(128.,128.,&Brush{rgba:[255,170,60,255],diameter:80.,hardness:0.75,opacity:1.,erase:false});self.doc.finish();self.doc.modified=false;}
 ctx.request_repaint_after(std::time::Duration::from_millis(50));
 }
 // Native close guard, including window titlebar close.
 if ctx.input(|i|i.viewport().close_requested())&&!self.smoke{self.end();if !self.close_gate.request(self.doc.modified){ctx.send_viewport_cmd(egui::ViewportCommand::CancelClose);self.confirm=Some("close");}}
 self.shortcuts(ctx);
 egui::TopBottomPanel::top("header").frame(egui::Frame::new().fill(PANEL).inner_margin(12.)).show(ctx,|ui|{ui.horizontal(|ui|{ui.label(RichText::new("MangoShot").size(21.).strong());ui.label(RichText::new("FORGE").color(ACCENT).strong());ui.separator();ui.label("NATIVE  /  ALPHA 06");ui.with_layout(egui::Layout::right_to_left(egui::Align::Center),|ui|{ui.label(RichText::new("Native Rust").color(ACCENT));});});});
 if self.home{egui::CentralPanel::default().frame(egui::Frame::new().fill(BG).inner_margin(28.)).show(ctx,|ui|{let r=ui.available_rect_before_wrap();let img=Rect::from_min_max(Pos2::new(r.center().x,r.top()),r.max);ui.painter().image(self.art.id(),img,Rect::from_min_max(Pos2::new(0.24,0.),Pos2::new(1.,1.)),Color32::WHITE);ui.vertical(|ui|{ui.add_space(24.);ui.label(RichText::new("PRISM / NATIVE EDITION").color(ACCENT).size(13.));ui.add_space(12.);ui.heading(RichText::new("Your next canvas.").size(46.));ui.label("Illustration and image editing");ui.add_space(25.);if ui.add_sized([250.,42.],egui::Button::new("New artwork   Ctrl+N").fill(Color32::from_rgb(105,70,31))).clicked(){self.action("new")}if ui.add_sized([250.,36.],egui::Button::new("Open project / PNG   Ctrl+O")).clicked(){self.action("open")}if ui.button("Continue current artwork").clicked(){self.home=false}ui.add_space(24.);ui.label(RichText::new("Native preview: brush, eraser, layers, PNG and Forge files.").color(Color32::GRAY));});});}
 else{
 egui::TopBottomPanel::top("options").frame(egui::Frame::new().fill(PANEL).inner_margin(8.)).show(ctx,|ui|{ui.horizontal_wrapped(|ui|{if ui.button("Home").clicked(){self.home=true;self.end()}if ui.button("New").clicked(){self.action("new")}if ui.button("Open").clicked(){self.action("open")}if ui.button("Save").clicked(){self.save(false);}if ui.button("PNG").clicked(){self.export()}if ui.button("Close").on_hover_text("Close artwork window").clicked(){ctx.send_viewport_cmd(egui::ViewportCommand::Close);}ui.separator();if ui.button("Undo").clicked(){self.end();self.doc.undo();}if ui.button("Redo").clicked(){self.end();self.doc.redo();}ui.separator();ui.label("Size");ui::number(ui,&mut self.size,1.,512.,1.," px");ui.label("Hardness");let mut hard=self.hardness*100.;ui::number(ui,&mut hard,0.,100.,1.,"%");self.hardness=hard/100.;ui.label("Opacity");let mut opacity=self.opacity*100.;ui::number(ui,&mut opacity,0.,100.,1.,"%");self.opacity=opacity/100.;});});
 egui::SidePanel::left("tools").exact_width(56.).resizable(false).frame(ui::panel()).show(ctx,|ui|{ui.vertical_centered(|ui|{
 ui.label(RichText::new("PAINT").size(9.).color(ui::MUTED));for (tool,icon,label) in [(Tool::Brush,ui::Icon::Brush,"Brush · B"),(Tool::Eraser,ui::Icon::Eraser,"Eraser · E")]{if ui::tool_button(ui,icon,self.tool==tool,label){self.end();self.tool=tool;}}
 ui.add_space(6.);ui.separator();ui.label(RichText::new("VIEW").size(9.).color(ui::MUTED));if ui::tool_button(ui,ui::Icon::Hand,self.tool==Tool::Hand,"Hand · H / Space"){self.end();self.tool=Tool::Hand;}if ui::tool_button(ui,ui::Icon::Fit,false,"Fit canvas · Ctrl+0"){self.fit_pending=true;}
 });});
 egui::SidePanel::right("layers").default_width(268.).width_range(220.0..=420.0).frame(ui::panel()).show(ctx,|ui|{
 ui.heading("Color");ui.add_space(5.);ui.horizontal(|ui|{ui.color_edit_button_srgb(&mut self.color);ui.color_edit_button_srgb(&mut self.background);if ui.button("Swap").on_hover_text("X").clicked(){self.end();std::mem::swap(&mut self.color,&mut self.background);}if ui.button("Reset").on_hover_text("D").clicked(){self.end();self.color=[0,0,0];self.background=[255,255,255];}});
 ui.label(RichText::new(format!("FG #{:02X}{:02X}{:02X}",self.color[0],self.color[1],self.color[2])).monospace().color(ui::MUTED));ui.add_space(14.);ui.separator();ui.horizontal(|ui|{ui.heading("Layers");if ui.button("+").on_hover_text("Add layer (clears stroke history)").clicked(){self.end();self.doc.add_layer();}if ui.button("−").on_hover_text("Delete selected layer (clears stroke history)").clicked(){self.end();self.confirm=Some("delete");}});
 let active=self.doc.active;let mut opacity=self.doc.layers[active].opacity;ui.add(egui::Slider::new(&mut opacity,0..=255).text("Layer opacity"));if opacity!=self.doc.layers[active].opacity{self.end();self.doc.set_opacity(active,opacity)}

 egui::ScrollArea::vertical().show(ui,|ui|{for n in (0..self.doc.layers.len()).rev(){let mut visible=self.doc.layers[n].visible;let name=self.doc.layers[n].name.clone();ui.horizontal(|ui|{if ui.checkbox(&mut visible,"").on_hover_text("Visibility").changed(){self.end();self.doc.set_visible(n,visible);}if ui.selectable_label(self.doc.active==n,name).clicked(){self.end();self.doc.active=n;}});}});ui.separator();ui.label(RichText::new(if self.worker.is_some(){format!("{} / 16 layers • raster active",self.doc.layers.len())}else{format!("{} / 16 layers • {} allocated tiles",self.doc.layers.len(),self.doc.tile_count())}).small().color(Color32::GRAY));});
 egui::TopBottomPanel::bottom("status").show(ctx,|ui|{ui.horizontal(|ui|{ui.label(format!("{} × {}",self.doc.width,self.doc.height));ui.separator();ui.label(format!("{:.0}%",self.zoom*100.));if ui.button("Center").clicked(){self.pan=Vec2::ZERO;}if ui.button("Fit").on_hover_text("Ctrl+0").clicked(){self.fit_pending=true;}if ui.button("100%").clicked(){self.zoom=1.;self.pan=Vec2::ZERO;}ui.separator();ui.label(&self.status);ui.with_layout(egui::Layout::right_to_left(egui::Align::Center),|ui|{ui.label(RichText::new(&self.perf.shown).small().color(Color32::GRAY)).on_hover_text("CPU timings only; not GPU frame time or input-to-photon latency");});});});egui::CentralPanel::default().frame(egui::Frame::new().fill(BG)).show(ctx,|ui|self.canvas(ui));}
 if let Some(action)=self.confirm{egui::Modal::new(egui::Id::new("forge-confirm")).show(ctx,|ui|{ui.heading(if action=="delete"{"Delete selected layer?"}else{"Unsaved artwork"});ui.label(if action=="delete"{"Delete the selected layer? Stroke history will be cleared."}else{"Save your current artwork before continuing?"});ui.horizontal(|ui|{if action!="delete"&&ui.button("Save").clicked(){if self.save(false){self.confirm=None;if action=="close"{self.close_gate.resolve(true);ctx.send_viewport_cmd(egui::ViewportCommand::Close)}else{self.perform(action)}}}if ui.button(if action=="delete"{"Delete"}else{"Discard"}).clicked(){self.confirm=None;if action=="delete"{self.doc.delete_layer();}else if action=="close"{self.close_gate.resolve(true);ctx.send_viewport_cmd(egui::ViewportCommand::Close)}else{self.perform(action);}}if ui.button("Cancel").clicked()||ctx.input(|i|i.key_pressed(egui::Key::Escape)){self.close_gate.resolve(false);self.confirm=None;}});});}
 self.perf.end(frame_started);
 }
}
fn main()->eframe::Result{
 let smoke=std::env::args().any(|a|a=="--smoke-gui");
 let gl=std::env::args().any(|a|a=="--gl");let renderer=if gl{eframe::Renderer::Glow}else{eframe::Renderer::Wgpu};
 let present=presentation::settings();
 let mut native=eframe::NativeOptions{renderer,vsync:!present.no_vsync,viewport:egui::ViewportBuilder::default().with_inner_size([1440.,900.]).with_min_inner_size([900.,600.]),..Default::default()};
 native.wgpu_options.present_mode=present.mode;
 native.wgpu_options.desired_maximum_frame_latency=Some(present.latency);
 let result=eframe::run_native(TITLE,native,Box::new(move|cc|Ok(Box::new(Forge::new(cc,smoke)))));
 let log=std::env::var_os("MANGO_FORGE_DIAGNOSTICS").map(PathBuf::from).or_else(||std::env::var_os("LOCALAPPDATA").map(|p|PathBuf::from(p).join("MangoShot Forge").join("startup.log")));
 if let Some(p)=log{if let Some(dir)=p.parent(){let _=std::fs::create_dir_all(dir);}let _=std::fs::write(p,format!("Forge Alpha 6 / renderer {:?} / {:?} / {:?}\n",renderer,present,result));}result
}
