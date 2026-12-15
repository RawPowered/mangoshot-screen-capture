/* Scene v4: sparse drawing and scene-long static artwork tracks. */
(function(root){'use strict';
const C=root.MangoArtAnimationCore;if(!C)throw Error('Animation core unavailable.');
const MAX_TRACKS=8,MAX_CELS=C.MAX_CELS,MAX_FRAMES=C.MAX_FRAMES;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x),integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const name=x=>{if(typeof x!=='string'||!x.trim()||x.length>120)throw Error('Enter a name (1–120 characters).');return x.trim();};
const active=s=>s.tracks.find(t=>t.id===s.activeTrackId),count=s=>s.tracks.reduce((n,t)=>n+t.cels.length,0);
function timing(t,duration=MAX_FRAMES){return t.cels.map((c,index)=>({id:c.id,index,start:c.start,end:t.mode==='static'?duration:c.start+c.hold-1,hold:t.mode==='static'?duration:c.hold}));}
const end=t=>t.cels.at(-1).start+t.cels.at(-1).hold-1,total=s=>Math.max(s.duration,...s.tracks.map(end)),at=(t,f)=>timing(t).find(r=>f>=r.start&&f<=r.end)||null;
const range=s=>timing(active(s),total(s)).find(r=>s.frame>=r.start&&s.frame<=r.end)||null;
function composite(s,f){return s.tracks.filter(t=>t.visible).map(t=>{const r=at(t,f);return r?{trackId:t.id,cel:t.cels[r.index]}:null;}).filter(Boolean);}
function ordered(t){const cels=t.cels.slice().sort((a,b)=>a.start-b.start);return {...t,start:cels[0].start,cels};}
function guard(s,serialized=true){if(s.tracks.length<1||s.tracks.length>MAX_TRACKS||count(s)>MAX_CELS||!integer(s.duration,1,MAX_FRAMES)||!integer(s.frame,1,MAX_FRAMES))throw Error('Scene limit: 8 tracks, 120 drawings, 3600 frames.');
 for(const t of s.tracks){if(!['drawing','static'].includes(t.mode)||typeof t.locked!=='boolean'||typeof t.group!=='string'||t.group.length>80)throw Error('Invalid track metadata.');if(t.mode==='static'&&(t.cels.length!==1||t.start!==1||t.cels[0].hold!==1))throw Error('Static track must have one scene-long drawing.');if(!t.cels.length||t.start!==t.cels[0].start)throw Error('Track must contain an exposure.');let last=0;for(const c of t.cels){if(!integer(c.start,1,MAX_FRAMES)||!integer(c.hold,1,240)||c.start<=last||c.start+c.hold-1>MAX_FRAMES)throw Error('Exposure overlaps another drawing or exceeds scene bounds.');last=c.start+c.hold-1;}}
 if(s.frame>total(s))throw Error('Playhead outside scene.');return serialized?C.budget(s):s;
}
function choose(s,trackId,frame){const t=s.tracks.find(x=>x.id===trackId);if(!t||!integer(frame,1,total(s)))throw Error('Unknown track or frame outside scene.');return {...s,tracks:t.visible?s.tracks:s.tracks.map(x=>x.id===t.id?{...x,visible:true}:x),activeTrackId:t.id,currentId:at(t,frame)?.id??null,frame};}
function seek(s,frame){return choose(s,s.activeTrackId,frame);}
function strip(c){const {start,...v}=c;return v;}
function legacy(s,t){return {format:'MangoShotAnimation',version:1,name:s.name,width:s.width,height:s.height,fps:s.fps,loop:s.loop,currentId:t.cels.some(c=>c.id===s.currentId)?s.currentId:t.cels[0].id,onion:s.onion,cels:t.cels.map(strip)};}
function migrate(v){const cels=v.cels.map((c,i)=>({...c,start:C.timing(v.cels)[i].start}));return {format:'MangoShotAnimation',version:4,name:v.name,width:v.width,height:v.height,fps:v.fps,loop:v.loop,onion:v.onion,activeTrackId:'track-1',currentId:v.currentId,frame:cels.find(c=>c.id===v.currentId).start,duration:1,tracks:[{id:'track-1',name:'Drawing',start:1,visible:true,mode:'drawing',locked:false,group:'',cels}]};}
function create(w,h,fps,title,cel){return migrate(C.create(w,h,fps,title,cel));}
function check(raw,validateArt=x=>x,validatePreview=()=>{}){
 if(raw?.version===1)return migrate(C.check(raw,validateArt,validatePreview));
 if(!raw||raw.format!=='MangoShotAnimation'||![2,3,4].includes(raw.version)||Object.keys(raw).some(k=>!['format','version','name','width','height','fps','loop','onion','activeTrackId','currentId','frame','tracks',...(raw.version>=3?['duration']:[])].includes(k))||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>MAX_TRACKS)throw Error('Unsupported multi-track animation project.');
 C.budget(raw);C.dimensions(raw.width,raw.height);const tids=new Set(),cids=new Set();let onion=null;
 const tracks=raw.tracks.map(t=>{if(!t||Object.keys(t).some(k=>!['id','name','start','visible','cels',...(raw.version===4?['mode','locked','group']:[])].includes(k))||!id(t.id)||tids.has(t.id)||!integer(t.start,1,MAX_FRAMES)||typeof t.visible!=='boolean'||!Array.isArray(t.cels)||!t.cels.length)throw Error('Invalid animation track.');tids.add(t.id);
  if(raw.version===2&&t.cels.some(c=>Object.hasOwn(c,'start')))throw Error('Invalid v2 exposure.');
  if(raw.version>=3&&t.cels.some(c=>!integer(c?.start,1,MAX_FRAMES)))throw Error('Invalid exposure start.');
  const v=C.check(legacy(raw,t),validateArt,validatePreview);onion=v.onion;
  const times=C.timing(v.cels),cels=v.cels.map((c,i)=>{if(cids.has(c.id))throw Error('Duplicate drawing ID across tracks.');cids.add(c.id);return {...c,start:raw.version===2?t.start+times[i].start-1:t.cels[i].start};});
  return {id:t.id,name:name(t.name),start:t.start,visible:t.visible,mode:raw.version===4?t.mode:'drawing',locked:raw.version===4?t.locked:false,group:raw.version===4?t.group:'',cels};});
 const s=guard({format:'MangoShotAnimation',version:4,name:name(raw.name),width:raw.width,height:raw.height,fps:raw.fps,loop:raw.loop,onion,activeTrackId:raw.activeTrackId,currentId:raw.currentId,frame:raw.frame,duration:raw.version===2?1:raw.duration,tracks});
 const t=active(s),r=t&&at(t,s.frame);if(!t||!t.visible||(r?.id??null)!==s.currentId||(raw.version===2&&!r))throw Error('Invalid active track or exposure.');return s;
}
function edit(s,op,a={}){
 const t=active(s),r=range(s);if(!t)throw Error('Active track unavailable.');let n={...s,tracks:s.tracks.slice()},i=n.tracks.indexOf(t);
 const put=cels=>{n.tracks[i]=ordered({...t,cels});};
 const finish=(frame=s.frame,track=t.id)=>{guard({...n,frame:Math.min(frame,total(n))},false);return guard(choose(n,track,Math.min(frame,total(n))),true);};
 const unique=key=>id(key)&&!s.tracks.some(x=>x.cels.some(c=>c.id===key));
 if(op==='seek')return seek(s,a.frame);
 if(op==='trackSelect')return choose(s,a.id,a.frame??s.frame);
 if(op==='duration'){if(!integer(a.duration,1,MAX_FRAMES)||a.duration<Math.max(...s.tracks.map(end)))throw Error('Duration cannot be shorter than the last drawing.');n.duration=a.duration;return finish();}
 if(op==='trackLock'){const j=n.tracks.findIndex(x=>x.id===(a.id??t.id));if(j<0||typeof a.locked!=='boolean')throw Error('Invalid lock state.');if(n.tracks[j].locked===a.locked)return s;n.tracks[j]={...n.tracks[j],locked:a.locked};return finish();}
 if(op==='trackGroup'){if(typeof a.group!=='string'||a.group.length>80)throw Error('Group name must be at most 80 characters.');n.tracks[i]={...t,group:a.group.trim()};return finish();}
 if(op==='trackDuplicate'){if(!id(a.id)||s.tracks.some(x=>x.id===a.id)||!Array.isArray(a.ids)||a.ids.length!==t.cels.length||new Set(a.ids).size!==a.ids.length||!a.ids.every(unique))throw Error('Invalid duplicate IDs.');const copy={...t,id:a.id,name:t.name.slice(0,110)+' copy',locked:false,cels:t.cels.map((c,j)=>({...c,id:a.ids[j]}))};n.tracks.splice(i+1,0,copy);return finish(s.frame,copy.id);}
 if(t.locked&&['trackDelete','trackStart','trackMode','insert','relocate','resize','replace','split','delete','hold','move','rename'].includes(op))throw Error('Unlock the track before changing its artwork or timing.');
 if(op==='trackMode'){if(!['drawing','static'].includes(a.mode))throw Error('Unknown track type.');if(a.mode===t.mode)return s;if(t.cels.length!==1)throw Error('Only a single-drawing track can become static.');n.duration=Math.max(n.duration,total(s));n.tracks[i]={...t,mode:a.mode,start:1,cels:[{...t.cels[0],start:1,hold:1}]};return finish(a.mode==='static'?s.frame:1);}
 if(t.mode==='static'&&['trackStart','insert','relocate','resize','split','delete','hold','move'].includes(op))throw Error('Static artwork spans the entire scene. Convert to drawing track to edit exposures.');
 if(op==='trackAdd'){if(!id(a.id)||n.tracks.some(x=>x.id===a.id)||!integer(a.start,1,MAX_FRAMES)||!a.cel||!unique(a.cel.id))throw Error('Invalid new track.');const v=C.create(s.width,s.height,s.fps,s.name,a.cel);const mode=a.mode??'drawing';if(!['drawing','static'].includes(mode))throw Error('Invalid track mode.');const start=mode==='static'?1:a.start;n.tracks.push({id:a.id,name:name(a.name),start,visible:true,mode,locked:false,group:'',cels:[{...v.cels[0],hold:mode==='static'?1:v.cels[0].hold,start}]});return finish(a.start,a.id);}
 if(op==='trackDelete'){if(n.tracks.length===1)throw Error('Keep at least one track.');n.tracks.splice(i,1);return finish(s.frame,n.tracks[Math.min(i,n.tracks.length-1)].id);}
 if(op==='trackName'){n.tracks[i]={...t,name:name(a.name)};return finish();}
 if(op==='trackMove'){const j=i+a.delta;if(![1,-1].includes(a.delta)||j<0||j>=n.tracks.length)throw Error('Track is at the stack boundary.');n.tracks.splice(i,1);n.tracks.splice(j,0,t);return finish();}
 if(op==='trackVisibility'){const j=n.tracks.findIndex(x=>x.id===a.id);if(j<0||typeof a.visible!=='boolean'||j===i&&!a.visible)throw Error('Switch to another track before hiding the active drawing.');n.tracks[j]={...n.tracks[j],visible:a.visible};return finish();}
 if(op==='trackStart'){if(!integer(a.start,1,MAX_FRAMES))throw Error('Invalid track start.');const delta=a.start-t.start;put(t.cels.map(c=>({...c,start:c.start+delta})));return finish(Math.max(1,s.frame+delta));}
 if(['fps','loop','onion','sceneName'].includes(op)){const v=C.edit(legacy(s,t),op,a);Object.assign(n,{name:v.name,fps:v.fps,loop:v.loop,onion:v.onion});return finish();}
 if(op==='select'){const q=t.cels.find(c=>c.id===a.id);if(!q)throw Error('Unknown drawing.');return choose(s,t.id,q.start);}
 if(op==='insert'){
  if(!a.cel||!unique(a.cel.id))throw Error('Duplicate or invalid drawing ID.');const c=C.create(s.width,s.height,s.fps,s.name,a.cel).cels[0],start=r?r.end+1:s.frame;
  // Existing + Drawing behavior ripples following exposures; empty frames insert in place.
  put([...t.cels.map(x=>r&&x.start>=start?{...x,start:x.start+c.hold}:x),{...c,start}]);return finish(start);
 }
 if(op==='relocate'||op==='resize'){
  const q=t.cels.find(c=>c.id===a.id);if(!q)throw Error('Unknown drawing.');
  const start=op==='relocate'?a.start:q.start,hold=op==='resize'?a.hold:q.hold;
  if(!integer(start,1,MAX_FRAMES)||!integer(hold,1,240))throw Error('Invalid exposure position or duration.');
  if(start===q.start&&hold===q.hold)return s;
  put(t.cels.map(c=>c.id===q.id?{...c,start,hold}:c));return finish(start);
 }
 if(!r)throw Error('Create a drawing at the empty frame first.');
 const c=t.cels[r.index],cs=t.cels.slice();
 if(op==='replace'){if(a.cel?.id!==c.id||a.cel.art?.width!==s.width||a.cel.art?.height!==s.height||a.cel.art.crop||typeof a.cel.preview!=='string'||!a.cel.preview.startsWith('data:image/png;base64,'))throw Error('Invalid current artwork.');cs[r.index]={...c,art:a.cel.art,preview:a.cel.preview};put(cs);return finish();}
 if(op==='rename'){cs[r.index]={...c,name:name(a.name)};put(cs);return finish();}
 if(op==='split'){if(s.frame<=r.start||!unique(a.id))throw Error('Seek inside a held drawing before splitting.');const left=s.frame-r.start;cs.splice(r.index,1,{...c,hold:left},{...c,id:a.id,name:c.name.slice(0,110)+' split',hold:c.hold-left,start:s.frame});put(cs);return finish();}
 if(op==='delete'){if(cs.length===1)throw Error('Keep at least one drawing in each track.');cs.splice(r.index,1);put(cs);n.duration=Math.max(n.duration,total(s));return finish();}
 if(op==='hold'){if(!integer(a.hold,1,240))throw Error('Exposure must be 1–240 frames.');const delta=a.hold-c.hold;cs[r.index]={...c,hold:a.hold};for(let j=r.index+1;j<cs.length;j++)cs[j]={...cs[j],start:cs[j].start+delta};put(cs);return finish(Math.min(s.frame,c.start+a.hold-1));}
 if(op==='move'){if(![1,-1].includes(a.delta))throw Error('Invalid move.');return edit(s,'relocate',{id:c.id,start:c.start+a.delta});}
 throw Error('Unknown timeline command.');
}
root.MangoArtAnimationTracks=Object.freeze({MAX_TRACKS,MAX_CELS,MAX_FRAMES,active,count,timing,end,total,at,range,composite,create,check,edit,seek,choose});if(typeof module==='object'&&module.exports)module.exports=root.MangoArtAnimationTracks;
})(globalThis);
