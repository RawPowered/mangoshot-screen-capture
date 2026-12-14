/* Single-source transform controls and existing alignment commands. */
(function(root){'use strict';
const refs=Object.freeze(['tl','tc','tr','ml','mc','mr','bl','bc','br']);
function anchored(box,width,height,ref='tl'){
 if(!refs.includes(ref)||![box.x,box.y,box.width,box.height,width,height].every(Number.isFinite)||Math.min(box.width,box.height,width,height)<=0)throw Error('Invalid transform bounds');
 const i=refs.indexOf(ref),u=(i%3)/2,v=Math.floor(i/3)/2;
 return {x:box.x+(box.width-width)*u,y:box.y+(box.height-height)*v,width,height};
}
if(typeof module==='object'&&module.exports)module.exports={anchored,refs};
const d=root.document,b=d?.body,I=root.MangoIconsV079,H=root.MangoArtContextHost,L=root.MangoLayerImageV0712;
if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace')||!I||!H||!L)return;
const by=id=>d.getElementById(id),quick=by('art-transform-quick'),ratio=by('art-ratio-quick'),ref=by('art-reference-quick'),lock=by('image-keep-ratio'),align=by('art-align-quick'),home=by('art-layer-blend-home'),blend=by('image-layer-fx-blend')?.closest('label');
if(!quick||!ratio||!ref||!lock||!align||!home||!blend)return;
const key='MangoShot.ArtTransformReference.v1';let value='tl';try{const v=root.localStorage.getItem(key);if(refs.includes(v))value=v;}catch{}
const titles=['Top left','Top center','Top right','Middle left','Center','Middle right','Bottom left','Bottom center','Bottom right'];
const pop=d.createElement('section');pop.id='art-reference-pop';pop.className='art-reference-pop';pop.hidden=true;pop.setAttribute('role','group');pop.setAttribute('aria-label','Resize reference point');const label=d.createElement('strong');label.textContent='Resize from';pop.append(label);const grid=d.createElement('div');grid.className='art-reference-grid';pop.append(grid);const note=d.createElement('small');note.textContent='Numeric width / height · unrotated layers';pop.append(note);d.body.append(pop);
const dots=new Map();
for(const [i,k] of refs.entries()){const n=d.createElement('button');n.type='button';n.title=titles[i];n.setAttribute('aria-label',titles[i]);n.dataset.reference=k;n.onclick=()=>{value=k;try{root.localStorage.setItem(key,k);}catch{}syncReference();close(true);};grid.append(n);dots.set(k,n);}
function syncReference(){for(const [k,n] of dots)n.setAttribute('aria-pressed',String(k===value));ref.title='Resize from '+titles[refs.indexOf(value)].toLowerCase();ref.setAttribute('aria-label',ref.title);ref.dataset.reference=value;}
ref.append(I.svg('reference',16));function close(focus=false){pop.hidden=true;ref.setAttribute('aria-expanded','false');if(focus&&!ref.hidden&&!ref.disabled)ref.focus();}
function open(){if(ref.disabled)return;if(!pop.hidden){close(true);return;}pop.hidden=false;const a=ref.getBoundingClientRect(),r=pop.getBoundingClientRect();pop.style.left=Math.max(6,Math.min(a.left,root.innerWidth-r.width-6))+'px';pop.style.top=Math.max(6,Math.min(a.bottom+5,root.innerHeight-r.height-6))+'px';ref.setAttribute('aria-expanded','true');dots.get(value)?.focus();}
ref.onclick=open;
grid.addEventListener('keydown',e=>{const i=[...dots.values()].indexOf(d.activeElement),dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3}[e.key];if(i<0||dir==null)return;e.preventDefault();e.stopPropagation();dots.get(refs[(i+dir+9)%9]).focus();});
d.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!ref.contains(e.target))close();},true);d.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.hidden){e.preventDefault();e.stopImmediatePropagation();close(true);}},true);root.addEventListener('resize',()=>close());root.addEventListener('blur',()=>close());
ratio.onclick=()=>{if(lock.disabled)return;lock.checked=!lock.checked;lock.dispatchEvent(new Event('change',{bubbles:true}));request();};
const origins=d.createComment('Original blend control');blend.before(origins);const originalLabel=blend.firstChild;const pairs=[];
for(const n of d.querySelectorAll('.ts-align-v0711 [data-ts-batch]')){const k=n.dataset.tsBatch;if(!I.has(k))continue;const title=n.getAttribute('aria-label')||n.title||n.textContent;const caption=d.createElement('span');caption.className='art-align-caption';caption.textContent=n.textContent;n.replaceChildren(I.svg(k,17),caption);n.classList.add('art-alignment-command');const proxy=d.createElement('button');proxy.type='button';proxy.className='art-alignment-command';proxy.title=title;proxy.setAttribute('aria-label',title);proxy.append(I.svg(k,17));proxy.onclick=()=>{if(!n.disabled){root.MangoArtInteraction?.flush();n.click();request();}};align.append(proxy);pairs.push([n,proxy]);}
let frame=0,lastRatio=null;
function refresh(){frame=0;const clean=b.classList.contains('art-clean-shell'),s=H.state(),ls=L.state(),layer=s.layer,kind=by('art-context-bar').dataset.context,dim=by('image-layer-width'),rot=Number(by('image-layer-rotation-v0715').value),single=clean&&s.ready&&ls.selection.length===1&&!layer?.locked&&['transform','vector','fill'].includes(kind)&&!dim.disabled&&!lock.disabled;
 quick.hidden=!single;ratio.disabled=!single;ref.disabled=!single||!Number.isFinite(rot)||rot!==0||!!layer?.artFill;if(ref.disabled||quick.hidden)close();if(lastRatio!==lock.checked){lastRatio=lock.checked;ratio.replaceChildren(I.svg(lastRatio?'link':'unlink',16));}ratio.setAttribute('aria-pressed',String(lock.checked));ratio.title=lock.checked?'Unlock proportions':'Lock proportions';ratio.setAttribute('aria-label',ratio.title);syncReference();
 align.hidden=!clean||!s.ready||ls.selection.length<2;for(const [n,p] of pairs)p.disabled=n.disabled;
 if(clean){if(blend.parentNode!==home)home.append(blend);if(originalLabel?.nodeType===3)originalLabel.textContent='Blend mode ';home.hidden=by('image-layer-style-controls').hidden;}else{if(blend.previousSibling!==origins)origins.after(blend);if(originalLabel?.nodeType===3)originalLabel.textContent='Blend with annotations ';home.hidden=true;}
}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const event of ['click','input','change','pointerup','keydown','focusin'])d.addEventListener(event,request,true);
const mo=new MutationObserver(request);mo.observe(b,{attributes:true,attributeFilter:['class']});mo.observe(by('art-context-bar'),{attributes:true,attributeFilter:['data-context']});mo.observe(by('stroke-list'),{childList:true});mo.observe(by('image-layer-properties'),{attributes:true,attributeFilter:['hidden']});for(const [n] of pairs)mo.observe(n,{attributes:true,attributeFilter:['disabled']});
root.MangoArtTransformPolish=Object.freeze({anchored,reference:()=>value,refresh:request});request();
})(globalThis);
