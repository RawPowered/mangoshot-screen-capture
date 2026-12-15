//! Ordered raster worker foundation. The worker owns the document; callers never share mutable pixels.
use crate::{Brush,Document};
use std::sync::mpsc::{self,Receiver,SyncSender,TrySendError};
use std::thread::{self,JoinHandle};

pub const QUEUE_CAPACITY:usize=8;
pub const MAX_BATCH_DABS:usize=256;

pub enum Command {
 Begin,
 Dabs { brush:Brush, points:Vec<[f32;2]> },
 Finish,
 Cancel,
 Undo,
 Redo,
}
pub enum Reply {
 Applied(bool),
}
pub struct RasterWorker {
 tx:Option<SyncSender<Command>>,
 rx:Receiver<Reply>,
 thread:Option<JoinHandle<Document>>,
}
impl RasterWorker {
 pub fn spawn(mut document:Document)->Self {
  let (tx,commands)=mpsc::sync_channel(QUEUE_CAPACITY);
  let (replies,rx)=mpsc::channel();
  let thread=thread::spawn(move||{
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
    };
    if replies.send(reply).is_err(){break}
   }
   document.finish();document
  });
  Self{tx:Some(tx),rx,thread:Some(thread)}
 }
 /// Backpressure returns the original command; callers must retain and retry it in order.
 pub fn try_submit(&self,command:Command)->Result<(),TrySendError<Command>>{
  self.tx.as_ref().expect("worker already joined").try_send(command)
 }
 pub fn try_reply(&self)->Result<Reply,mpsc::TryRecvError>{self.rx.try_recv()}
 /// Drain accepted commands and recover authoritative document ownership.
 pub fn join(mut self)->thread::Result<Document>{
  self.tx.take();self.thread.take().unwrap().join()
 }
}
#[cfg(test)] mod tests{
 use super::*;
 fn send(w:&RasterWorker,mut c:Command){loop{match w.try_submit(c){Ok(())=>return,Err(TrySendError::Full(v))=>{c=v;thread::yield_now()},Err(TrySendError::Disconnected(_))=>panic!("worker stopped")}}}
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
