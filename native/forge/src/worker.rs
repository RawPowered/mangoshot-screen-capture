//! Ordered raster worker foundation. The worker owns the document; callers never share mutable pixels.
use crate::{Brush,Document,Coord,damage::Damage};
use std::cell::Cell;
use std::collections::{BTreeMap,BTreeSet};
use std::sync::mpsc::{self,Receiver,SyncSender,TrySendError};
use std::thread::{self,JoinHandle};

pub const QUEUE_CAPACITY:usize=8;
pub const MAX_BATCH_DABS:usize=256;
pub const MAX_OUTSTANDING:usize=8;
pub const MAX_PREVIEW_TILES:usize=8;

pub enum Command {
 Begin,
 Dabs { brush:Brush, points:Vec<[f32;2]> },
 Finish,
 Cancel,
 Undo,
 Redo,
 Preview,
}
pub enum Reply {
 Applied(bool),
 Preview{tiles:Vec<TilePatch>,remaining:usize},
}
/// Full tile replacement, or removal when fully transparent.
pub struct TilePatch{pub key:Coord,pub rgba:Option<Vec<u8>>}
pub struct RasterWorker {
 tx:Option<SyncSender<Command>>,
 rx:Receiver<Reply>,
 thread:Option<JoinHandle<Document>>,
 outstanding:Cell<usize>,
}
impl RasterWorker {
 pub fn spawn(mut document:Document)->Self {
  let (tx,commands)=mpsc::sync_channel(QUEUE_CAPACITY);
  let (replies,rx)=mpsc::channel();
  let thread=thread::spawn(move||{
   let mut dirty:BTreeMap<Coord,Damage>=BTreeMap::new();
   let mut previewed=BTreeSet::new();
   while let Ok(command)=commands.recv(){
    let reply=match command{
     Command::Begin=>Reply::Applied(document.begin()),
     Command::Dabs{brush,points}=>{
      let mut ok=points.len()<=MAX_BATCH_DABS;
      if ok{for [x,y] in points{if !document.dab(x,y,&brush){ok=false;break}}}
      Reply::Applied(ok)
     },
     Command::Finish=>{document.finish();Reply::Applied(true)},
     Command::Cancel=>Reply::Applied(document.cancel_stroke()),
     Command::Undo=>Reply::Applied(document.undo()),
     Command::Redo=>Reply::Applied(document.redo()),
     Command::Preview=>{
      for (key,damage) in document.take_damage(){dirty.entry(key).and_modify(|r|*r=r.union(damage)).or_insert(damage);}
      let keys:Vec<_>=dirty.keys().take(MAX_PREVIEW_TILES).copied().collect();
      let tiles=keys.into_iter().map(|key|{dirty.remove(&key);previewed.insert(key);TilePatch{key,rgba:document.composite_tile_if_present(key)}}).collect();
      Reply::Preview{tiles,remaining:dirty.len()}
     },
    };
    if replies.send(reply).is_err(){break}
   }
   document.finish();
   // Revalidate all previewed and pending tiles, including transparent removals.
   // This permits the UI to retain unaffected textures after ownership recovery.
   previewed.extend(dirty.into_keys());
   document.invalidate_tiles(previewed);document
  });
  Self{tx:Some(tx),rx,thread:Some(thread),outstanding:Cell::new(0)}
 }
 /// Backpressure returns the original command; callers must retain and retry it in order.
 pub fn try_submit(&self,command:Command)->Result<(),TrySendError<Command>>{
  if self.outstanding.get()>=MAX_OUTSTANDING{return Err(TrySendError::Full(command))}
  self.tx.as_ref().expect("worker already joined").try_send(command)?;
  self.outstanding.set(self.outstanding.get()+1);Ok(())
 }
 pub fn try_reply(&self)->Result<Reply,mpsc::TryRecvError>{let reply=self.rx.try_recv()?;self.outstanding.set(self.outstanding.get().saturating_sub(1));Ok(reply)}
 pub fn outstanding(&self)->usize{self.outstanding.get()}
 pub fn close_input(&mut self){self.tx.take();}
 pub fn is_finished(&self)->bool{self.thread.as_ref().is_some_and(|t|t.is_finished())}
 /// Drain accepted commands and recover authoritative document ownership.
 pub fn join(mut self)->thread::Result<Document>{
  self.tx.take();self.thread.take().unwrap().join()
 }
}
#[cfg(test)] mod tests{
 use super::*;
 fn send(w:&RasterWorker,mut c:Command){loop{match w.try_submit(c){Ok(())=>return,Err(TrySendError::Full(v))=>{c=v;let _=w.try_reply();thread::yield_now()},Err(TrySendError::Disconnected(_))=>panic!("worker stopped")}}}
 #[test]fn ordered_stroke_and_undo_match_direct(){
  let b=Brush{rgba:[1,2,3,255],diameter:12.,hardness:0.7,opacity:0.5,erase:false};
  let points=vec![[20.,20.],[25.,20.],[30.,20.]];
  let w=RasterWorker::spawn(Document::new(64,64).unwrap());
  send(&w,Command::Begin);send(&w,Command::Dabs{brush:b,points:points.clone()});send(&w,Command::Finish);
  send(&w,Command::Undo);send(&w,Command::Redo);
  let actual=w.join().unwrap();
  let mut expected=Document::new(64,64).unwrap();expected.begin();for [x,y] in points{expected.dab(x,y,&b);}expected.finish();
  assert_eq!(actual.flatten(),expected.flatten());assert_eq!(actual.history(),expected.history());
 }
 #[test]fn cancellation_restores_pixels(){
  let w=RasterWorker::spawn(Document::new(64,64).unwrap());
  send(&w,Command::Begin);send(&w,Command::Dabs{brush:Brush{rgba:[1,2,3,255],diameter:20.,hardness:1.,opacity:1.,erase:false},points:vec![[20.,20.]]});send(&w,Command::Cancel);
  let d=w.join().unwrap();assert_eq!(d.tile_count(),0);assert_eq!(d.history(),(0,0));
 }
}

