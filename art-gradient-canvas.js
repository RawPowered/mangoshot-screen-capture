/* On-canvas gradient editing: isolated preview + single authoritative transaction. */
(function(root){'use strict';
const d=root.document,H=root.MangoGradientCanvasHost,C=root.MangoArtStack,by=id=>d.getElementById(id),svg=by('art-gradient-canvas-overlay'),preview=by('art-gradient-canvas-preview'),bar=by('art-gradient-canvas-bar'),ink=by('ink'),launch=by('art-gradient-canvas-open'),panel=by('art-gradient-canvas-panel'),status=by('art-gradient-canvas-status');
if(!H||!C||!svg||!preview||!launch||!panel)return;
const ns='http://www.w3.org/2000/svg',el=(tag,attrs)=>{const e=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
let session=null,draft=null,drag=null,frame=0,watch=0,dirty=false,focus=null;
const clone=x=>JSON.parse(JSON.stringify(x));
function point(e){const r=svg.getBoundingClientRect();return {x:(e.clientX-r.left)*session.width/r.width,y:(e.clientY-r.top)*session.height/r.height};}
function bound(p){const b=session.bounds,k=Math.max(b.width,b.height);return {x:Math.max(b.x-2*k,Math.min(b.x+3*k,p.x)),y:Math.max(b.y-2*k,Math.min(b.y+3*k,p.y))};}
function axis(){return C.gradientAxis(draft,session.bounds);}
function setAxis(v){const geometry=C.geometryFromAxis(v,session.bounds);draft=C.checkFill({...draft,geometry,angle:Math.atan2(v.y1-v.y0,v.x1-v.x0)*180/Math.PI});}
function updateStop(i,p){const stops=C.gradientStops(draft);stops[i].offset=Math.max(stops[i-1].offset,Math.min(stops[i+1].offset,C.axisPosition(axis(),p)));draft=C.checkFill({...draft,stops});}
function handle(x,y,r,role,color,label){return el('circle',{cx:x,cy:y,r,fill:color,stroke:'#ffffff','stroke-width':1.6,'vector-effect':'non-scaling-stroke','data-gradient-handle':role,tabindex:0,role:'slider','aria-label':label});}
function render(){if(!session)return;const old=d.activeElement?.dataset?.gradientHandle;svg.replaceChildren();const v=axis(),s=session,r=svg.getBoundingClientRect(),radius=6/Math.max(.0001,r.width/s.width),stops=C.gradientStops(draft);
svg.setAttribute('viewBox','0 0 '+s.width+' '+s.height);
if(draft.kind==='radial')svg.append(el('circle',{cx:v.x0,cy:v.y0,r:Math.hypot(v.x1-v.x0,v.y1-v.y0),fill:'none',stroke:'#b7ff3c','stroke-width':1,'stroke-dasharray':'5 4','vector-effect':'non-scaling-stroke','pointer-events':'none'}));
svg.append(el('line',{x1:v.x0,y1:v.y0,x2:v.x1,y2:v.y1,stroke:'#10151a','stroke-width':5,'vector-effect':'non-scaling-stroke','pointer-events':'none'}),el('line',{x1:v.x0,y1:v.y0,x2:v.x1,y2:v.y1,stroke:'#b7ff3c','stroke-width':2,'vector-effect':'non-scaling-stroke','pointer-events':'none'}));
for(let i=1;i<stops.length-1;i++){const t=stops[i].offset;const n=handle(v.x0+(v.x1-v.x0)*t,v.y0+(v.y1-v.y0)*t,radius,'stop-'+i,stops[i].color,'Gradient stop '+i);n.setAttribute('aria-valuemin','0');n.setAttribute('aria-valuemax','100');n.setAttribute('aria-valuenow',String(Math.round(t*100)));svg.append(n);}
svg.append(handle(v.x0,v.y0,radius*1.2,'start',stops[0].color,'Gradient origin'),handle(v.x1,v.y1,radius*1.2,'end',stops.at(-1).color,'Gradient endpoint'));
if(old)svg.querySelector('[data-gradient-handle="'+old+'"]')?.focus({preventScroll:true});
status.textContent=draft.kind==='radial'?'Radial · radius '+Math.hypot(v.x1-v.x0,v.y1-v.y0).toFixed(1)+' px':'Linear · '+Math.hypot(v.x1-v.x0,v.y1-v.y0).toFixed(1)+' px · '+(Math.atan2(v.y1-v.y0,v.x1-v.x0)*180/Math.PI).toFixed(1)+'°';
}
function repaint(){frame=0;if(!session)return;try{H.preview(preview,session.id,draft,session.stamp);d.body.classList.add('art-gradient-preview-ready');}catch(e){d.body.classList.remove('art-gradient-preview-ready');status.textContent=e.message;}}
function schedule(){render();if(!frame)frame=root.requestAnimationFrame(repaint);}
function valid(){const s=H.state();return session&&s.ready&&s.id===session.id&&s.stamp===session.stamp;}
function close(){if(!session)return;const restore=focus;session=null;draft=null;drag=null;focus=null;if(frame)root.cancelAnimationFrame(frame);frame=0;svg.setAttribute('hidden','');svg.replaceChildren();preview.hidden=true;bar.hidden=true;d.body.classList.remove('art-gradient-canvas-editing','art-gradient-preview-ready');H.release(preview);refresh();restore?.focus?.({preventScroll:true});}
function open(){if(session||d.querySelector('dialog[open]'))return false;root.MangoArtInteraction?.flush();const s=H.state();if(!s.ready)return false;root.MangoCanvasViewportV071?.setHand(false);session=s;draft=clone(s.fill);dirty=false;focus=d.activeElement;const scale=Math.min(1,1024/Math.max(s.width,s.height));preview.width=Math.max(1,Math.round(s.width*scale));preview.height=Math.max(1,Math.round(s.height*scale));preview.hidden=false;svg.removeAttribute('hidden');bar.hidden=false;d.body.classList.add('art-gradient-canvas-editing');schedule();svg.querySelector('[data-gradient-handle=start]')?.focus({preventScroll:true});refresh();return true;}
function apply(){if(!session)return;try{if(!valid())throw Error('Artwork changed. Cancel and reopen gradient editing.');if(dirty&&JSON.stringify(draft)!==JSON.stringify(session.fill))H.commit(session.id,draft,session.stamp);close();}catch(e){status.textContent=e.message;}}
function changeAxis(role,p,shift,initial,start){const v={...initial};if(role==='new'){v.x0=start.x;v.y0=start.y;v.x1=p.x;v.y1=p.y;}else if(role==='start'){if(draft.kind==='radial'){v.x1+=p.x-v.x0;v.y1+=p.y-v.y0;}v.x0=p.x;v.y0=p.y;}else{v.x1=p.x;v.y1=p.y;}
if(shift&&role!=='start'){const dx=v.x1-v.x0,dy=v.y1-v.y0,a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4,len=Math.hypot(dx,dy);v.x1=v.x0+len*Math.cos(a);v.y1=v.y0+len*Math.sin(a);}
const a=bound({x:v.x0,y:v.y0}),b=bound({x:v.x1,y:v.y1});setAxis({x0:a.x,y0:a.y,x1:b.x,y1:b.y});}
svg.onpointerdown=e=>{if(!session||drag||e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();const p=bound(point(e));drag={pointer:e.pointerId,role:e.target.dataset.gradientHandle||'new',before:clone(draft),axis:axis(),start:p,dirty};svg.setPointerCapture(e.pointerId);};
function move(e){if(!drag||drag.pointer!==e.pointerId)return;const p=bound(point(e));try{if(drag.role.startsWith('stop-'))updateStop(Number(drag.role.slice(5)),p);else changeAxis(drag.role,p,e.shiftKey,drag.axis,drag.start);dirty=true;schedule();}catch{/* Zero-length and out-of-range placements are not committed. */}}
svg.onpointermove=move;svg.onpointerup=e=>{if(drag?.pointer!==e.pointerId)return;move(e);drag=null;};
svg.onpointercancel=svg.onlostpointercapture=e=>{if(drag?.pointer!==e.pointerId)return;draft=drag.before;dirty=drag.dirty;drag=null;schedule();};
svg.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();};
root.addEventListener('keydown',e=>{if(!session||d.querySelector('dialog[open]'))return;if(e.key==='Escape'||e.key==='Enter'&&!e.target.closest?.('button')){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')close();else apply();return;}const role=e.target.dataset?.gradientHandle;if(!role||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();const v=axis(),n=e.shiftKey?10:1,dx=e.key==='ArrowLeft'?-n:e.key==='ArrowRight'?n:0,dy=e.key==='ArrowUp'?-n:e.key==='ArrowDown'?n:0;try{if(role.startsWith('stop-')){const i=Number(role.slice(5)),stops=C.gradientStops(draft);stops[i].offset=Math.max(stops[i-1].offset,Math.min(stops[i+1].offset,stops[i].offset+(dx||dy)*.01));draft=C.checkFill({...draft,stops});}else{const start=role==='start',p={x:(start?v.x0:v.x1)+dx,y:(start?v.y0:v.y1)+dy};changeAxis(role,bound(p),false,v,p);}dirty=true;schedule();}catch(e){status.textContent=e.message;}},true);
by('art-gradient-canvas-apply').onclick=apply;by('art-gradient-canvas-cancel').onclick=close;by('art-gradient-canvas-reverse').onclick=()=>{draft=C.checkFill({...draft,stops:C.reverseStops(C.gradientStops(draft))});dirty=true;schedule();};by('art-gradient-canvas-reset').onclick=()=>{const {geometry,...f}=draft;draft=C.checkFill(f);dirty=true;schedule();};
launch.onclick=panel.onclick=open;
function refresh(){const s=H.state();launch.hidden=!s.ready||!!session||!d.body.classList.contains('art-clean-shell');panel.disabled=!s.ready||!!session;if(session&&!valid())close();}
function later(){if(!watch)watch=root.requestAnimationFrame(()=>{watch=0;refresh();});}
for(const ev of ['click','change','pointerup','keydown'])d.addEventListener(ev,later,true);
if(root.ResizeObserver)new ResizeObserver(()=>{if(session)render();}).observe(by('canvas-wrap'));
root.MangoGradientCanvasUI=Object.freeze({open,refresh,cancel:close,editing:()=>!!session});refresh();
})(globalThis);
