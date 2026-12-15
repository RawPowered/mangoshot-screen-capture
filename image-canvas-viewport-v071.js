/* MangoShot v0.7.1 — no-scroll image canvas navigation.
 * Space + left drag or middle-button drag pans; Alt + wheel zooms at pointer. */
(function(root){'use strict';
 if(typeof document==='undefined'||!document.body?.classList?.contains('studio-image'))return;
 const doc=document,body=doc.body,stage=doc.getElementById('workspace');
 const wrap=doc.getElementById('canvas-wrap'),base=doc.getElementById('base');
 const zoom=doc.getElementById('zoom');
 if(!stage||!wrap||!zoom||!base)return;
 const C=root.MangoArtInteractionCore;
 let space=false,hand=false,drag=null,offset={x:0,y:0};
 const ready=()=>root.MangoImageActions?.state?.().ready===true&&doc.getElementById('art-startup')?.hidden!==false;
 const blocked=()=>!ready()||!!doc.querySelector('dialog[open]')||!!root.MangoPrecisionCanvasUIV0748?.editing?.()||root.MangoLayerImageV0712?.state?.().ready===false||body.classList.contains('ux40-sampling');
 const editable=target=>!!target?.closest?.(
  'input,textarea,select,button,a,summary,[contenteditable],[role="textbox"],[role="button"]');
 function paint(){
  wrap.style.transform='translate('+Math.round(offset.x)+'px,'+Math.round(offset.y)+'px)';
 }
 function reset(){offset={x:0,y:0};paint();}
 function center(){if(!ready()||blocked())return false;const r=stage.getBoundingClientRect(),w=wrap.getBoundingClientRect();offset={x:offset.x+(r.left+r.right-w.left-w.right)/2,y:offset.y+(r.top+r.bottom-w.top-w.bottom)/2};paint();return true;}
 function fit(){if(!ready()||blocked())return false;zoom.value='fit';zoom.dispatchEvent(new Event('change',{bubbles:true}));return center();}
 const within=target=>target===stage||target===wrap||wrap.contains?.(target);
 function arm(value){space=!!value;body.classList.toggle('v071-pan-armed',space||hand);}
 function setHand(value){hand=!!value;arm(space);doc.getElementById('art-hand-toggle')?.setAttribute('aria-pressed',String(hand));return true;}
 function end(event){
  if(!drag||event?.pointerId!=null&&event.pointerId!==drag.id)return;
  drag=null;body.classList.remove('v071-panning');
  if(event?.pointerId!=null&&stage.hasPointerCapture?.(event.pointerId))
   stage.releasePointerCapture?.(event.pointerId);
 }
 let pointerFocus=null;
 doc.addEventListener('pointerdown',e=>{pointerFocus=e.button===0?e.target.closest?.('button[data-studio-tool],button[data-ux40-tool],button[data-art-tool],.image-object-select,#art-hand-toggle')||null:null;},true);
 doc.addEventListener('focusin',e=>{if(e.target!==pointerFocus)pointerFocus=null;},true);
 doc.addEventListener('keydown',event=>{
  if(event.key==='Tab')pointerFocus=null;
  if(blocked())return;
  if(event.key==='Escape'){end();arm(false);setHand(false);return;}
  if(event.code!=='Space'&&event.key!==' ')return;
  if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||(editable(event.target)&&event.target!==pointerFocus))return;
  event.preventDefault();arm(true);
 },true);
 doc.addEventListener('keyup',event=>{
  if(event.code==='Space'||event.key===' ')arm(false);
 },true);
 stage.addEventListener('pointerdown',event=>{
  const pan=(event.button===1||((space||hand)&&event.button===0));
  if(blocked()||!pan||!within(event.target)||editable(event.target))return;
  event.preventDefault();event.stopImmediatePropagation();
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,
   originX:offset.x,originY:offset.y};
  stage.setPointerCapture?.(event.pointerId);
  body.classList.add('v071-panning');
 },true);
 stage.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  event.preventDefault();event.stopImmediatePropagation();
  offset={x:drag.originX+event.clientX-drag.x,y:drag.originY+event.clientY-drag.y};
  paint();
 },true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])
  stage.addEventListener(name,end,true);
 root.addEventListener?.('blur',()=>{pointerFocus=null;end();arm(false);});
 const addZoom=(value,label,before)=>{
  if([...zoom.options].some(opt=>opt.value===value))return;
  const node=doc.createElement('option');node.value=value;node.textContent=label;
  if(before)zoom.insertBefore(node,zoom.firstChild);
  else zoom.append(node);
 };
 addZoom('fit-width','Fit width',true);
 addZoom('0.25','25%');
 addZoom('3','300%');
 addZoom('4','400%');
 for(const v of [.0625,.125,.3333,.6667,5,6,8,12,16])addZoom(String(v),Math.round(v*10000)/100+'%');
 const steps=[.0625,.125,.25,.3333,.5,.6667,.75,1,1.5,2,3,4,5,6,8,12,16];
 function zoomBy(direction,x,y){if(!ready()||!C)return false;const old=wrap.getBoundingClientRect(),r=stage.getBoundingClientRect();const current=old.width/base.width,next=C.nextZoom(current,direction,steps);if(!Number.isFinite(next)||Math.abs(next-current)<1e-6)return true;zoom.value=String(next);zoom.dispatchEvent(new Event('change',{bubbles:true}));const after=wrap.getBoundingClientRect();offset=C.anchorOffset(old,after,offset,x??r.left+r.width/2,y??r.top+r.height/2);paint();return true;}
 let wheelSum=0,lastWheel=0;
 stage.addEventListener('wheel',event=>{
  if(blocked()||!C||!within(event.target)||editable(event.target)||event.ctrlKey||event.metaKey)return;
  const mode=root.MangoArtInteraction?.preferences().canvasWheel||'zoom';if(mode==='modifier'&&!event.altKey)return;
  event.preventDefault();event.stopPropagation();
  const delta=C.wheelDelta(event);if(!event.altKey&&(mode==='pan'||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))){offset.x-=event.shiftKey?delta:(event.deltaX||0);if(!event.shiftKey)offset.y-=delta;paint();return;}
  const now=performance.now();if(now-lastWheel>180||Math.sign(wheelSum)!==Math.sign(delta))wheelSum=0;lastWheel=now;wheelSum+=delta;if(Math.abs(wheelSum)<42)return;const sign=Math.sign(wheelSum);wheelSum=0;zoomBy(-sign,event.clientX,event.clientY);
 },{passive:false});
 zoom.addEventListener('change',()=>{
  if(zoom.value==='fit'||zoom.value==='fit-width')reset();
 });
 root.MangoCanvasViewportV071={reset,center,fit,offset:()=>({...offset}),arm,zoomBy,setHand,toggleHand:()=>setHand(!hand),
  panBy:(x,y)=>{offset.x+=Number(x)||0;offset.y+=Number(y)||0;paint();}};
 const hint=doc.getElementById('image-hint');
 if(hint)hint.textContent='Wheel zooms at pointer · Shift+wheel pans · Space+drag / middle-drag pans · numerical wheel adjusts values.';
})(typeof globalThis!=='undefined'?globalThis:this);
