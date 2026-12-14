/* Wheel and scrub gestures use existing input/change handlers; no alternate editor state. */
(function(root){'use strict';
const d=root.document,C=root.MangoArtInteractionCore;if(!C||!d.body.classList.contains('studio-image'))return;
const KEY='MangoShot.ArtInteraction.v1',defaults={numbers:'hover',canvasWheel:'zoom',scrub:true};let prefs={...defaults};
function validate(x){return {numbers:['hover','focus','off'].includes(x?.numbers)?x.numbers:defaults.numbers,canvasWheel:['zoom','pan','modifier'].includes(x?.canvasWheel)?x.canvasWheel:defaults.canvasWheel,scrub:typeof x?.scrub==='boolean'?x.scrub:true};}
try{prefs=validate(JSON.parse(root.localStorage.getItem(KEY)||'null'));}catch{}
const selector='input[type="number"],input[type="range"]',ready=()=>d.getElementById('art-startup')?.hidden!==false;
function usable(n){return ready()&&n?.matches?.(selector)&&!n.disabled&&!n.readOnly&&!n.closest('[hidden],[inert]')&&n.getClientRects().length>0;}
function spec(n,e){const lo=n.getAttribute('min'),hi=n.getAttribute('max'),raw=n.getAttribute('step');return {min:lo!==null&&lo!==''?Number(lo):n.type==='range'?0:-Infinity,max:hi!==null&&hi!==''?Number(hi):n.type==='range'?100:Infinity,step:raw&&raw!=='any'&&Number(raw)>0?Number(raw):1,shift:!!e.shiftKey,alt:!!e.altKey&&n.type==='number'};}
// Only controllers with established continuous input/change contracts group wheel bursts.
const live=n=>n.dataset.artLive==='true'||n.type==='range'&&(['text-font-size','image-layer-opacity','size','image-tool-opacity','image-shape-radius','image-shape-points'].includes(n.id)||/^image-layer-fx-(blur|x|y)$/.test(n.id)||n.hasAttribute('data-fx-group'));
let burst=null,drag=null,wheelTarget=null,wheelSum=0,wheelTime=0;
function emit(n,type,e={}){n.dispatchEvent(new Event(type,{bubbles:true}));}
function flush(){if(!burst)return;const b=burst;burst=null;clearTimeout(b.timer);if(b.node.isConnected)emit(b.node,'change');}
function update(n,v,e,continuous=false){if(!usable(n)||v===null||Number(n.value)===v)return false;if(burst&&burst.node!==n)flush();n.value=String(v);if(continuous&&live(n)){emit(n,'input',e);if(burst)clearTimeout(burst.timer);burst={node:n,timer:setTimeout(flush,210)};}else{emit(n,'input',e);emit(n,'change',e);}return true;}
function wheel(e){if(e.ctrlKey||e.metaKey||prefs.numbers==='off')return;const n=e.target.closest?.(selector);if(!usable(n)||prefs.numbers==='focus'&&d.activeElement!==n||!e.deltaY)return;
 if(burst&&burst.node!==n)flush();e.preventDefault();e.stopImmediatePropagation();
 const now=performance.now(),delta=C.wheelDelta(e);if(wheelTarget!==n||now-wheelTime>180||Math.sign(wheelSum)!==Math.sign(delta))wheelSum=0;wheelTarget=n;wheelTime=now;wheelSum+=delta;
 const threshold=e.deltaMode===0?80:16;if(Math.abs(wheelSum)<threshold)return;const ticks=Math.min(4,Math.max(1,Math.floor(Math.abs(wheelSum)/threshold))),direction=wheelSum<0?1:-1;wheelSum-=Math.sign(wheelSum)*ticks*threshold;if(Math.abs(wheelSum)>threshold*4)wheelSum=0;
 const value=n.valueAsNumber;if(!Number.isFinite(value))return;const next=C.stepValue(value,direction*ticks,spec(n,e));update(n,next,e,true);
}
d.addEventListener('wheel',wheel,{capture:true,passive:false});
function fieldLabel(e){const label=e.target.closest?.('label');if(!label||e.target.closest('input,select,textarea,button,a,[role="slider"],[contenteditable]'))return null;const n=label.control||label.querySelector(selector);return usable(n)?{label,n}:null;}
d.addEventListener('pointerdown',e=>{flush();if(!prefs.scrub||e.button!==0||e.pointerType==='touch'||e.ctrlKey||e.metaKey)return;const f=fieldLabel(e);if(!f||!Number.isFinite(f.n.valueAsNumber))return;drag={...f,id:e.pointerId,x:e.clientX,start:f.n.valueAsNumber,moved:false,last:f.n.valueAsNumber};},true);
d.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const g=drag,dx=e.clientX-g.x;if(!g.moved&&Math.abs(dx)<4)return;if(!g.moved){g.moved=true;g.label.setPointerCapture?.(e.pointerId);d.body.classList.add('art-scrubbing');}e.preventDefault();e.stopImmediatePropagation();const ticks=Math.trunc(dx/4),value=C.stepValue(g.start,ticks,spec(g.n,e));if(value===null||g.last===value)return;g.last=value;g.n.value=String(value);if(live(g.n))emit(g.n,'input',e);},true);
function end(e,cancel=false){if(!drag||e?.pointerId!=null&&e.pointerId!==drag.id)return;const g=drag;drag=null;d.body.classList.remove('art-scrubbing');if(g.label.hasPointerCapture?.(g.id))g.label.releasePointerCapture(g.id);if(!g.moved)return;if(cancel){g.n.value=String(g.start);if(live(g.n))emit(g.n,'input');}else g.n.value=String(g.last);emit(g.n,'change');if(e?.cancelable){e.preventDefault();e.stopImmediatePropagation();}}
d.addEventListener('pointerup',e=>end(e),true);d.addEventListener('pointercancel',e=>end(e,true),true);d.addEventListener('lostpointercapture',e=>end(e,true),true);d.addEventListener('keydown',e=>{flush();if(drag?.moved&&e.key==='Escape'){end(e,true);e.preventDefault();e.stopImmediatePropagation();}},true);
root.addEventListener('blur',()=>{flush();end(null,true);});d.addEventListener('visibilitychange',()=>{if(d.hidden){flush();end(null,true);}});d.addEventListener('focusin',e=>{if(burst&&burst.node!==e.target)flush();},true);
function set(x){flush();prefs=validate({...prefs,...x});try{root.localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}return {...prefs};}
const dlg=d.getElementById('art-interaction-settings'),launch=d.getElementById('art-interaction-open');if(dlg&&launch){launch.onclick=()=>{if(d.querySelector('dialog[open]'))return;d.getElementById('art-wheel-numbers').value=prefs.numbers;d.getElementById('art-wheel-canvas').value=prefs.canvasWheel;d.getElementById('art-scrub-labels').checked=prefs.scrub;for(const m of d.querySelectorAll('.v06-menu[open]'))m.open=false;dlg.showModal();};d.getElementById('art-interaction-apply').onclick=()=>{set({numbers:d.getElementById('art-wheel-numbers').value,canvasWheel:d.getElementById('art-wheel-canvas').value,scrub:d.getElementById('art-scrub-labels').checked});dlg.close();};d.getElementById('art-interaction-close').onclick=()=>dlg.close();}
root.MangoArtInteraction=Object.freeze({preferences:()=>({...prefs}),set,flush});
})(globalThis);
