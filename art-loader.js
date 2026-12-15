/* Required modules must exist before consuming a pending capture. */
(function(root){'use strict';
const required=Object.freeze({
 "MangoImageEditorCore": "image-editor-core-v0611.js",
 "MangoImageLayersV0612": "image-layers-v0612.js",
 "MangoImageVectorV0615": "image-vector-v0615.js",
 "MangoAdvancedCompositorV0724": "advanced-compositor-core-v0724.js",
 "MangoCompositorV0714": "compositor-core-v0714.js",
 "MangoRasterLayerV0727": "raster-layer-core-v0727.js",
 "MangoBrushV0725": "brush-core-v0725.js",
 "MangoImageDocumentCoreV0723": "image-document-core-v0723.js",
 "MangoPrecisionCanvasCoreV0748": "precision-canvas-core-v0748.js",
 "MangoCreativeV079": "creative-core-v079.js",
 "MangoSystemFonts": "art-system-fonts.js",
 "MangoArtDocumentEngine": "art-document-engine.js",
 "MangoArtStack": "art-stack-engine.js",
 "MangoArtInteractionCore": "art-interaction-core.js",
 "MangoArtContextCore": "art-context-core.js",
 "MangoArtPerceptual": "art-perceptual-core.js",
 "MangoArtVector": "art-vector-core.js",
 "MangoArtDocumentUI": "art-document-ui.js",
 "MangoArtStackUI": "art-stack-ui.js",
 "MangoArtInteraction": "art-interaction-ui.js",
 "MangoArtContextUI": "art-context-ui.js",
 "MangoArtNavigatorUI": "art-perceptual-ui.js",
 "MangoArtThumbnailUI": "art-perceptual-ui.js",
 "MangoArtVectorUI": "art-vector-ui.js",
 "MangoArtLibrary": "art-library-core.js",
 "MangoArtLibraryUI": "art-library-ui.js",
 "MangoArtToolOrganizerCore": "art-tool-organizer-core.js",
 "MangoArtToolOrganizerUI": "art-tool-organizer-ui.js",
 "MangoArtPaletteCore": "art-palette-core.js",
 "MangoArtPaletteUI": "art-palette-ui.js",
 "MangoArtAnimationCore": "art-animation-core.js",
 "MangoArtAnimationTracks": "art-animation-tracks.js",
 "MangoArtRecovery": "art-recovery-store.js",
 "MangoAnimationExport": "art-animation-export.js",
 "MangoArtAnimationUI": "art-animation-ui.js"
});
function missing(scope){return Object.entries(required).filter(([id])=>!scope[id]).map(([id,file])=>({id,file}));}
const d=root.document;
function timeout(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out.')),ms);})]).finally(()=>clearTimeout(timer));}
async function start(open){
 if(d.readyState==='loading')await new Promise(r=>d.addEventListener('DOMContentLoaded',r,{once:true}));
 const panel=d.getElementById('art-startup'),status=d.getElementById('art-startup-status'),bar=d.getElementById('art-startup-progress'),retry=d.getElementById('art-startup-retry'),help=d.getElementById('art-startup-help'),details=d.getElementById('art-startup-details');
 const others=[...d.body.children].filter(e=>e!==panel&&e.tagName!=='SCRIPT');for(const e of others)e.inert=true;
 let n=0;const report=t=>{status.textContent=t;bar.value=n++;};let absent=[];
 try{
  report('Checking creative engine and document modules…');absent=missing(root);if(absent.length)throw Error('Incomplete installation: '+absent.length+' required module'+(absent.length===1?' is':'s are')+' unavailable.');
  const c=d.createElement('canvas');if(!c.getContext('2d'))throw Error('Canvas2D is unavailable.');
  report('Loading bundled creative fonts…');await timeout(root.MangoCreativeV079.ready,15000,'Creative fonts');root.MangoCreativeV079.requireFonts(root.MangoCreativeV079.fonts.map(f=>f.id));
  report('Restoring previously used system fonts…');try{await timeout(root.MangoSystemFonts.restore(),5000,'System font restoration');}catch(e){console.warn(e.message);}
  report('Opening local artwork and restoring editor state…');await open();bar.value=bar.max;status.textContent='Ready';panel.hidden=true;for(const e of others)e.inert=false;
 }catch(e){status.textContent='Startup stopped: '+e.message;retry.hidden=false;retry.onclick=()=>root.location.reload();
  if(help){help.hidden=false;help.textContent=absent.length?'Install the cumulative Art Studio repair overlay into the folder containing manifest.json, reload MangoShot on the extensions page, then reopen the studio.':'Check the startup error, reload the extension and reopen Art Studio. Your original capture is not consumed by a failed dependency check.';}
  if(details){details.hidden=!absent.length;details.textContent=absent.map(({id,file})=>file+' — '+id).join('\n');}
 }
}
root.MangoArtBoot=Object.freeze({start,required,missing});
if(typeof module==='object'&&module.exports)module.exports={required,missing};
})(globalThis);