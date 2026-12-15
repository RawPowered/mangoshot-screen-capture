//! Tile-local half-open pixel bounds; independent of UI and GPU.
use crate::TILE;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub struct Damage {pub x0:usize,pub y0:usize,pub x1:usize,pub y1:usize}
impl Damage {
 pub const FULL:Self=Self{x0:0,y0:0,x1:TILE,y1:TILE};
 pub fn pixel(x:usize,y:usize)->Self{Self{x0:x,y0:y,x1:x+1,y1:y+1}}
 pub fn union(self,b:Self)->Self{Self{x0:self.x0.min(b.x0),y0:self.y0.min(b.y0),x1:self.x1.max(b.x1),y1:self.y1.max(b.y1)}}
 pub fn width(self)->usize{self.x1-self.x0}
 pub fn height(self)->usize{self.y1-self.y0}
 pub fn area(self)->usize{self.width()*self.height()}
 pub fn valid(self)->bool{self.x0<self.x1&&self.y0<self.y1&&self.x1<=TILE&&self.y1<=TILE}
}
