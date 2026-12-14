/* Inspector refinement: use the existing panel layout, layer stack and color state. */
(function(root){'use strict';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function sideWidth(start,delta,viewport){return clamp(Math.round(start-delta),260,Math.max(260,Math.min(520,viewport-330)));}
function layerShare(start,delta,height){return clamp(start-delta/Math.max(1,height),.22,.65);}
const core={sideWidth,layerShare};if(typeof module==='object'&&module.exports)module.exports=core;
const d=root.document,b=d?.body;if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace'))return;
const q=s=>d.querySelector(s),by=id=>d.getElementById(id),inspector=q('.image-inspector'),dock=q('.ci-layer-dock-v0720'),layout=root.MangoProfessionalUIV070,color=by('art-color-hub'),toolbar=q('.image-layer-toolbar'),clipboard=q('.image-layer-clipboard-tools');
if(!inspector||!dock||!layout||!color||!toolbar||!clipboard)return;
const enabled=()=>b.classList.contains('art-clean-shell');
const store='MangoShot.ArtInspectorShare.v1';let share=.36;try{const raw=root.localStorage.getItem(store);if(raw!==null&&Number.isFinite(Number(raw)))share=clamp(Number(raw),.22,.65);}catch{}
const create=(tag,cls)=>{const n=d.createElement(tag);n.className=cls;return n;};
function separator(cls,label,orientation){const n=create('div',cls);n.tabIndex=0;n.setAttribute('role','separator');n.setAttribute('aria-label',label);n.setAttribute('aria-orientation',orientation);return n;}
const side=separator('art-inspector-resize','Resize Properties panel','vertical'),split=separator('art-layer-resize','Resize Layers panel','horizontal');
side.setAttribute('aria-valuemin','260');side.setAttribute('aria-valuemax','520');split.setAttribute('aria-valuemin','22');split.setAttribute('aria-valuemax','65');
inspector.prepend(side);dock.prepend(split);
function syncSide(){side.setAttribute('aria-valuenow',String(layout.layout().side));}
function applyShare(value,save=true){share=clamp(value,.22,.65);dock.style.setProperty('--art-layer-share',(share*100).toFixed(2)+'%');split.setAttribute('aria-valuenow',String(Math.round(share*100)));if(save)try{root.localStorage.setItem(store,String(share));}catch{}}
applyShare(share,false);syncSide();
function drag(handle,axis,initial,apply,finish){
 let session=null;handle.addEventListener('pointerdown',e=>{if(e.button!==0||!enabled())return;e.preventDefault();handle.focus();handle.setPointerCapture(e.pointerId);session={id:e.pointerId,from:axis==='x'?e.clientX:e.clientY,start:initial()};b.classList.add('art-panel-resizing');});
 handle.addEventListener('pointermove',e=>{if(session?.id!==e.pointerId)return;apply(session.start,(axis==='x'?e.clientX:e.clientY)-session.from);});
 function end(e,cancel=false){if(session?.id!==e.pointerId)return;const start=session.start;session=null;b.classList.remove('art-panel-resizing');if(cancel)apply(start,0);finish?.();}
 handle.addEventListener('pointerup',e=>end(e));handle.addEventListener('pointercancel',e=>end(e,true));handle.addEventListener('lostpointercapture',e=>end(e));
}
let pending=null,resizeFrame=0;
function setSide(width){pending=width;if(!resizeFrame)resizeFrame=root.requestAnimationFrame(()=>{resizeFrame=0;if(pending===null)return;const n=pending;pending=null;layout.setLayout({side:n});syncSide();});}
drag(side,'x',()=>layout.layout().side,(start,delta)=>setSide(sideWidth(start,delta,root.innerWidth)));
drag(split,'y',()=>share,(start,delta)=>applyShare(layerShare(start,delta,inspector.clientHeight),false),()=>applyShare(share));
side.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const start=layout.layout().side,delta=e.key==='ArrowLeft'?-(e.shiftKey?40:10):e.key==='ArrowRight'?(e.shiftKey?40:10):e.key==='Home'?1000:-1000;setSide(sideWidth(start,delta,root.innerWidth));});
split.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();applyShare(e.key==='Home'?.22:e.key==='End'?.65:share+(e.key==='ArrowUp'?.03:-.03));});
side.addEventListener('dblclick',()=>setSide(310));split.addEventListener('dblclick',()=>applyShare(.36));
// Keep a single original layer toolbar, with layers when pinned. Restore the exact nodes in legacy mode.
const mark=d.createComment('Original layer creation toolbar');toolbar.before(mark);
const clipMark=d.createComment('Original layer clipboard toolbar');clipboard.before(clipMark);
const disclosure=create('details','art-layer-clipboard');const summary=create('summary','');summary.textContent='Layer clipboard';disclosure.append(summary);clipMark.after(disclosure);
const preview=create('span','art-color-preview');preview.setAttribute('aria-hidden','true');const back=create('span','art-color-back'),front=create('span','art-color-front');preview.append(back,front);color.querySelector('summary')?.append(preview);
function sync(){
 const clean=enabled();if(clean){if(!dock.hidden){if(toolbar.parentNode!==dock)dock.append(toolbar);}else if(toolbar.previousSibling!==mark)mark.after(toolbar);if(clipboard.parentNode!==disclosure)disclosure.append(clipboard);}
 else{if(toolbar.previousSibling!==mark)mark.after(toolbar);if(clipboard.previousSibling!==clipMark)clipMark.after(clipboard);}
 const state=root.MangoArtContextUI?.colors();if(state){front.style.backgroundColor=state.primary;back.style.backgroundColor=state.secondary;preview.title='Foreground '+state.primary.toUpperCase()+' · Background '+state.secondary.toUpperCase();}
 syncSide();
}
let frame=0;function request(){if(!frame)frame=root.requestAnimationFrame(()=>{frame=0;sync();});}
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class','style']});new MutationObserver(request).observe(dock,{attributes:true,attributeFilter:['hidden']});
for(const ev of ['input','change','click','pointerup','keydown'])d.addEventListener(ev,request,true);
root.addEventListener('resize',request);sync();
root.MangoArtInspectorRefinement=Object.freeze({sideWidth,layerShare,refresh:request,share:()=>share,setShare:value=>{if(Number.isFinite(value))applyShare(value);}});
})(globalThis);
