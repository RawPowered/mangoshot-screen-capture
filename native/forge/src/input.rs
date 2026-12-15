//! Pure distance-spaced stroke sampler. Input points remain in document coordinates.
#[derive(Default)]
pub struct Sampler{last:Option<[f32;2]>,remaining:f64}
impl Sampler{
 pub fn reset(&mut self){self.last=None;self.remaining=0.;}
 pub fn point(&mut self,to:[f32;2],spacing:f32,mut emit:impl FnMut([f32;2])){
  if !to.iter().all(|v|v.is_finite())||!spacing.is_finite(){return}
  let step=spacing.max(0.5) as f64;
  let Some(from)=self.last else{emit(to);self.last=Some(to);self.remaining=step;return};
  let dx=to[0] as f64-from[0] as f64;let dy=to[1] as f64-from[1] as f64;let len=dx.hypot(dy);
  if len<=0.0001{return}
  let mut t=self.remaining.max(0.);
  while t<=len{let q=t/len;emit([(from[0] as f64+dx*q) as f32,(from[1] as f64+dy*q) as f32]);t+=step;}
  self.remaining=t-len;self.last=Some(to);
 }
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn independent_of_collinear_event_frequency(){let mut a=Sampler::default();let mut b=Sampler::default();let mut aa=vec![];let mut bb=vec![];for p in [[0.,0.],[100.,0.]]{a.point(p,4.,|x|aa.push(x));}for x in 0..=100{b.point([x as f32,0.],4.,|p|bb.push(p));}assert_eq!(aa,bb);assert_eq!(aa.len(),26);}
 #[test]fn follows_corner_and_breaks_on_reset(){let mut s=Sampler::default();let mut p=vec![];for x in [[0.,0.],[8.,0.],[8.,8.]]{s.point(x,4.,|v|p.push(v));}assert_eq!(p,vec![[0.,0.],[4.,0.],[8.,0.],[8.,4.],[8.,8.]]);s.reset();s.point([100.,100.],4.,|v|p.push(v));assert_eq!(p.len(),6);}
}
