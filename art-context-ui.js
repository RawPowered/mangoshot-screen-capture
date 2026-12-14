/* Contextual command strip: forwards to original editor controls, never owns document data. */
(function(root){'use strict';
const d=root.document,C=root.MangoArtContextCore,H=root.MangoArtContextHost,bar=d.getElementById('art-context-bar'),fields=d.getElementById('art-context-fields'),title=d.getElementById('art-context-title');if(!C||!H||!bar)return;
const by=id=>d.getElementById(id),controls=new Map(),labels={'image-layer-x':'X','image-layer-y':'Y','image-layer-width':'W','image-layer-height':'H','image-layer-rotation-v0715':'Angle','image-layer-opacity':'Opacity','color':'Stroke','size':'Size','image-tool-opacity':'Opacity','image-shape-fill-enabled':'Fill','image-shape-fill':'Color','text-font-family':'Font','text-font-size':'Size','text-font-weight':'Weight','text-fill-color':'Color','image-mask-feather':'Feather'};
const units={'image-layer-x':'px','image-layer-y':'px','image-layer-width':'px','image-layer-height':'px','image-layer-rotation-v0715':'°','image-layer-opacity':'%','size':'px','image-tool-opacity':'%','text-font-size':'px','image-mask-feather':'px'};
const liveIds=new Set(['image-layer-opacity','size','image-tool-opacity','text-font-size']);
const names={empty:'No artwork',multiple:'Multiple layers',adjustment:'Adjustment',type:'Typography',mask:'Mask brush',fill:'Fill layer',vector:'Vector object',transform:'Transform',shape:'Shape',drawing:'Drawing',select:'Selection'};
function send(src,type){src.dispatchEvent(new Event(type,{bubbles:true}));}
function field(id){const source=by(id);if(!source)return null;const label=d.createElement('label');label.className='art-context-field';const caption=d.createElement('span');caption.textContent=labels[id]||id;label.append(caption);
 const p=d.createElement(source.tagName==='SELECT'?'select':'input');p.id='art-context-'+id;p.setAttribute('aria-label',(labels[id]||id)+' contextual control');if(source.tagName!=='SELECT'){p.type=source.type==='range'?'number':source.type;for(const a of ['min','max','step'])if(source.hasAttribute(a))p.setAttribute(a,source.getAttribute(a));if(source.type==='range'&&!p.hasAttribute('step'))p.step='1';if(liveIds.has(id))p.dataset.artLive='true';}label.append(p);if(units[id]){const u=d.createElement('small');u.textContent=units[id];label.append(u);}
 let forwarded=false;function write(type){const src=by(id);if(!src||src.disabled||p.disabled)return;if(p.type==='number'&&(!Number.isFinite(p.valueAsNumber)||p.validity.rangeUnderflow||p.validity.rangeOverflow))return;if(p.type==='checkbox')src.checked=p.checked;else src.value=p.value;send(src,type);}
 p.addEventListener('input',e=>{if(liveIds.has(id)&&!e.isTrusted){write('input');forwarded=true;}});
 p.addEventListener('change',()=>{if(!forwarded){write('input');}write('change');forwarded=false;request();});
 p.addEventListener('blur',()=>request());
 function sync(){const src=by(id);if(!src)return;p.disabled=src.disabled||!H.state().ready;if(p.tagName==='SELECT'){const sig=JSON.stringify([...src.options].map(o=>[o.value,o.textContent,o.disabled]));if(p.dataset.options!==sig){p.replaceChildren(...[...src.options].map(o=>{const n=d.createElement('option');n.value=o.value;n.textContent=o.textContent;n.disabled=o.disabled;return n;}));p.dataset.options=sig;}}else for(const a of ['min','max','step'])if(src.hasAttribute(a))p.setAttribute(a,src.getAttribute(a));if(d.activeElement===p||forwarded)return;if(p.type==='checkbox')p.checked=src.checked;else if(p.value!==src.value)p.value=src.value;}
 return {label,p,sync};
}
let active='',frame=0;function refresh(){frame=0;const s=H.state(),m=C.context(s),sig=m.kind+':'+m.fields.join(',');if(active!==sig){root.MangoArtInteraction?.flush();active=sig;fields.replaceChildren();for(const id of m.fields){if(!controls.has(id))controls.set(id,field(id));const x=controls.get(id);if(x)fields.append(x.label);}}for(const id of m.fields)controls.get(id)?.sync();title.textContent=s.layer?.name||names[m.kind];title.title=s.layer?.name||names[m.kind];bar.dataset.context=m.kind;by('art-context-more').disabled=!s.ready;by('art-context-more').textContent=m.kind==='type'?'Type panel':m.kind==='drawing'||m.kind==='shape'?'Tool panel':m.kind==='mask'?'Mask panel':'Layer panel';by('art-context-fg').value=by('color').value;by('art-context-bg').value=secondary;for(const id of ['art-context-fg','art-context-bg','art-context-swap','art-context-reset'])by(id).disabled=!s.ready||!!s.layer?.locked;}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
let secondary='#ffffff';try{const v=root.localStorage.getItem('MangoShot.ArtSecondary.v1');if(/^#[0-9a-f]{6}$/i.test(v))secondary=v;}catch{}
function persist(){try{root.localStorage.setItem('MangoShot.ArtSecondary.v1',secondary);}catch{}}
function primary(v){const src=by('color');if(src.disabled)return false;src.value=v;send(src,'input');send(src,'change');return true;}
function command(id){const s=H.state();if(!s.ready||s.layer?.locked)return false;root.MangoArtInteraction?.flush();const a=C.palette(by('color').value,secondary,id);if(!primary(a.primary))return false;secondary=a.secondary;persist();request();return true;}
by('art-context-fg').onchange=e=>{primary(e.target.value);request();};
by('art-context-bg').onchange=e=>{secondary=e.target.value;persist();request();};
by('art-context-swap').onclick=()=>command('swap');by('art-context-reset').onclick=()=>command('reset');
by('art-context-more').onclick=()=>{const k=bar.dataset.context;H.show(k==='type'?'type':k==='drawing'||k==='shape'?'tools':k==='mask'?'mask':'layers');};
for(const e of ['input','change','click','pointerup','keydown','focusout'])d.addEventListener(e,request,true);
root.MangoArtContextUI=Object.freeze({refresh:request,command});request();
})(globalThis);
