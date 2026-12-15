/* Professional layer operators. CPU Canvas2D reference compositor; document geometry stays editable. */
(function(root){'use strict';
const protectedTypes=new Set(['redact','erase-brush','eraser','erase-stroke','adjustment']), kinds=['exposure','contrast','saturation','temperature','hue','monochrome','invert'], hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const eligible=l=>!!l&&!protectedTypes.has(l.type);
const active=ls=>ls.some(l=>l.type==='adjustment'||l.artFill||l.artAdjustment||l.clipBase);
const MAX_STOPS=16;
function checkStops(stops){if(!Array.isArray(stops)||stops.length<2||stops.length>MAX_STOPS)throw Error('Use 2–16 gradient stops.');const out=stops.map(s=>{if(!exact(s,['offset','color','alpha'])||!num(s.offset,0,1)||!hex(s.color)||!num(s.alpha,0,1))throw Error('Invalid gradient stop.');return {offset:s.offset,color:s.color.toLowerCase(),alpha:s.alpha};});if(out[0].offset!==0||out.at(-1).offset!==1||out.some((s,i)=>i&&s.offset<out[i-1].offset))throw Error('Stops must be ordered from 0% to 100%.');return out;}
function gradientStops(f){return f.stops?checkStops(f.stops):[{offset:0,color:f.colors[0],alpha:1},{offset:f.midpoint,color:f.colors[1],alpha:1},{offset:1,color:f.colors[2],alpha:1}];}
function reverseStops(stops){return checkStops(stops).reverse().map(s=>({...s,offset:1-s.offset}));}
const PATTERNS=Object.freeze(['checker','stripes','diagonal','dots','grid','diamond','weave','brick','custom']);
const patternDefaults=()=>({version:1,type:'checker',foreground:'#242e3d',background:'#e6dccc',foregroundAlpha:1,backgroundAlpha:1,period:48,angle:0,phaseX:0,phaseY:0,tile:''});
function checkPattern(p){
 if(!exact(p,Object.keys(patternDefaults()))||p.version!==1||!PATTERNS.includes(p.type)||!hex(p.foreground)||!hex(p.background)||!num(p.foregroundAlpha,0,1)||!num(p.backgroundAlpha,0,1)||!num(p.period,4,512)||!num(p.angle,-180,180)||!num(p.phaseX,-1,1)||!num(p.phaseY,-1,1)||typeof p.tile!=='string'||(p.type==='custom'?(p.tile.length!==32768||!/^[0-9a-f]+$/.test(p.tile)):p.tile!==''))throw Error('Invalid editable pattern.');
 return {...p,foreground:p.foreground.toLowerCase(),background:p.background.toLowerCase()};
}
const mod=(n,d)=>((n%d)+d)%d;
function patternCoverage(type,x,y){
 const u=mod(x,1),v=mod(y,1),a=mod(u*2,1),b=mod(v*2,1);
 switch(type){
 case 'checker':return (Math.floor(u*2)+Math.floor(v*2))%2;
 case 'stripes':return mod(u*4,1)<.5?1:0;
 case 'diagonal':return mod((u+v)*3,1)<.42?1:0;
 case 'dots':return Math.hypot(a-.5,b-.5)<.24?1:0;
 case 'grid':return Math.min(a,1-a,b,1-b)<.08?1:0;
 case 'diamond':return Math.abs(a-.5)+Math.abs(b-.5)<.36?1:0;
 case 'weave':return Math.floor(u*4)%2===Math.floor(v*4)%2?Number(a<.55):Number(b<.55);
 case 'brick':return mod(v*4,1)<.09||mod(u*2+Math.floor(v*4)*.5,1)<.055?1:0;
 default:throw Error('Unknown procedural pattern.');
 }
}
function patternMatrix(p,b){const t=p.angle*Math.PI/180,c=Math.cos(t),s=Math.sin(t),k=p.period/64;return {a:k*c,b:k*s,c:-k*s,d:k*c,e:b.x+p.period*(c*p.phaseX-s*p.phaseY),f:b.y+p.period*(s*p.phaseX+c*p.phaseY)};}
function tileFromRGBA(data){if(!data||data.length!==16384)throw Error('Expected 64 × 64 RGBA tile.');let out='';for(const v of data){if(!Number.isInteger(v)||v<0||v>255)throw Error('Invalid tile channel.');out+=v.toString(16).padStart(2,'0');}return out;}
const patternCache=new Map();
function patternTile(p){
 const key=JSON.stringify(p.type==='custom'?{type:p.type,tile:p.tile}:{type:p.type,foreground:p.foreground,background:p.background,foregroundAlpha:p.foregroundAlpha,backgroundAlpha:p.backgroundAlpha});let c=patternCache.get(key);if(c)return c;
 c=root.document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),im=q.createImageData(64,64);
 if(p.type==='custom'){for(let i=0;i<im.data.length;i++)im.data[i]=parseInt(p.tile.slice(i*2,i*2+2),16);}
 else{const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),fg=rgb(p.foreground),bg=rgb(p.background);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){const f=patternCoverage(p.type,(x+.5)/64,(y+.5)/64),i=(y*64+x)*4,z=f?fg:bg;im.data[i]=z[0];im.data[i+1]=z[1];im.data[i+2]=z[2];im.data[i+3]=Math.round(255*(f?p.foregroundAlpha:p.backgroundAlpha));}}
 q.putImageData(im,0,0);if(patternCache.size>=16)patternCache.delete(patternCache.keys().next().value);patternCache.set(key,c);return c;
}
function paintPattern(ctx,p,b){const g=ctx.createPattern(patternTile(p),'repeat');if(!g||typeof g.setTransform!=='function')throw Error('Patterns require Canvas pattern transforms.');g.setTransform(patternMatrix(p,b));ctx.fillStyle=g;ctx.fillRect(b.x,b.y,b.width,b.height);}
// Spatial gradient endpoints are normalized by the longest layer dimension.
function checkGeometry(g){if(!exact(g,['x0','y0','x1','y1'])||!Object.values(g).every(v=>num(v,-2,3))||Math.hypot(g.x1-g.x0,g.y1-g.y0)<1e-5)throw Error('Gradient endpoints must be distinct and bounded.');return {...g};}
function gradientAxis(f,b){
 const k=Math.max(b.width,b.height);if(!Number.isFinite(k)||k<=0)throw Error('Invalid gradient bounds.');
 if(f.geometry){const g=checkGeometry(f.geometry);return {x0:b.x+k*g.x0,y0:b.y+k*g.y0,x1:b.x+k*g.x1,y1:b.y+k*g.y1};}
 const cx=b.x+b.width/2,cy=b.y+b.height/2;if(f.kind==='radial')return {x0:cx,y0:cy,x1:b.x+b.width,y1:b.y+b.height};
 const t=f.angle*Math.PI/180,dx=Math.cos(t),dy=Math.sin(t),extent=(Math.abs(dx)*b.width+Math.abs(dy)*b.height)/2;
 return {x0:cx-dx*extent,y0:cy-dy*extent,x1:cx+dx*extent,y1:cy+dy*extent};
}
function geometryFromAxis(axis,b){const k=Math.max(b.width,b.height);if(!Number.isFinite(k)||k<=0)throw Error('Invalid gradient bounds.');return checkGeometry({x0:(axis.x0-b.x)/k,y0:(axis.y0-b.y)/k,x1:(axis.x1-b.x)/k,y1:(axis.y1-b.y)/k});}
function axisPosition(axis,p){const dx=axis.x1-axis.x0,dy=axis.y1-axis.y0,n=dx*dx+dy*dy;if(!Number.isFinite(n)||n<=0)throw Error('Invalid gradient axis.');return Math.max(0,Math.min(1,((p.x-axis.x0)*dx+(p.y-axis.y0)*dy)/n));}
function checkFill(f){if(!exact(f,['kind','colors','midpoint','angle',...(f&&Object.hasOwn(f,'stops')?['stops']:[]),...(f&&Object.hasOwn(f,'pattern')?['pattern']:[]),...(f&&Object.hasOwn(f,'geometry')?['geometry']:[])])||!['solid','linear','radial','pattern'].includes(f.kind)||!Array.isArray(f.colors)||f.colors.length!==3||!f.colors.every(hex)||!num(f.midpoint,.05,.95)||!num(f.angle,-180,180))throw Error('Invalid editable fill.');const q={kind:f.kind,colors:f.colors.map(x=>x.toLowerCase()),midpoint:f.midpoint,angle:f.angle};if(Object.hasOwn(f,'geometry')){if(!['linear','radial'].includes(f.kind))throw Error('Spatial geometry requires a gradient.');q.geometry=checkGeometry(f.geometry);}if(f.kind==='pattern'){if(!Object.hasOwn(f,'pattern')||Object.hasOwn(f,'stops'))throw Error('Pattern fill requires a pattern recipe.');q.pattern=checkPattern(f.pattern);q.colors=[q.pattern.foreground,q.pattern.background,q.pattern.foreground];return q;}if(Object.hasOwn(f,'pattern'))throw Error('Pattern recipe requires pattern fill.');if(Object.hasOwn(f,'stops')){if(f.kind==='solid')throw Error('Solid fills cannot contain gradient stops.');q.stops=checkStops(f.stops);q.colors=[q.stops[0].color,q.stops[Math.floor(q.stops.length/2)].color,q.stops.at(-1).color];}return q;}
function checkAdjustment(a,C){if(!exact(a,['kind','value'])||!kinds.includes(a.kind))throw Error('Invalid adjustment layer.');const step=C.checkStack([{kind:a.kind,value:a.value,enabled:true}])[0];C.requireSupport([step]);return {kind:step.kind,value:step.value};}
function checkLayer(l,C){if(Object.hasOwn(l,'artFill')){if(l.type!=='shape'||l.kind!=='rectangle'||l.callout3d||l.points.length!==2)throw Error('Editable fill requires a rectangular vector layer.');checkFill(l.artFill);}if(l.type==='adjustment'){if(!l.artAdjustment||l.points.length!==1||l.clipBase||l.artFill||l.material||l.creativeFx||l.effectStack?.length||l.layerFx||l.rotation)throw Error('Invalid adjustment layer geometry or appearance.');checkAdjustment(l.artAdjustment,C);}else if(Object.hasOwn(l,'artAdjustment'))throw Error('Adjustment recipe requires an adjustment layer.');if(Object.hasOwn(l,'clipBase')&&(!eligible(l)||typeof l.clipBase!=='string'||!l.clipBase.length||l.clipBase.length>180||/[\x00-\x1f\x7f]/.test(l.clipBase)||l.clipBase===l.id))throw Error('Invalid clipping reference.');return l;}
function requireProject(ls,w,h,mode,C){if(!active(ls))return;if(!Number.isInteger(w)||!Number.isInteger(h)||w*h>16000000||w<1||h<1)throw Error('Professional layer operators support up to 16 MP.');for(const l of ls)if(l.artFill||l.artAdjustment||l.clipBase||l.type==='adjustment')checkLayer(l,C);if(mode!=='layers'&&ls.some(l=>l.type==='adjustment'))throw Error('Convert the protected original to a layer before adding stack adjustments.');}
function candidateMap(nodes){const links=new Map();function walk(list){const earlier=new Map();for(const n of list){if(n.group){walk(n.children);continue;}const l=n.layer;if(!l)continue;links.set(l.id,eligible(l)?[...earlier.values()].filter(x=>eligible(x)&&!x.clipBase):[]);earlier.set(l.id,l);}}walk(nodes);return links;}
function validBase(nodes,id,base){return candidateMap(nodes).get(id)?.some(l=>l.id===base)===true;}
function fillLayer(id,w,h,f){const a=checkFill(f);return {type:'shape',kind:'rectangle',id,name:a.kind==='solid'?'Solid fill':a.kind==='pattern'?'Pattern fill':'Gradient fill',points:[{x:0,y:0,p:1},{x:w,y:h,p:1}],size:1,color:a.colors[0],opacity:1,visible:true,locked:false,vector:{stroke:a.colors[0],strokeWidth:1,fill:a.colors[0],fillEnabled:true},artFill:a};}
function adjustmentLayer(id,a,C){const x=checkAdjustment(a,C);return {type:'adjustment',id,name:C.specs[x.kind].label,points:[{x:0,y:0,p:1}],size:1,color:'#ffffff',opacity:1,visible:true,locked:false,artAdjustment:x};}
function paintFill(ctx,l,bounds){const f=l.artFill,b=bounds(l);if(!b.width||!b.height)return;ctx.save();try{ctx.globalAlpha*=l.opacity??1;if(f.kind==='pattern'){paintPattern(ctx,f.pattern,b);return;}let g=f.colors[0];if(f.kind==='linear'){const v=gradientAxis(f,b);g=ctx.createLinearGradient(v.x0,v.y0,v.x1,v.y1);}else if(f.kind==='radial'){const v=gradientAxis(f,b);g=ctx.createRadialGradient(v.x0,v.y0,0,v.x0,v.y0,f.geometry?Math.hypot(v.x1-v.x0,v.y1-v.y0):Math.hypot(b.width,b.height)/2);}if(f.kind!=='solid'){for(const s of gradientStops(f))g.addColorStop(s.offset,s.color+(s.alpha===1?'':Math.round(s.alpha*255).toString(16).padStart(2,'0')));}ctx.fillStyle=g;ctx.fillRect(b.x,b.y,b.width,b.height);}finally{ctx.restore();}}
const cache=new WeakMap();
function clear(ctx){const a=cache.get(ctx);if(a){for(const c of a)c.width=c.height=1;cache.delete(ctx);}}
function paint(ctx,nodes,draw,C){
 const w=ctx.canvas.width,h=ctx.canvas.height;if(w*h>16000000)throw Error('Professional layer compositor exceeds 16 MP.');
 const a=cache.get(ctx)||[];cache.set(ctx,a);
 function scratch(i){let c=a[i];if(!c){c=root.document.createElement('canvas');a[i]=c;}if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;const q=c.getContext('2d');q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;q.globalCompositeOperation='source-over';q.filter='none';q.shadowColor='transparent';q.clearRect(0,0,w,h);return q;}
 function composite(target,source,alpha=1,blend='source-over'){target.save();try{target.setTransform(1,0,0,1,0,0);target.globalAlpha=alpha;target.globalCompositeOperation=blend;target.filter='none';target.shadowColor='transparent';target.drawImage(source.canvas,0,0);}finally{target.restore();}}
 function adjustment(target,l){const step={...l.artAdjustment,enabled:true},alpha=l.opacity??1;if(alpha===0||!C.active([step]))return;C.requireSupport([step]);const original=scratch(0);original.drawImage(target.canvas,0,0);const corrected=scratch(1);corrected.filter=C.filter([step]);corrected.drawImage(original.canvas,0,0);corrected.filter='none';target.save();try{target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,w,h);}finally{target.restore();}if(alpha<1)composite(target,original,1-alpha);composite(target,corrected,alpha,alpha<1?'lighter':'source-over');}
 function clipped(target,l,base){if(!base||base.visible===false)return;const mask=scratch(0),content=scratch(1);mask.setTransform(target.getTransform());content.setTransform(target.getTransform());const unblend=x=>x.layerFx?{...x,layerFx:{...x.layerFx,blend:'source-over'}}:x;draw(mask,unblend(base));draw(content,unblend(l));content.save();try{content.setTransform(1,0,0,1,0,0);content.globalCompositeOperation='destination-in';content.globalAlpha=1;content.filter='none';content.drawImage(mask.canvas,0,0);}finally{content.restore();}composite(target,content,1,l.layerFx?.blend||'source-over');}
 function visit(target,list,depth){const earlier=new Map();for(const n of list){if(n.group){const g=n.group;if(g.visible!==false&&g.opacity>0){const q=scratch(2+depth);q.setTransform(target.getTransform());visit(q,n.children,depth+1);composite(target,q,g.opacity,g.blend);}continue;}const l=n.layer;if(!l)continue;if(l.visible!==false){if(l.type==='adjustment')adjustment(target,l);else if(l.clipBase){const b=earlier.get(l.clipBase);if(eligible(b)&&!b.clipBase)clipped(target,l,b);}else draw(target,l);}earlier.set(l.id,l);}}
 visit(ctx,nodes,0);
}
const api=Object.freeze({kinds,eligible,active,checkGeometry,gradientAxis,geometryFromAxis,axisPosition,PATTERNS,patternDefaults,checkPattern,patternCoverage,patternMatrix,tileFromRGBA,MAX_STOPS,checkStops,gradientStops,reverseStops,checkFill,checkAdjustment,checkLayer,requireProject,candidateMap,validBase,fillLayer,adjustmentLayer,paintFill,paint,clear});root.MangoArtStack=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
