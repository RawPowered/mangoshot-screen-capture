/* v0.9.14: presentation shell only; all editing commands remain owned by existing controllers. */
(function(root){
'use strict';
const d=root.document,b=d.body,by=id=>d.getElementById(id),q=s=>d.querySelector(s);
if(!b.classList.contains('studio-image'))return;
const menu=q('.v06-menu-bar'),rail=q('.art-fixed-rail'),transport=q('.studio-transport'),footer=q('.image-monitor .monitor-controls'),options=q('.v070-options-bar'),settings=q('.v070-settings'),copy=by('copy-image'),status=by('status'),meta=by('image-meta');
if(!menu||!rail||!transport||!footer||!options||!settings||!copy||!status||!meta)return;
const densityKey='MangoShot.ArtToolRail.v1';let density='double';try{if(root.localStorage.getItem(densityKey)==='single')density='single';}catch{}
const key='MangoShot.ArtCleanShell.v1',animation=b.classList.contains('art-animation-workspace');
let enabled=!animation;try{if(root.localStorage.getItem(key)==='legacy')enabled=false;}catch{}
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
 if(animation)on=false;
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
