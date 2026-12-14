/* Local open-document navigation: each artwork retains its own real extension tab,
 * undo history, canvas, assets and drafts. No bitmap transfer or project replacement. */
(function(root){'use strict';
const MAX_AGE=6500,MAX_DOCS=48;
function entry(raw,now){if(!raw||!Number.isInteger(raw.id)||raw.id<0||!Number.isInteger(raw.windowId)||raw.windowId<0||typeof raw.name!=='string'||raw.name.length>120||!raw.name.trim()||typeof raw.ready!=='boolean')return null;return {id:raw.id,windowId:raw.windowId,name:raw.name.trim(),ready:raw.ready,seen:now};}
function expire(rows,now,self){return [...rows.values()].filter(x=>x.id===self||now-x.seen<=MAX_AGE).sort((a,b)=>a.id-b.id).slice(0,MAX_DOCS);}
function brushSize(size,tool,scaleX,scaleY){if(![size,scaleX,scaleY].every(x=>Number.isFinite(x)&&x>0)||!['pen','highlighter'].includes(tool))return null;const factor=tool==='highlighter'?5:1;return {width:size*factor*scaleX,height:size*factor*scaleY};}
if(typeof module==='object'&&module.exports)module.exports={entry,expire,brushSize,MAX_AGE};
const d=root.document,b=d?.body,H=root.MangoImageDocumentV0723,A=root.MangoImageActions;
if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace')||!H||!A)return;
const by=id=>d.getElementById(id),strip=by('art-document-strip'),list=by('art-document-list'),newButton=by('art-document-new'),shape=by('art-shape-context-open'),layerMenu=by('art-layer-create'),ink=by('ink');
if(!strip||!list||!newButton||!shape||!layerMenu||!ink)return;
const api=root.browser||root.chrome,rows=new Map(),channel=typeof root.BroadcastChannel==='function'?new root.BroadcastChannel('MangoShot.open-artwork.v1'):null;
let self=null,windowId=null,frame=0,last='',lastGeneration=null,localName='Untitled image',timer=null;
const clean=()=>b.classList.contains('art-clean-shell');
function title(){const name=root.MangoImageDocumentUIV0723?.name()||'Untitled image',s=H.state();return name==='Untitled image'?(s.hasDocument?'Untitled · '+s.width+' × '+s.height:'New artwork'):name;}
function send(kind,row){try{channel?.postMessage({kind,row});}catch{}}
function announce(){if(self===null)return;const s=H.state(),row=entry({id:self,windowId,name:title(),ready:s.hasDocument},Date.now());rows.set(self,row);send('present',row);render();}
function render(){const now=Date.now();for(const [id,x] of rows)if(id!==self&&now-x.seen>MAX_AGE)rows.delete(id);const values=expire(rows,now,self);if(self!==null&&!values.some(x=>x.id===self)&&rows.has(self)){values.pop();values.push(rows.get(self));values.sort((a,b)=>a.id-b.id);}
 const sig=JSON.stringify(values.map(x=>[x.id,x.name,x.ready]));if(sig===last)return;last=sig;
 const focused=d.activeElement?.dataset?.artDocumentId;list.replaceChildren();
 for(const x of values){const n=d.createElement('button');n.type='button';n.className='art-document-tab';n.dataset.artDocumentId=String(x.id);n.textContent=x.name;n.title=x.name+(x.id===self?' · Current artwork':' · Switch to artwork');if(x.id===self)n.setAttribute('aria-current','page');else n.onclick=()=>switchTo(x);list.append(n);}
 if(focused)[...list.children].find(n=>n.dataset.artDocumentId===focused)?.focus();
}
async function call(obj,name,...args){if(root.browser)return obj[name](...args);return new Promise((resolve,reject)=>obj[name](...args,result=>{const error=api.runtime.lastError;error?reject(Error(error.message)):resolve(result);}));}
async function switchTo(x){try{await call(api.tabs,'update',x.id,{active:true});if(api.windows?.update)await call(api.windows,'update',x.windowId,{focused:true});}catch{rows.delete(x.id);render();}}
if(channel){channel.onmessage=e=>{const m=e.data;if(m?.kind==='hello'){announce();return;}const x=entry(m?.row,Date.now());if(!x||x.id===self)return;if(m.kind==='leave')rows.delete(x.id);else if(m.kind==='present')rows.set(x.id,x);else return;render();};}
if(api?.tabs?.getCurrent)call(api.tabs,'getCurrent').then(t=>{if(!t||!Number.isInteger(t.id)||!Number.isInteger(t.windowId))return;self=t.id;windowId=t.windowId;announce();send('hello');timer=root.setInterval(announce,1800);}).catch(()=>{});
root.addEventListener('pagehide',()=>{if(self!==null)send('leave',{id:self,windowId,name:title(),ready:H.state().hasDocument});if(timer)root.clearInterval(timer);});
root.addEventListener('pageshow',e=>{if(e.persisted&&self!==null){announce();send('hello');if(timer)root.clearInterval(timer);timer=root.setInterval(announce,1800);}});
newButton.onclick=()=>by('art-new-menu')?.click();
list.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const items=[...list.children],i=items.indexOf(d.activeElement);if(i<0)return;e.preventDefault();e.stopPropagation();items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowRight'?1:-1)+items.length)%items.length]?.focus();});
shape.onclick=()=>{const L=root.MangoArtLibraryUI,s=L?.state();if(s?.visible&&s.mode==='shapes'&&s.presentation==='dock'){L.close();shape.focus();}else L?.open('shapes');request();};
layerMenu.addEventListener('click',e=>{const n=e.target.closest?.('[data-art-layer-create]');if(!n)return;layerMenu.open=false;const kind=n.dataset.artLayerCreate;if(kind==='shape'){root.MangoArtLibraryUI?.open('shapes');return;}root.MangoArtContextHost?.show('layers');const panel=by('art-stack-controls');panel.open=true;const field=by(kind==='fill'?'art-fill-kind':'art-adjust-kind');field?.scrollIntoView({block:'nearest'});field?.focus();});
d.addEventListener('pointerdown',e=>{if(layerMenu.open&&!layerMenu.contains(e.target))layerMenu.open=false;},true);
layerMenu.addEventListener('keydown',e=>{if(e.key==='Escape'){layerMenu.open=false;layerMenu.querySelector('summary')?.focus();e.stopPropagation();}});
// Screen-space nominal brush outline, using the current rendered canvas bounds.
const ring=d.createElement('div');ring.className='art-brush-cursor';ring.hidden=true;ring.setAttribute('aria-hidden','true');d.body.append(ring);let point=null;
function hide(){point=null;ring.hidden=true;b.classList.remove('art-brush-ring-active');}
function paint(){
 const brush=root.MangoBrushImageV0725?.state(),r=ink.getBoundingClientRect(),p=point;
 if(!clean()||!p||!brush?.ready||b.classList.contains('v071-pan-armed')||b.classList.contains('v071-panning')||b.classList.contains('ux40-sampling')||b.classList.contains('ux41-editing')||b.classList.contains('art-path-editing')||root.MangoPrecisionCanvasUIV0748?.editing?.()||d.querySelector('dialog[open]')||p.ctrl||p.eraser||p.x<r.left||p.x>r.right||p.y<r.top||p.y>r.bottom){ring.hidden=true;b.classList.remove('art-brush-ring-active');return;}
 const s=brushSize(brush.size,brush.tool,r.width/ink.width,r.height/ink.height);if(!s||s.width<2||s.height<2||s.width>root.innerWidth*2||s.height>root.innerHeight*2){ring.hidden=true;b.classList.remove('art-brush-ring-active');return;}
 const profile=brush.preference,aspect=profile&&profile.tip!=='round'?profile.aspect:1;
 Object.assign(ring.style,{left:p.x+'px',top:p.y+'px',width:s.width+'px',height:s.height*aspect+'px',borderRadius:profile?.tip==='square'?'1px':'50%',transform:'translate(-50%,-50%) rotate('+(profile?.angle||0)+'deg)'});
 ring.hidden=false;b.classList.add('art-brush-ring-active');
}
ink.addEventListener('pointermove',e=>{if(e.pointerType==='touch'){hide();return;}point={x:e.clientX,y:e.clientY,ctrl:e.ctrlKey||e.metaKey,eraser:!!root.MangoPenInputV0616?.eraserTip?.(e)};paint();},{passive:true});
for(const ev of ['pointerleave','pointercancel'])ink.addEventListener(ev,hide);
root.addEventListener('blur',hide);root.addEventListener('resize',hide);d.addEventListener('scroll',hide,true);d.addEventListener('keydown',e=>{if(e.key===' '||e.ctrlKey||e.metaKey)hide();},true);
function refresh(){frame=0;strip.hidden=!clean();const s=H.state(),ctx=root.MangoArtContextHost?.state(),ls=root.MangoArtLibraryUI?.state();shape.hidden=!clean()||!['rectangle','rounded-rectangle','ellipse','line','arrow','triangle','diamond','pentagon','hexagon','star','speech-bubble'].includes(ctx?.tool);shape.disabled=!root.MangoArtLibraryHost?.state().ready;shape.setAttribute('aria-expanded',String(ls?.visible&&ls.mode==='shapes'));layerMenu.hidden=!clean();layerMenu.querySelectorAll('button').forEach(n=>n.disabled=!s.ready);const t=title();if(t!==localName){localName=t;d.title=t+' — MangoShot Art Studio';announce();}paint();}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const ev of ['input','change','click','pointerup','keydown','focusin'])d.addEventListener(ev,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});new MutationObserver(request).observe(by('status'),{childList:true,characterData:true,subtree:true});new MutationObserver(request).observe(by('art-library-dock'),{attributes:true,attributeFilter:['hidden']});
root.MangoArtDocumentWorkspace=Object.freeze({refresh:request});request();
})(globalThis);
