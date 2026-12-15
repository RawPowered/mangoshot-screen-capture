/* Pure bounded full-resolution pixel operations. RGBA source is immutable. */
(function(root){'use strict';
 const MAX_PIXELS=8000000,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function dimensions(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8192||h>8192||w*h>MAX_PIXELS)throw Error('Pixel Tools support images up to 8 megapixels and 8192px per side in this preview.');return w*h;}
 function checkBuffers(src,dst,w,h){const n=dimensions(w,h)*4;if(!(src instanceof Uint8ClampedArray)||!(dst instanceof Uint8ClampedArray)||src===dst||src.length!==n||dst.length!==n)throw Error('Invalid pixel buffers.');}
 function union(a,b){if(!b)return a;if(!a)return {...b};const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y};}
 function color(v){if(typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))throw Error('Expected a six-digit RGB color.');return [1,3,5].map(i=>parseInt(v.slice(i,i+2),16));}
 function number(v,min,max,label){if(!Number.isFinite(v)||v<min||v>max)throw Error('Invalid '+label+'.');return v;}
 function brush(src,dst,w,h,mode,cx,cy,opts){
  checkBuffers(src,dst,w,h);if(!['clone','dodge','burn'].includes(mode))throw Error('Unknown brush mode.');
  number(cx,-512,w+512,'brush X');number(cy,-512,h+512,'brush Y');
  const radius=number(opts.size,4,300,'brush size')/2,hard=number(opts.hardness,0,100,'hardness')/100,strength=number(opts.strength,0,100,'strength')/100,pressure=number(opts.pressure??1,0,1,'pressure');
  const x0=Math.max(0,Math.floor(cx-radius)),x1=Math.min(w,Math.ceil(cx+radius)),y0=Math.max(0,Math.floor(cy-radius)),y1=Math.min(h,Math.ceil(cy+radius));let dirty=null;
  if(mode==='clone'&&(!Number.isFinite(opts.dx)||!Number.isFinite(opts.dy)))throw Error('Alt-click a clone source first.');
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const d=Math.hypot(x+.5-cx,y+.5-cy)/radius;if(d>=1)continue;
   const edge=d<=hard||hard===1?1:1-(d-hard)/(1-hard),i=(y*w+x)*4;
   let j=i;if(mode==='clone'){const sx=Math.floor(x+opts.dx),sy=Math.floor(y+opts.dy);if(sx<0||sx>=w||sy<0||sy>=h)continue;j=(sy*w+sx)*4;}
   if(!src[j+3])continue;
   const coverage=edge*pressure*(mode==='clone'?strength:1),alpha=Math.round(255*coverage*src[j+3]/255);
   if(alpha===0||alpha<dst[i+3])continue;
   // A max-coverage brush avoids density-dependent buildup from coalesced events.
   for(let k=0;k<3;k++){const v=src[j+k];dst[i+k]=mode==='dodge'?v+(255-v)*strength:mode==='burn'?v*(1-strength):v;}
   dst[i+3]=alpha;dirty=union(dirty,{x,y,width:1,height:1});
  }return dirty;
 }
 function fill(src,dst,w,h,x,y,rgb,tolerance,opacity){
  checkBuffers(src,dst,w,h);x=Math.floor(number(x,0,w-Number.EPSILON,'fill X'));y=Math.floor(number(y,0,h-Number.EPSILON,'fill Y'));if(x>=w||y>=h)throw Error('Fill point outside image.');
  if(!Array.isArray(rgb)||rgb.length!==3||rgb.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Invalid fill color.');
  const limit=number(tolerance,0,100,'tolerance')*2.55,alpha=Math.round(number(opacity,0,100,'opacity')*2.55);if(!alpha)return null;
  const seed=y*w+x,j=seed*4,base=src.slice(j,j+4),seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let head=0,tail=0,x0=w,y0=h,x1=-1,y1=-1;
  function add(p){if(seen[p])return;seen[p]=1;const i=p*4;if(Math.max(Math.abs(src[i]-base[0]),Math.abs(src[i+1]-base[1]),Math.abs(src[i+2]-base[2]),Math.abs(src[i+3]-base[3]))<=limit+1e-9)queue[tail++]=p;}
  add(seed);while(head<tail){const p=queue[head++],px=p%w,py=Math.floor(p/w),i=p*4;dst[i]=rgb[0];dst[i+1]=rgb[1];dst[i+2]=rgb[2];dst[i+3]=alpha;x0=Math.min(x0,px);y0=Math.min(y0,py);x1=Math.max(x1,px);y1=Math.max(y1,py);if(px>0)add(p-1);if(px<w-1)add(p+1);if(py>0)add(p-w);if(py<h-1)add(p+w);}
  return tail?{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1}:null;
 }
 // MangoFill: alpha-aware seed matching, bounded square closing, and Manhattan edge treatment.
 // Square morphology uses rolling sums (O(width*height), independent of gap radius).
 function squareFilter(mask,w,h,r,all){
  const tmp=new Uint8Array(mask.length),out=new Uint8Array(mask.length),span=2*r+1;
  for(let y=0;y<h;y++){const o=y*w;let sum=0;for(let k=-r;k<=r;k++)sum+=mask[o+clamp(k,0,w-1)];
   for(let x=0;x<w;x++){tmp[o+x]=all?+(sum===span):+(sum>0);sum+=mask[o+clamp(x+r+1,0,w-1)]-mask[o+clamp(x-r,0,w-1)];}}
  for(let x=0;x<w;x++){let sum=0;for(let k=-r;k<=r;k++)sum+=tmp[clamp(k,0,h-1)*w+x];
   for(let y=0;y<h;y++){out[y*w+x]=all?+(sum===span):+(sum>0);sum+=tmp[clamp(y+r+1,0,h-1)*w+x]-tmp[clamp(y-r,0,h-1)*w+x];}}
  return out;
 }
 // Distance to the nearest pixel with the requested value, clipped to a small finite radius.
 // Document edges are not artificial boundaries.
 function distances(mask,w,h,target,cap){
  const d=new Uint16Array(mask.length);for(let i=0;i<d.length;i++)d[i]=mask[i]===target?0:cap;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;let v=d[i];if(x)v=Math.min(v,d[i-1]+1);if(y)v=Math.min(v,d[i-w]+1);d[i]=v;}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;let v=d[i];if(x+1<w)v=Math.min(v,d[i+1]+1);if(y+1<h)v=Math.min(v,d[i+w]+1);d[i]=v;}return d;
 }
 function smartFill(src,dst,w,h,x,y,rgb,opts={}){
  checkBuffers(src,dst,w,h);
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=w||y>=h)throw Error('Fill point outside image.');
  x=Math.floor(x);y=Math.floor(y);
  if(!Array.isArray(rgb)||rgb.length!==3||rgb.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('Invalid fill color.');
  const mode=opts.mode??'contiguous';if(!['contiguous','global'].includes(mode))throw Error('Invalid fill mode.');
  const whole=(v,min,max,label)=>{number(v,min,max,label);if(!Number.isInteger(v))throw Error('Invalid '+label+'.');return v;};
  const tolerance=number(opts.tolerance??12,0,100,'tolerance')*255/100,opacity=number(opts.opacity??100,0,100,'opacity')/100;
  const gap=whole(opts.gap??0,0,8,'gap radius'),edge=whole(opts.edge??0,-16,16,'edge adjustment'),feather=whole(opts.feather??0,0,8,'feather radius');
  if(!opacity)return null;
  const seed=y*w+x,j=seed*4,a=src[j+3],r=src[j]*a/255,g=src[j+1]*a/255,b=src[j+2]*a/255;
  const visited=opts.visited;if(visited!==undefined&&(!(visited instanceof Uint8Array)||visited.length!==w*h))throw Error('Invalid gesture region mask.');
  if(visited?.[seed])return null;
  const raw=new Uint8Array(w*h);
  for(let p=0;p<raw.length;p++){const i=p*4,aa=src[i+3];raw[p]=+(Math.max(Math.abs(aa-a),Math.abs(src[i]*aa/255-r),Math.abs(src[i+1]*aa/255-g),Math.abs(src[i+2]*aa/255-b))<=tolerance+1e-9);}
  // Opening the passable region is dual to closing the barrier. Intersect with raw
  // to ensure the synthetic barrier never makes a nonmatching pixel traversable.
  let pass=mode==='contiguous'&&gap?squareFilter(squareFilter(raw,w,h,gap,true),w,h,gap,false):raw;
  if(!pass[seed]){if(visited)visited[seed]=1;return null;}
  let mask;
  if(mode==='global')mask=raw.slice();
  else{
   mask=new Uint8Array(raw.length);const queue=new Int32Array(raw.length);let head=0,tail=0;
   function add(p){if(raw[p]&&pass[p]&&!mask[p]){mask[p]=1;queue[tail++]=p;}}
   add(seed);while(head<tail){const p=queue[head++],xx=p%w; if(xx)add(p-1);if(xx+1<w)add(p+1);if(p>=w)add(p-w);if(p+w<mask.length)add(p+w);}
  }
  pass=null;
  if(visited)for(let p=0;p<mask.length;p++)if(mask[p])visited[p]=1;
  if(edge>0){const dist=distances(mask,w,h,1,edge+1);for(let p=0;p<mask.length;p++)if(!raw[p]&&dist[p]<=edge)mask[p]=1;}
  else if(edge<0){const dist=distances(mask,w,h,0,1-edge);for(let p=0;p<mask.length;p++)if(dist[p]<=-edge)mask[p]=0;}
  const fade=feather?distances(mask,w,h,0,feather+1):null;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let p=0;p<mask.length;p++){if(!mask[p])continue;const alpha=Math.round(255*opacity*(fade?Math.min(1,fade[p]/(feather+1)):1));if(!alpha)continue;
   const i=p*4,xx=p%w,yy=Math.floor(p/w);dst[i]=rgb[0];dst[i+1]=rgb[1];dst[i+2]=rgb[2];dst[i+3]=alpha;x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);}
  return x1<0?null:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1};
 }
 function gradient(ctx,w,h,start,end,first,last,opacity){dimensions(w,h);color(first);color(last);number(opacity,0,100,'opacity');if(![start.x,start.y,end.x,end.y].every(Number.isFinite)||Math.hypot(end.x-start.x,end.y-start.y)<1)return false;
  const g=ctx.createLinearGradient(start.x,start.y,end.x,end.y);g.addColorStop(0,first);g.addColorStop(1,last);ctx.save();try{ctx.clearRect(0,0,w,h);ctx.globalAlpha=opacity/100;ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}finally{ctx.restore();}return opacity>0;
 }
 const api=Object.freeze({MAX_PIXELS,dimensions,union,color,brush,fill,smartFill,gradient});root.MangoPixelToolsV0741=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
