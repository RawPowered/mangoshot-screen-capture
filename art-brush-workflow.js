/* Direct new-stroke brush tuning. Original engine/profile storage remains authoritative. */
(function(root){'use strict';
function tuned(B,profile,key,value){
 if(!['hardness','flow'].includes(key)||!Number.isFinite(value)||!Number.isInteger(value)||value<(key==='flow'?5:0)||value>100)throw Error('Enter a valid '+key+' percentage.');
 return B.check({...B.copy(profile||B.defaults()),[key]:value/100});
}
if(typeof module==='object'&&module.exports)module.exports={tuned};
const d=root.document,b=d?.body,B=root.MangoBrushV0725,H=root.MangoBrushImageV0725,L=root.MangoArtLibraryUI,host=root.MangoArtLibraryHost;
if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace')||!B||!H||!L||!host)return;
const by=id=>d.getElementById(id),open=by('art-brush-context-open'),name=by('art-brush-context-name'),panel=by('art-brush-quick'),hard=by('art-brush-hardness'),flow=by('art-brush-flow'),legacy=by('art-brush-legacy'),status=by('art-brush-quick-status');
if(!open||!panel||!hard||!flow||!legacy)return;
let frame=0;
const clean=()=>b.classList.contains('art-clean-shell');
function permitted(){return clean()&&host.state().ready&&H.state().width*H.state().height<=B.MAX_PIXELS&&!d.querySelector('dialog[open]')&&L.state().mode==='brushes'&&L.state().presentation==='dock'&&L.state().visible;}
function commit(key,value){
 root.MangoArtInteraction?.flush();
 if(!permitted())throw Error('Finish the current edit before changing the next brush.');
 const old=B.read(),next=key===null?null:tuned(B,H.state().preference,key,value);H.validate(next);B.save(next,old.custom);H.setPreference(next);
 L.refresh();request();return next;
}
function edit(key,n){try{commit(key,n.valueAsNumber);status.textContent='Next strokes updated';}catch(e){status.textContent=e.message;n.value=String(Math.round((H.state().preference||B.defaults())[key]*100));}request();}
hard.addEventListener('change',()=>edit('hardness',hard));flow.addEventListener('change',()=>edit('flow',flow));
legacy.onclick=()=>{try{commit(null);status.textContent='Original pen renderer ready';}catch(e){status.textContent=e.message;}request();};
open.onclick=()=>{if(!clean()||!host.state().ready)return;const s=L.state();if(s.visible&&s.mode==='brushes'&&s.presentation==='dock'){L.close();open.focus();}else L.open('brushes');request();};
function refresh(){frame=0;const s=H.state(),ls=L.state(),drawing=['pen','highlighter'].includes(s.tool),p=s.preference,blocked=!permitted();open.hidden=!clean()||!drawing;open.disabled=!host.state().ready;open.setAttribute('aria-expanded',String(ls.visible&&ls.presentation==='dock'&&ls.mode==='brushes'));const item=p&&root.MangoArtLibrary.catalog('brushes',B.read().custom).find(x=>JSON.stringify(x.profile)===JSON.stringify(p));name.textContent=item?.name||(p?'Custom brush':'Legacy pen');name.title=name.textContent;panel.hidden=!clean()||ls.presentation!=='dock'||ls.mode!=='brushes'||!ls.visible;const v=p||B.defaults();for(const [k,n] of [['hardness',hard],['flow',flow]]){n.disabled=blocked;if(d.activeElement!==n)n.value=String(Math.round(v[k]*100));}legacy.disabled=blocked||!p;legacy.setAttribute('aria-pressed',String(!p));}
function request(){if(!frame)frame=root.requestAnimationFrame(refresh);}
for(const event of ['click','change','input','pointerup','keydown','focusout'])d.addEventListener(event,request,true);
new MutationObserver(request).observe(b,{attributes:true,attributeFilter:['class']});new MutationObserver(request).observe(by('art-library-dock'),{attributes:true,attributeFilter:['hidden']});
root.MangoArtBrushWorkflow=Object.freeze({refresh:request});request();
})(globalThis);
