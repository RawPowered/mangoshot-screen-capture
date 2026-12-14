/* Scene v2: independent exposure tracks; bottom-to-top order; v1 migration. */
(function(root){'use strict';
const C=root.MangoArtAnimationCore;if(!C)throw Error('Animation core unavailable.');
const MAX_TRACKS=8,MAX_CELS=C.MAX_CELS,MAX_FRAMES=C.MAX_FRAMES;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x);
const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const name=x=>{if(typeof x!=='string'||!x.trim()||x.length>120)throw Error('Enter a name (1–120 characters).');return x.trim();};
const active=s=>s.tracks.find(t=>t.id===s.activeTrackId),count=s=>s.tracks.reduce((n,t)=>n+t.cels.length,0);
function timing(t){return C.timing(t.cels).map(r=>({...r,start:r.start+t.start-1,end:r.end+t.start-1}));}
const end=t=>t.start-1+C.total(t.cels),total=s=>Math.max(...s.tracks.map(end)),at=(t,f)=>timing(t).find(r=>f>=r.start&&f<=r.end)||null;
function range(s){return timing(active(s)).find(r=>r.id===s.currentId);}
function composite(s,f){return s.tracks.filter(t=>t.visible).map(t=>{const r=at(t,f);return r?{trackId:t.id,cel:t.cels[r.index]}:null;}).filter(Boolean);}
function guard(s){if(s.tracks.length<1||s.tracks.length>MAX_TRACKS||count(s)>MAX_CELS||total(s)>MAX_FRAMES)throw Error('Scene limit: 8 tracks, 120 drawings, 3600 frames.');return C.budget(s);}
function choose(s,trackId,frame){const t=s.tracks.find(x=>x.id===trackId);if(!t)throw Error('Unknown animation track.');const f=Math.max(t.start,Math.min(end(t),Math.round(frame)));const r=at(t,f);return {...s,tracks:t.visible?s.tracks:s.tracks.map(x=>x.id===t.id?{...x,visible:true}:x),activeTrackId:t.id,currentId:r.id,frame:f};}
function seek(s,frame){if(!integer(frame,1,total(s)))throw Error('Frame outside scene.');const t=active(s);if(at(t,frame))return choose(s,t.id,frame);const other=s.tracks.slice().reverse().find(x=>x.visible&&at(x,frame))||s.tracks.find(x=>at(x,frame));if(other)return choose(s,other.id,frame);let best=t,dist=Infinity;for(const x of s.tracks){const d=Math.min(Math.abs(frame-x.start),Math.abs(frame-end(x)));if(d<dist){best=x;dist=d;}}return choose(s,best.id,frame);}
function legacy(s,t){return {format:'MangoShotAnimation',version:1,name:s.name,width:s.width,height:s.height,fps:s.fps,loop:s.loop,currentId:t.cels.some(c=>c.id===s.currentId)?s.currentId:t.cels[0].id,onion:s.onion,cels:t.cels};}
function migrate(v){return {format:'MangoShotAnimation',version:2,name:v.name,width:v.width,height:v.height,fps:v.fps,loop:v.loop,onion:v.onion,activeTrackId:'track-1',currentId:v.currentId,frame:C.timing(v.cels).find(r=>r.id===v.currentId).start,tracks:[{id:'track-1',name:'Drawing',start:1,visible:true,cels:v.cels}]};}
function create(w,h,fps,title,cel){return migrate(C.create(w,h,fps,title,cel));}
function check(raw,validateArt=x=>x,validatePreview=()=>{}){if(raw?.version===1)return migrate(C.check(raw,validateArt,validatePreview));if(!raw||raw.format!=='MangoShotAnimation'||raw.version!==2||Object.keys(raw).some(k=>!['format','version','name','width','height','fps','loop','onion','activeTrackId','currentId','frame','tracks'].includes(k))||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>MAX_TRACKS)throw Error('Unsupported multi-track animation project.');C.budget(raw);C.dimensions(raw.width,raw.height);const tids=new Set(),cids=new Set();let onion=null;
 const tracks=raw.tracks.map(t=>{if(!t||Object.keys(t).some(k=>!['id','name','start','visible','cels'].includes(k))||!id(t.id)||tids.has(t.id)||!integer(t.start,1,MAX_FRAMES)||typeof t.visible!=='boolean'||!Array.isArray(t.cels)||!t.cels.length)throw Error('Invalid animation track.');tids.add(t.id);const v=C.check(legacy(raw,t),validateArt,validatePreview);onion=v.onion;for(const c of v.cels){if(cids.has(c.id))throw Error('Duplicate drawing ID across tracks.');cids.add(c.id);}return {id:t.id,name:name(t.name),start:t.start,visible:t.visible,cels:v.cels};});
 const s=guard({format:'MangoShotAnimation',version:2,name:name(raw.name),width:raw.width,height:raw.height,fps:raw.fps,loop:raw.loop,onion,activeTrackId:raw.activeTrackId,currentId:raw.currentId,frame:raw.frame,tracks});const t=active(s),r=t&&at(t,s.frame);if(!t||!t.visible||!integer(s.frame,1,total(s))||r?.id!==s.currentId)throw Error('Invalid active track or exposure.');return s;}
function edit(s,op,a={}){const t=active(s),r=range(s);if(!t||!r)throw Error('Active drawing unavailable.');let n={...s,tracks:s.tracks.slice()},i=n.tracks.indexOf(t);
 if(op==='seek')return seek(s,a.frame);
 if(op==='trackSelect')return choose(s,a.id,a.frame??s.frame);
 if(op==='trackAdd'){if(!id(a.id)||n.tracks.some(x=>x.id===a.id)||!integer(a.start,1,MAX_FRAMES)||!a.cel||n.tracks.some(x=>x.cels.some(c=>c.id===a.cel.id)))throw Error('Invalid new track.');const v=C.create(s.width,s.height,s.fps,s.name,a.cel);n.tracks.push({id:a.id,name:name(a.name),start:a.start,visible:true,cels:v.cels});return guard(choose(n,a.id,a.start));}
 if(op==='trackDelete'){if(n.tracks.length===1)throw Error('Keep at least one track.');n.tracks.splice(i,1);return guard(choose(n,n.tracks[Math.min(i,n.tracks.length-1)].id,s.frame));}
 if(op==='trackName')n.tracks[i]={...t,name:name(a.name)};
 else if(op==='trackMove'){const j=i+a.delta;if(![1,-1].includes(a.delta)||j<0||j>=n.tracks.length)throw Error('Track is at the stack boundary.');n.tracks.splice(i,1);n.tracks.splice(j,0,t);}
 else if(op==='trackVisibility'){const j=n.tracks.findIndex(x=>x.id===a.id);if(j<0||typeof a.visible!=='boolean'||j===i&&!a.visible)throw Error('Switch to another track before hiding the active drawing.');n.tracks[j]={...n.tracks[j],visible:a.visible};}
 else if(op==='trackStart'){if(!integer(a.start,1,MAX_FRAMES))throw Error('Invalid track start.');n.tracks[i]={...t,start:a.start};n.frame+=a.start-t.start;}
 else if(op==='split'){if(s.frame<=r.start||s.frame>r.end||!id(a.id)||s.tracks.some(x=>x.cels.some(c=>c.id===a.id)))throw Error('Seek inside a held drawing before splitting.');const c=t.cels[r.index],left=s.frame-r.start,cels=t.cels.slice();cels.splice(r.index,1,{...c,hold:left},{...c,id:a.id,name:c.name.slice(0,110)+' split',hold:c.hold-left});n.tracks[i]={...t,cels};n.currentId=a.id;}
 else if(['trackName','trackMove','trackVisibility','trackStart'].includes(op)){} 
 else {if(op==='insert'&&s.tracks.some(x=>x.cels.some(c=>c.id===a.cel?.id)))throw Error('Duplicate drawing ID.');const v=C.edit(legacy(s,t),op,a);n={...n,name:v.name,fps:v.fps,loop:v.loop,onion:v.onion,currentId:v.currentId};if(['replace','insert','delete','hold','rename','move'].includes(op))n.tracks[i]={...t,cels:v.cels};const nextRange=range(n);n.frame=op==='select'||op==='insert'||op==='delete'||op==='move'?nextRange.start:Math.max(nextRange.start,Math.min(nextRange.end,s.frame));}
 return guard(n);}
root.MangoArtAnimationTracks=Object.freeze({MAX_TRACKS,MAX_CELS,MAX_FRAMES,active,count,timing,end,total,at,range,composite,create,check,edit,seek,choose});if(typeof module==='object'&&module.exports)module.exports=root.MangoArtAnimationTracks;
})(globalThis);