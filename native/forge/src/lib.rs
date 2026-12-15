#![forbid(unsafe_code)]
//! Native sparse RGBA tile compositor. No windowing, IPC, JS or GPU dependency.
pub mod input;
pub mod damage;
pub mod worker;
use std::collections::{BTreeMap,BTreeSet,VecDeque};
use std::io::{self,Read,Write};
pub const TILE:usize=128;
pub const TILE_BYTES:usize=TILE*TILE*4;
pub const MAX_PIXELS:usize=16_000_000;
pub const MAX_LAYERS:usize=16;
const MAX_TILES:usize=3072; // 192 MiB of document pixels, independent of undo.
const COVERAGE_POOL_LIMIT:usize=64; // 1 MiB reusable coverage masks.
const MAX_HISTORY:usize=1536; // 96 MiB of historical tile data.
type Tile=Box<[u8]>;
pub type Coord=(u32,u32);
type Tiles=BTreeMap<Coord,Tile>;
type Delta=BTreeMap<Coord,Option<Tile>>;
#[derive(Clone)]
pub struct Layer { pub name:String, pub visible:bool, pub opacity:u8, tiles:Tiles }
impl Layer { fn new(name:String)->Self{Self{name,visible:true,opacity:255,tiles:Tiles::new()}} }
#[derive(Clone,Copy)]
pub struct Brush {pub rgba:[u8;4],pub diameter:f32,pub hardness:f32,pub opacity:f32,pub erase:bool}
struct Edit{layer:usize,tiles:Delta}
pub struct Document {
 pub width:u32,pub height:u32,pub layers:Vec<Layer>,pub active:usize,
 dirty:BTreeMap<Coord,damage::Damage>,stroke:Option<Edit>,coverage:BTreeMap<Coord,Box<[u8]>>,coverage_pool:Vec<Box<[u8]>>,undo:VecDeque<Edit>,redo:Vec<Edit>,
 pub modified:bool,
}
fn invalid(msg:&str)->io::Error{io::Error::new(io::ErrorKind::InvalidData,msg)}
fn dimensions(w:u32,h:u32)->bool {w>0&&h>0&&w<=8192&&h<=8192&&(w as usize).checked_mul(h as usize).is_some_and(|n|n<=MAX_PIXELS)}
fn div255(x:u32)->u32{(x+127)/255}
// Straight-alpha Porter-Duff source-over; divide once after premultiplied accumulation.
pub fn over(dst:[u8;4],src:[u8;4])->[u8;4]{
 let sa=src[3] as u32;let da=dst[3] as u32;
 if sa==0{return dst}if sa==255||da==0{return src}
 let a=sa*255+da*(255-sa);if a==0{return [0;4]}
 let mut out=[0u8;4];for k in 0..3{let n=src[k] as u32*sa*255+dst[k] as u32*da*(255-sa);out[k]=((n+a/2)/a) as u8;}out[3]=div255(a) as u8;out
}
impl Document{
 pub fn new(width:u32,height:u32)->io::Result<Self>{
  if !dimensions(width,height){return Err(invalid("Document dimensions exceed native preview limits"))}
  let mut s=Self{width,height,layers:vec![Layer::new("Artwork 1".into())],active:0,dirty:BTreeMap::new(),stroke:None,coverage:BTreeMap::new(),coverage_pool:Vec::new(),undo:VecDeque::new(),redo:vec![],modified:false};s.invalidate_all();Ok(s)
 }
 pub fn tile_count(&self)->usize{self.layers.iter().map(|l|l.tiles.len()).sum()}
 pub fn tile_grid(&self)->(u32,u32){(self.width.div_ceil(TILE as u32),self.height.div_ceil(TILE as u32))}
 pub fn invalidate_all(&mut self){for layer in &self.layers{self.dirty.extend(layer.tiles.keys().map(|&k|(k,damage::Damage::FULL)));}}
 pub fn invalidate_tiles(&mut self,keys:impl IntoIterator<Item=Coord>){self.dirty.extend(keys.into_iter().map(|key|(key,damage::Damage::FULL)));}
 pub fn take_damage(&mut self)->BTreeMap<Coord,damage::Damage>{std::mem::take(&mut self.dirty)}
 pub fn take_dirty(&mut self)->BTreeSet<Coord>{self.take_damage().into_keys().collect()}
 fn recycle_coverage(&mut self){
  for (_,mut mask) in std::mem::take(&mut self.coverage){
   if self.coverage_pool.len()<COVERAGE_POOL_LIMIT{mask.fill(0);self.coverage_pool.push(mask);}
  }
 }
 pub fn begin(&mut self)->bool{if self.stroke.is_some()||!self.layers[self.active].visible{return false}self.recycle_coverage();self.stroke=Some(Edit{layer:self.active,tiles:Delta::new()});true}
 pub fn dab(&mut self,x:f32,y:f32,b:&Brush)->bool{
  if !x.is_finite()||!y.is_finite()||!b.diameter.is_finite()||!b.hardness.is_finite()||!b.opacity.is_finite(){return false}
  let Some(edit)=self.stroke.as_ref() else{return false};let layer=edit.layer;
  let r=b.diameter.clamp(1.,512.)*0.5;let hard=b.hardness.clamp(0.,1.);let opacity=b.opacity.clamp(0.,1.);let feather=(r*(1.-hard)).max(1.);let outer=r+0.5;let inner=(outer-feather).max(0.);let inner2=inner*inner;let outer2=outer*outer;let max_alpha=(opacity*b.rgba[3] as f32).round() as u8;
  let x0=(x-r-1.).floor().max(0.) as i32;let x1=(x+r+1.).ceil().min(self.width as f32) as i32;
  let y0=(y-r-1.).floor().max(0.) as i32;let y1=(y+r+1.).ceil().min(self.height as f32) as i32;
  if x0>=x1||y0>=y1||max_alpha==0{return true}
  // Allocate and journal by tile, never per-pixel. Bound memory before editing.
  // A 512px dab touches at most 6x6 tiles including antialias margins.
  let mut storage=[(0,0);36];let mut count=0;for ty in y0 as usize/TILE..=(y1 as usize-1)/TILE{for tx in x0 as usize/TILE..=(x1 as usize-1)/TILE{storage[count]=(tx as u32,ty as u32);count+=1;}}let keys=&storage[..count];
  let new=keys.iter().filter(|k|!b.erase&&!self.layers[layer].tiles.contains_key(k)).count();
  let journal=keys.iter().filter(|k|(!b.erase||self.layers[layer].tiles.contains_key(k))&&!edit.tiles.contains_key(k)).count();
  if self.tile_count()+new>MAX_TILES||edit.tiles.len()+journal>MAX_HISTORY{return false}
  for &key in keys{
   if b.erase&&!self.layers[layer].tiles.contains_key(&key){continue}
   let tiles=&mut self.layers[layer].tiles;let journal=&mut self.stroke.as_mut().unwrap().tiles;
   let original=journal.entry(key).or_insert_with(||tiles.get(&key).cloned());
   let pool=&mut self.coverage_pool;
   let coverage_mask=self.coverage.entry(key).or_insert_with(||pool.pop().unwrap_or_else(||vec![0;TILE*TILE].into_boxed_slice()));
   let tile=tiles.entry(key).or_insert_with(||vec![0;TILE_BYTES].into_boxed_slice());
   let ox=key.0 as i32*TILE as i32;let oy=key.1 as i32*TILE as i32;let mut changed:Option<damage::Damage>=None;
   // Restrict each scanline to the circular footprint, conservatively rounded.
   // The original squared-distance test remains authoritative at the edge.
   for py in y0.max(oy)..y1.min(oy+TILE as i32){
    let dy=py as f32+0.5-y;
    let span2=outer2-dy*dy;
    if span2<=0.{continue}
    let span=span2.sqrt();
    let left=(x-span-0.5).floor() as i32;
    let right=(x+span-0.5).ceil() as i32;
    let start=x0.max(ox).max(left);
    let end=x1.min(ox+TILE as i32).min(right.saturating_add(1));
    for px in start..end{
    let i=((py-oy) as usize*TILE+(px-ox) as usize)*4;
    if coverage_mask[i/4]>=max_alpha{continue}
    let dx=px as f32+0.5-x;let dist2=dx*dx+dy*dy;
    if dist2>=outer2{continue}
    let a=if dist2<=inner2&&outer>=feather{max_alpha}else{let coverage=((outer-dist2.sqrt())/feather).clamp(0.,1.);(coverage*opacity*b.rgba[3] as f32).round() as u8};if a==0{continue}
    // Maximum coverage of a single gesture, against its original tile. A 25% stroke remains 25% at overlapping dabs; a separate stroke can build opacity.
    if a<=coverage_mask[i/4]{continue}coverage_mask[i/4]=a;
    let d:[u8;4]=original.as_ref().map(|t|t[i..i+4].try_into().unwrap()).unwrap_or([0;4]);
    let v=if b.erase{let a=div255(d[3] as u32*(255-a as u32)) as u8;if a==0{[0;4]}else{[d[0],d[1],d[2],a]}}else{over(d,[b.rgba[0],b.rgba[1],b.rgba[2],a])};
    if tile[i..i+4]!=v{tile[i..i+4].copy_from_slice(&v);let pixel=damage::Damage::pixel((px-ox) as usize,(py-oy) as usize);changed=Some(changed.map_or(pixel,|r|r.union(pixel)));}
   }}if let Some(r)=changed{self.dirty.entry(key).and_modify(|old|*old=old.union(r)).or_insert(r);}
  }true
 }
 fn prune_empty(&mut self,layer:usize,keys:impl Iterator<Item=Coord>){for k in keys{if self.layers[layer].tiles.get(&k).is_some_and(|t|t.chunks_exact(4).all(|p|p[3]==0)){self.layers[layer].tiles.remove(&k);}}}
 pub fn finish(&mut self){let Some(mut e)=self.stroke.take()else{return};self.recycle_coverage();if e.tiles.is_empty(){return}
  self.prune_empty(e.layer,e.tiles.keys().copied());e.tiles.retain(|k,old|self.layers[e.layer].tiles.get(k)!=old.as_ref());if e.tiles.is_empty(){return}self.redo.clear();self.undo.push_back(e);
  while self.undo.iter().map(|e|e.tiles.len()).sum::<usize>()>MAX_HISTORY||self.undo.len()>64{self.undo.pop_front();}
  self.modified=true;
 }
 pub fn cancel_stroke(&mut self)->bool{let Some(e)=self.stroke.take()else{return false};self.recycle_coverage();for (key,old) in e.tiles{self.layers[e.layer].tiles.remove(&key);if let Some(v)=old{self.layers[e.layer].tiles.insert(key,v);}self.dirty.insert(key,damage::Damage::FULL);}true}
 fn swap(&mut self,mut e:Edit)->Edit{for (key,old) in &mut e.tiles{let cur=self.layers[e.layer].tiles.remove(key);if let Some(v)=old.take(){self.layers[e.layer].tiles.insert(*key,v);}*old=cur;self.dirty.insert(*key,damage::Damage::FULL);}self.modified=true;e}
 pub fn undo(&mut self)->bool{self.finish();if let Some(e)=self.undo.pop_back(){let e=self.swap(e);self.redo.push(e);true}else{false}}
 pub fn redo(&mut self)->bool{self.finish();if let Some(e)=self.redo.pop(){let e=self.swap(e);self.undo.push_back(e);true}else{false}}
 pub fn history(&self)->(usize,usize){(self.undo.len(),self.redo.len())}
 pub fn add_layer(&mut self)->bool{self.finish();if self.layers.len()>=MAX_LAYERS{return false}self.layers.push(Layer::new(format!("Artwork {}",self.layers.len()+1)));self.active=self.layers.len()-1;self.undo.clear();self.redo.clear();self.modified=true;true}
 pub fn delete_layer(&mut self)->bool{self.finish();if self.layers.len()<=1{return false}let removed=self.layers.remove(self.active);self.dirty.extend(removed.tiles.keys().map(|&k|(k,damage::Damage::FULL)));self.active=self.active.min(self.layers.len()-1);self.undo.clear();self.redo.clear();self.modified=true;self.invalidate_all();true}
 pub fn set_visible(&mut self,index:usize,on:bool){self.finish();if self.layers[index].visible!=on{self.layers[index].visible=on;self.modified=true;self.dirty.extend(self.layers[index].tiles.keys().map(|&k|(k,damage::Damage::FULL)));}}
 pub fn set_opacity(&mut self,index:usize,value:u8){self.finish();if self.layers[index].opacity!=value{self.layers[index].opacity=value;self.modified=true;self.dirty.extend(self.layers[index].tiles.keys().map(|&k|(k,damage::Damage::FULL)));}}
 /// Composite only the requested region, using the same alpha math as full export.
 pub fn composite_region(&self,key:Coord,r:damage::Damage)->Option<Vec<u8>>{
  if !r.valid(){return None}
  let mut layers=self.layers.iter().filter(|l|l.visible&&l.opacity!=0).filter_map(|l|l.tiles.get(&key).map(|t|(l.opacity,t)));
  let (first_opacity,first)=layers.next()?;let width=r.width();let mut out=vec![0;r.area()*4];
  // An opaque layer's first pass is a contiguous row copy, not a blend loop.
  if first_opacity==255{
   for y in r.y0..r.y1{let src=(y*TILE+r.x0)*4;let dst=(y-r.y0)*width*4;out[dst..dst+width*4].copy_from_slice(&first[src..src+width*4]);}
   // Canonicalize hidden RGB, preserving legacy compositor semantics.
   for p in out.chunks_exact_mut(4){if p[3]==0{p.fill(0);}}
  }else{for y in r.y0..r.y1{for x in r.x0..r.x1{let src=(y*TILE+x)*4;let dst=((y-r.y0)*width+x-r.x0)*4;let a=div255(first[src+3] as u32*first_opacity as u32) as u8;if a!=0{out[dst..dst+3].copy_from_slice(&first[src..src+3]);out[dst+3]=a;}}}}
  for(opacity,tile) in layers{for y in r.y0..r.y1{let src=(y*TILE+r.x0)*4;let dst=(y-r.y0)*width*4;for(d,s)in out[dst..dst+width*4].chunks_exact_mut(4).zip(tile[src..src+width*4].chunks_exact(4)){if s[3]==0{continue}let a=div255(s[3] as u32*opacity as u32) as u8;let p=over(d.try_into().unwrap(),[s[0],s[1],s[2],a]);d.copy_from_slice(&p);}}}
  if out.chunks_exact(4).any(|p|p[3]!=0){Some(out)}else{None}
 }
 pub fn composite_tile_if_present(&self,key:Coord)->Option<Vec<u8>>{self.composite_region(key,damage::Damage::FULL)}
 pub fn composite_tile(&self,key:Coord)->Vec<u8>{self.composite_tile_if_present(key).unwrap_or_else(||vec![0;TILE_BYTES])}
 pub fn flatten(&self)->Vec<u8>{let mut out=vec![0;self.width as usize*self.height as usize*4];let(w,h)=self.tile_grid();for y in 0..h{for x in 0..w{let Some(tile)=self.composite_tile_if_present((x,y))else{continue};let ox=x as usize*TILE;let oy=y as usize*TILE;let cols=TILE.min(self.width as usize-ox);let rows=TILE.min(self.height as usize-oy);for r in 0..rows{let start=((oy+r)*self.width as usize+ox)*4;out[start..start+cols*4].copy_from_slice(&tile[r*TILE*4..r*TILE*4+cols*4]);}}}out}
 pub fn from_rgba(w:u32,h:u32,p:&[u8])->io::Result<Self>{let mut d=Self::new(w,h)?;if p.len()!=w as usize*h as usize*4{return Err(invalid("Invalid RGBA buffer"))}let(tx,ty)=d.tile_grid();for y in 0..ty{for x in 0..tx{let mut tile=vec![0;TILE_BYTES].into_boxed_slice();let ox=x as usize*TILE;let oy=y as usize*TILE;let cols=TILE.min(w as usize-ox);let rows=TILE.min(h as usize-oy);for r in 0..rows{let i=((oy+r)*w as usize+ox)*4;tile[r*TILE*4..r*TILE*4+cols*4].copy_from_slice(&p[i..i+cols*4]);}if tile.chunks_exact(4).any(|p|p[3]!=0){d.layers[0].tiles.insert((x,y),tile);}}}d.invalidate_all();d.modified=true;Ok(d)}
 // Versioned, bounded binary format. No path references or executable content.
 pub fn write(&self,mut w:impl Write)->io::Result<()>{w.write_all(b"MNGFORG1")?;put(&mut w,self.width)?;put(&mut w,self.height)?;put(&mut w,self.layers.len() as u32)?;put(&mut w,self.active as u32)?;for l in &self.layers{let name=l.name.as_bytes();if name.len()>256{return Err(invalid("Layer name too long"))}put(&mut w,name.len() as u32)?;w.write_all(name)?;w.write_all(&[l.visible as u8,l.opacity])?;put(&mut w,l.tiles.len() as u32)?;for (&(x,y),t) in &l.tiles{put(&mut w,x)?;put(&mut w,y)?;w.write_all(t)?;}}Ok(())}
 pub fn read(mut r:impl Read)->io::Result<Self>{let mut magic=[0;8];r.read_exact(&mut magic)?;if &magic!=b"MNGFORG1"{return Err(invalid("Not a Forge project (legacy MangoShot projects are not yet supported)"))}let(w,h,n,active)=(get(&mut r)?,get(&mut r)?,get(&mut r)? as usize,get(&mut r)? as usize);
  let mut d=Self::new(w,h)?;if n==0||n>MAX_LAYERS||active>=n{return Err(invalid("Invalid layer count"))}d.layers.clear();let grid=d.tile_grid();let mut total=0;
  for _ in 0..n{let len=get(&mut r)? as usize;if len>256{return Err(invalid("Layer name exceeds limit"))}let mut name=vec![0;len];r.read_exact(&mut name)?;let name=String::from_utf8(name).map_err(|_|invalid("Invalid name"))?;let mut settings=[0;2];r.read_exact(&mut settings)?;if settings[0]>1{return Err(invalid("Invalid visibility"))}let count=get(&mut r)? as usize;total+=count;if total>MAX_TILES||count>grid.0 as usize*grid.1 as usize{return Err(invalid("Tile budget exceeded"))}let mut l=Layer::new(name);l.visible=settings[0]!=0;l.opacity=settings[1];for _ in 0..count{let k=(get(&mut r)?,get(&mut r)?);if k.0>=grid.0||k.1>=grid.1||l.tiles.contains_key(&k){return Err(invalid("Invalid or duplicate tile"))}let mut t=vec![0;TILE_BYTES].into_boxed_slice();r.read_exact(&mut t)?;l.tiles.insert(k,t);}d.layers.push(l);}
  let mut extra=[0];if r.read(&mut extra)?!=0{return Err(invalid("Unexpected trailing data"))}d.active=active;d.invalidate_all();Ok(d)
 }
}
fn put(w:&mut impl Write,v:u32)->io::Result<()>{w.write_all(&v.to_le_bytes())}
fn get(r:&mut impl Read)->io::Result<u32>{let mut x=[0;4];r.read_exact(&mut x)?;Ok(u32::from_le_bytes(x))}
#[cfg(test)]mod tests{
 use super::*;
 fn brush(erase:bool)->Brush{Brush{rgba:[255,0,0,255],diameter:12.,hardness:1.,opacity:1.,erase}}
 #[test]fn alpha_math(){assert_eq!(over([0;4],[255,0,0,128]),[255,0,0,128]);assert_eq!(over([0,0,255,255],[255,0,0,128]),[128,0,127,255]);assert_eq!(over([50,60,70,123],[0,0,0,0]),[50,60,70,123]);}
 #[test]fn tile_seams_undo_redo(){let mut d=Document::new(260,260).unwrap();d.take_dirty();assert!(d.begin());assert!(d.dab(128.,128.,&brush(false)));d.finish();assert_eq!(d.tile_count(),4);assert_eq!(d.take_dirty().len(),4);let bytes=d.flatten();assert_eq!(&bytes[(128*260+128)*4..(128*260+128)*4+4],&[255,0,0,255]);assert!(d.undo());assert_eq!(d.tile_count(),0);assert!(d.redo());assert_eq!(bytes,d.flatten());}
 #[test]fn layers_erase_project_roundtrip(){let mut d=Document::new(257,129).unwrap();d.begin();d.dab(20.,20.,&brush(false));d.finish();d.add_layer();d.begin();let mut blue=brush(false);blue.rgba=[0,0,255,255];d.dab(20.,20.,&blue);d.finish();d.set_opacity(1,128);let mut buf=vec![];d.write(&mut buf).unwrap();let mut copy=Document::read(&buf[..]).unwrap();assert_eq!(copy.flatten(),d.flatten());copy.set_visible(1,false);assert_eq!(&copy.flatten()[(20*257+20)*4..(20*257+20)*4+4],&[255,0,0,255]);d.begin();d.dab(20.,20.,&brush(true));d.finish();assert_eq!(&d.flatten()[(20*257+20)*4..(20*257+20)*4+4],&[255,0,0,255]);buf.push(1);assert!(Document::read(&buf[..]).is_err());}
 #[test]fn stroke_opacity_invariant(){let mut d=Document::new(32,32).unwrap();let mut b=brush(false);b.opacity=0.25;d.begin();for _ in 0..20{assert!(d.dab(16.5,16.5,&b));}d.finish();let i=(16*32+16)*4;assert_eq!(&d.flatten()[i..i+4],&[255,0,0,64]);d.begin();d.dab(16.5,16.5,&b);d.finish();assert_eq!(&d.flatten()[i..i+4],&[255,0,0,112]);assert!(d.undo());assert_eq!(d.flatten()[i+3],64);assert!(d.redo());assert_eq!(d.flatten()[i+3],112);}
 #[test]fn erase_and_cancel_invariants(){let mut d=Document::new(256,256).unwrap();let b=brush(false);d.begin();d.dab(127.5,127.5,&b);d.finish();let original=d.flatten();let mut eraser=brush(true);eraser.opacity=0.5;d.begin();for _ in 0..10{d.dab(127.5,127.5,&eraser);}let i=(127*256+127)*4;assert_eq!(d.flatten()[i+3],127);assert!(d.cancel_stroke());assert_eq!(d.flatten(),original);assert_eq!(d.history(),(1,0));let mut dot=b;dot.diameter=1.;d.begin();d.dab(127.5,127.5,&dot);d.finish();assert_eq!(d.history(),(1,0));}
 #[test]fn bounds(){assert!(Document::new(u32::MAX,4).is_err());assert!(Document::new(8192,8192).is_err());assert!(Document::read(&b"MNGFORG1"[..]).is_err());let mut d=Document::new(10,10).unwrap();d.begin();assert!(!d.dab(f32::NAN,0.,&brush(false)));assert_eq!(d.tile_count(),0);}
}