#[cfg(test)] mod transport_tests{
 use super::*;
 fn reply(w:&RasterWorker)->Reply{loop{match w.try_reply(){Ok(r)=>return r,Err(mpsc::TryRecvError::Empty)=>thread::yield_now(),Err(e)=>panic!("{e}")}}}
 #[test]fn credits_bound_unread_replies(){
  let w=RasterWorker::spawn(Document::new(64,64).unwrap());
  for _ in 0..MAX_OUTSTANDING{assert!(w.try_submit(Command::Preview).is_ok());}
  assert!(matches!(w.try_submit(Command::Begin),Err(TrySendError::Full(Command::Begin))));
  let _=reply(&w);assert!(w.try_submit(Command::Begin).is_ok());assert!(w.join().is_ok());
 }
 #[test]fn preview_paint_then_cancel_removes_tile(){
  let w=RasterWorker::spawn(Document::new(128,128).unwrap());
  assert!(w.try_submit(Command::Begin).is_ok());let _=reply(&w);
  assert!(w.try_submit(Command::Dabs{brush:Brush{rgba:[1,2,3,255],diameter:12.,hardness:1.,opacity:1.,erase:false},points:vec![[30.,30.]]}).is_ok());let _=reply(&w);
  assert!(w.try_submit(Command::Preview).is_ok());
  match reply(&w){Reply::Preview{tiles,remaining}=>{assert_eq!(remaining,0);assert_eq!(tiles.len(),1);assert!(tiles[0].rgba.is_some());},_=>panic!("expected preview")}
  assert!(w.try_submit(Command::Cancel).is_ok());let _=reply(&w);
  assert!(w.try_submit(Command::Preview).is_ok());
  match reply(&w){Reply::Preview{tiles,..}=>{assert_eq!(tiles.len(),1);assert!(tiles[0].rgba.is_none());},_=>panic!("expected removal")}
  assert_eq!(w.join().unwrap().tile_count(),0);
 }
}
