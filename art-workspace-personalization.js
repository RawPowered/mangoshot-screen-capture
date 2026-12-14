/* Workspace preferences only. Never snapshots artwork, tool values, or brush profiles. */
(function(root){'use strict';
const defaults=Object.freeze({rail:'double',share:.36,compactLayers:false,densePresets:false,colorOpen:true,navigatorOpen:false,brushExpanded:true});
function validate(raw){const v=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={...defaults};if(['single','double'].includes(v.rail))out.rail=v.rail;if(typeof v.share==='number'&&Number.isFinite(v.share))out.share=Math.min(.65,Math.max(.22,v.share));for(const k of ['compactLayers','densePresets','colorOpen','navigatorOpen','brushExpanded'])if(typeof v[k]==='boolean')out[k]=v[k];return out;}
const presets=Object.freeze({
 balanced:{layout:{tools:true,properties:true,dock:'right',side:310},art:{...defaults}},
 photography:{layout:{tools:true,properties:true,dock:'right',side:340},art:{...defaults,rail:'single',share:.50,compactLayers:true,colorOpen:false,navigatorOpen:true,brushExpanded:false}},
 painting:{layout:{tools:true,properties:true,dock:'right',side:350},art:{...defaults,rail:'double',share:.28,densePresets:true,colorOpen:true}},
 design:{layout:{tools:true,properties:true,dock:'right',side:360},art:{...defaults,share:.44,compactLayers:true,colorOpen:true,brushExpanded:false}}
});
if(typeof module==='object'&&module.exports)module.exports={validate,defaults,presets};
const d=root.document,b=d?.body,U=root.MangoProfessionalUIV070,C=root.MangoArtCleanWorkspace,I=root.MangoArtInspectorRefinement,L=root.MangoArtLibraryUI;
if(!b?.classList.contains('studio-image')||b.classList.contains('art-animation-workspace')||!U||!C||!I||!L)return;
const by=id=>d.getElementById(id),color=by('art-color-hub'),nav=by('art-navigator'),panel=by('art-brush-quick'),settings=d.querySelector('.v070-settings-menu'),presetRow=settings?.querySelector('.v070-settings-presets');
if(!color||!nav||!panel||!settings||!presetRow)return;
const key='MangoShot.ArtPresentation.v1';let saved={};try{saved=JSON.parse(root.localStorage.getItem(key)||'{}');}catch{}
let state=validate(saved),applying=false;
const details=d.createElement('details');details.className='art-brush-detail-group';const summary=d.createElement('summary');summary.textContent='Tip & pressure configuration';details.append(summary);
const fields=panel.querySelector('.art-brush-quick-fields'),pressure=panel.querySelector('.art-brush-pressure');const rows=[...fields.children];const extra=d.createElement('div');extra.className='art-brush-quick-fields';for(const row of rows.slice(2))extra.append(row);fields.after(details);details.append(extra,pressure);
function capture(){return validate({rail:C.density(),share:I.share(),compactLayers:state.compactLayers,densePresets:L.state().dense,colorOpen:color.open,navigatorOpen:nav.open,brushExpanded:details.open});}
function persist(){if(applying)return;try{root.localStorage.setItem(key,JSON.stringify({compactLayers:state.compactLayers,colorOpen:color.open,navigatorOpen:nav.open,brushExpanded:details.open}));}catch{}}
function restore(raw){const s=validate(raw);applying=true;state=s;C.setDensity(s.rail);I.setShare(s.share);L.setDensity(s.densePresets);color.open=s.colorOpen;nav.open=s.navigatorOpen;details.open=s.brushExpanded;b.classList.toggle('art-compact-layers',s.compactLayers);sync();applying=false;persist();}
function reset(){restore(defaults);}
function choose(name){const p=presets[name];if(!p)return false;root.MangoArtInteraction?.flush();C.set(true);U.setLayout(p.layout);restore(p.art);return true;}
function button(text,fn){const n=d.createElement('button');n.type='button';n.textContent=text;n.onclick=fn;return n;}
const section=d.createElement('div');section.className='v070-settings-section';section.textContent='ART WORKSPACES';const grid=d.createElement('div');grid.className='v070-settings-grid art-personal-presets';for(const [id,title] of [['balanced','Art balanced'],['photography','Photography'],['painting','Digital painting'],['design','Graphic design']]){const n=button(title,()=>{choose(id);settings.closest('details').open=false;});n.dataset.artWorkspace=id;grid.append(n);}
const density=button('Compact layers',()=>{state.compactLayers=!state.compactLayers;b.classList.toggle('art-compact-layers',state.compactLayers);sync();persist();});density.id='art-layer-density';grid.append(density);presetRow.after(section,grid);
function sync(){density.textContent=state.compactLayers?'Roomy layers':'Compact layers';density.setAttribute('aria-pressed',String(state.compactLayers));}
for(const n of [color,nav,details])n.addEventListener('toggle',persist);
// Preserve existing individually persisted layout, rail and library choices on first launch.
applying=true;color.open=state.colorOpen;nav.open=state.navigatorOpen;details.open=state.brushExpanded;b.classList.toggle('art-compact-layers',state.compactLayers);sync();applying=false;
root.MangoArtWorkspacePersonalization=Object.freeze({capture,restore,reset,choose});
})(globalThis);