// Explicit close lifecycle; a failed/cancelled save cannot arm permission to exit.
#[derive(Debug,Default,PartialEq,Eq)]
pub struct CloseGate{approved:bool,pending:bool}
impl CloseGate{
 pub fn request(&mut self,dirty:bool)->bool{if self.approved||!dirty{self.pending=false;true}else{self.pending=true;false}}
 pub fn resolve(&mut self,allow:bool){if self.pending{self.approved=allow;self.pending=false;}}
 pub fn pending(&self)->bool{self.pending}
}
#[cfg(test)] mod close_tests{
 use super::*;
 #[test]fn close_gate(){let mut g=CloseGate::default();assert!(g.request(false));assert!(!g.request(true));assert!(g.pending());g.resolve(false);assert!(!g.pending());assert!(!g.request(true));g.resolve(true);assert!(g.request(true));assert!(!g.pending());}
 #[test]fn cancelled_save_cannot_exit(){let mut g=CloseGate::default();g.resolve(true);assert!(!g.request(true));assert!(!g.request(true));g.resolve(false);assert!(!g.request(true));}
}

#[cfg(test)]mod perf_regressions{
 use super::*;
 #[test]fn empty_and_sparse_dirty(){let mut d=Document::new(8192,1024).unwrap();assert!(d.take_dirty().is_empty());assert!(d.composite_tile_if_present((0,0)).is_none());let b=Brush{rgba:[255,12,0,255],diameter:8.,hardness:1.,opacity:1.,erase:false};d.begin();d.dab(32.5,32.5,&b);assert_eq!(d.take_dirty(),BTreeSet::from([(0,0)]));d.dab(32.5,32.5,&b);assert!(d.take_dirty().is_empty());d.finish();d.set_visible(0,false);assert_eq!(d.take_dirty(),BTreeSet::from([(0,0)]));assert!(d.composite_tile_if_present((0,0)).is_none());d.set_visible(0,true);d.add_layer();d.begin();d.dab(288.5,32.5,&b);d.finish();d.take_dirty();d.delete_layer();assert!(d.take_dirty().contains(&(2,0)));assert!(d.composite_tile_if_present((2,0)).is_none());}
 #[test]fn brush_reference_pixel_equivalence(){for diameter in [1.,3.,32.,128.,512.]{for hardness in [0.,0.5,1.]{let mut d=Document::new(260,260).unwrap();let b=Brush{rgba:[22,65,211,201],diameter,hardness,opacity:0.67,erase:false};let(x,y)=(127.3f32,128.6f32);d.begin();assert!(d.dab(x,y,&b));d.finish();let got=d.flatten();let r=diameter*0.5;let feather=(r*(1.-hardness)).max(1.);for py in 0..260{for px in 0..260{let dx=px as f32+0.5-x;let dy=py as f32+0.5-y;let a=(((r+0.5-(dx*dx+dy*dy).sqrt())/feather).clamp(0.,1.)*b.opacity*b.rgba[3] as f32).round() as u8;let off=(py*260+px)*4;assert_eq!(&got[off..off+4],&if a==0{[0;4]}else{[22,65,211,a]});}}}}}
 #[test]fn import_invalidates_populated_tiles(){let mut pixels=vec![0;260*129*4];pixels[4*128..4*128+4].copy_from_slice(&[1,2,3,255]);let mut d=Document::from_rgba(260,129,&pixels).unwrap();assert_eq!(d.take_dirty(),BTreeSet::from([(1,0)]));let mut data=vec![];d.write(&mut data).unwrap();let mut restored=Document::read(&data[..]).unwrap();assert_eq!(restored.take_dirty(),BTreeSet::from([(1,0)]));}
}

