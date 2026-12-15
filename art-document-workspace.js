/* Local open-document navigation: each artwork retains its own real extension tab,
 * undo history, canvas, assets and drafts. No bitmap transfer or project replacement. */
(function(root){'use strict';
const MAX_AGE=6500,MAX_DOCS=48;
function entry(raw,now){if(!raw||!Number.isInteger(raw.id)||raw.id<0||!Number.isInteger(raw.windowId)||raw.windowId<0||typeof raw.name!=='string'||raw.name.length>120||!raw.name.trim()||typeof raw.ready!=='boolean')return null;return {id:raw.id,windowId:raw.windowId,name:raw.name.trim(),ready:raw.ready,seen:now};}
function expire(rows,now,self){return [...rows.values()].filter(x=>x.id===self||now-x.seen<=MAX_AGE).sort((a,b)=>a.id-b.id).slice(0,MAX_DOCS);}
function brushSize(size,tool,scaleX,scaleY){if(![size,scaleX,scaleY].every(x=>Number.isFinite(x)&&x>0)||!['pen','highlighter','erase-brush'].includes(tool))return null;const factor=tool==='highlighter'?5:1;return {width:size*factor*scaleX,height:size*factor*scaleY};}
function tipOutline(size,tool,scaleX,scaleY,profile=null,pressure=1){const s=brushSize(size,tool,scaleX,scaleY);if(!s)return null;const p=profile&&['pen','highlighter'].includes(tool)?profile:null,aspect=p&&p.tip!=='round'?p.aspect:1,angle=(p?.angle||0)*Math.PI/180;
 // Transform the local tip outline in document coordinates, then apply viewport scale.
 const width=s.width/scaleX*pressure,height=s.height/scaleY*aspect*pressure;
 return {width,height,transform:[Math.cos(angle)*scaleX,Math.sin(angle)*scaleY,-Math.sin(angle)*scaleX,Math.cos(angle)*scaleY],square:p?.tip==='square'};}
function installBrushCursor(d,b){const ink=d.getElementById('ink'),workspace=d.getElementById('workspace');if(!ink||!workspace)return;const ring=d.createElementNS('http://www.w3.org/2000/svg','svg');ring.id='art-precision-tip';ring.setAttribute('aria-hidden','true');ring.setAttribute('hidden','');const shape=d.createElementNS(ring.namespaceURI,'path'),outline=d.createElementNS(ring.namespaceURI,'path'),cross=d.createElementNS(ring.namespaceURI,'path');ring.append(shape,outline,cross);d.body.append(ring);let p=null,frame=0;
 const hide=()=>{ring.setAttribute('hidden','');b.classList.remove('art-brush-ring-active');};const clear=()=>{p=null;hide();};
 function paint(){frame=0;const brush=root.MangoBrushImageV0725?.state(),r=ink.getBoundingClientRect(),v=workspace.getBoundingClientRect(),blocked=['v071-pan-armed','v071-panning','ux40-sampling','ux41-editing','art-path-editing','art-brush-adjusting','art-animation-playing','anim-pose-preview','anim-locked-track','anim-empty-frame'];if(!p||!brush||!b.classList.contains('art-clean-shell')||blocked.some(k=>b.classList.contains(k))||d.querySelector('dialog[open]')||root.MangoPrecisionCanvasUIV0748?.editing?.()||p.ctrl||p.x<Math.max(r.left,v.left)||p.x>Math.min(r.right,v.right)||p.y<Math.max(r.top,v.top)||p.y>Math.min(r.bottom,v.bottom)||r.width<=0||r.height<=0){hide();return;}
 const tool=p.eraser?'erase-brush':brush.tool,profile=tool==='erase-brush'?null:brush.preference,pressure=p.down&&p.pen&&profile?root.MangoBrushV0725.widthAt(p.pressure,profile):1;
 const s=tipOutline(brush.size,tool,r.width/ink.width,r.height/ink.height,profile,pressure);if(!s){hide();return;}const rx=s.width/2,ry=s.height/2,[a,c,z,e]=s.transform,extentX=Math.abs(a)*rx+Math.abs(z)*ry,extentY=Math.abs(c)*rx+Math.abs(e)*ry;if(![extentX,extentY].every(Number.isFinite)||extentX>root.innerWidth*2||extentY>root.innerHeight*2){hide();return;}
 const path=extentX<2||extentY<2?'M-4 0H4 M0 -4V4':s.square?'M'+[-rx,-ry].join(' ')+'H'+rx+'V'+ry+'H'+(-rx)+'Z':'M'+rx+' 0 A'+rx+' '+ry+' 0 1 0 '+(-rx)+' 0 A'+rx+' '+ry+' 0 1 0 '+rx+' 0',matrix=extentX<2||extentY<2?'matrix(1 0 0 1 '+p.x+' '+p.y+')':'matrix('+[a,c,z,e,p.x,p.y].join(' ')+')';for(const n of [shape,outline]){n.setAttribute('d',path);n.setAttribute('transform',matrix);}cross.setAttribute('d','M'+(p.x-2)+' '+p.y+'H'+(p.x+2)+' M'+p.x+' '+(p.y-2)+'V'+(p.y+2));ring.style.clipPath='inset('+[Math.max(0,v.top,r.top),Math.max(0,root.innerWidth-Math.min(v.right,r.right)),Math.max(0,root.innerHeight-Math.min(v.bottom,r.bottom)),Math.max(0,v.left,r.left)].map(x=>x+'px').join(' ')+')';ring.removeAttribute('hidden');b.classList.add('art-brush-ring-active');}
 const request=()=>{if(!frame)frame=root.requestAnimationFrame(paint);};
 function pointer(e){if(e.pointerType==='touch'){clear();return;}p={x:e.clientX,y:e.clientY,ctrl:e.ctrlKey||e.metaKey,eraser:!!root.MangoPenInputV0616?.eraserTip?.(e)&&d.getElementById('image-eraser-tip')?.checked!==false,pen:e.pointerType==='pen',down:!!(e.buttons&1),pressure:e.pressure>0?e.pressure:1};request();}
 for(const ev of ['pointermove','pointerdown','pointerup','pointerenter'])ink.addEventListener(ev,pointer,{passive:true});for(const ev of ['pointerleave','pointercancel','lostpointercapture'])ink.addEventListener(ev,clear);root.addEventListener('blur',clear);root.addEventListener('resize',request);d.addEventListener('scroll',request,true);
 for(const ev of ['input','change','click','keydown','keyup','focusin'])d.addEventListener(ev,request,true);new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});if(root.ResizeObserver)new ResizeObserver(request).observe(ink);
 root.MangoBrushCursor=Object.freeze({refresh:request,state:()=>({visible:!ring.hasAttribute('hidden'),tool:root.MangoBrushImageV0725?.state().tool})});
}
if(typeof module==='object'&&module.exports)module.exports={entry,expire,brushSize,tipOutline,MAX_AGE};
const d=root.document,b=d?.body,H=root.MangoImageDocumentV0723,A=root.MangoImageActions;
if(!b?.classList.contains('studio-image')||!H||!A)return;
installBrushCursor(d,b);if(b.classList.contains('art-animation-workspace'))return;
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
function refresh(){frame=0;strip.hidden=!clean();const s=H.state(),ctx=root.MangoArtContextHost?.state(),ls=root.MangoArtLibraryUI?.state();shape.hidden=!clean()||!['rectangle','rounded-rectangle','ellipse','line','arrow','triangle','diamond','pentagon','hexagon','star','speech-bubble'].includes(ctx?.tool);shape.disabled=!root.MangoArtLibraryHost?.state().ready;shape.setAttribute('aria-expanded',String(ls?.visible&&ls.mode==='shapes'));layerMenu.hidden=!clean();layerMenu.querySelectorAll('button').forEach(n=>n.disabled=!s.ready);const t=title();if(t!==localName){localName=t;d.title=t+' — MangoShot Art Studio';announce();}}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const ev of ['input','change','click','pointerup','keydown','focusin'])d.addEventListener(ev,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});new MutationObserver(request).observe(by('status'),{childList:true,characterData:true,subtree:true});new MutationObserver(request).observe(by('art-library-dock'),{attributes:true,attributeFilter:['hidden']});
root.MangoArtDocumentWorkspace=Object.freeze({refresh:request});request();
})(globalThis);
