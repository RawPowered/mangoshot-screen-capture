/* Frame-by-frame scene model. Artwork snapshots remain editable MangoImage documents. */
(function(root){'use strict';
const MAX_CELS=120,MAX_FRAMES=3600,MAX_PIXELS=4000000,MAX_TEXT=48*1024*1024,MAX_FILE=64*1024*1024,PREVIEW_EDGE=960;
const integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const validId=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x);
function dimensions(w,h){if(!integer(w,1,4096)||!integer(h,1,4096)||w*h>MAX_PIXELS)throw Error('Animation canvas must be at most 4096 px per side and 4 MP.');return {width:w,height:h};}
function previewSize(w,h){dimensions(w,h);const scale=Math.min(1,PREVIEW_EDGE/Math.max(w,h));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
function name(v){if(typeof v!=='string'||!v.trim()||v.length>120)throw Error('Enter a scene or drawing name (1–120 characters).');return v.trim();}
function timing(cels){let start=1;return cels.map((c,index)=>{const row={id:c.id,index,start,end:start+c.hold-1,hold:c.hold};start+=c.hold;return row;});}
const total=cels=>cels.reduce((n,c)=>n+c.hold,0);
function at(cels,frame){return timing(cels).find(c=>frame>=c.start&&frame<=c.end)||null;}
function neighbors(cels,id,before,after){const i=cels.findIndex(c=>c.id===id),out=[];if(i<0)return out;for(let d=1;d<=before;d++)if(cels[i-d])out.push({id:cels[i-d].id,distance:d,side:'before'});for(let d=1;d<=after;d++)if(cels[i+d])out.push({id:cels[i+d].id,distance:d,side:'after'});return out;}
function ghostOpacity(opacity,distance){return Math.max(0,Math.min(1,opacity))/Math.max(1,distance);}
function playbackFrame(elapsedMs,fps,length,start=1,loop=true){if(!Number.isFinite(elapsedMs)||elapsedMs<0||!integer(fps,1,60)||!integer(length,1,MAX_FRAMES)||!integer(start,1,length))throw Error('Invalid playback clock.');const f=start-1+Math.floor(elapsedMs*fps/1000);return loop?{frame:f%length+1,ended:false}:{frame:Math.min(length,f+1),ended:f>=length};}
function onion(o){if(!o||typeof o.enabled!=='boolean'||typeof o.above!=='boolean'||!integer(o.before,0,3)||!integer(o.after,0,3)||!Number.isFinite(o.opacity)||o.opacity<.05||o.opacity>.8)throw Error('Invalid onion skin settings.');return {enabled:o.enabled,before:o.before,after:o.after,opacity:o.opacity,above:o.above};}
function budget(s){if(JSON.stringify(s).length>MAX_TEXT)throw Error('Scene exceeds 48 MiB of serialized text. Save a smaller scene or reduce embedded images.');return s;}
function check(raw,validateArt=(x)=>x,validatePreview=()=>{}){if(!raw||raw.format!=='MangoShotAnimation'||raw.version!==1||Object.keys(raw).some(k=>!['format','version','name','width','height','fps','loop','currentId','onion','cels'].includes(k)))throw Error('Unsupported animation project.');
 budget(raw);const {width,height}=dimensions(raw.width,raw.height);if(!integer(raw.fps,1,60)||typeof raw.loop!=='boolean'||!Array.isArray(raw.cels)||raw.cels.length<1||raw.cels.length>MAX_CELS)throw Error('Invalid scene timing or drawing count.');
 const ids=new Set(),ps=previewSize(width,height),cels=raw.cels.map(c=>{if(!c||Object.keys(c).some(k=>!['id','name','hold','art','preview'].includes(k))||!validId(c.id)||ids.has(c.id)||!integer(c.hold,1,240)||!c.art||c.art.width!==width||c.art.height!==height||c.art.crop||typeof c.preview!=='string'||!c.preview.startsWith('data:image/png;base64,'))throw Error('Invalid drawing or exposure.');ids.add(c.id);validatePreview(c.preview,ps.width,ps.height);return {id:c.id,name:name(c.name),hold:c.hold,art:validateArt(c.art),preview:c.preview};});
 if(!ids.has(raw.currentId)||total(cels)>MAX_FRAMES)throw Error('Invalid current drawing or scene duration.');return budget({format:'MangoShotAnimation',version:1,name:name(raw.name),width,height,fps:raw.fps,loop:raw.loop,currentId:raw.currentId,onion:onion(raw.onion),cels});}
function create(w,h,fps,title,cel){return check({format:'MangoShotAnimation',version:1,name:title,width:w,height:h,fps,loop:true,currentId:cel.id,onion:{enabled:true,before:1,after:1,opacity:.28,above:false},cels:[cel]});}
function edit(s,op,args={}){let next={...s,cels:s.cels.slice()};const i=next.cels.findIndex(c=>c.id===s.currentId);if(i<0)throw Error('Current drawing unavailable.');
 if(op==='replace'){const c=args.cel;if(!c||c.id!==s.currentId||c.art.width!==s.width||c.art.height!==s.height||c.art.crop)throw Error('Invalid current artwork.');next.cels[i]={...next.cels[i],art:c.art,preview:c.preview};return budget(next);}
 if(op==='select'){if(!next.cels.some(c=>c.id===args.id))throw Error('Unknown drawing.');next.currentId=args.id;}
 else if(op==='insert'){if(next.cels.length>=MAX_CELS)throw Error('Drawing limit reached (120).');const c=args.cel;if(!c||!validId(c.id)||next.cels.some(x=>x.id===c.id)||!integer(c.hold,1,240)||c.art.width!==s.width||c.art.height!==s.height||c.art.crop)throw Error('Invalid new drawing.');next.cels.splice(i+1,0,{...c,name:name(c.name)});next.currentId=c.id;budget(next);}
 else if(op==='delete'){if(next.cels.length===1)throw Error('Keep at least one drawing.');next.cels.splice(i,1);next.currentId=next.cels[Math.min(i,next.cels.length-1)].id;}
 else if(op==='hold'){if(!integer(args.hold,1,240))throw Error('Exposure must be 1–240 frames.');next.cels[i]={...next.cels[i],hold:args.hold};}
 else if(op==='rename'){next.cels[i]={...next.cels[i],name:name(args.name)};}
 else if(op==='move'){const j=i+args.delta;if(![1,-1].includes(args.delta)||j<0||j>=next.cels.length)throw Error('Drawing is at the end of the timeline.');const [c]=next.cels.splice(i,1);next.cels.splice(j,0,c);}
 else if(op==='fps'){if(!integer(args.fps,1,60))throw Error('Frame rate must be 1–60 fps.');next.fps=args.fps;}
 else if(op==='loop')next.loop=!!args.loop;
 else if(op==='onion')next.onion=onion({...s.onion,...args});
 else if(op==='sceneName')next.name=name(args.name);
 else throw Error('Unknown timeline command.');
 if(total(next.cels)>MAX_FRAMES)throw Error('Scene exceeds 3600 exposed frames.');return next;}
// Timeline coordinates use fractional frame indices in CSS pixels.
function timelineZoom(scroll,oldWidth,newWidth,anchor){if(![scroll,oldWidth,newWidth,anchor].every(Number.isFinite)||oldWidth<=0||newWidth<=0)throw Error('Invalid timeline zoom geometry.');return Math.max(0,(scroll+anchor)*newWidth/oldWidth-anchor);}
function timelineReveal(scroll,viewport,label,width,frame){if(![scroll,viewport,label,width,frame].every(Number.isFinite)||width<=0||frame<1)return scroll;const available=viewport-label;if(available<=width)return scroll;const pad=Math.min(width,available/4),start=(frame-1)*width,end=start+width;if(start<scroll+pad)return Math.max(0,start-pad);if(end>scroll+available-pad)return Math.max(0,end-available+pad);return scroll;}
root.MangoArtAnimationCore=Object.freeze({timelineZoom,timelineReveal,MAX_CELS,MAX_FRAMES,MAX_PIXELS,MAX_TEXT,MAX_FILE,PREVIEW_EDGE,dimensions,previewSize,timing,total,at,neighbors,ghostOpacity,playbackFrame,check,create,edit,budget});if(typeof module==='object'&&module.exports)module.exports=root.MangoArtAnimationCore;
})(globalThis);