#[cfg(test)]mod damage_tests{
 use super::*;use crate::damage::Damage;
 fn b(erase:bool)->Brush{Brush{rgba:[42,70,201,255],diameter:8.,hardness:0.8,opacity:0.5,erase}}
 #[test]fn partial_regions_match_full_composition(){let mut d=Document::new(256,256).unwrap();d.begin();d.dab(32.5,31.5,&b(false));d.finish();let r=d.take_damage()[&(0,0)];assert!(r.area()<128);let a=d.composite_region((0,0),r).unwrap();let full=d.composite_tile((0,0));for y in r.y0..r.y1{let off=(y*TILE+r.x0)*4;let dst=(y-r.y0)*r.width()*4;assert_eq!(&full[off..off+r.width()*4],&a[dst..dst+r.width()*4]);}d.add_layer();d.begin();d.dab(32.5,31.5,&b(false));d.finish();d.set_opacity(1,128);assert_eq!(d.take_damage()[&(0,0)],Damage::FULL);}
 #[test]fn damage_union_and_undo_are_conservative(){let mut d=Document::new(256,256).unwrap();d.begin();d.dab(16.5,16.5,&b(false));d.dab(32.5,32.5,&b(false));d.finish();let r=d.take_damage()[&(0,0)];assert!(r.x0<=16&&r.y0<=16&&r.x1>32&&r.y1>32);assert!(d.undo());assert_eq!(d.take_damage()[&(0,0)],Damage::FULL);assert!(d.composite_region((0,0),r).is_none());assert!(d.redo());assert_eq!(d.take_damage()[&(0,0)],Damage::FULL);}
 #[test]fn partial_erase_preserves_untouched_pixels(){let mut d=Document::new(128,128).unwrap();d.begin();d.dab(16.5,16.5,&b(false));d.dab(96.5,96.5,&b(false));d.finish();let mut cache=d.composite_tile((0,0));d.take_damage();let mut e=b(true);e.opacity=1.;e.diameter=16.;e.hardness=1.;d.begin();d.dab(16.5,16.5,&e);d.finish();let r=d.take_damage()[&(0,0)];let patch=d.composite_region((0,0),r).unwrap_or_else(||vec![0;r.area()*4]);for y in r.y0..r.y1{let off=(y*TILE+r.x0)*4;let src=(y-r.y0)*r.width()*4;cache[off..off+r.width()*4].copy_from_slice(&patch[src..src+r.width()*4]);}assert_eq!(cache,d.composite_tile((0,0)));}
}

