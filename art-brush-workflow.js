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
if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace')||!B||!H||!L||!host)return;
const by=id=>d.getElementById(id),open=by('art-brush-context-open'),name=by('art-brush-context-name'),panel=by('art-brush-quick'),hard=by('art-brush-hardness'),flow=by('art-brush-flow'),legacy=by('art-brush-legacy'),status=by('art-brush-quick-status');
if(!open||!panel||!hard||!flow||!legacy)return;
const home=by('art-brush-inspector-home'),original=d.createComment('Brush configuration original dock location');panel.before(original);const spacing=by('art-brush-spacing'),tip=by('art-brush-tip'),pw=by('art-brush-pressure-width'),pf=by('art-brush-pressure-flow'),preview=by('art-brush-live-preview');let signature='',frame=0;
const clean=()=>b.classList.contains('art-clean-shell');
function permitted(){return clean()&&host.state().ready&&H.state().width*H.state().height<=B.MAX_PIXELS&&!d.querySelector('dialog[open]')&&((L.state().mode==='brushes'&&L.state().presentation==='dock'&&L.state().visible)||(['pen','highlighter'].includes(H.state().tool)&&!panel.hidden&&panel.parentNode===home));}
function commit(key,value){
 root.MangoArtInteraction?.flush();
 if(!permitted())throw Error('Finish the current edit before changing the next brush.');
 const old=B.read(),next=key===null?null:tuned(B,H.state().preference,key,value);H.validate(next);B.save(next,old.custom);H.setPreference(next);
 L.refresh();request();return next;
}
function edit(key,n){try{commit(key,n.valueAsNumber);status.textContent='Next strokes updated';}catch(e){status.textContent=e.message;n.value=String(Math.round((H.state().preference||B.defaults())[key]*100));}request();}
hard.addEventListener('change',()=>edit('hardness',hard));flow.addEventListener('change',()=>edit('flow',flow));spacing.addEventListener('change',()=>edit('spacing',spacing));for(const [key,n] of [['tip',tip],['pressureWidth',pw],['pressureFlow',pf]])n.addEventListener('change',()=>{try{commit(key,n.type==='checkbox'?n.checked:n.value);status.textContent='Next strokes updated';}catch(e){status.textContent=e.message;}request();});by('art-brush-presets').onclick=()=>L.open('brushes');by('art-brush-advanced').onclick=()=>root.MangoBrushStudioV0725?.open();
legacy.onclick=()=>{try{commit(null);status.textContent='Original pen renderer ready';}catch(e){status.textContent=e.message;}request();};
open.onclick=()=>{if(!clean()||!host.state().ready)return;const s=L.state();if(s.visible&&s.mode==='brushes'&&s.presentation==='dock'){L.close();open.focus();}else L.open('brushes');request();};
function refresh(){frame=0;const s=H.state(),ls=L.state(),drawing=['pen','highlighter'].includes(s.tool),p=s.preference,docked=ls.presentation==='dock'&&ls.mode==='brushes'&&ls.visible;const parent=clean()&&!docked?home:original.parentNode;if(panel.parentNode!==parent){if(parent===home)home.append(panel);else original.after(panel);}panel.hidden=!clean()||(!drawing&&!docked);const blocked=!permitted();open.hidden=!clean()||!drawing;open.disabled=!host.state().ready;open.setAttribute('aria-expanded',String(ls.visible&&ls.presentation==='dock'&&ls.mode==='brushes'));const item=p&&root.MangoArtLibrary.catalog('brushes',B.read().custom).find(x=>JSON.stringify(x.profile)===JSON.stringify(p));name.textContent=item?.name||(p?'Custom brush':'Legacy pen');name.title=name.textContent;const v=p||B.defaults();for(const [k,n] of [['hardness',hard],['flow',flow],['spacing',spacing]]){n.disabled=blocked;if(d.activeElement!==n)n.value=String(Math.round(v[k]*100));}for(const [k,n] of [['tip',tip],['pressureWidth',pw],['pressureFlow',pf]]){n.disabled=blocked;if(n.type==='checkbox')n.checked=v[k];else if(d.activeElement!==n)n.value=v[k];}legacy.disabled=blocked||!p;legacy.setAttribute('aria-pressed',String(!p));const sig=JSON.stringify([p,s.color,s.opacity,s.size]);if(sig!==signature&&!panel.hidden){signature=sig;const q=preview.getContext('2d');q.clearRect(0,0,preview.width,preview.height);const points=Array.from({length:64},(_,i)=>{const t=i/63;return {x:12+t*236,y:22+Math.sin(t*Math.PI*2)*6,p:.2+.8*Math.sin(t*Math.PI)};});if(p)B.paint(q,{type:'pen',brush:p,points,color:s.color,size:Math.min(24,Math.max(4,s.size)),opacity:s.opacity});else{q.strokeStyle=s.color;q.globalAlpha=s.opacity;q.lineCap='round';q.lineWidth=Math.min(24,Math.max(1,s.size));q.beginPath();points.forEach((x,i)=>i?q.lineTo(x.x,x.y):q.moveTo(x.x,x.y));q.stroke();q.globalAlpha=1;}}}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const event of ['click','change','input','pointerup','keydown','focusout'])d.addEventListener(event,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});new MutationObserver(request).observe(by('art-library-dock'),{attributes:true,attributeFilter:['hidden']});
root.MangoArtBrushWorkflow=Object.freeze({refresh:request});request();
})(globalThis);
