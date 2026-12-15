/* Direct new-stroke brush tuning. Original engine/profile storage remains authoritative. */
(function(root){'use strict';
function tuned(B,profile,key,value){
 const p=B.copy(profile||B.defaults());
 if(key==='tip'){if(!B.TIPS.includes(value))throw Error('Invalid brush tip.');p.tip=value;}
 else if(['pressureWidth','pressureFlow'].includes(key)){if(typeof value!=='boolean')throw Error('Invalid pressure setting.');p[key]=value;}
 else{if(!['hardness','flow','spacing'].includes(key)||!Number.isFinite(value)||!Number.isInteger(value)||value<(key==='hardness'?0:5)||value>100)throw Error('Enter a valid '+key+' percentage.');p[key]=value/100;}
 return B.check(p);
}
if(typeof module==='object'&&module.exports)module.exports={tuned};
const d=root.document,b=d?.body,B=root.MangoBrushV0725,H=root.MangoBrushImageV0725,L=root.MangoArtLibraryUI,host=root.MangoArtLibraryHost;
if(!b?.classList.contains('studio-image')||!B||!H||!L||!host)return;
const by=id=>d.getElementById(id),open=by('art-brush-context-open'),name=by('art-brush-context-name'),panel=by('art-brush-quick'),hard=by('art-brush-hardness'),flow=by('art-brush-flow'),legacy=by('art-brush-legacy'),status=by('art-brush-quick-status');
if(!open||!panel||!hard||!flow||!legacy)return;
const home=by('art-brush-inspector-home'),original=d.createComment('Brush configuration original dock location');panel.before(original);const spacing=by('art-brush-spacing'),tip=by('art-brush-tip'),pw=by('art-brush-pressure-width'),pf=by('art-brush-pressure-flow'),preview=by('art-brush-live-preview');let signature='',frame=0;
const clean=()=>b.classList.contains('art-clean-shell');
function permitted(){const s=H.state();return clean()&&host.state().ready&&s.width*s.height<=B.MAX_PIXELS&&!d.querySelector('dialog[open]')&&((L.state().mode==='brushes'&&L.state().presentation==='dock'&&L.state().visible)||['pen','highlighter'].includes(s.tool));}
function commit(key,value){
 root.MangoArtInteraction?.flush();
 if(!permitted())throw Error('Finish the current edit before changing the next brush.');
 const old=B.read(),next=key===null?null:tuned(B,H.state().preference,key,value);H.validate(next);B.save(next,old.custom);H.setPreference(next);
 L.refresh();request();return next;
}
function edit(key,n){try{commit(key,n.valueAsNumber);status.textContent='Next strokes updated';}catch(e){status.textContent=e.message;n.value=String(Math.round((H.state().preference||B.defaults())[key]*100));}request();}
hard.addEventListener('change',()=>edit('hardness',hard));flow.addEventListener('change',()=>edit('flow',flow));spacing.addEventListener('change',()=>edit('spacing',spacing));for(const [key,n] of [['tip',tip],['pressureWidth',pw],['pressureFlow',pf]])n.addEventListener('change',()=>{try{commit(key,n.type==='checkbox'?n.checked:n.value);status.textContent='Next strokes updated';}catch(e){status.textContent=e.message;}request();});by('art-brush-presets').onclick=()=>L.open('brushes');by('art-brush-advanced').onclick=()=>root.MangoBrushStudioV0725?.open();
legacy.onclick=()=>{try{commit(null);status.textContent='Original pen renderer ready';}catch(e){status.textContent=e.message;}request();};
open.onclick=()=>{if(!clean()||!host.state().ready)return;const s=L.state();if(s.visible&&s.mode==='brushes'&&s.presentation==='dock'){L.close();open.focus();}else L.open('brushes','modal');request();};
function refresh(){frame=0;const s=H.state(),ls=L.state(),drawing=['pen','highlighter'].includes(s.tool),p=s.preference,docked=ls.presentation==='dock'&&ls.mode==='brushes'&&ls.visible;const parent=original.parentNode;if(panel.parentNode!==parent){if(parent===home)home.append(panel);else original.after(panel);}panel.hidden=!clean()||!docked||ls.page!=='settings';const blocked=!permitted();open.hidden=!clean()||!drawing;open.disabled=!host.state().ready;open.setAttribute('aria-expanded',String(!!root.MangoBrushWorkbench?.state().open||ls.visible&&ls.mode==='brushes'));const item=p&&root.MangoArtLibrary.catalog('brushes',B.read().custom).find(x=>JSON.stringify(x.profile)===JSON.stringify(p));name.textContent=item?.name||(p?'Custom brush':'Legacy pen');name.title=name.textContent;const v=p||B.defaults();for(const [k,n] of [['hardness',hard],['flow',flow],['spacing',spacing]]){n.disabled=blocked;if(d.activeElement!==n)n.value=String(Math.round(v[k]*100));}for(const [k,n] of [['tip',tip],['pressureWidth',pw],['pressureFlow',pf]]){n.disabled=blocked;if(n.type==='checkbox')n.checked=v[k];else if(d.activeElement!==n)n.value=v[k];}legacy.disabled=blocked||!p;legacy.setAttribute('aria-pressed',String(!p));const sig=JSON.stringify([p,s.color,s.opacity,s.size]);if(sig!==signature&&!panel.hidden){signature=sig;const q=preview.getContext('2d');q.clearRect(0,0,preview.width,preview.height);const points=Array.from({length:64},(_,i)=>{const t=i/63;return {x:12+t*236,y:22+Math.sin(t*Math.PI*2)*6,p:.2+.8*Math.sin(t*Math.PI)};});if(p)B.paint(q,{type:'pen',brush:p,points,color:s.color,size:Math.min(24,Math.max(4,s.size)),opacity:s.opacity});else{q.strokeStyle=s.color;q.globalAlpha=s.opacity;q.lineCap='round';q.lineWidth=Math.min(24,Math.max(1,s.size));q.beginPath();points.forEach((x,i)=>i?q.lineTo(x.x,x.y):q.moveTo(x.x,x.y));q.stroke();q.globalAlpha=1;}}}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const event of ['click','change','input','pointerup','keydown','focusout'])d.addEventListener(event,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});new MutationObserver(request).observe(by('art-library-dock'),{attributes:true,attributeFilter:['hidden']});
root.MangoArtBrushWorkflow=Object.freeze({refresh:request,commit,permitted});request();
})(globalThis);

