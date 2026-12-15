/* Scene v8: linked artwork, motion keys and hierarchical affine rigs. */
(function(root){'use strict';
const C=root.MangoArtAnimationCore;if(!C)throw Error('Animation core unavailable.');
const MAX_TRACKS=8,MAX_CELS=C.MAX_CELS,MAX_FRAMES=C.MAX_FRAMES;
const id=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x),integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const name=x=>{if(typeof x!=='string'||!x.trim()||x.length>120)throw Error('Enter a name (1–120 characters).');return x.trim();};
const active=s=>s.tracks.find(t=>t.id===s.activeTrackId),count=s=>s.tracks.reduce((n,t)=>n+t.cels.length,0);
function timing(t,duration=MAX_FRAMES){return t.cels.map((c,index)=>({id:c.id,index,start:c.start,end:t.mode==='static'?duration:c.start+c.hold-1,hold:t.mode==='static'?duration:c.hold}));}
const end=t=>t.cels.at(-1).start+t.cels.at(-1).hold-1,total=s=>Math.max(s.duration,...s.tracks.map(t=>Math.max(end(t),t.keys?.at(-1)?.frame||1))),at=(t,f)=>timing(t).find(r=>f>=r.start&&f<=r.end)||null;
const range=s=>timing(active(s),total(s)).find(r=>s.frame>=r.start&&s.frame<=r.end)||null;
const MAX_KEYS=240;
const CURVES=Object.freeze({ease:[.25,.1,.25,1],in:[.42,0,1,1],out:[0,0,.58,1],inout:[.42,0,.58,1]});
function curve(v){if(!Array.isArray(v)||v.length!==4||v.some(x=>!Number.isFinite(x)||x<0||x>1))throw Error('Bézier control coordinates must be between 0 and 1.');return v.slice();}
function bezier(q,v){const [x1,y1,x2,y2]=curve(v);if(q<=0)return 0;if(q>=1)return 1;const b=(t,a,c)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*c+t*t*t;let lo=0,hi=1;
 for(let i=0;i<26;i++){const m=(lo+hi)/2;if(b(m,x1,x2)<q)lo=m;else hi=m;}return b((lo+hi)/2,y1,y2);}
function pivotMove(p,px,py,w,h){const m=matrix(p,w,h),dx=(px-p.px)*w,dy=(py-p.py)*h;return pose({...p,px,py,x:p.x+(m[0]-1)*dx+m[2]*dy,y:p.y+m[1]*dx+(m[3]-1)*dy});}
function point(m,x,y){return {x:m[0]*x+m[2]*y+m[4],y:m[1]*x+m[3]*y+m[5]};}
const identity=()=>({x:0,y:0,rotation:0,sx:1,sy:1,px:.5,py:.5,opacity:1});
function pose(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid pose.');const v={...identity(),...value},limits={x:16384,y:16384,rotation:36000,sx:64,sy:64,px:4,py:4,opacity:1};
 for(const k of Object.keys(v))if(!Object.hasOwn(limits,k)||!Number.isFinite(v[k])||Math.abs(v[k])>limits[k])throw Error('Invalid transform '+k);
 if(v.sx<.01||v.sy<.01||v.opacity<0)throw Error('Scale must be positive and opacity nonnegative.');return v;}
function validateKeys(raw){if(!Array.isArray(raw)||raw.length>MAX_KEYS)throw Error('Invalid transform key list.');let prev=0;return raw.map(k=>{if(!k||Object.keys(k).some(x=>!['frame','pose','ease','curve'].includes(x))||!integer(k.frame,1,MAX_FRAMES)||k.frame<=prev||!['linear','step','smooth','cubic'].includes(k.ease))throw Error('Invalid transform key.');prev=k.frame;if(k.ease!=='cubic'&&Object.hasOwn(k,'curve'))throw Error('Unexpected curve.');return {frame:k.frame,pose:pose(k.pose),ease:k.ease,...(k.ease==='cubic'?{curve:curve(k.curve)}:{})};});}
function sample(t,frame){const a=t.keys||[];if(!a.length)return identity();if(frame<=a[0].frame)return {...a[0].pose};if(frame>=a.at(-1).frame)return {...a.at(-1).pose};let j=1;while(a[j].frame<frame)j++;const l=a[j-1],r=a[j];if(frame===r.frame)return {...r.pose};let q=(frame-l.frame)/(r.frame-l.frame);if(l.ease==='step')q=0;else if(l.ease==='smooth')q=q*q*(3-2*q);else if(l.ease==='cubic')q=bezier(q,l.curve);return Object.fromEntries(Object.keys(identity()).map(k=>[k,l.pose[k]+(r.pose[k]-l.pose[k])*q]));}
function matrix(p,w,h){p=pose(p);const r=p.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r),a=c*p.sx,b=s*p.sx,d=c*p.sy,z=-s*p.sy,x=p.px*w,y=p.py*h;return [a,b,z,d,p.x+x-a*x-z*y,p.y+y-b*x-d*y].map(v=>v===0?0:v);}
// Bounded motion path sampling includes every key and uniformly spaced intermediate frames.
function motionPath(t,w,h){const a=t.keys||[];if(!a.length)return [];const first=a[0].frame,last=a.at(-1).frame,step=Math.max(1,Math.ceil((last-first)/120)),frames=new Set(a.map(k=>k.frame));for(let f=first;f<=last;f+=step)frames.add(f);return [...frames].sort((a,b)=>a-b).map(f=>{const p=sample(t,f);return {frame:f,x:p.px*w+p.x,y:p.py*h+p.y,key:a.some(k=>k.frame===f)};});}
const affineIdentity=()=>[1,0,0,1,0,0];
function multiply(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]].map(v=>v===0?0:v);}
function inverse(m){const [a,b,c,d,x,y]=m,scale=Math.max(Math.abs(a),Math.abs(b),Math.abs(c),Math.abs(d));if(!scale)throw Error('Singular rig matrix.');const det=(a/scale)*(d/scale)-(b/scale)*(c/scale);if(!Number.isFinite(det)||Math.abs(det)<1e-12)throw Error('Rig matrix is too ill-conditioned to invert.');const v=[d/scale/scale/det,-b/scale/scale/det,-c/scale/scale/det,a/scale/scale/det];return [...v,-v[0]*x-v[2]*y,-v[1]*x-v[3]*y].map(q=>q===0?0:q);}
function validateBind(m){if(!Array.isArray(m)||m.length!==6||m.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))throw Error('Invalid rig bind matrix.');if(inverse(m).some(v=>!Number.isFinite(v)))throw Error('Invalid inverse bind.');return m.slice();}
function validateHierarchy(tracks){const map=new Map(tracks.map(t=>[t.id,t]));for(const t of tracks){validateBind(t.bind);if(t.parentId!==null&&(!id(t.parentId)||!map.has(t.parentId)))throw Error('Missing rig parent.');const seen=new Set([t.id]);let p=t.parentId;while(p!==null){if(seen.has(p))throw Error('Circular rig hierarchy.');seen.add(p);p=map.get(p)?.parentId;if(p===undefined)throw Error('Missing rig parent.');}}}
function descendants(s,id){const out=new Set();let changed=true;while(changed){changed=false;for(const t of s.tracks)if(!out.has(t.id)&&(t.parentId===id||out.has(t.parentId))){out.add(t.id);changed=true;}}return out;}
function world(s,f,override=null){const map=new Map(s.tracks.map(t=>[t.id,t])),cache=new Map(),visiting=new Set();
 function visit(id){if(cache.has(id))return cache.get(id);const t=map.get(id);if(!t||visiting.has(id))throw Error('Invalid rig hierarchy.');visiting.add(id);
 const parent=t.parentId===null?{matrix:affineIdentity(),opacity:1}:visit(t.parentId),p=override?.id===id?pose(override.pose):sample(t,f),base=multiply(parent.matrix,t.bind),m=multiply(base,matrix(p,s.width,s.height));if(m.some(v=>!Number.isFinite(v)))throw Error('Nonfinite rig transform.');
 const node={matrix:m,base,pose:p,opacity:parent.opacity*p.opacity,pivot:point(m,p.px*s.width,p.py*s.height)};cache.set(id,node);visiting.delete(id);return node;}
 for(const t of s.tracks)visit(t.id);return cache;}
