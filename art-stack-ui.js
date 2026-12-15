/* Contextual professional layer operators; no separate document state. */
(function(root){'use strict';const d=root.document,H=root.MangoArtStackHost,C=root.MangoArtStack;if(!H||!C)return;
const by=id=>d.getElementById(id),box=by('art-stack-controls'),fill=by('art-fill-kind'),adjust=by('art-adjust-kind'),amount=by('art-adjust-value'),opacity=by('art-adjust-opacity'),clip=by('art-clip-base'),note=by('art-stack-note'),specs=root.MangoCompositorV0714.specs;
let selected=null,recipeSignature='';
function options(select,values){select.replaceChildren();for(const [id,name] of values){const o=d.createElement('option');o.value=id;o.textContent=name;select.append(o);}}
options(adjust,C.kinds.map(x=>[x,specs[x].label]));
function setup(reset=false){const s=specs[adjust.value];amount.min=s.min;amount.max=s.max;amount.step=s.step;if(reset)amount.value=s.initial;}
function fillValue(){return {kind:fill.value,colors:[by('art-fill-a').value,by('art-fill-b').value,by('art-fill-c').value],midpoint:Number(by('art-fill-mid').value)/100,angle:Number(by('art-fill-angle').value)};}
function adjustValue(){return {kind:adjust.value,value:Number(amount.value)};}
function invoke(fn){try{fn(H.state().stamp);note.textContent='Applied · Ctrl+Z to undo';}catch(e){note.textContent=e.message;}}
adjust.onchange=()=>setup(true);
by('art-fill-add').onclick=()=>invoke(s=>H.addFill(fillValue(),s));
by('art-fill-update').onclick=()=>invoke(s=>H.updateFill(fillValue(),s));
by('art-adjust-add').onclick=()=>invoke(s=>H.addAdjustment(adjustValue(),Number(opacity.value)/100,s));
by('art-adjust-update').onclick=()=>invoke(s=>H.updateAdjustment(adjustValue(),Number(opacity.value)/100,s));
by('art-clip-apply').onclick=()=>invoke(s=>H.clip(clip.value||null,s));
by('art-clip-quick').onclick=()=>invoke(stamp=>{const s=H.state();if(s.selected?.clipBase)H.clip(null,stamp);else if(s.candidates.length)H.clip(s.candidates.at(-1).id,stamp);});
function refresh(){root.MangoGradientCanvasUI?.refresh();const s=H.state(),l=s.selected;if(!box)return;const signature=JSON.stringify([l?.id,l?.artFill,l?.artAdjustment,l?.clipBase,l?.artAdjustment?l.opacity:null]),fresh=selected!==(l?.id||null)||recipeSignature!==signature;selected=l?.id||null;recipeSignature=signature;const editable=s.ready&&!!l&&!l.locked;
by('art-fill-add').disabled=!s.ready;by('art-fill-update').disabled=!editable||!l?.artFill||!!l.artFill.stops||!!l.artFill.geometry||l.artFill.kind==='pattern';by('art-gradient-open').disabled=!s.ready;by('art-pattern-open').disabled=!s.ready;by('art-fill-update').title=l?.artFill?.kind==='pattern'?'Use Pattern Studio to edit the pattern.':(l?.artFill?.stops||l?.artFill?.geometry)?'Use Gradient Studio to preserve all stops.':'Update basic fill';by('art-adjust-add').disabled=!s.ready||s.mode!=='layers';by('art-adjust-update').disabled=!editable||!l?.artAdjustment;
if(fresh&&l?.artFill){const f=l.artFill;fill.value=f.kind==='pattern'?'linear':f.kind;for(let i=0;i<3;i++)by(['art-fill-a','art-fill-b','art-fill-c'][i]).value=f.colors[i];by('art-fill-mid').value=f.midpoint*100;by('art-fill-angle').value=f.angle;}
if(fresh&&l?.artAdjustment){adjust.value=l.artAdjustment.kind;setup();amount.value=l.artAdjustment.value;opacity.value=Math.round((l.opacity??1)*100);}
const prior=fresh?l?.clipBase:clip.value;options(clip,[['','None'],...s.candidates.map(x=>[x.id,x.name||x.type])]);if(l?.clipBase&&!s.candidates.some(x=>x.id===l.clipBase)){const o=d.createElement('option');o.value=l.clipBase;o.textContent='Unavailable base · clipped layer hidden';clip.append(o);}clip.value=Array.from(clip.options).some(o=>o.value===prior)?prior||'':'';if(fresh&&l?.clipBase)clip.value=l.clipBase;
by('art-clip-apply').disabled=!editable||!C.eligible(l);clip.disabled=by('art-clip-apply').disabled;const quick=by('art-clip-quick');quick.disabled=!editable||!C.eligible(l)||(!l?.clipBase&&!s.candidates.length);quick.textContent=l?.clipBase?'Release clipping mask':'Create clipping mask';quick.title=l?.clipBase?'Release clipping mask':s.candidates.length?'Clip to '+(s.candidates.at(-1).name||s.candidates.at(-1).type):'Select a layer above an eligible base';
if(s.mode!=='layers')note.textContent='For full-stack adjustments, convert the protected original to a layer first.';else if(l?.clipBase&&!s.candidates.some(x=>x.id===l.clipBase))note.textContent='Clipping base unavailable: layer stays hidden until repaired or unclipped.';else if(fresh)note.textContent='Fill, grade and clip editable layers without flattening.';
}
setup(true);root.MangoArtStackUI=Object.freeze({refresh});refresh();
})(globalThis);
