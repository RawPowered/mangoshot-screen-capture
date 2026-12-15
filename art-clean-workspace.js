/* v0.9.14: presentation shell only; all editing commands remain owned by existing controllers. */
(function(root){
'use strict';
const d=root.document,b=d?.body,by=id=>d.getElementById(id),q=s=>d.querySelector(s);
if(!b?.classList.contains('studio-image'))return;
const menu=q('.v06-menu-bar'),rail=q('.art-fixed-rail'),transport=q('.studio-transport'),footer=q('.image-monitor .monitor-controls'),options=q('.v070-options-bar'),settings=q('.v070-settings'),copy=by('copy-image'),status=by('status'),meta=by('image-meta');
if(!menu||!rail||!transport||!footer||!options||!settings||!copy||!status||!meta)return;
const densityKey='MangoShot.ArtToolRail.v1';let density='double';try{if(root.localStorage.getItem(densityKey)==='single')density='single';}catch{}
const key='MangoShot.ArtCleanShell.v1',animation=b.classList.contains('art-animation-workspace');
let enabled=true;try{if(root.localStorage.getItem(key)==='legacy')enabled=false;}catch{}
const origins=new Map();
for(const node of [settings,copy,status,meta]){const mark=d.createComment('original '+(node.id||'workspace settings'));node.before(mark);origins.set(node,mark);}
const section=d.createElement('section');section.className='art-clean-collections';section.setAttribute('aria-label','Creative collections');
const label=d.createElement('h3');label.textContent='Collections';section.append(label);
const launchers=[['Brushes','art-brush-library-open'],['Shapes','art-shape-library-open'],['Color','art-color-hub-open'],['Resources','art-resources-open'],['All tools','art-all-tools-open']];
function target(id){return by(id);}
function execute(id){
 if(id==='@rail'){density=density==='single'?'double':'single';applyDensity();return;}
 if(id==='@layout'){set(!b.classList.contains('art-clean-shell'));return;}
 if(id==='@tools'||id==='@properties'){const u=root.MangoProfessionalUIV070,k=id.slice(1);if(u)u.setLayout({[k]:!u.layout()[k]});return;}
 const node=target(id);if(node&&!node.disabled){root.MangoArtInteraction?.flush();node.click();}
}
for(const [name,id] of launchers){const btn=d.createElement('button');btn.type='button';const key={Brushes:'pen',Shapes:'rectangle',Color:'palette',Resources:'library','All tools':'library'}[name];if(root.MangoIconsV079?.has(key))btn.append(root.MangoIconsV079.svg(key,15));const caption=d.createElement('span');caption.textContent=name;btn.append(caption);btn.dataset.artCleanTarget=id;btn.title='Open '+name.toLowerCase();btn.setAttribute('aria-label',btn.title);section.append(btn);}
rail.append(section);
function applyDensity(){b.classList.toggle('art-single-rail',density==='single');const n=menu.querySelector('[data-art-clean-target="@rail"]');if(n)n.textContent=density==='single'?'Two-column toolbar':'Single-column toolbar';try{root.localStorage.setItem(densityKey,density);}catch{}root.requestAnimationFrame(()=>root.dispatchEvent(new Event('resize')));}
applyDensity();
const docStatus=d.createElement('div');docStatus.className='art-clean-document-status';footer.append(docStatus);
function restore(node){const mark=origins.get(node);if(mark)mark.after(node);}
function set(on,save=true){
 if(animation&&b.classList.contains('anim-locked-track'))return;
 b.classList.toggle('art-clean-shell',on);const width=by('size'),tool=by('tool');if(width&&tool){width.max=['erase-brush','erase-stroke','eraser'].includes(tool.value)||(on&&['pen','highlighter'].includes(tool.value))?'240':on&&root.MangoImageVectorV0615?.kinds.includes(tool.value)?'64':'48';root.MangoArtContextUI?.refresh();}
 if(on){menu.append(settings,copy);docStatus.append(meta,status);copy.classList.add('art-clean-copy');}
 else{for(const node of origins.keys())restore(node);copy.classList.remove('art-clean-copy');}
 if(save&&!animation)try{root.localStorage.setItem(key,on?'clean':'legacy');}catch{}
 const toggle=menu.querySelector('[data-art-clean-target="@layout"]');if(toggle)toggle.textContent=on?'Show legacy toolbar':'Use clean workspace';
 root.MangoArtToolOrganizerUI?.refresh();root.requestAnimationFrame(()=>root.dispatchEvent(new Event('resize')));
 refresh();
}
function refresh(){
 for(const btn of d.querySelectorAll('[data-art-clean-target]')){
  const id=btn.dataset.artCleanTarget;if(id.startsWith('@'))continue;
  const node=target(id);const disabled=!node||node.disabled;
  if(btn.disabled!==disabled)btn.disabled=disabled;
 }
 const u=root.MangoProfessionalUIV070;if(u){for(const k of ['tools','properties']){const n=menu.querySelector('[data-art-clean-target="@'+k+'"]');if(n)n.setAttribute('aria-pressed',String(!!u.layout()[k]));}}
}
d.addEventListener('click',e=>{
 const btn=e.target.closest?.('[data-art-clean-target]');if(!btn||btn.disabled)return;
 const parent=btn.closest('.v06-menu');if(parent){parent.open=false;parent.querySelector('summary')?.focus();}
 execute(btn.dataset.artCleanTarget);refresh();
});
let frame=0;function request(){if(!frame)frame=root.requestAnimationFrame(()=>{frame=0;refresh();});}
for(const event of ['click','change','pointerup','focusin','keydown'])d.addEventListener(event,request,true);
const observer=new MutationObserver(request);observer.observe(b,{attributes:true,attributeFilter:['class']});
for(const [,id] of launchers){const n=target(id);if(n)observer.observe(n,{attributes:true,attributeFilter:['disabled','aria-pressed']});}
for(const n of menu.querySelectorAll('[data-art-clean-target]')){const t=target(n.dataset.artCleanTarget);if(t)observer.observe(t,{attributes:true,attributeFilter:['disabled']});}
// Native inspector controls remain in place. Add a close control and keyboard tab navigation.
const inspector=q('.image-inspector'),tabs=inspector?.querySelector('.image-inspector-tabs'),head=inspector?.querySelector('.panel-heading');
if(head){const close=d.createElement('button');close.type='button';close.className='art-inspector-close';close.textContent='×';close.title='Hide Properties (restore from Window)';close.setAttribute('aria-label','Hide Properties panel');close.onclick=()=>root.MangoProfessionalUIV070?.setLayout({properties:false});head.append(close);}
if(tabs){const items=[...tabs.querySelectorAll('[role=tab]')];function syncTabs(){for(const n of items){const id='image-panel-'+n.dataset.imageTab;n.setAttribute('aria-controls',id);n.tabIndex=n.getAttribute('aria-selected')==='true'?0:-1;const panel=by(id);if(panel){n.id='art-tab-'+n.dataset.imageTab;panel.setAttribute('aria-labelledby',n.id);}}}syncTabs();new MutationObserver(syncTabs).observe(tabs,{subtree:true,attributes:true,attributeFilter:['aria-selected']});tabs.addEventListener('keydown',e=>{const i=items.indexOf(d.activeElement);if(i<0||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowRight'?1:-1)+items.length)%items.length];n.click();n.focus();});}
settings.addEventListener('toggle',()=>{if(settings.open)root.MangoStudioMenusV0617?.closeAll();});
for(const item of menu.querySelectorAll('.v06-menu'))item.addEventListener('toggle',()=>{if(item.open)settings.open=false;});
d.addEventListener('pointerdown',e=>{if(settings.open&&!settings.contains(e.target))settings.open=false;},true);
d.addEventListener('keydown',e=>{if(e.key==='Escape'&&settings.open){settings.open=false;settings.querySelector('summary')?.focus();}},true);
set(enabled,false);
root.MangoArtCleanWorkspace=Object.freeze({set,refresh,enabled:()=>b.classList.contains('art-clean-shell'),density:()=>density,setDensity:value=>{if(!['single','double'].includes(value))return;density=value;applyDensity();}});
})(globalThis);

/* v0.9.45 — one primary layer dock, optional properties, and a compact color mixer.
 * The existing editor remains authoritative for all tool, layer and palette state. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function hsv(hex){if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Invalid RGB color');const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),v=Math.max(r,g,b),d=v-Math.min(r,g,b);let h=d===0?0:v===r?((g-b)/d+6)%6:v===g?(b-r)/d+2:(r-g)/d+4;return [h*60,v?d/v:0,v];}
function rgb(h,s,v){if(![h,s,v].every(Number.isFinite))throw Error('Invalid HSV color');h=((h%360)+360)%360;s=clamp(s,0,1);v=clamp(v,0,1);const a=s*v,x=a*(1-Math.abs(h/60%2-1)),m=v-a;const values=h<60?[a,x,0]:h<120?[x,a,0]:h<180?[0,a,x]:h<240?[0,x,a]:h<300?[x,0,a]:[a,0,x];return '#'+values.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');}
if(typeof module==='object'&&module.exports)module.exports={hsv,rgb};
const d=root.document,b=d?.body;if(!b?.classList.contains('studio-image'))return;
function init(){
 const by=id=>d.getElementById(id),aside=d.querySelector('.image-inspector'),dock=d.querySelector('.ci-layer-dock-v0720'),tabs=aside?.querySelector('.image-inspector-tabs'),bar=by('art-context-bar'),hub=by('art-color-hub'),nav=by('art-navigator'),palette=root.MangoArtPaletteUI,brush=root.MangoArtBrushWorkflow,H=root.MangoBrushImageV0725;
 if(!aside||!dock||!tabs||!bar||!hub||!nav||!palette||!brush||!H)return;
 const el=(tag,cls,label)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;};
 const btn=(id,text,title,fn)=>{const n=el('button','',text);n.id=id;n.type='button';n.title=title;n.setAttribute('aria-label',title);n.onclick=fn;return n;};
 const clean=()=>b.classList.contains('art-clean-shell');
 let props=false,lastHex='',currentHue=0,colorDrag=null,frame=0,colorPage='color',gradientSig='',colorCollapsed=false;
 const top=el('div','art-dock-mode');const layers=btn('art-dock-layers','Layers','Show layer stack',()=>{props=false;sync();}),properties=btn('art-dock-properties','Properties','Show contextual properties',()=>{props=!props;sync();}),navButton=btn('art-dock-navigator','Navigator','Show or hide navigator',()=>{nav.open=!nav.open;sync();});top.append(layers,properties,navButton);aside.querySelector('.panel-heading').after(top);
 const mixer=el('section','art-dock-mixer');mixer.id='art-dock-mixer';mixer.setAttribute('aria-label','Color mixer');
 const title=el('div','art-mixer-title');title.append(el('strong','','Color'),el('span','art-mixer-target',''));const colorTabs=el('div','art-color-tabs');colorTabs.setAttribute('role','group');colorTabs.setAttribute('aria-label','Color workspace');const colorTab=btn('art-dock-color','Color','Show color mixer',()=>chooseColorPage('color')),sw=btn('art-dock-swatches','Swatches','Show palette boards',()=>chooseColorPage('swatches')),gradientTab=btn('art-dock-gradients','Gradients','Show gradient presets',()=>chooseColorPage('gradients'));const colorCollapse=btn('art-dock-color-collapse','▾','Collapse color panel',()=>setColorCollapsed(!colorCollapsed));colorTabs.append(colorTab,sw,gradientTab,colorCollapse);title.querySelector('strong').hidden=true;
 const surface=el('div','art-mixer-surface'),sv=el('div','art-mixer-sv'),cursor=el('span','art-mixer-cursor'),hue=el('input','art-mixer-hue');sv.id='art-mixer-sv';sv.tabIndex=0;sv.setAttribute('role','slider');sv.setAttribute('aria-label','Color saturation and brightness; arrow keys adjust');sv.setAttribute('aria-valuemin','0');sv.setAttribute('aria-valuemax','100');sv.append(cursor);hue.id='art-mixer-hue';hue.type='range';hue.min='0';hue.max='359';hue.step='1';hue.setAttribute('aria-label','Hue');surface.append(sv,hue);
 const colorControls=['art-context-fg','art-context-bg','art-context-swap','art-context-reset'].map(by),colorOrigins=new Map();for(const n of colorControls){const anchor=d.createComment('Original paint color command');n.before(anchor);colorOrigins.set(n,anchor);}const bottom=el('div','art-mixer-bottom'),sample=el('span','art-mixer-sample'),hex=el('span','art-mixer-hex');sample.setAttribute('aria-hidden','true');bottom.append(sample,hex,btn('art-mixer-picker','Picker…','Open advanced color picker',()=>by('art-color-open').click()));const targetRow=hub.querySelector('.art-color-target-row'),hexRow=hub.querySelector('.art-color-hex-row'),moved=[targetRow,hexRow],origins=new Map();for(const n of moved){const anchor=d.createComment('Original color field');n.before(anchor);origins.set(n,anchor);}
 const gradientPage=el('section','art-dock-gradient-page');gradientPage.id='art-dock-gradient-page';gradientPage.hidden=true;const gradientGrid=el('div','art-dock-gradient-grid');gradientGrid.id='art-dock-gradient-grid';const gradientOpen=btn('art-dock-gradient-edit','Edit gradient…','Open Gradient Studio',()=>root.MangoGradientUI?.open());gradientPage.append(gradientGrid,gradientOpen);mixer.append(colorTabs,title,surface,bottom,gradientPage);top.after(mixer);
 function chooseColorPage(page){if(!clean()||!['color','swatches','gradients'].includes(page))return;draft=null;colorDrag=null;hueContext=null;lastHex='';colorPage=page;colorCollapsed=false;hub.open=page==='swatches';sync();root.dispatchEvent(new Event('resize'));}
 function setColorCollapsed(on){colorCollapsed=!!on;draft=null;colorDrag=null;hueContext=null;lastHex='';hub.open=!colorCollapsed&&colorPage==='swatches';sync();root.dispatchEvent(new Event('resize'));}
 function renderGradients(){const G=root.MangoGradientUI,items=G?.catalog()||[],sig=JSON.stringify(items);if(sig===gradientSig)return;gradientSig=sig;gradientGrid.replaceChildren();for(const p of items){const n=el('button','art-dock-gradient-tile');n.type='button';n.title=p.name;n.setAttribute('aria-label','Edit gradient '+p.name);const ramp=el('span','art-dock-gradient-ramp'),stops=p.stops.map(s=>s.color+Math.round(s.alpha*255).toString(16).padStart(2,'0')+' '+s.offset*100+'%').join(',');ramp.style.backgroundImage='linear-gradient(90deg,'+stops+')';n.append(ramp,el('span','',p.name));n.onclick=()=>G.openPreset(p);gradientGrid.append(n);}}
 // Existing menu/rail color entry opens the same swatches tab.
 hub.addEventListener('toggle',()=>{if(clean()&&hub.open&&(colorPage!=='swatches'||colorCollapsed)){colorCollapsed=false;colorPage='swatches';sync();}else if(clean()&&!hub.open&&colorPage==='swatches'&&!colorCollapsed){colorPage='color';sync();}});
 const state=()=>({target:palette.target(),stamp:root.MangoArtContextHost.state().stamp,mode:root.MangoPixelUIV0741?.state().mode||null});
 const available=()=>clean()&&!by('art-palette-hex').disabled&&!d.querySelector('dialog[open]')&&!b.classList.contains('anim-empty-frame')&&!b.classList.contains('anim-locked-track')&&!b.classList.contains('anim-pose-preview');
 let draft=null;
 function paint(v){const [h,s,value]=v;sv.style.setProperty('--mixer-hue','hsl('+h+' 100% 50%)');cursor.style.left=(s*100)+'%';cursor.style.top=((1-value)*100)+'%';hue.value=String(Math.round(h)%360);const color=rgb(h,s,value);sample.style.backgroundColor=color;hex.textContent=color.toUpperCase();sv.setAttribute('aria-valuenow',String(Math.round(s*100)));sv.setAttribute('aria-valuetext','Saturation '+Math.round(s*100)+'%, brightness '+Math.round(value*100)+'%');}
 function values(){const v=hsv(palette.value());if(v[1]>.001)currentHue=v[0];else v[0]=currentHue;return v;}
 function commit(v,context){if(available()&&JSON.stringify(context)===JSON.stringify(state())){currentHue=v[0];palette.commit(rgb(...v),context.target);}draft=null;lastHex='';request();}
 function coords(e){const r=sv.getBoundingClientRect();return [currentHue,clamp((e.clientX-r.left)/r.width,0,1),clamp(1-(e.clientY-r.top)/r.height,0,1)];}
 sv.addEventListener('pointerdown',e=>{if(e.button!==0||!available()||colorDrag)return;e.preventDefault();sv.focus();currentHue=values()[0];colorDrag={id:e.pointerId,context:state()};sv.setPointerCapture(e.pointerId);draft=coords(e);paint(draft);});
 sv.addEventListener('pointermove',e=>{if(colorDrag?.id!==e.pointerId)return;draft=coords(e);paint(draft);});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])sv.addEventListener(ev,e=>{if(colorDrag?.id!==e.pointerId)return;const session=colorDrag; colorDrag=null;if(ev==='pointerup'&&draft)commit(draft,session.context);else{draft=null;lastHex='';request();}});
 sv.addEventListener('keydown',e=>{if(!available()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const v=values(),step=e.shiftKey?.1:.01;if(e.key==='ArrowLeft')v[1]-=step;if(e.key==='ArrowRight')v[1]+=step;if(e.key==='ArrowUp')v[2]+=step;if(e.key==='ArrowDown')v[2]-=step;v[1]=clamp(v[1],0,1);v[2]=clamp(v[2],0,1);commit(v,state());});
 let hueContext=null;hue.addEventListener('input',()=>{if(!available())return;if(!hueContext)hueContext=state();draft=draft||values();draft[0]=Number(hue.value);paint(draft);});hue.addEventListener('change',()=>{if(draft&&hueContext)commit(draft,hueContext);hueContext=null;});hue.addEventListener('blur',()=>{if(hueContext){hueContext=null;draft=null;lastHex='';request();}});
 // Keep the original palette and swatches intact, behind their explicit disclosure.
 hub.open=false;nav.open=false;
 // Brush flow is a real preference control; size and opacity continue to use the existing contextual strip.
 const flowLabel=el('label','art-context-field art-dock-flow'),flow=el('input');flow.id='art-context-brush-flow';flow.type='number';flow.min='5';flow.max='100';flow.step='1';flow.setAttribute('aria-label','Brush flow');flowLabel.append(el('span','','Flow'),flow,el('small','','%'));by('art-brush-popup-open').before(flowLabel);
 flow.addEventListener('change',()=>{try{brush.commit('flow',flow.valueAsNumber);}catch(e){flow.title=e.message;}request();});
 // Explicit requests for properties open them; automatic editor tab switches do not steal the layer dock.
 tabs.addEventListener('click',e=>{if(e.target.closest('[data-image-tab]')){props=true;sync();}});
 by('art-context-more').addEventListener('click',()=>{props=true;sync();});
 const layerFilter=dock.querySelector('.ts-layer-filter-v0711'),layerActions=dock.querySelector('.ts-layer-actions-v0711'),layerSearch=by('ts-layer-search-v0711'),layerKind=by('ts-layer-kind-v0711');let filterOpen=false;const filterBtn=btn('art-dock-filter','Filter','Show layer search and selection controls',()=>{filterOpen=!filterOpen;sync();if(filterOpen)layerSearch?.focus();});dock.querySelector('.ci-dock-title-v0720')?.append(filterBtn);const originalPin=by('ci-pin-layers-v0720');originalPin?.addEventListener('click',request);
 const list=by('stroke-list'),layerHost=root.MangoLayerImageV0712,actions=root.MangoImageActions;
 const layerMenu=el('div','art-layer-context-menu');layerMenu.id='art-layer-context-menu';layerMenu.hidden=true;layerMenu.setAttribute('role','group');layerMenu.setAttribute('aria-label','Layer actions');d.body.append(layerMenu);
 const rename=el('dialog','art-layer-rename-dialog');rename.id='art-layer-rename-dialog';rename.setAttribute('aria-label','Rename layer');const renameTitle=el('h2','','Rename layer'),renameInput=el('input'),renameStatus=el('p','','');renameInput.id='art-layer-rename-input';renameInput.type='text';renameInput.maxLength=80;renameInput.setAttribute('aria-label','Layer name');renameStatus.setAttribute('role','status');let context=null,renameContext=null;
 const renameApply=btn('art-layer-rename-apply','Rename','Apply layer name',()=>{try{const name=renameInput.value.trim();if(!name)throw Error('Enter a layer name.');const s=layerHost.state();if(!renameContext||!s.ready||s.stamp!==renameContext.stamp)throw Error('Layer changed. Close and reopen Rename.');layerHost.apply('rename',[renameContext.id],{name},s.stamp);rename.close();}catch(e){renameStatus.textContent=e.message;}});
 rename.append(renameTitle,renameInput,renameStatus,btn('art-layer-rename-cancel','Cancel','Cancel rename',()=>rename.close()),renameApply);d.body.append(rename);rename.addEventListener('close',()=>renameContext=null);renameInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();renameApply.click();}});
 function layerReady(){return clean()&&layerHost.state().ready&&!d.querySelector('dialog[open]')&&!root.MangoPixelUIV0741?.state().mode&&!root.MangoArtVectorUI?.editing()&&!['anim-locked-track','anim-empty-frame','anim-pose-preview','art-animation-playing'].some(k=>b.classList.contains(k));}
 function closeLayerMenu(focus=false){const id=context?.id;context=null;layerMenu.hidden=true;if(focus&&id)[...list.querySelectorAll('[data-layer-id]')].find(n=>n.dataset.layerId===id)?.querySelector('.image-object-select')?.focus();}
 function openRename(id){const s=layerHost.state(),l=s.layers.find(l=>l.id===id);if(!layerReady()||!l||l.locked)return;closeLayerMenu();renameContext={id,stamp:s.stamp};renameInput.value=l.name;renameStatus.textContent='';rename.showModal();renameInput.focus();renameInput.select();}
 function executeLayer(id,fn){if(!context||context.id!==id||!layerReady()||layerHost.state().stamp!==context.stamp){closeLayerMenu();return;}closeLayerMenu();try{fn();}catch(e){by('status').textContent=e.message;}}
 function showLayerMenu(row,x,y){if(!layerReady())return;const id=row.dataset.layerId,s=layerHost.state(),l=s.layers.find(l=>l.id===id);if(!l)return;context={id,stamp:s.stamp};layerMenu.replaceChildren(el('strong','',l.name));const add=(label,fn,disabled=false)=>{const n=el('button','',label);n.type='button';n.disabled=disabled;n.onclick=()=>executeLayer(id,fn);layerMenu.append(n);};const apply=(command,args={})=>{const now=layerHost.state();layerHost.apply(command,[id],args,now.stamp);};
 add('Rename…',()=>openRename(id),l.locked);add('Duplicate layer',()=>apply('duplicate'),l.locked);add(l.visible?'Hide layer':'Show layer',()=>apply('visibility',{value:!l.visible}));add(l.locked?'Unlock layer':'Lock layer',()=>apply('lock',{value:!l.locked}));add('Edit content',()=>{const n=[...list.querySelectorAll('[data-layer-id]')].find(n=>n.dataset.layerId===id);n?.querySelector('.image-layer-edit')?.click();},l.locked);add('Properties',()=>{layerHost.select([id]);props=true;sync();});add('Delete layer',()=>apply('delete'),l.locked);
 layerMenu.hidden=false;const r=layerMenu.getBoundingClientRect();layerMenu.style.left=Math.max(4,Math.min(x,root.innerWidth-r.width-4))+'px';layerMenu.style.top=Math.max(4,Math.min(y,root.innerHeight-r.height-4))+'px';layerMenu.querySelector('button:not(:disabled)')?.focus();}
 list.addEventListener('click',e=>{const n=e.target.closest('.image-layer-edit'),row=n?.closest('.image-layer-row');if(!e.isTrusted||!row||!layerReady())return;e.preventDefault();e.stopImmediatePropagation();const r=n.getBoundingClientRect();showLayerMenu(row,r.left,r.bottom);},true);
 list.addEventListener('contextmenu',e=>{const row=e.target.closest('.image-layer-row');if(!row||!layerReady())return;e.preventDefault();showLayerMenu(row,e.clientX,e.clientY);});
 root.addEventListener('keydown',e=>{const row=e.target.closest?.('#stroke-list .image-layer-row');if(!row||!layerReady())return;if(e.key==='F2'){e.preventDefault();e.stopImmediatePropagation();openRename(row.dataset.layerId);}else if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){e.preventDefault();e.stopImmediatePropagation();const r=row.getBoundingClientRect();showLayerMenu(row,r.left,r.bottom);}},true);

 list.addEventListener('click',e=>{if(e.target===list&&layerReady())actions.run('deselect');});
 d.addEventListener('pointerdown',e=>{if(!layerMenu.hidden&&!layerMenu.contains(e.target))closeLayerMenu();},true);root.addEventListener('resize',()=>closeLayerMenu());root.addEventListener('blur',()=>closeLayerMenu());
 root.addEventListener('keydown',e=>{if(layerMenu.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeLayerMenu(true);}else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();const buttons=[...layerMenu.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(d.activeElement);buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();}},true);
 const selectionInfo=el('small','art-layer-selection-info');selectionInfo.id='art-layer-selection-info';dock.querySelector('.ci-dock-title-v0720')?.append(selectionInfo);
 const heading=aside.querySelector('.panel-heading');if(heading.firstChild?.nodeType===3)heading.firstChild.textContent='ARTWORK ';const pop=by('art-brush-popup-open');pop.title='Brush size, hardness and flow · right-click canvas';
 function sync(){frame=0;const enabled=clean(),pinned=enabled&&!dock.hidden;aside.classList.toggle('art-dock-modern',enabled);aside.classList.toggle('art-dock-layer-first',pinned);aside.classList.toggle('art-dock-show-props',props);top.hidden=!enabled;mixer.hidden=!enabled;for(const n of colorControls){if(enabled&&by('art-library-dock').hidden){if(n.parentNode!==bottom)bottom.insertBefore(n,hex);}else if(n.previousSibling!==colorOrigins.get(n))colorOrigins.get(n).after(n);}sample.hidden=enabled;layers.disabled=!pinned;layers.setAttribute('aria-pressed',String(pinned&&!props));properties.setAttribute('aria-pressed',String(!pinned||props));navButton.setAttribute('aria-pressed',String(nav.open));for(const [page,n] of [['color',colorTab],['swatches',sw],['gradients',gradientTab]])n.setAttribute('aria-pressed',String(colorPage===page));colorCollapse.textContent=colorCollapsed?'▸':'▾';colorCollapse.title=colorCollapsed?'Expand color panel':'Collapse color panel';colorCollapse.setAttribute('aria-label',colorCollapse.title);colorCollapse.setAttribute('aria-expanded',String(!colorCollapsed));mixer.classList.toggle('art-color-collapsed',colorCollapsed);surface.hidden=colorCollapsed||colorPage!=='color';gradientPage.hidden=colorCollapsed||colorPage!=='gradients';if(enabled){if(targetRow.parentNode!==mixer)title.after(targetRow);if(hexRow.parentNode!==mixer)surface.after(hexRow);targetRow.hidden=colorCollapsed;hexRow.hidden=colorCollapsed||colorPage!=='color';if(colorPage==='gradients')renderGradients();}else{for(const n of moved){if(n.previousSibling!==origins.get(n))origins.get(n).after(n);n.hidden=false;}}
  const enabledColor=available();gradientOpen.disabled=!root.MangoArtStackHost?.state().ready;for(const n of gradientGrid.children)n.disabled=gradientOpen.disabled;hue.disabled=!enabledColor;sv.setAttribute('aria-disabled',String(!enabledColor));sv.tabIndex=enabledColor?0:-1;by('art-mixer-picker').disabled=by('art-color-open').disabled;
  const ls=layerHost.state();selectionInfo.textContent=ls.selection.length?ls.selection.length+' selected':ls.layers.length+' layers';if(context&&(!layerReady()||ls.stamp!==context.stamp))closeLayerMenu();const activeFilter=!!layerSearch?.value||layerKind?.value!=='all';dock.classList.toggle('art-dock-filter-open',filterOpen||activeFilter);filterBtn.hidden=!enabled;filterBtn.setAttribute('aria-expanded',String(filterOpen||activeFilter));filterBtn.title=activeFilter?'Clear active layer filters before collapsing':'Show or hide layer search and selection controls';title.querySelector('.art-mixer-target').textContent=({primary:'Foreground',secondary:'Background',fill:'Fill',text:'Text'})[palette.target()]||'Color';
  const v=palette.value();if(!draft&&v!==lastHex){lastHex=v;try{paint(values());}catch{}}
  const s=H.state(),drawing=['pen','highlighter'].includes(s.tool);flowLabel.hidden=!enabled||!drawing;flow.disabled=!brush.permitted();if(d.activeElement!==flow)flow.value=String(Math.round((s.preference||root.MangoBrushV0725.defaults()).flow*100));
 }
 function request(){if(!frame)frame=root.requestAnimationFrame(sync);}
 for(const e of ['click','input','change','pointerup','keydown','focusin'])d.addEventListener(e,request,true);
 for(const node of [dock,hub,nav,b])new MutationObserver(request).observe(node,{attributes:true,attributeFilter:['hidden','open','class']});
 new MutationObserver(request).observe(list,{childList:true});root.addEventListener('resize',request);sync();
 root.MangoArtCreativeDock=Object.freeze({refresh:request,renameLayer:openRename,chooseColorPage,setColorCollapsed,setProperties:on=>{props=!!on;sync();},state:()=>({properties:props,pinned:!dock.hidden,mixer:!mixer.hidden,colorPage,colorCollapsed})});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(globalThis);