function worldPath(s,id){const map=new Map(s.tracks.map(t=>[t.id,t])),frames=new Set();let t=map.get(id);while(t){for(const k of t.keys)frames.add(k.frame);t=map.get(t.parentId);}if(!frames.size)return [];const first=Math.min(...frames),last=Math.max(...frames),step=Math.max(1,Math.ceil((last-first)/120)),keyFrames=new Set(frames);for(let f=first;f<=last;f+=step)frames.add(f);return [...frames].sort((a,b)=>a-b).map(f=>({frame:f,...world(s,f).get(id).pivot,key:keyFrames.has(f)}));}
function composite(s,f,override=null){const nodes=world(s,f,override);return s.tracks.filter(t=>t.visible).map(t=>{const r=at(t,f),n=nodes.get(t.id);return r?{trackId:t.id,cel:t.cels[r.index],pose:n.pose,matrix:n.matrix,opacity:n.opacity}:null;}).filter(Boolean);}
function library(t){const map=new Map();for(const c of t.cels){const v=map.get(c.drawingId);if(v)v.uses++;else map.set(c.drawingId,{id:c.drawingId,name:c.name,preview:c.preview,uses:1,sourceId:c.id});}return [...map.values()];}
function serialize(s){
 const drawings=[],seen=new Map(),tracks=s.tracks.map(t=>({...t,cels:t.cels.map(c=>{
  const {art,preview,...meta}=c;const old=seen.get(c.drawingId);
  if(old){if(old.trackId!==t.id||old.art!==art||old.preview!==preview)throw Error('Conflicting linked drawing payload.');}
  else{const row={id:c.drawingId,trackId:t.id,art,preview};seen.set(c.drawingId,row);drawings.push(row);}
  return meta;
 })}));
 return {...s,version:8,tracks,drawings};
}
function ordered(t){const cels=t.cels.slice().sort((a,b)=>a.start-b.start);return {...t,start:cels[0].start,cels};}
function guard(s,serialized=true){if(s.tracks.length<1||s.tracks.length>MAX_TRACKS||count(s)>MAX_CELS||!integer(s.duration,1,MAX_FRAMES)||!integer(s.frame,1,MAX_FRAMES))throw Error('Scene limit: 8 tracks, 120 drawings, 3600 frames.');
 for(const t of s.tracks){validateKeys(t.keys);if(!['drawing','static'].includes(t.mode)||typeof t.locked!=='boolean'||typeof t.group!=='string'||t.group.length>80)throw Error('Invalid track metadata.');if(t.mode==='static'&&(t.cels.length!==1||t.start!==1||t.cels[0].hold!==1))throw Error('Static track must have one scene-long drawing.');if(!t.cels.length||t.start!==t.cels[0].start)throw Error('Track must contain an exposure.');let last=0;for(const c of t.cels){if(!integer(c.start,1,MAX_FRAMES)||!integer(c.hold,1,240)||c.start<=last||c.start+c.hold-1>MAX_FRAMES)throw Error('Exposure overlaps another drawing or exceeds scene bounds.');last=c.start+c.hold-1;}}
 validateHierarchy(s.tracks);
 if(s.frame>total(s))throw Error('Playhead outside scene.');return serialized?(C.budget(serialize(s)),s):s;
}
function choose(s,trackId,frame){const t=s.tracks.find(x=>x.id===trackId);if(!t||!integer(frame,1,total(s)))throw Error('Unknown track or frame outside scene.');return {...s,tracks:t.visible?s.tracks:s.tracks.map(x=>x.id===t.id?{...x,visible:true}:x),activeTrackId:t.id,currentId:at(t,frame)?.id??null,frame};}
function seek(s,frame){return choose(s,s.activeTrackId,frame);}
function strip(c){const {start,drawingId,...v}=c;return v;}
function legacy(s,t){return {format:'MangoShotAnimation',version:1,name:s.name,width:s.width,height:s.height,fps:s.fps,loop:s.loop,currentId:t.cels.some(c=>c.id===s.currentId)?s.currentId:t.cels[0].id,onion:s.onion,cels:t.cels.map(strip)};}
function migrate(v){const cels=v.cels.map((c,i)=>({...c,drawingId:c.id,start:C.timing(v.cels)[i].start}));return {format:'MangoShotAnimation',version:8,name:v.name,width:v.width,height:v.height,fps:v.fps,loop:v.loop,onion:v.onion,activeTrackId:'track-1',currentId:v.currentId,frame:cels.find(c=>c.id===v.currentId).start,duration:1,tracks:[{id:'track-1',name:'Drawing',start:1,visible:true,mode:'drawing',locked:false,group:'',keys:[],parentId:null,bind:affineIdentity(),cels}]};}
function create(w,h,fps,title,cel){return migrate(C.create(w,h,fps,title,cel));}
function check(raw,validateArt=x=>x,validatePreview=()=>{}){
 if([5,6,7,8].includes(raw?.version)){
  const keys=['format','version','name','width','height','fps','loop','onion','activeTrackId','currentId','frame','duration','tracks','drawings'];
  if(raw.format!=='MangoShotAnimation'||Object.keys(raw).some(k=>!keys.includes(k))||!Array.isArray(raw.drawings)||raw.drawings.length<1||raw.drawings.length>MAX_CELS||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>MAX_TRACKS)throw Error('Invalid linked scene.');
  C.budget(raw);C.dimensions(raw.width,raw.height);
  const assets=new Map(),used=new Set(),tids=new Set(),cids=new Set();let settings=null;
  for(const a of raw.drawings){
   if(!a||Object.keys(a).some(k=>!['id','trackId','art','preview'].includes(k))||!id(a.id)||!id(a.trackId)||assets.has(a.id))throw Error('Invalid or duplicate drawing asset.');
   const v=C.check({format:'MangoShotAnimation',version:1,name:raw.name,width:raw.width,height:raw.height,fps:raw.fps,loop:raw.loop,onion:raw.onion,currentId:a.id,cels:[{id:a.id,name:'Drawing asset',hold:1,art:a.art,preview:a.preview}]},validateArt,validatePreview);
   settings=v;assets.set(a.id,{trackId:a.trackId,art:v.cels[0].art,preview:v.cels[0].preview});
  }
  const tracks=raw.tracks.map(t=>{
   if(!t||Object.keys(t).some(k=>!['id','name','start','visible','mode','locked','group','cels',...(raw.version>=6?['keys']:[]),...(raw.version===8?['parentId','bind']:[])].includes(k))||!id(t.id)||tids.has(t.id)||typeof t.visible!=='boolean'||!Array.isArray(t.cels)||!t.cels.length||t.cels.length>MAX_CELS)throw Error('Invalid linked track.');
   tids.add(t.id);const cels=t.cels.map(c=>{
    if(!c||Object.keys(c).some(k=>!['id','name','hold','start','drawingId'].includes(k))||!id(c.id)||cids.has(c.id)||!id(c.drawingId))throw Error('Invalid linked exposure.');
    const a=assets.get(c.drawingId);if(!a||a.trackId!==t.id)throw Error('Missing or cross-track drawing reference.');cids.add(c.id);used.add(c.drawingId);
    return {id:c.id,name:name(c.name),hold:c.hold,start:c.start,drawingId:c.drawingId,art:a.art,preview:a.preview};
   });return {id:t.id,name:name(t.name),start:t.start,visible:t.visible,mode:t.mode,locked:t.locked,group:t.group,keys:raw.version>=6?validateKeys(t.keys):[],parentId:raw.version===8?t.parentId:null,bind:raw.version===8?validateBind(t.bind):affineIdentity(),cels};
  });
  if(used.size!==assets.size)throw Error('Unreferenced drawing asset.');
  if(raw.version===6&&tracks.some(t=>t.keys.some(k=>k.ease==='cubic')))throw Error('Cubic keys require scene v7.');
  const s=guard({format:'MangoShotAnimation',version:8,name:settings.name,width:settings.width,height:settings.height,fps:settings.fps,loop:settings.loop,onion:settings.onion,activeTrackId:raw.activeTrackId,currentId:raw.currentId,frame:raw.frame,duration:raw.duration,tracks});
  const t=active(s);if(!t||!t.visible||(at(t,s.frame)?.id??null)!==s.currentId)throw Error('Invalid active track or exposure.');return s;
 }

 if(raw?.version===1)return migrate(C.check(raw,validateArt,validatePreview));
 if(!raw||raw.format!=='MangoShotAnimation'||![2,3,4].includes(raw.version)||Object.keys(raw).some(k=>!['format','version','name','width','height','fps','loop','onion','activeTrackId','currentId','frame','tracks',...(raw.version>=3?['duration']:[])].includes(k))||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>MAX_TRACKS)throw Error('Unsupported multi-track animation project.');
 C.budget(raw);C.dimensions(raw.width,raw.height);const tids=new Set(),cids=new Set();let onion=null;
 const tracks=raw.tracks.map(t=>{if(!t||Object.keys(t).some(k=>!['id','name','start','visible','cels',...(raw.version===4?['mode','locked','group']:[])].includes(k))||!id(t.id)||tids.has(t.id)||!integer(t.start,1,MAX_FRAMES)||typeof t.visible!=='boolean'||!Array.isArray(t.cels)||!t.cels.length)throw Error('Invalid animation track.');tids.add(t.id);
  if(raw.version===2&&t.cels.some(c=>Object.hasOwn(c,'start')))throw Error('Invalid v2 exposure.');
  if(raw.version>=3&&t.cels.some(c=>!integer(c?.start,1,MAX_FRAMES)))throw Error('Invalid exposure start.');
  const v=C.check(legacy(raw,t),validateArt,validatePreview);onion=v.onion;
  const times=C.timing(v.cels),cels=v.cels.map((c,i)=>{if(cids.has(c.id))throw Error('Duplicate drawing ID across tracks.');cids.add(c.id);return {...c,drawingId:c.id,start:raw.version===2?t.start+times[i].start-1:t.cels[i].start};});
  return {id:t.id,name:name(t.name),start:t.start,visible:t.visible,mode:raw.version===4?t.mode:'drawing',locked:raw.version===4?t.locked:false,group:raw.version===4?t.group:'',keys:[],parentId:null,bind:affineIdentity(),cels};});
 const s=guard({format:'MangoShotAnimation',version:8,name:name(raw.name),width:raw.width,height:raw.height,fps:raw.fps,loop:raw.loop,onion,activeTrackId:raw.activeTrackId,currentId:raw.currentId,frame:raw.frame,duration:raw.version===2?1:raw.duration,tracks});
 const t=active(s),r=t&&at(t,s.frame);if(!t||!t.visible||(r?.id??null)!==s.currentId||(raw.version===2&&!r))throw Error('Invalid active track or exposure.');return s;
}
function edit(s,op,a={}){
 const t=active(s),r=range(s);if(!t)throw Error('Active track unavailable.');let n={...s,tracks:s.tracks.slice()},i=n.tracks.indexOf(t);
 const put=cels=>{n.tracks[i]=ordered({...t,cels});};
 const finish=(frame=s.frame,track=t.id)=>{guard({...n,frame:Math.min(frame,total(n))},false);return guard(choose(n,track,Math.min(frame,total(n))),true);};
 const unique=key=>id(key)&&!s.tracks.some(x=>x.cels.some(c=>c.id===key||c.drawingId===key));
 if(op==='seek')return seek(s,a.frame);
 if(op==='trackSelect')return choose(s,a.id,a.frame??s.frame);
 if(op==='duration'){if(!integer(a.duration,1,MAX_FRAMES)||a.duration<Math.max(...s.tracks.map(t=>Math.max(end(t),t.keys.at(-1)?.frame||1))))throw Error('Duration cannot be shorter than the last drawing.');n.duration=a.duration;return finish();}
 if(op==='trackLock'){const j=n.tracks.findIndex(x=>x.id===(a.id??t.id));if(j<0||typeof a.locked!=='boolean')throw Error('Invalid lock state.');if(n.tracks[j].locked===a.locked)return s;n.tracks[j]={...n.tracks[j],locked:a.locked};return finish();}
 if(op==='trackGroup'){if(typeof a.group!=='string'||a.group.length>80)throw Error('Group name must be at most 80 characters.');n.tracks[i]={...t,group:a.group.trim()};return finish();}
 if(op==='trackDuplicate'){if(!id(a.id)||s.tracks.some(x=>x.id===a.id)||!Array.isArray(a.ids)||a.ids.length!==t.cels.length||new Set(a.ids).size!==a.ids.length||!a.ids.every(unique))throw Error('Invalid duplicate IDs.');const copy={...t,id:a.id,name:t.name.slice(0,110)+' copy',locked:false,cels:t.cels.map((c,j)=>({...c,id:a.ids[j],drawingId:a.ids[t.cels.findIndex(q=>q.drawingId===c.drawingId)]}))};n.tracks.splice(i+1,0,copy);return finish(s.frame,copy.id);}
 if(t.locked&&['trackDelete','trackStart','trackMode','insert','linkInsert','substitute','independent','relocate','resize','replace','split','delete','hold','move','rename','transformSet','transformDelete','transformClear','transformMove','rigParent'].includes(op))throw Error('Unlock the track before changing its artwork or timing.');
 if(op==='rigParent'){const target=a.parentId;if(target!==null&&(!id(target)||!s.tracks.some(x=>x.id===target)||target===t.id||descendants(s,t.id).has(target)))throw Error('Cannot parent to self, descendant or missing track.');if(target===t.parentId)return s;
 const nodes=world(s,s.frame),old=nodes.get(t.id),newParent=target===null?affineIdentity():nodes.get(target).matrix;
 const bind=a.preserve===false?affineIdentity():validateBind(multiply(inverse(newParent),old.base));
 n.tracks[i]={...t,parentId:target,bind};return finish();}
 if(op==='transformSet'){const frame=a.frame??s.frame;if(!integer(frame,1,MAX_FRAMES))throw Error('Invalid keyframe.');const v={frame,pose:pose(a.pose),ease:a.ease??'linear',...(a.ease==='cubic'?{curve:curve(a.curve)}:{})};n.tracks[i]={...t,keys:validateKeys([...t.keys.filter(k=>k.frame!==frame),v].sort((a,b)=>a.frame-b.frame))};return finish();}
 if(op==='transformMove'){if(!integer(a.from,1,MAX_FRAMES)||!integer(a.to,1,MAX_FRAMES))throw Error('Invalid keyframe destination.');const k=t.keys.find(k=>k.frame===a.from);if(!k)throw Error('Keyframe not found.');if(a.from===a.to)return s;if(t.keys.some(k=>k.frame===a.to))throw Error('Destination already contains a motion key.');n.tracks[i]={...t,keys:validateKeys(t.keys.map(x=>x===k?{...k,frame:a.to}:x).sort((a,b)=>a.frame-b.frame))};return finish(a.to);}
 if(op==='transformDelete'){if(!t.keys.some(k=>k.frame===s.frame))return s;n.tracks[i]={...t,keys:t.keys.filter(k=>k.frame!==s.frame)};return finish();}
 if(op==='transformClear'){if(!t.keys.length)return s;n.tracks[i]={...t,keys:[]};return finish();}
 if(op==='trackMode'){if(!['drawing','static'].includes(a.mode))throw Error('Unknown track type.');if(a.mode===t.mode)return s;if(t.cels.length!==1)throw Error('Only a single-drawing track can become static.');n.duration=Math.max(n.duration,total(s));n.tracks[i]={...t,mode:a.mode,start:1,cels:[{...t.cels[0],start:1,hold:1}]};return finish(a.mode==='static'?s.frame:1);}
 if(t.mode==='static'&&['trackStart','insert','linkInsert','substitute','independent','relocate','resize','split','delete','hold','move'].includes(op))throw Error('Static artwork spans the entire scene. Convert to drawing track to edit exposures.');
 if(op==='trackAdd'){if(!id(a.id)||n.tracks.some(x=>x.id===a.id)||!integer(a.start,1,MAX_FRAMES)||!a.cel||!unique(a.cel.id))throw Error('Invalid new track.');const v=C.create(s.width,s.height,s.fps,s.name,a.cel);const mode=a.mode??'drawing';if(!['drawing','static'].includes(mode))throw Error('Invalid track mode.');const start=mode==='static'?1:a.start;n.tracks.push({id:a.id,name:name(a.name),start,visible:true,mode,locked:false,group:'',keys:[],parentId:null,bind:affineIdentity(),cels:[{...v.cels[0],hold:mode==='static'?1:v.cels[0].hold,drawingId:v.cels[0].id,start}]});return finish(a.start,a.id);}
 if(op==='trackDelete'){if(n.tracks.length===1)throw Error('Keep at least one track.');if(s.tracks.some(x=>x.parentId===t.id))throw Error('Detach child tracks before deleting their parent.');n.tracks.splice(i,1);return finish(s.frame,n.tracks[Math.min(i,n.tracks.length-1)].id);}
 if(op==='trackName'){n.tracks[i]={...t,name:name(a.name)};return finish();}
 if(op==='trackMove'){const j=i+a.delta;if(![1,-1].includes(a.delta)||j<0||j>=n.tracks.length)throw Error('Track is at the stack boundary.');n.tracks.splice(i,1);n.tracks.splice(j,0,t);return finish();}
 if(op==='trackVisibility'){const j=n.tracks.findIndex(x=>x.id===a.id);if(j<0||typeof a.visible!=='boolean'||j===i&&!a.visible)throw Error('Switch to another track before hiding the active drawing.');n.tracks[j]={...n.tracks[j],visible:a.visible};return finish();}
 if(op==='trackStart'){if(!integer(a.start,1,MAX_FRAMES))throw Error('Invalid track start.');const delta=a.start-t.start;put(t.cels.map(c=>({...c,start:c.start+delta})));return finish(Math.max(1,s.frame+delta));}
 if(['fps','loop','onion','sceneName'].includes(op)){const v=C.edit({...legacy(s,t),cels:[strip(t.cels[0])],currentId:t.cels[0].id},op,a);Object.assign(n,{name:v.name,fps:v.fps,loop:v.loop,onion:v.onion});return finish();}
 if(op==='select'){const q=t.cels.find(c=>c.id===a.id);if(!q)throw Error('Unknown drawing.');return choose(s,t.id,q.start);}
 if(op==='insert'){
  if(!a.cel||!unique(a.cel.id))throw Error('Duplicate or invalid drawing ID.');const c=C.create(s.width,s.height,s.fps,s.name,a.cel).cels[0],start=r?r.end+1:s.frame;
  // Existing + Drawing behavior ripples following exposures; empty frames insert in place.
  put([...t.cels.map(x=>r&&x.start>=start?{...x,start:x.start+c.hold}:x),{...c,drawingId:c.id,start}]);return finish(start);
 }
 if(op==='linkInsert'){
  const source=t.cels.find(c=>c.drawingId===a.drawingId);
  if(!source||!unique(a.id)||!integer(a.hold,1,240))throw Error('Invalid linked drawing insertion.');
  const start=r?r.end+1:s.frame;
  put([...t.cels.map(x=>r&&x.start>=start?{...x,start:x.start+a.hold}:x),{...source,id:a.id,name:name(a.name??source.name),hold:a.hold,start}]);return finish(start);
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
 if(op==='independent'){if(!unique(a.drawingId))throw Error('Invalid independent drawing ID.');if(t.cels.filter(x=>x.drawingId===c.drawingId).length<2)return s;cs[r.index]={...c,drawingId:a.drawingId};put(cs);return finish();}
 if(op==='substitute'){const source=t.cels.find(x=>x.drawingId===a.drawingId);if(!source)throw Error('Drawing is not in this track library.');if(c.drawingId===source.drawingId)return s;cs[r.index]={...c,drawingId:source.drawingId,art:source.art,preview:source.preview};put(cs);return finish();}
 if(op==='replace'){if(a.cel?.id!==c.id||a.cel.art?.width!==s.width||a.cel.art?.height!==s.height||a.cel.art.crop||typeof a.cel.preview!=='string'||!a.cel.preview.startsWith('data:image/png;base64,'))throw Error('Invalid current artwork.');put(cs.map(x=>x.drawingId===c.drawingId?{...x,art:a.cel.art,preview:a.cel.preview}:x));return finish();}
 if(op==='rename'){cs[r.index]={...c,name:name(a.name)};put(cs);return finish();}
 if(op==='split'){if(s.frame<=r.start||!unique(a.id))throw Error('Seek inside a held drawing before splitting.');const left=s.frame-r.start;cs.splice(r.index,1,{...c,hold:left},{...c,id:a.id,drawingId:a.id,name:c.name.slice(0,110)+' split',hold:c.hold-left,start:s.frame});put(cs);return finish();}
 if(op==='delete'){if(cs.length===1)throw Error('Keep at least one drawing in each track.');cs.splice(r.index,1);put(cs);n.duration=Math.max(n.duration,total(s));return finish();}
 if(op==='hold'){if(!integer(a.hold,1,240))throw Error('Exposure must be 1–240 frames.');const delta=a.hold-c.hold;cs[r.index]={...c,hold:a.hold};for(let j=r.index+1;j<cs.length;j++)cs[j]={...cs[j],start:cs[j].start+delta};put(cs);return finish(Math.min(s.frame,c.start+a.hold-1));}
 if(op==='move'){if(![1,-1].includes(a.delta))throw Error('Invalid move.');return edit(s,'relocate',{id:c.id,start:c.start+a.delta});}
 throw Error('Unknown timeline command.');
}
// Reference planning is independent of decoding and rendering. Counts are drawings,
// not held frames; the distance metric controls falloff without duplicating holds.
const ONION_MAX=24,ONION_PINS=3;
function onionPreferences(raw={}){
 const hex=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():fallback;
 const pick=(v,values,fallback)=>values.includes(v)?v:fallback;
 return {scope:pick(raw?.scope,['active','group','all'],'active'),mode:pick(raw?.mode,['tint','outline','light'],'tint'),falloff:pick(raw?.falloff,['inverse','linear','exponential','flat'],'inverse'),
  distance:pick(raw?.distance,['drawing','frame'],'drawing'),previous:hex(raw?.previous,'#ff555f'),next:hex(raw?.next,'#43d5a1'),pinned:hex(raw?.pinned,'#6bb9ff'),strength:Number.isFinite(raw?.strength)?Math.max(.1,Math.min(3,raw.strength)):1};
}
function onionPlan(s,raw={},pins=[],solo=null){
 const p=onionPreferences(raw),a=active(s),frame=s.frame,items=[],seen=new Set();
 if(!a)return items;
 const tracks=s.tracks.filter(t=>t.visible&&t.mode!=='static'&&(!solo||t.id===solo)&&(p.scope==='all'||t.id===a.id||p.scope==='group'&&a.group&&t.group===a.group));
 const add=(t,r,side,rank,atFrame=null)=>{if(!r)return;const drawing=t.cels[r.index].drawingId,key=t.id+':'+drawing,now=at(t,frame);if((now&&t.cels[now.index].drawingId===drawing)||seen.has(key))return;seen.add(key);
  const delta=side==='before'?frame-r.end:side==='after'?r.start-frame:Math.abs(atFrame-frame);
  items.push({trackId:t.id,id:r.id,preview:t.cels[r.index].preview,side,rank,distance:Math.max(1,p.distance==='frame'?delta:rank),frame:atFrame??(side==='before'?r.end:r.start)});};
 const validPins=Array.from(new Set(Array.isArray(pins)?pins.filter(f=>integer(f,1,total(s))):[])).slice(0,ONION_PINS);
 // Pinned drawings take precedence over automatic neighbors and are shown once.
 for(const f of validPins)for(const t of tracks)add(t,at(t,f),'pin',1,f);
 for(const t of tracks){const rows=timing(t,total(s)),before=rows.filter(r=>r.end<frame).reverse().slice(0,s.onion.before),after=rows.filter(r=>r.start>frame).slice(0,s.onion.after);
  before.forEach((r,i)=>add(t,r,'before',i+1));after.forEach((r,i)=>add(t,r,'after',i+1));}
 // Prefer pinned and nearest drawings when the visible-track budget is exceeded.
 return items.sort((a,b)=>(a.side==='pin'?0:1)-(b.side==='pin'?0:1)||a.distance-b.distance||a.rank-b.rank).slice(0,ONION_MAX);
}
function onionAlpha(opacity,distance,prefs={}){const p=onionPreferences(prefs),d=Math.max(1,distance),x=(d-1)*p.strength;
 const factor=p.falloff==='flat'?1:p.falloff==='linear'?Math.max(0,1-x/4):p.falloff==='exponential'?Math.pow(.5,x):1/(1+x);
 return Math.max(0,Math.min(1,opacity*factor));}
 // Inner morphological alpha edge. Transparent document boundaries count as outside.
 // Only alpha is used; this outlines silhouettes, not interior RGB line details.
function onionOutline(rgba,w,h,rgb,radius=1){
 if(!(rgba instanceof Uint8ClampedArray)||!integer(w,1,960)||!integer(h,1,960)||rgba.length!==w*h*4||!Array.isArray(rgb)||rgb.length!==3||rgb.some(v=>!integer(v,0,255))||!integer(radius,1,2))throw Error('Invalid onion outline buffer.');
 const out=new Uint8ClampedArray(rgba.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,a=rgba[i+3];if(!a)continue;let m=a;
  for(let k=1;k<=radius;k++){m=Math.min(m,x>=k?rgba[i-k*4+3]:0,x+k<w?rgba[i+k*4+3]:0,y>=k?rgba[i-k*w*4+3]:0,y+k<h?rgba[i+k*w*4+3]:0);}
  const edge=a-m;if(edge){out[i]=rgb[0];out[i+1]=rgb[1];out[i+2]=rgb[2];out[i+3]=edge;}}
 return out;
}
root.MangoArtAnimationTracks=Object.freeze({MAX_KEYS,CURVES,curve,bezier,pivotMove,point,motionPath,affineIdentity,multiply,inverse,validateBind,validateHierarchy,descendants,world,worldPath,identity,pose,validateKeys,sample,matrix,library,serialize,ONION_MAX,ONION_PINS,onionPreferences,onionPlan,onionAlpha,onionOutline,MAX_TRACKS,MAX_CELS,MAX_FRAMES,active,count,timing,end,total,at,range,composite,create,check,edit,seek,choose});if(typeof module==='object'&&module.exports)module.exports=root.MangoArtAnimationTracks;
})(globalThis);
