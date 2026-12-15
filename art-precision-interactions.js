/* Precision UI: restricted arithmetic and non-destructive brush preference gestures. */
(function(root){'use strict';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function arithmetic(raw){
 const s=String(raw).trim();if(!s||s.length>96)throw Error('Enter a numeric expression (96 characters max).');
 let i=0,depth=0,operations=0;
 const skip=()=>{while(/\s/.test(s[i]||'')&&i<s.length)i++;};
 function checked(n){if(!Number.isFinite(n)||Math.abs(n)>1e12)throw Error('Expression result is outside the supported range.');return n;}
 function factor(){skip();if(++depth>16)throw Error('Expression nesting limit.');let n;const a=s[i];
  if(a==='+'||a==='-'){i++;n=factor()*(a==='-'?-1:1);}
  else if(a==='('){i++;n=sum();skip();if(s[i++]!==')')throw Error('Missing closing parenthesis.');}
  else{const m=/^(?:\d+(?:\.\d*)?|\.\d+)/.exec(s.slice(i));if(!m)throw Error('Expected a number.');i+=m[0].length;n=Number(m[0]);}
  depth--;return checked(n);}
 function product(){let n=factor();for(;;){skip();const op=s[i];if(op!=='*'&&op!=='/')return n;i++;if(++operations>64)throw Error('Too many operations.');const b=factor();n=checked(op==='*'?n*b:n/b);}}
 function sum(){let n=product();for(;;){skip();const op=s[i];if(op!=='+'&&op!=='-')return n;i++;if(++operations>64)throw Error('Too many operations.');const b=product();n=checked(op==='+'?n+b:n-b);}}
 const n=sum();skip();if(i!==s.length)throw Error('Only numbers, parentheses and + − * / are supported.');return n;
}
function adjustment(start,dx,dy,scale,max=240){if(![start.size,start.hardness,dx,dy,scale,max].every(Number.isFinite)||scale<=0||max<1)throw Error('Invalid brush adjustment.');return {size:clamp(Math.round(start.size+dx/scale),1,max),hardness:clamp(Math.round(start.hardness-dy),0,100)};}
function fit(value,min,max,step){if(!Number.isFinite(value)||value<min||value>max)throw Error('Result is outside field limits.');if(!Number.isFinite(step)||step<=0)return value;const base=Number.isFinite(min)?min:0;const n=base+Math.round((value-base)/step)*step;return Number(clamp(n,min,max).toFixed(10));}
if(typeof module==='object'&&module.exports)module.exports={arithmetic,adjustment,fit};
const d=root.document,b=d?.body,H=root.MangoBrushImageV0725,W=root.MangoArtBrushWorkflow;if(!b?.classList.contains('studio-image')||!H||!W)return;
const by=id=>d.getElementById(id),ink=by('ink'),launcher=by('art-brush-popup-open'),size=by('size'),engine=root.MangoBrushV0725;
const el=(tag,cls,label)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;};
const button=(label,fn)=>{const n=el('button','',label);n.type='button';n.onclick=fn;return n;};
const popup=el('section','art-quick-brush');popup.id='art-quick-brush';popup.hidden=true;popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Quick brush adjustments');d.body.append(popup);
const head=el('header',''),title=el('strong','','Brush adjustments');head.append(title,button('×',()=>close(true)));popup.append(head);
const form=el('div','art-quick-brush-fields'),inputs={};
for(const [key,label,min,max] of [['size','Size',1,240],['hardness','Hardness',0,100],['flow','Flow',5,100]]){const row=el('label',''),n=el('input');n.type='number';n.min=min;n.max=max;n.step=1;n.setAttribute('aria-label',label);n.id='art-quick-'+key;const slider=el('input','art-quick-slider');slider.type='range';slider.id=n.id+'-slider';slider.min=min;slider.max=max;slider.step=1;slider.setAttribute('aria-label',label+' slider');row.append(el('span','',label),slider,n,el('small','',key==='size'?'px':'%'));form.append(row);inputs[key]=n;n._slider=slider;slider.addEventListener('input',()=>n.value=slider.value);slider.addEventListener('change',()=>{n.value=slider.value;n.dispatchEvent(new Event('change',{bubbles:true}));});n.addEventListener('input',()=>{if(n.checkValidity()&&Number.isFinite(n.valueAsNumber))slider.value=n.value;});n.addEventListener('change',()=>{try{if(!n.checkValidity()||!Number.isFinite(n.valueAsNumber))throw Error('Enter a valid value.');if(key==='size')writeSize(n.valueAsNumber);else W.commit(key,n.valueAsNumber);n._slider.value=n.value;status.textContent='';}catch(e){status.textContent=e.message;}sync();});}
const status=el('p','art-quick-brush-status');status.setAttribute('role','status');
popup.append(form,button('Brush settings…',()=>{close(false);root.MangoBrushStudioV0725?.open();}),button('Brush presets…',()=>{close(false);root.MangoArtLibraryUI?.open('brushes','modal');}),el('small','','Alt + right-drag: size / hardness · Shift + right-click: artwork menu'),status);
const hud=el('div','art-brush-adjust-hud');hud.hidden=true;hud.setAttribute('aria-hidden','true');const hudRing=el('div','art-brush-adjust-ring'),hudText=el('div','art-brush-adjust-text');hud.append(hudRing,hudText);d.body.append(hud);
let gesture=null,suppressUntil=0,returnFocus=null,frame=0;
function available(){const s=H.state();return b.classList.contains('art-clean-shell')&&['pen','highlighter'].includes(s.tool)&&W.permitted()&&!b.classList.contains('v071-pan-armed')&&!b.classList.contains('ux40-sampling');}
function writeSize(n){if(!available())throw Error('Finish the current edit first.');root.MangoArtInteraction?.flush();size.value=String(clamp(Math.round(n),Number(size.min),Number(size.max)));for(const t of ['input','change'])size.dispatchEvent(new Event(t,{bubbles:true}));}
function sync(){const s=H.state(),p=s.preference||engine.defaults();for(const [k,v] of Object.entries({size:s.size,hardness:Math.round(p.hardness*100),flow:Math.round(p.flow*100)})){const n=inputs[k];if(d.activeElement!==n||popup.hidden)n.value=String(v);if(d.activeElement!==n._slider||popup.hidden)n._slider.value=String(v);}inputs.size.max=inputs.size._slider.max=size.max;}
function close(focus){if(popup.hidden)return;popup.hidden=true;launcher.setAttribute('aria-expanded','false');if(focus)returnFocus?.focus?.();returnFocus=null;}
function show(x,y){if(!available())return false;root.MangoArtInteraction?.flush();returnFocus=d.activeElement;sync();popup.hidden=false;status.textContent='';const r=popup.getBoundingClientRect();popup.style.left=clamp(x,6,Math.max(6,root.innerWidth-r.width-6))+'px';popup.style.top=clamp(y,6,Math.max(6,root.innerHeight-r.height-6))+'px';launcher.setAttribute('aria-expanded','true');inputs.size.focus();inputs.size.select();return true;}
launcher.onclick=()=>{if(!popup.hidden){close(true);return;}const r=launcher.getBoundingClientRect();show(r.left,r.bottom+5);};
function refresh(){frame=0;const s=H.state(),visible=b.classList.contains('art-clean-shell')&&['pen','highlighter'].includes(s.tool);launcher.hidden=!visible;launcher.disabled=!available();if(!available())close(false);}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
ink.addEventListener('contextmenu',ev=>{if(gesture||performance.now()<suppressUntil){ev.preventDefault();ev.stopImmediatePropagation();return;}if(!ev.shiftKey&&!ev.altKey&&show(ev.clientX,ev.clientY)){ev.preventDefault();ev.stopImmediatePropagation();}},true);
ink.addEventListener('pointerdown',ev=>{if(ev.button!==2||!ev.altKey||ev.pointerType==='touch'||!available())return;ev.preventDefault();ev.stopImmediatePropagation();close(false);root.MangoArtInteraction?.flush();const s=H.state(),r=ink.getBoundingClientRect(),scale=r.width/ink.width;if(!Number.isFinite(scale)||scale<=0)return;gesture={id:ev.pointerId,x:ev.clientX,y:ev.clientY,scale,tool:s.tool,start:{size:s.size,hardness:Math.round((s.preference||engine.defaults()).hardness*100)},next:null};try{ink.setPointerCapture(ev.pointerId);}catch{}suppressUntil=performance.now()+500;paint(gesture.start);},true);
function paint(v){const g=gesture;if(!g)return;const diameter=Math.min(root.innerWidth*2,Math.max(2,v.size*g.scale*(g.tool==='highlighter'?5:1)));hudRing.style.width=hudRing.style.height=diameter+'px';hudRing.style.background='radial-gradient(circle,#d7e6f533 '+v.hardness+'%,transparent 100%)';hud.style.left=g.x+'px';hud.style.top=g.y+'px';hudText.textContent=v.size+' px · '+v.hardness+'% hardness';hud.hidden=false;b.classList.add('art-brush-adjusting');}
ink.addEventListener('pointermove',ev=>{if(gesture?.id!==ev.pointerId)return;ev.preventDefault();ev.stopImmediatePropagation();gesture.next=adjustment(gesture.start,ev.clientX-gesture.x,ev.clientY-gesture.y,gesture.scale,Number(size.max));paint(gesture.next);},true);
function end(ev,commit){if(!gesture||ev?.pointerId!=null&&ev.pointerId!==gesture.id)return;const g=gesture;gesture=null;hud.hidden=true;b.classList.remove('art-brush-adjusting');suppressUntil=performance.now()+500;try{if(ink.hasPointerCapture(g.id))ink.releasePointerCapture(g.id);}catch{}if(commit&&g.next&&available()&&H.state().tool===g.tool){try{if(g.next.hardness!==g.start.hardness)W.commit('hardness',g.next.hardness);if(g.next.size!==g.start.size)writeSize(g.next.size);}catch(e){by('status').textContent=e.message;}}}
ink.addEventListener('pointerup',e=>{if(gesture?.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();end(e,true);},true);
for(const ev of ['pointercancel','lostpointercapture'])ink.addEventListener(ev,e=>end(e,false));
d.addEventListener('pointerdown',e=>{if(!popup.hidden&&!popup.contains(e.target)&&e.target!==launcher&&!launcher.contains(e.target))close(false);},true);
root.addEventListener('blur',()=>{end(null,false);close(false);});root.addEventListener('resize',()=>{end(null,false);close(false);});
d.addEventListener('keydown',e=>{if(e.key==='Escape'&&(gesture||!popup.hidden)){e.preventDefault();e.stopImmediatePropagation();end(null,false);close(true);}},true);
for(const ev of ['click','change','pointerup','keydown','focusin'])d.addEventListener(ev,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});
// Numeric inputs keep native number semantics and wheel/scrub support. "=" opens a bounded expression editor.
const expr=el('dialog','art-expression-dialog');expr.setAttribute('aria-label','Calculate numeric value');const heading=el('strong','','Calculate value'),field=el('input');field.type='text';field.maxLength=96;field.placeholder='e.g. (50 + 10) * 2';field.setAttribute('aria-label','Numeric expression');const err=el('p','');err.setAttribute('role','status');const actions=el('div','art-expression-actions');let source=null,stamp=null;
function calculate(){try{if(!source?.isConnected||source.disabled||root.MangoArtContextHost?.state().stamp!==stamp)throw Error('Editing context changed. Reopen calculation.');const read=(a,fallback)=>source.hasAttribute(a)&&source.getAttribute(a)!==''?Number(source.getAttribute(a)):fallback;const n=fit(arithmetic(field.value),read('min',-Infinity),read('max',Infinity),read('step',source.type==='number'?1:NaN));const target=source;expr.close();target.value=String(n);for(const ev of ['input','change'])target.dispatchEvent(new Event(ev,{bubbles:true}));}catch(e){err.textContent=e.message;}}
actions.append(button('Cancel',()=>expr.close()),button('Apply',calculate));expr.append(heading,field,el('small','','Numbers, parentheses, + − × ÷ (type * and /)'),err,actions);d.body.append(expr);
expr.addEventListener('close',()=>{source?.focus();source=null;});field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();calculate();}});
d.addEventListener('keydown',e=>{const n=e.target;if(!b.classList.contains('art-clean-shell')||e.key!=='='||!n?.matches?.('#art-context-fields input[type=number],#art-brush-quick input[type=number]')||n.disabled||d.querySelector('dialog[open]'))return;e.preventDefault();e.stopImmediatePropagation();root.MangoArtInteraction?.flush();source=n;stamp=root.MangoArtContextHost?.state().stamp;field.value=n.value;err.textContent='';expr.showModal();field.focus();field.select();},true);
request();
})(globalThis);
