/* Workspace preferences only. Never snapshots artwork, tool values, or brush profiles. */
(function(root){'use strict';
const defaults=Object.freeze({rail:'double',share:.36,compactLayers:false,densePresets:false,colorOpen:true,navigatorOpen:false,brushExpanded:true,colorPage:'color',colorCollapsed:false,timeline:null});
function validate(raw){const v=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},out={...defaults};if(['single','double'].includes(v.rail))out.rail=v.rail;if(typeof v.share==='number'&&Number.isFinite(v.share))out.share=Math.min(.65,Math.max(.22,v.share));for(const k of ['compactLayers','densePresets','colorOpen','navigatorOpen','brushExpanded'])if(typeof v[k]==='boolean')out[k]=v[k];if(['color','swatches','gradients'].includes(v.colorPage))out.colorPage=v.colorPage;else if(v.colorOpen===true&&Object.hasOwn(v,'colorOpen'))out.colorPage='swatches';if(typeof v.colorCollapsed==='boolean')out.colorCollapsed=v.colorCollapsed;if(v.timeline&&typeof v.timeline==='object'&&Number.isFinite(v.timeline.height))out.timeline={height:Math.max(200,Math.min(620,Math.round(v.timeline.height))),collapsed:v.timeline.collapsed===true,panel:['track','drawing','motion','library','references','scene'].includes(v.timeline.panel)?v.timeline.panel:null};return out;}
const presets=Object.freeze({
 balanced:{layout:{tools:true,properties:true,dock:'right',side:310},art:{...defaults}},
 photography:{layout:{tools:true,properties:true,dock:'right',side:340},art:{...defaults,rail:'single',share:.50,compactLayers:true,colorOpen:false,navigatorOpen:true,brushExpanded:false}},
 painting:{layout:{tools:true,properties:true,dock:'right',side:350},art:{...defaults,rail:'double',share:.28,densePresets:true,colorOpen:true}},
 design:{layout:{tools:true,properties:true,dock:'right',side:360},art:{...defaults,share:.44,compactLayers:true,colorOpen:true,brushExpanded:false,colorPage:'swatches'}},
 animation:{layout:{tools:true,properties:true,dock:'right',side:310},art:{...defaults,rail:'single',compactLayers:true,brushExpanded:false,timeline:{height:300,collapsed:false,panel:null}}},
 rigging:{layout:{tools:true,properties:true,dock:'right',side:290},art:{...defaults,rail:'single',compactLayers:true,colorCollapsed:true,brushExpanded:false,timeline:{height:400,collapsed:false,panel:'motion'}}}
});
if(typeof module==='object'&&module.exports)module.exports={validate,defaults,presets};
const d=root.document,b=d?.body,U=root.MangoProfessionalUIV070,C=root.MangoArtCleanWorkspace,I=root.MangoArtInspectorRefinement,L=root.MangoArtLibraryUI;
if(!b?.classList.contains('studio-image')||!U||!C||!I||!L)return;
const by=id=>d.getElementById(id),color=by('art-color-hub'),nav=by('art-navigator'),panel=by('art-brush-quick'),settings=d.querySelector('.v070-settings-menu'),presetRow=settings?.querySelector('.v070-settings-presets');
if(!color||!nav||!panel||!settings||!presetRow)return;
const animation=b.classList.contains('art-animation-workspace'),key=animation?'MangoShot.AnimationPresentation.v1':'MangoShot.ArtPresentation.v1';let saved={};try{saved=JSON.parse(root.localStorage.getItem(key)||'{}');}catch{}
let state=validate(saved),applying=false;
const details=d.createElement('details');details.className='art-brush-detail-group';const summary=d.createElement('summary');summary.textContent='Tip & pressure configuration';details.append(summary);
const fields=panel.querySelector('.art-brush-quick-fields'),pressure=panel.querySelector('.art-brush-pressure');const rows=[...fields.children];const extra=d.createElement('div');extra.className='art-brush-quick-fields';for(const row of rows.slice(2))extra.append(row);fields.after(details);details.append(extra,pressure);
function capture(){const dock=root.MangoArtCreativeDock?.state();return validate({rail:C.density(),share:I.share(),compactLayers:state.compactLayers,densePresets:L.state().dense,colorOpen:color.open,navigatorOpen:nav.open,brushExpanded:details.open,colorPage:dock?.colorPage||state.colorPage,colorCollapsed:dock?.colorCollapsed??state.colorCollapsed,timeline:animation?root.MangoArtAnimationUI?.presentation():null});}
function persist(){if(applying)return;try{root.localStorage.setItem(key,JSON.stringify(capture()));}catch{}}
function restore(raw){const s=validate(raw);applying=true;state=s;C.setDensity(s.rail);I.setShare(s.share);L.setDensity(s.densePresets);const dock=root.MangoArtCreativeDock;if(dock){dock.chooseColorPage(s.colorPage);dock.setColorCollapsed(s.colorCollapsed);}else color.open=s.colorOpen;nav.open=s.navigatorOpen;details.open=s.brushExpanded;b.classList.toggle('art-compact-layers',s.compactLayers);if(animation&&s.timeline)root.MangoArtAnimationUI?.setPresentation(s.timeline);sync();applying=false;persist();}
function reset(){restore(defaults);}
function choose(name){const p=presets[name];if(!p||!ready()||!animation&&p.art.timeline)return false;exitFocus();root.MangoArtInteraction?.flush();C.set(true);U.setLayout(p.layout);restore(p.art);return true;}
function button(text,fn){const n=d.createElement('button');n.type='button';n.textContent=text;n.onclick=fn;return n;}
const section=d.createElement('div');section.className='v070-settings-section';section.textContent='ART WORKSPACES';const grid=d.createElement('div');grid.className='v070-settings-grid art-personal-presets';for(const [id,title] of [['balanced','Balanced'],['photography','Photography'],['painting','Illustration'],['design','Graphic design'],...(animation?[['animation','Frame-by-frame'],['rigging','Character rigging']]:[])]){const n=button(title,()=>{choose(id);settings.closest('details').open=false;});n.dataset.artWorkspace=id;grid.append(n);}
const density=button('Compact layers',()=>{state.compactLayers=!state.compactLayers;b.classList.toggle('art-compact-layers',state.compactLayers);sync();persist();});density.id='art-layer-density';grid.append(density);presetRow.after(section,grid);
function sync(){density.textContent=state.compactLayers?'Roomy layers':'Compact layers';density.setAttribute('aria-pressed',String(state.compactLayers));}
for(const n of [color,nav,details])n.addEventListener('toggle',persist);
// Preserve existing individually persisted layout, rail and library choices on first launch.
applying=true;color.open=state.colorPage==='swatches'&&!state.colorCollapsed;nav.open=state.navigatorOpen;details.open=state.brushExpanded;b.classList.toggle('art-compact-layers',state.compactLayers);sync();applying=false;
root.MangoArtWorkspacePersonalization=Object.freeze({capture,restore,reset,choose});
 // Focus is temporary: layout is restored on exit; a reload uses the saved layout.
 const footer=d.querySelector('.image-monitor .monitor-controls'),menu=d.querySelector('.v06-menu-bar');
 let focusLayout=null;
 function ready(){return C.enabled()&&root.MangoImageActions?.state().ready&&!d.querySelector('dialog[open]')&&!root.MangoPixelUIV0741?.state().mode&&!root.MangoArtVectorUI?.editing()&&!root.MangoPrecisionCanvasUIV0748?.editing?.()&&!['anim-locked-track','anim-empty-frame','anim-pose-preview','art-animation-playing'].some(k=>b.classList.contains(k));}
 function syncFocus(){for(const n of [focusButton,by('anim-desktop-focus')])if(n){n.textContent=focusLayout?'Exit focus':'Focus';n.setAttribute('aria-pressed',String(!!focusLayout));}}
 function exitFocus(){if(!focusLayout)return false;const l=focusLayout;focusLayout=null;b.classList.remove('art-desktop-focus');U.setLayout(l,{save:false});syncFocus();return true;}
 function toggleFocus(){if(focusLayout)return exitFocus();if(!ready())return false;root.MangoArtInteraction?.flush();focusLayout=U.layout();b.classList.add('art-desktop-focus');U.setLayout({tools:false,properties:false},{save:false});syncFocus();return true;}
 const focusButton=button('Focus',toggleFocus);focusButton.id='art-desktop-focus';focusButton.title='Temporarily hide side panels; retain artwork and view settings';menu?.append(focusButton);
 const center=button('Center',()=>root.MangoCanvasViewportV071?.center());center.id='art-desktop-center';center.title='Center canvas at current zoom';const fit=button('Fit',()=>root.MangoCanvasViewportV071?.fit());fit.id='art-desktop-fit';fit.title='Fit entire artwork and center';const viewControls=d.createElement('span');viewControls.className='art-desktop-view-controls';viewControls.append(center,fit);footer?.prepend(viewControls);
 const closeOnLayout=e=>{if(focusLayout&&e.target.closest?.('[data-art-clean-target="@tools"],[data-art-clean-target="@properties"],[data-art-clean-target="@layout"],.ci-workspace-v0720'))exitFocus();};d.addEventListener('click',closeOnLayout,true);
 // Existing preset state and new dock state are restored only after all controllers initialize.
 function start(){const dock=root.MangoArtCreativeDock;if(dock){dock.chooseColorPage(state.colorPage);dock.setColorCollapsed(state.colorCollapsed);}for(const id of ['art-dock-color','art-dock-swatches','art-dock-gradients','art-dock-color-collapse'])by(id)?.addEventListener('click',persist);syncFocus();}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
 root.MangoArtDesktop=Object.freeze({toggleFocus,exitFocus,state:()=>({focus:!!focusLayout,animation}),choose});

})(globalThis);