#[cfg(test)] mod scanline_tests {
 use super::*;
 #[test] fn clipped_fractional_dabs_match_reference() {
  for (x,y) in [(-3.25,7.75),(0.1,0.2),(127.99,128.01),(258.7,129.8),(128.5,0.5)] {
   for diameter in [1.,2.,17.,128.,512.] {
    let mut d=Document::new(259,130).unwrap();
    let b=Brush{rgba:[20,40,80,255],diameter,hardness:0.37,opacity:0.83,erase:false};
    assert!(d.begin()); assert!(d.dab(x,y,&b)); d.finish();
    let got=d.flatten(); let r=diameter*0.5; let feather=(r*(1.-b.hardness)).max(1.);
    for py in 0..130 {for px in 0..259 {
     let dx=px as f32+0.5-x;let dy=py as f32+0.5-y;
     let a=(((r+0.5-(dx*dx+dy*dy).sqrt())/feather).clamp(0.,1.)*b.opacity*255.).round() as u8;
     let i=(py*259+px)*4;
     assert_eq!(&got[i..i+4],&if a==0{[0;4]}else{[20,40,80,a]});
    }}
   }
  }
 }
}

#[cfg(test)] mod coverage_pool_tests{
 use super::*;
 #[test] fn masks_are_reused_and_reset_after_finish_and_cancel(){
  let mut d=Document::new(128,128).unwrap();
  let b=Brush{rgba:[100,50,25,255],diameter:20.,hardness:1.,opacity:0.5,erase:false};
  d.begin();assert!(d.dab(32.5,32.5,&b));d.finish();
  assert_eq!(d.coverage_pool.len(),1);
  let ptr=d.coverage_pool[0].as_ptr();
  d.begin();assert!(d.dab(32.5,32.5,&b));
  assert_eq!(d.coverage[&(0,0)].as_ptr(),ptr);
  assert_eq!(d.flatten()[(32*128+32)*4+3],192);
  assert!(d.cancel_stroke());
  assert_eq!(d.flatten()[(32*128+32)*4+3],128);
  assert!(d.coverage_pool[0].iter().all(|v|*v==0));
 }
 #[test] fn pool_is_bounded(){
  let mut d=Document::new(2048,2048).unwrap();
  let b=Brush{rgba:[1,2,3,255],diameter:1.,hardness:1.,opacity:1.,erase:false};
  d.begin();for y in 0..9{for x in 0..9{assert!(d.dab((x*TILE+64) as f32,(y*TILE+64) as f32,&b));}}d.finish();
  assert_eq!(d.coverage_pool.len(),COVERAGE_POOL_LIMIT);
 }
}