/* Brush workbench: a non-modal contextual preset picker, backed by the same brush engine and library. */
(function(root){'use strict';
const d=root.document,body=d?.body,B=root.MangoBrushV0725,H=root.MangoBrushImageV0725,L=root.MangoArtLibraryUI,C=root.MangoArtLibrary,A=root.MangoArtLibraryHost,W=root.MangoArtBrushWorkflow;
if(!body?.classList.contains('studio-image')||!B||!H||!L||!C||!A||!W)return;
const by=id=>d.getElementById(id),launcher=by('art-brush-context-open'),size=by('size');
const el=(tag,cls,label)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(label!=null)n.textContent=label;return n;};
const button=(text,fn,cls)=>{const n=el('button',cls,text);n.type='button';n.onclick=fn;return n;};
const pop=el('section','art-brush-workbench');pop.id='art-brush-workbench';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Brush preset picker');d.body.append(pop);
launcher.setAttribute('aria-controls',pop.id);launcher.title='Brush presets · size, hardness and tip';
const heading=el('header','art-bw-header'),label=el('strong','','Brush presets'),closeBtn=button('×',()=>close(true));closeBtn.setAttribute('aria-label','Close brush presets');heading.append(label,closeBtn);
const tuning=el('div','art-bw-tuning'),controls={};let session=null,queue=[],raf=0,observer=null,token=0,density='stroke',filter='all',prefs=C.preferences(),items=[];
try{density=root.localStorage.getItem('MangoShot.BrushWorkbench.density')==='tip'?'tip':'stroke';}catch{}
const writable=()=>W.permitted()&&A.state().ready&&['pen','highlighter'].includes(H.state().tool)&&!body.classList.contains('anim-empty-frame')&&!body.classList.contains('anim-locked-track')&&!body.classList.contains('anim-pose-preview');
function valid(){const s=A.state();return !pop.hidden&&session&&writable()&&s.stamp===session.stamp&&H.state().tool===session.tool;}
function values(){const s=H.state(),v=s.preference||B.defaults();return {size:s.size,hardness:Math.round(v.hardness*100)};}
function syncControls(){const v=values();for(const [k,x] of Object.entries(controls)){if(!x.drag&&d.activeElement!==x.range&&d.activeElement!==x.number){x.number.value=String(v[k]);x.range.value=String(v[k]);}}controls.size.number.max=controls.size.range.max=size.max;updateTip();}
function apply(k,v){if(!valid())throw Error('Brush context changed. Reopen the picker.');if(!Number.isInteger(v))throw Error('Enter a whole number.');if(k==='size'){if(v<Number(size.min)||v>Number(size.max))throw Error('Brush size is outside the supported range.');root.MangoArtInteraction?.flush();size.value=String(v);for(const e of ['input','change'])size.dispatchEvent(new Event(e,{bubbles:true}));}else W.commit(k,v);session.stamp=A.state().stamp;status.textContent='';syncControls();mark();}
for(const [k,title,min,max] of [['size','Size',1,240],['hardness','Hardness',0,100]]){
 const row=el('div','art-bw-adjust'),lab=el('label','',title),n=el('input'),r=el('input');n.type='number';r.type='range';n.id='art-bw-'+k;r.id=n.id+'-slider';lab.htmlFor=n.id;for(const x of [n,r]){x.min=min;x.max=max;x.step=1;x.setAttribute('aria-label',title+(x===r?' slider':''));}row.append(lab,r,n,el('small','',k==='size'?'px':'%'));tuning.append(row);controls[k]={number:n,range:r,drag:false};
 r.addEventListener('pointerdown',()=>controls[k].drag=true);r.addEventListener('input',()=>{n.value=r.value;updateTip();});r.addEventListener('change',()=>{controls[k].drag=false;try{apply(k,r.valueAsNumber);}catch(e){status.textContent=e.message;syncControls();}});for(const e of ['pointercancel','lostpointercapture'])r.addEventListener(e,()=>{controls[k].drag=false;syncControls();});
 n.addEventListener('change',()=>{try{if(!n.checkValidity()||!Number.isFinite(n.valueAsNumber))throw Error('Enter a valid value.');apply(k,n.valueAsNumber);r.value=n.value;}catch(e){status.textContent=e.message;n.value=r.value=String(values()[k]);}});
 n.addEventListener('input',()=>{if(n.checkValidity()&&Number.isFinite(n.valueAsNumber)){r.value=n.value;updateTip();}});
}
const search=el('input');search.id='art-bw-search';search.type='search';search.placeholder='Search brushes';search.setAttribute('aria-label','Search brush presets');
const cat=el('select');cat.id='art-bw-category';cat.setAttribute('aria-label','Brush category');
const filters=el('div','art-bw-filters'),filterButtons=new Map();
for(const [id,title] of [['all','All'],['recent','Recent'],['favorites','★ Favorites']]){const n=button(title,()=>{filter=id;render();});n.dataset.brushFilter=id;filterButtons.set(id,n);filters.append(n);}
const view=button('Tips',()=>{density=density==='tip'?'stroke':'tip';try{root.localStorage.setItem('MangoShot.BrushWorkbench.density',density);}catch{}render();});view.id='art-bw-view';filters.append(view);
const keep=el('label','art-bw-keep'),keepBox=el('input');keepBox.type='checkbox';keepBox.checked=true;keepBox.id='art-bw-keep-size';try{keepBox.checked=root.localStorage.getItem('MangoShot.BrushWorkbench.keepSize')!=='0';}catch{}keepBox.onchange=()=>{try{root.localStorage.setItem('MangoShot.BrushWorkbench.keepSize',keepBox.checked?'1':'0');}catch{}};keep.append(keepBox,d.createTextNode('Keep size'));
const toolbar=el('div','art-bw-search');toolbar.append(search,cat);
const list=el('div','art-bw-list');list.id='art-bw-list';list.setAttribute('aria-label','Brush presets');
const status=el('div','art-bw-status');status.id='art-bw-status';status.setAttribute('role','status');
const foot=el('footer','art-bw-footer');foot.append(keep,button('Full library…',()=>{close(false);L.open('brushes','modal');}),button('Brush settings…',()=>{close(false);root.MangoBrushStudioV0725?.open();}));
pop.append(heading,tuning,toolbar,filters,list,status,foot);
const thumb=el('canvas','art-bw-current-tip');thumb.width=40;thumb.height=40;thumb.setAttribute('aria-hidden','true');launcher.querySelector('.art-brush-tip-icon')?.replaceWith(thumb);
let tipSignature='';
function paint(cv,profile,tip=false,diameter=24){const q=cv.getContext('2d');q.clearRect(0,0,cv.width,cv.height);const points=tip?[{x:cv.width/2,y:cv.height/2,p:1}]:Array.from({length:40},(_,i)=>{const t=i/39;return {x:12+t*(cv.width-24),y:cv.height*.5+Math.sin(t*Math.PI*2)*cv.height*.13,p:.3+.7*Math.sin(t*Math.PI)};});B.paint(q,{type:'pen',brush:profile,points,color:'#e0e9f1',size:Math.max(2,Math.min(tip?32:22,diameter)),opacity:1});}
function updateTip(){const s=H.state(),base=s.preference||B.defaults(),hard=controls.hardness?.range.valueAsNumber,p=Number.isFinite(hard)&&!pop.hidden?{...base,hardness:hard/100}:base,k=JSON.stringify(p);if(k!==tipSignature){tipSignature=k;try{paint(thumb,B.check(p),true,28);}catch{}}}
const cache=new Map();
function clearQueue(){token++;observer?.disconnect();observer=null;if(raf)root.cancelAnimationFrame(raf);raf=0;queue=[];}
function enqueue(cv,x){queue.push([cv,x]);if(!raf)raf=root.requestAnimationFrame(pump);}
function pump(){raf=0;if(pop.hidden)return;const start=performance.now();for(let i=0;queue.length&&i<5&&(i===0||performance.now()-start<8);i++){const [cv,x]=queue.shift();if(!cv.isConnected)continue;const k=density+':'+x.id+':'+JSON.stringify(x.profile);try{let src=cache.get(k);if(!src){src=el('canvas');src.width=cv.width;src.height=cv.height;paint(src,x.profile,density==='tip',x.size||24);cache.set(k,src);if(cache.size>96)cache.delete(cache.keys().next().value);}cv.getContext('2d').drawImage(src,0,0);}catch{}}if(queue.length)raf=root.requestAnimationFrame(pump);}
function mark(){const p=JSON.stringify(H.state().preference);for(const n of list.querySelectorAll('[data-brush-preset]')){const x=items.find(q=>q.id===n.dataset.brushPreset);n.setAttribute('aria-pressed',String(JSON.stringify(x?.profile)===p));}}
function choose(x){try{if(!valid())throw Error('Brush context changed. Reopen the picker.');root.MangoArtInteraction?.flush();A.brush(x,false,keepBox.checked,session.stamp);prefs.recent=[x.id,...prefs.recent.filter(v=>v!==x.id)].slice(0,16);L.writeResourcePrefs('brushes',prefs);close(true);}catch(e){status.textContent=e.message;}}
function render(){clearQueue();list.replaceChildren();list.classList.toggle('art-bw-tips',density==='tip');view.textContent=density==='tip'?'Strokes':'Tips';view.setAttribute('aria-label',density==='tip'?'Show stroke previews':'Show brush tip previews');for(const [id,n] of filterButtons)n.setAttribute('aria-pressed',String(filter===id));const rows=C.filter(items,{query:search.value,category:cat.value,view:filter,prefs});status.textContent=rows.length+' brush'+(rows.length===1?'':'es');const height=Math.min(252,Math.max(62,density==='tip'?Math.ceil(rows.length/3)*78:rows.length*36));list.style.height=height+'px';list.style.flexBasis=height+'px';const lookup=new Map(),generation=token;if(root.IntersectionObserver)observer=new IntersectionObserver(es=>{if(generation!==token)return;for(const e of es)if(e.isIntersecting){observer.unobserve(e.target);const x=lookup.get(e.target);if(x)enqueue(e.target,x);}},{root:list,rootMargin:'60px'});
 for(const x of rows){const row=el('div','art-bw-row'),n=button('',()=>choose(x),'art-bw-preset'),cv=el('canvas'),name=el('span','',x.name);cv.width=density==='tip'?68:148;cv.height=density==='tip'?56:36;cv.setAttribute('aria-hidden','true');n.dataset.brushPreset=x.id;n.title=x.name+' · '+x.category;n.setAttribute('aria-label','Use '+x.name);n.append(cv,name);const fav=button(prefs.favorites.includes(x.id)?'★':'☆',()=>{const on=prefs.favorites.includes(x.id);prefs.favorites=on?prefs.favorites.filter(v=>v!==x.id):[x.id,...prefs.favorites].slice(0,80);L.writeResourcePrefs('brushes',prefs);if(filter==='favorites')render();else{fav.textContent=on?'☆':'★';fav.setAttribute('aria-pressed',String(!on));}},'art-bw-favorite');fav.setAttribute('aria-label','Favorite '+x.name);fav.setAttribute('aria-pressed',String(prefs.favorites.includes(x.id)));row.append(n,fav);list.append(row);if(observer){lookup.set(cv,x);observer.observe(cv);}else enqueue(cv,x);}
 if(!rows.length)list.append(el('p','art-bw-empty','No matching brushes.'));mark();position();}
function position(){if(pop.hidden)return;const r=launcher.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;pop.style.left=Math.max(6,Math.min(r.left,root.innerWidth-w-6))+'px';pop.style.top=Math.max(6,Math.min(r.bottom+5,root.innerHeight-h-6))+'px';}
function open(){if(!writable())return false;root.MangoArtInteraction?.flush();const s=A.state();if(!s.ready)return false;if(L.state().visible)L.close();session={stamp:s.stamp,tool:H.state().tool};prefs=L.resourcePrefs('brushes');items=C.catalog('brushes',B.read().custom);const old=cat.value;cat.replaceChildren(new Option('All categories','all'),...Array.from(new Set(items.map(x=>x.category)),x=>new Option(x,x)));cat.value=[...cat.options].some(o=>o.value===old)?old:'all';pop.hidden=false;launcher.setAttribute('aria-expanded','true');syncControls();render();position();search.focus();return true;}
function close(focus){if(pop.hidden)return;clearQueue();pop.hidden=true;session=null;launcher.setAttribute('aria-expanded','false');if(focus&&launcher.isConnected)launcher.focus();updateTip();}
launcher.onclick=()=>pop.hidden?open():close(true);
search.oninput=render;cat.onchange=render;
list.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;const nodes=[...list.querySelectorAll('[data-brush-preset]')],i=nodes.indexOf(d.activeElement);if(i<0)return;e.preventDefault();e.stopPropagation();nodes[Math.max(0,Math.min(nodes.length-1,e.key==='Home'?0:e.key==='End'?nodes.length-1:i+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)))]?.focus();});
d.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!launcher.contains(e.target))close(false);},true);
d.addEventListener('keydown',e=>{if(!pop.hidden&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true);}},true);
root.addEventListener('resize',position);root.addEventListener('blur',()=>close(false));
let scheduled=false;function refresh(){scheduled=false;if(!pop.hidden){if(!valid()){close(false);return;}syncControls();mark();}else updateTip();}
function request(){if(!scheduled){scheduled=true;root.requestAnimationFrame(refresh);}}
for(const e of ['click','input','change','pointerup','keydown','focusout'])d.addEventListener(e,request,true);new MutationObserver(request).observe(body,{attributes:true,attributeFilter:['class']});
root.MangoBrushWorkbench=Object.freeze({open,close,refresh:request,state:()=>({open:!pop.hidden,filter,density,visiblePresets:list.querySelectorAll('[data-brush-preset]').length})});request();
})(globalThis);
