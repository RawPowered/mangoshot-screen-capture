/* Precision Brush Studio. Local deterministic pressure response and bounded dab rendering.
 * Legacy strokes without a brush profile continue through the original pen renderer. */
(function(root){'use strict';
 const MAX_DABS=8192,MAX_PIXELS=16000000,MAX_CUSTOM=128,STORE='MangoShotBrushV0725',TIPS=['round','chisel','square'];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const finite=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const defaults=()=>({tip:'round',hardness:1,flow:1,spacing:.12,aspect:1,angle:0,minWidth:.12,pressureWidth:true,pressureFlow:false,curve:[0,.25,.5,.75,1]});
 const TEXTURES=Object.freeze(['smooth','grain','chalk','bristle','speckle','custom']);
 const recipeDefaults=()=>({version:1,texture:'grain',strength:.65,seed:1949,scatter:0,sizeJitter:0,angleJitter:0,flowJitter:0,mask:''});
 const strokeDefaults=()=>({ ...recipeDefaults(),version:2,smoothing:0,cornerProtection:true,direction:false,maskSize:32});
 const materialDefaults=()=>({...strokeDefaults(),version:3,paper:'none',paperStrength:0,paperScale:1,dualMode:'off',dualTip:'round',dualSize:.65,dualAngle:0,dualOffset:0,dualStrength:1});
 function upgradeMaterial(r){if(!r)return {...materialDefaults(),texture:'smooth',strength:0};return {...materialDefaults(),...upgradeRecipe(r),version:3};}
 function upgradeRecipe(r){if(!r)return strokeDefaults();const checked=checkRecipe(r);return checked.version>=2?checked:{...strokeDefaults(),...checked,version:2};}
 function checkRecipe(r){
  if(!r||![1,2,3].includes(r.version)||!exact(r,Object.keys(r.version===3?materialDefaults():r.version===2?strokeDefaults():recipeDefaults()))||!TEXTURES.includes(r.texture)||!finite(r.strength,0,1)||!Number.isInteger(r.seed)||!finite(r.seed,0,4294967295)||!finite(r.scatter,0,2)||!finite(r.sizeJitter,0,.95)||!finite(r.angleJitter,0,180)||!finite(r.flowJitter,0,1)||typeof r.mask!=='string'||(r.texture==='custom'?(!/^[0-9a-f]+$/.test(r.mask)||r.mask.length!==2*(r.version>=2?r.maskSize:32)**2||!/[1-9a-f]/.test(r.mask)):r.mask!==''))throw Error('Invalid brush dynamics recipe.');
  if(r.version>=2&&(!finite(r.smoothing,0,1)||typeof r.cornerProtection!=='boolean'||typeof r.direction!=='boolean'||![32,64].includes(r.maskSize)))throw Error('Invalid stroke intelligence settings.');
  if(r.version===3&&(!['none','fine','rough','linen'].includes(r.paper)||!finite(r.paperStrength,0,1)||!finite(r.paperScale,1,8)||!['off','multiply','subtract'].includes(r.dualMode)||!['round','square','chisel'].includes(r.dualTip)||!finite(r.dualSize,.15,1)||!finite(r.dualAngle,-180,180)||!finite(r.dualOffset,-.5,.5)||!finite(r.dualStrength,0,1)))throw Error('Invalid material settings.');
  return {...(r.version===3?materialDefaults():r.version===2?strokeDefaults():recipeDefaults()),...r};
 }
 // Integer hash, independent of event timing, rendering order, and browser PRNG.
 function random(seed,index,channel){let x=(seed^Math.imul(index+1,0x9e3779b1)^Math.imul(channel+1,0x85ebca6b))>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;}
 function textureAlpha(r,x,y){const i=y*128+x,n=random(r.seed,i,0);let a=1;
  if(r.texture==='grain')a=.18+.82*n;
  else if(r.texture==='chalk')a=random(r.seed,Math.floor(y/3)*43+Math.floor(x/3),1)>.33?.32+.68*n:0;
  else if(r.texture==='bristle')a=(.12+.88*random(r.seed,Math.floor(x/2),2))*(.62+.38*n);
  else if(r.texture==='speckle')a=n>.77?.55+.45*random(r.seed,i,3):0;
  else if(r.texture==='custom'){const N=r.version>=2?r.maskSize:32,u=(x/127)*(N-1),v=(y/127)*(N-1),X=Math.floor(u),Y=Math.floor(v),U=Math.min(N-1,X+1),V=Math.min(N-1,Y+1),t=u-X,s=v-Y,at=(a,b)=>parseInt(r.mask.slice((b*N+a)*2,(b*N+a)*2+2),16)/255;a=(at(X,Y)*(1-t)+at(U,Y)*t)*(1-s)+(at(X,V)*(1-t)+at(U,V)*t)*s;return a;}
  return 1-r.strength*(1-a);
 }
 function maskFromRGBA(rgba,size=32){if(![32,64].includes(size)||!rgba||rgba.length!==size*size*4)throw Error('Expected a 32 or 64 pixel square RGBA stamp.');let hasAlpha=false;for(let i=3;i<rgba.length;i+=4)if(rgba[i]<255){hasAlpha=true;break;}let hex='',nonzero=false;
  for(let i=0;i<rgba.length;i+=4){const a=hasAlpha?rgba[i+3]:Math.round(255-(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2]));if(a>0)nonzero=true;hex+=a.toString(16).padStart(2,'0');}if(!nonzero)throw Error('Stamp contains no visible marks.');return hex;
 }
 function dab(a,p,d,i){const r=p.recipe;if(!r)return {x:a.x,y:a.y,width:d*widthAt(a.p??1,p),angle:p.angle,flow:flowAt(a.p??1,p)};const radius=d*r.scatter*Math.sqrt(random(r.seed,i,1)),theta=random(r.seed,i,2)*Math.PI*2;
  return {x:a.x+radius*Math.cos(theta),y:a.y+radius*Math.sin(theta),width:d*widthAt(a.p??1,p)*(1-r.sizeJitter*random(r.seed,i,3)),angle:p.angle+(r.version>=2&&r.direction?(a.angle||0):0)+(2*random(r.seed,i,4)-1)*r.angleJitter,flow:flowAt(a.p??1,p)*(1-r.flowJitter*random(r.seed,i,5))};
 }
 function check(p){
  if(!exact(p,Object.keys(defaults()).concat(p&&Object.hasOwn(p,'recipe')?['recipe']:[]))||!TIPS.includes(p.tip)||!finite(p.hardness,0,1)||!finite(p.flow,.05,1)||!finite(p.spacing,.05,1)||!finite(p.aspect,.15,1)||!finite(p.angle,-180,180)||!finite(p.minWidth,.05,1)||typeof p.pressureWidth!=='boolean'||typeof p.pressureFlow!=='boolean'||!Array.isArray(p.curve)||p.curve.length!==5||p.curve[0]!==0||p.curve[4]!==1||p.curve.some((v,i)=>!finite(v,0,1)||(i&&v<p.curve[i-1])))throw Error('Invalid brush profile. Pressure curve must increase from zero to one.');
  return {...p,curve:p.curve.slice(),...(Object.hasOwn(p,'recipe')?{recipe:checkRecipe(p.recipe)}:{})};
 }
 const presets=Object.freeze([
  ['precision','Precision round',{}],
  ['soft','Soft airbrush',{hardness:.12,flow:.22,spacing:.09,pressureFlow:true,curve:[0,.38,.7,.88,1]}],
  ['ink','Inking nib',{hardness:1,flow:1,spacing:.08,minWidth:.08,curve:[0,.12,.4,.72,1]}],
  ['calligraphy','Calligraphy',{tip:'chisel',aspect:.28,angle:-38,spacing:.08,minWidth:.3,curve:[0,.35,.65,.85,1]}],
  ['marker','Flat marker',{tip:'square',aspect:.6,angle:15,hardness:1,spacing:.12,minWidth:.7,pressureWidth:false,flow:.65}],
  ['chalk','Soft flat brush',{tip:'chisel',aspect:.52,angle:25,hardness:.4,spacing:.25,flow:.38,pressureFlow:true}]
 ].map(([id,name,p])=>Object.freeze({id,name,profile:Object.freeze({...defaults(),...p,curve:Object.freeze((p.curve||defaults().curve).slice())})})));
 function response(p,curve){const x=clamp(Number.isFinite(p)?p:1,0,1)*4,i=Math.min(3,Math.floor(x));return curve[i]+(curve[i+1]-curve[i])*(x-i);}
 function widthAt(p,profile){return profile.pressureWidth?profile.minWidth+(1-profile.minWidth)*response(p,profile.curve):1;}
 function flowAt(p,profile){return profile.flow*(profile.pressureFlow?response(p,profile.curve):1);}
 function diameter(l){return Math.max(.1,Number(l.size)||1)*(l.type==='highlighter'?5:1);}
 function pad(l){return diameter(l)*(.72+(l.brush?.recipe?.scatter||0))+2;}
 function samples(points,nominal,spacing,limit=MAX_DABS){
  if(!Array.isArray(points)||!points.length)return [];
  if(!finite(nominal,.0001,500000)||!finite(spacing,.05,1)||!Number.isInteger(limit)||limit<2||limit>MAX_DABS)throw Error('Invalid brush spacing.');
  let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  if(!Number.isFinite(length))throw Error('Invalid brush path.');
  const step=Math.max(.45,nominal*spacing,length/(limit-1));const a=[{...points[0]}];let next=step,travel=0;
  for(let i=1;i<points.length&&a.length<limit;i++){
   const p=points[i-1],q=points[i],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);if(d===0)continue;
   while(next<=travel+d+1e-7&&a.length<limit){const t=clamp((next-travel)/d,0,1);a.push({x:p.x+dx*t,y:p.y+dy*t,p:(p.p??1)+((q.p??1)-(p.p??1))*t});next+=step;}
   travel+=d;
  }
  const last=points.at(-1),end=a.at(-1);
  if(a.length<limit&&Math.hypot(last.x-end.x,last.y-end.y)>step*.35)a.push({...last});
  return a;
 }
 // Symmetric, endpoint-preserving smoothing in document space. The initial
 // uniform arc-length lattice reduces pointer event density dependence.
 // Convex weights cannot overshoot the raw path bounding box.
 function smoothPath(points,nominal,strength,protect=true){
  if(!finite(strength,0,1)||!finite(nominal,.0001,500000))throw Error('Invalid smoothing settings.');
  if(!strength||points.length<2)return points.map(p=>({...p}));
  let a=samples(points,nominal,.12);
  const end=points.at(-1),last=a.at(-1);
  if(last.x!==end.x||last.y!==end.y){if(a.length>=MAX_DABS)a[a.length-1]={...end};else a.push({...end});}
  const passes=Math.ceil(strength*4),weight=strength*.45;
  for(let pass=0;pass<passes;pass++){
   a=a.map((p,i)=>{
    if(!i||i===a.length-1)return {...p};
    const l=a[i-1],r=a[i+1],ux=p.x-l.x,uy=p.y-l.y,vx=r.x-p.x,vy=r.y-p.y,n=Math.hypot(ux,uy)*Math.hypot(vx,vy);
    const cos=n>1e-12?clamp((ux*vx+uy*vy)/n,-1,1):1;
    const gate=protect?clamp((cos+.2)/1.2,0,1):1,w=weight*gate;
    return {...p,x:p.x*(1-w)+(l.x+r.x)*.5*w,y:p.y*(1-w)+(l.y+r.y)*.5*w,p:clamp((p.p??1)*(1-w)+((l.p??1)+(r.p??1))*.5*w,0,1)};
   });
  }return a;
 }
 function tangentSamples(points,nominal,profile){
  const r=profile.recipe;
  if(!(r?.version>=2))return samples(points,nominal,profile.spacing);
  const path=r.smoothing?smoothPath(points,nominal,r.smoothing,r.cornerProtection):points;
  const a=samples(path,nominal,profile.spacing),last=path.at(-1);
  if(a.length&&last){const end=a.at(-1);if(end.x!==last.x||end.y!==last.y){if(a.length>=MAX_DABS)a[a.length-1]={...last};else a.push({...last});}}
  if(!r.direction)return a;
  let previous=0;
  return a.map((p,i)=>{const l=a[Math.max(0,i-1)],n=a[Math.min(a.length-1,i+1)],dx=n.x-l.x,dy=n.y-l.y;if(Math.hypot(dx,dy)>1e-9)previous=Math.atan2(dy,dx)*180/Math.PI;return {...p,angle:previous};});
 }
 // Second tip intersects or subtracts from the primary alpha mask.
 function dualAlpha(primary,r,x,y){
  if(r.version!==3||r.dualMode==='off'||!r.dualStrength)return primary;
  const theta=r.dualAngle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),u=(x+.5-64)/62-r.dualOffset,v=(y+.5-64)/62;
  const a=(u*c+v*s)/r.dualSize,z=(-u*s+v*c)/r.dualSize*(r.dualTip==='chisel'?3:1);
  const dist=r.dualTip==='square'?Math.max(Math.abs(a),Math.abs(z)):Math.hypot(a,z);
  const secondary=clamp((1-dist)*8,0,1);
  return primary*(1-r.dualStrength*(r.dualMode==='multiply'?1-secondary:secondary));
 }
 // A periodic material field in document coordinates. Positive modulo works
 // for negative coordinates as well as ordinary canvas positions.
 function paperAlpha(r,x,y){
  if(r.version!==3||r.paper==='none'||!r.paperStrength)return 1;
  const mod=n=>((Math.floor(n)%64)+64)%64,X=mod(x/r.paperScale),Y=mod(y/r.paperScale);
  const n=random(r.seed,Y*64+X,12);let a;
  if(r.paper==='fine')a=.35+.65*n;
  else if(r.paper==='rough')a=.15+.85*random(r.seed,Math.floor(Y/2)*32+Math.floor(X/2),13)*(.55+.45*n);
  else a=(X%4===0||Y%4===0?.35:.85)*(.8+.2*n);
  return 1-r.paperStrength*(1-a);
 }
 const paperCache=new Map();
 function paperTile(r){
  const key=[r.paper,r.paperStrength,r.seed].join('|');let c=paperCache.get(key);if(c)return c;
  c=root.document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),data=q.createImageData(64,64),unit={...r,paperScale:1};
  for(let y=0;y<64;y++)for(let x=0;x<64;x++)data.data[(y*64+x)*4+3]=Math.round(255*paperAlpha(unit,x,y));
  q.putImageData(data,0,0);
  if(paperCache.size>=8){const k=paperCache.keys().next().value;paperCache.delete(k);}
  paperCache.set(key,c);return c;
 }
 function applyPaper(q,region,r){
  if(r?.version!==3||r.paper==='none'||!r.paperStrength)return;
  const m=region.m,k=r.paperScale,pattern=q.createPattern(paperTile(r),'repeat');
  if(!pattern||typeof pattern.setTransform!=='function')throw Error('Paper texture requires Canvas pattern transforms.');
  pattern.setTransform({a:m.a*k,b:m.b*k,c:m.c*k,d:m.d*k,e:m.e-region.left,f:m.f-region.top});
  q.save();try{q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='destination-in';q.fillStyle=pattern;q.fillRect(0,0,region.w,region.h);}finally{q.restore();}
 }
 const cache=new Map(),buffers=new WeakMap();
 function stamp(profile,color){
  const key=profile.tip+'|'+profile.hardness+'|'+color+(profile.recipe?'|'+JSON.stringify(profile.recipe.version>=2?{version:profile.recipe.version,texture:profile.recipe.texture,strength:profile.recipe.strength,seed:profile.recipe.seed,mask:profile.recipe.mask,maskSize:profile.recipe.maskSize,...(profile.recipe.version===3?Object.fromEntries(['dualMode','dualTip','dualSize','dualAngle','dualOffset','dualStrength'].map(k=>[k,profile.recipe[k]])): {})}:profile.recipe):'');let c=cache.get(key);if(c)return c;
  c=root.document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=62,x=64,y=64;
  if(profile.recipe){
   const data=g.createImageData(128,128),r=profile.recipe,rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
   for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=(x+.5-64)/62,v=(y+.5-64)/62,dist=profile.tip==='square'?Math.max(Math.abs(u),Math.abs(v)):Math.hypot(u,v),edge=dist>=1?0:profile.hardness>=.99?1:clamp((1-dist)/(1-profile.hardness),0,1),i=(y*128+x)*4;
    data.data[i]=rgb[0];data.data[i+1]=rgb[1];data.data[i+2]=rgb[2];data.data[i+3]=Math.round(255*dualAlpha(textureAlpha(r,x,y)*(r.texture==='custom'?1:edge),r,x,y));
   }g.putImageData(data,0,0);
  }else{
  if(profile.hardness>=.99){g.fillStyle=color;}else{
   const grad=g.createRadialGradient(x,y,Math.max(0,r*profile.hardness),x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.fillStyle=grad;
  }
  if(profile.tip==='square'){g.fillRect(2,2,124,124);}
  else{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}}
  if(cache.size>=32){const first=cache.keys().next().value;const old=cache.get(first);old.width=old.height=1;cache.delete(first);}
  cache.set(key,c);return c;
 }
 function region(ctx,l){
  const m=ctx.getTransform(),padding=pad(l),pts=l.points;let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
  for(const p of pts){x1=Math.min(x1,p.x);x2=Math.max(x2,p.x);y1=Math.min(y1,p.y);y2=Math.max(y2,p.y);}
  x1-=padding;y1-=padding;x2+=padding;y2+=padding;
  const corners=[[x1,y1],[x1,y2],[x2,y1],[x2,y2]].map(([x,y])=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f}));
  const left=clamp(Math.floor(Math.min(...corners.map(p=>p.x)))-2,0,ctx.canvas.width),top=clamp(Math.floor(Math.min(...corners.map(p=>p.y)))-2,0,ctx.canvas.height);
  const right=clamp(Math.ceil(Math.max(...corners.map(p=>p.x)))+2,0,ctx.canvas.width),bottom=clamp(Math.ceil(Math.max(...corners.map(p=>p.y)))+2,0,ctx.canvas.height);
  return {left,top,w:right-left,h:bottom-top,m};
 }
 function paint(ctx,l){
  if(!l?.brush||!['pen','highlighter'].includes(l.type))return false;
  if(l.visible===false||!l.points?.length)return true;
  const p=check(l.brush),color=/^#[0-9a-f]{6}$/i.test(l.color)?l.color:'#000000',r=region(ctx,l);
  if(r.w<=0||r.h<=0)return true;
  if(r.w*r.h>MAX_PIXELS)throw Error('Advanced brush raster budget exceeded. Use legacy pen on larger canvases.');
  let c=buffers.get(ctx);if(!c){c=root.document.createElement('canvas');buffers.set(ctx,c);}
  if(c.width!==r.w)c.width=r.w;if(c.height!==r.h)c.height=r.h;
  const q=c.getContext('2d');q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='source-over';q.filter='none';q.clearRect(0,0,r.w,r.h);
  q.setTransform(r.m.a,r.m.b,r.m.c,r.m.d,r.m.e-r.left,r.m.f-r.top);
  const tip=stamp(p,color),d=diameter(l);let index=0;
  for(const a of tangentSamples(l.points,d,p)){
   const dot=dab(a,p,d,index++),width=dot.width,height=width*(p.tip==='round'?1:p.aspect),flow=dot.flow;if(flow<=0)continue;
   q.save();q.translate(dot.x,dot.y);q.rotate(dot.angle*Math.PI/180);q.globalAlpha=flow;q.drawImage(tip,-width/2,-height/2,width,height);q.restore();
  }
  applyPaper(q,r,p.recipe);
  ctx.save();try{ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=clamp(l.opacity??1,0,1)*(l.type==='highlighter'?.27:1);ctx.drawImage(c,r.left,r.top);}finally{ctx.restore();}
  return true;
 }
 function read(){try{const p=JSON.parse(root.localStorage.getItem(STORE)||'null');if(!p||!exact(p,['profile','custom'])||!Array.isArray(p.custom)||p.custom.length>MAX_CUSTOM)return {profile:null,custom:[]};const custom=p.custom.map(x=>{if(!exact(x,['name','profile'])||typeof x.name!=='string'||!x.name.trim()||x.name.length>40)throw Error('Invalid preset');return {name:x.name,profile:check(x.profile)};});return {profile:p.profile?check(p.profile):null,custom};}catch{return {profile:null,custom:[]};}}
 function save(profile,custom){if(profile)profile=check(profile);if(!Array.isArray(custom)||custom.length>MAX_CUSTOM)throw Error('Local brush collection limit exceeded.');const names=new Set(),next={profile,custom:custom.map(x=>{if(!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>40||/[\u0000-\u001f\u007f]/.test(x.name))throw Error('Invalid preset name.');const name=x.name.trim(),key=name.toLowerCase();if(names.has(key))throw Error('Duplicate preset name.');names.add(key);return {name,profile:check(x.profile)};})};root.localStorage.setItem(STORE,JSON.stringify(next));return next;}
 const api=Object.freeze({MAX_DABS,MAX_PIXELS,MAX_CUSTOM,TIPS,TEXTURES,defaults,recipeDefaults,strokeDefaults,materialDefaults,upgradeMaterial,dualAlpha,paperAlpha,upgradeRecipe,checkRecipe,smoothPath,tangentSamples,random,textureAlpha,maskFromRGBA,dab,check,copy,presets,response,widthAt,flowAt,diameter,pad,samples,paint,read,save});
 root.MangoBrushV0725=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
