/* Local clip handoff: immutable recording IDs prevent stale latest-recording races. */
(()=>{
 const name='MangoShotLocalClipsV1';
 function open(){return new Promise((resolve,reject)=>{
  const req=indexedDB.open(name,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('clips'))req.result.createObjectStore('clips');};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||new Error('Clip storage unavailable'));
 });}
 async function run(mode,perform){const db=await open();try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('clips',mode),store=tx.objectStore('clips');let result;
  tx.oncomplete=()=>resolve(result);
  tx.onerror=()=>reject(tx.error||new Error('Clip transaction failed'));
  tx.onabort=()=>reject(tx.error||new Error('Clip transaction cancelled'));
  try{perform(store,value=>{result=value;});}catch(error){try{tx.abort();}catch{}reject(error);}
 });}finally{db.close();}}
 const makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
 const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(id);
 async function save(blob,id=makeId(),cursorTrace=null,capture=null){
  if(!(blob instanceof Blob)||!blob.size)throw new Error('No recording to save');
  if(!validId(id))throw new Error('Invalid recording ID');
  const item={id,blob,created:Date.now(),bytes:blob.size};if(capture?.schema==='mangoshot.capture.v1'&&Number.isFinite(capture.seconds)&&capture.seconds>=0&&capture.seconds<=86400)item.capture={schema:capture.schema,seconds:capture.seconds,frames:Number.isSafeInteger(capture.frames)?capture.frames:0,inputFrames:Number.isSafeInteger(capture.inputFrames)?capture.inputFrames:0,driver:String(capture.driver||'unknown').slice(0,90),...(typeof capture.audioTrack==='boolean'?{audioTrack:capture.audioTrack}:{}),...(['clean','composite'].includes(capture.master)?{master:capture.master}:{}),...(capture.partial===true?{partial:true}:{}),...(capture.telemetryPartial===true?{telemetryPartial:true,telemetryThrough:Number.isFinite(capture.telemetryThrough)?Math.max(0,Math.min(86400,capture.telemetryThrough)):0}:{})};
  if(item.capture&&capture?.effectIntent)item.capture.effectIntent=globalThis.MangoRenderHandoffV0760?.intent(capture.effectIntent)||capture.effectIntent;
  if(cursorTrace&&globalThis.MangoCursorCoreV073){try{item.cursorTrace=globalThis.MangoCursorCoreV073.trace(cursorTrace);}catch(e){if(item.capture){item.capture.effectIntent={...item.capture.effectIntent,metadataFailed:true};try{const {capture:ignored,...legacy}=cursorTrace;item.cursorTrace=globalThis.MangoCursorCoreV073.trace(legacy);}catch{}}else throw e;}}
  await run('readwrite',(store)=>{store.put(item,'recording:'+id);store.put({id,created:item.created},'latest');});
  return id;
 }
 async function load(id=null){
  if(id!==null&&!validId(id))throw new Error('Invalid recording ID');
  return run('readonly',(store,set)=>{
   if(id){const req=store.get('recording:'+id);req.onsuccess=()=>set(req.result||null);return;}
   const req=store.get('latest');req.onsuccess=()=>{
    const latest=req.result;if(!latest){set(null);return;}
    // v0.3-v0.5.1 legacy store placed a full blob at latest.
    if(latest.blob){set(latest);return;}
    const record=store.get('recording:'+latest.id);record.onsuccess=()=>set(record.result||null);
   };
  });
 }
 async function clear(){return run('readwrite',store=>{
  // Explicitly clear clip handoff cache; recording-recovery database is separate.
  store.clear();
 });}
 async function resolveFile(file){const H=globalThis.MangoRenderHandoffV0760;if(!H||!file?.size)return null;const named=H.namedRecording(file.name),candidate=await load(named?.id||null);if(!candidate?.blob||!await H.sameBytes(candidate.blob,file))return null;return candidate;}
 globalThis.MangoClips={save,load,clear,resolveFile};
})();
