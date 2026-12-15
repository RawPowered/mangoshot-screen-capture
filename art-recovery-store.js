/* Local recovery vault. Atomic IndexedDB revisions; never overwrite another tab's project. */
(function(root){'use strict';
const DB='MangoShotArtRecovery',STORE='revisions',MAX_BYTES=96*1024*1024,MAX_RECORD=64*1024*1024,MAX_COUNT=12,MAX_AUTO=3;
const validId=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x);
function meta(r){const {payload,...m}=r;return m;}
function plan(rows,next,limits={}){
 const bytes=limits.bytes??MAX_BYTES,count=limits.count??MAX_COUNT,auto=limits.auto??MAX_AUTO;
 if(!next||!validId(next.id)||!validId(next.projectId)||!['auto','named'].includes(next.kind)||!Number.isSafeInteger(next.bytes)||next.bytes<1||next.bytes>bytes||!Number.isSafeInteger(next.created))throw Error('Invalid or oversized recovery revision.');
 if(rows.some(r=>r.id===next.id))throw Error('Recovery revision already exists.');
 let keep=[...rows,next],removed=[];const drop=r=>{keep=keep.filter(x=>x.id!==r.id);removed.push(r.id);};
 const older=(a,b)=>a.created-b.created||a.id.localeCompare(b.id);
 const own=keep.filter(r=>r.projectId===next.projectId&&r.kind==='auto').sort(older);
 while(own.length>auto){const candidate=own.find(r=>r.id!==next.id);if(!candidate)break;drop(candidate);own.splice(own.indexOf(candidate),1);}
 let total=keep.reduce((sum,r)=>sum+r.bytes,0);
 while(keep.length>count||total>bytes){const candidate=keep.filter(r=>r.kind==='auto'&&r.id!==next.id).sort(older)[0];if(!candidate)throw Error('Recovery vault is full of protected restore points. Export or remove one.');total-=candidate.bytes;drop(candidate);}
 return {remove:removed,count:keep.length,bytes:total};
}
let opening=null;
function open(){if(opening)return opening;opening=new Promise((resolve,reject)=>{if(!root.indexedDB){reject(Error('Local recovery storage is unavailable.'));return;}
 const r=root.indexedDB.open(DB,1);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE)){const s=db.createObjectStore(STORE,{keyPath:'id'});s.createIndex('created','created');}};
 r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Recovery storage upgrade blocked by another tab.'));}).catch(e=>{opening=null;throw e;});return opening;}
function transact(db,mode,action){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),s=tx.objectStore(STORE);let result,error;
 const fail=e=>{error=e;try{tx.abort();}catch{}};
 tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(error||tx.error||Error('Recovery transaction aborted.'));tx.onerror=()=>{};
 try{action(s,v=>result=v,fail);}catch(e){fail(e);}});}
async function digest(payload){if(!root.crypto?.subtle)throw Error('Recovery integrity verification unavailable.');const a=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));return Array.from(new Uint8Array(a),v=>v.toString(16).padStart(2,'0')).join('');}
async function write({projectId,kind='auto',title,point='',snapshot}){
 if(!validId(projectId)||!['auto','named'].includes(kind)||typeof title!=='string'||!title.trim()||title.length>120||typeof point!=='string'||point.length>80||!snapshot)throw Error('Invalid recovery snapshot.');
 const payload=JSON.stringify(snapshot),bytes=new Blob([payload]).size;if(bytes>MAX_RECORD)throw Error('Recovery snapshot exceeds 64 MiB.');
 const row={id:root.crypto.randomUUID(),projectId,kind,title:title.trim(),point:point.trim(),created:Date.now(),bytes,digest:await digest(payload),payload};
 const db=await open();return transact(db,'readwrite',(s,done,fail)=>{const r=s.getAll();r.onsuccess=()=>{try{const p=plan(r.result.map(meta),meta(row));for(const id of p.remove)s.delete(id);s.add(row);done(meta(row));}catch(e){fail(e);}};});
}
async function list(){const db=await open();return transact(db,'readonly',(s,done)=>{const r=s.getAll();r.onsuccess=()=>done(r.result.map(meta).sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id)));});}
async function read(id){if(!validId(id))throw Error('Invalid recovery revision ID.');const db=await open(),row=await transact(db,'readonly',(s,done)=>{const r=s.get(id);r.onsuccess=()=>done(r.result);});
 if(!row)throw Error('Recovery revision no longer exists.');if(typeof row.payload!=='string'||new Blob([row.payload]).size!==row.bytes||await digest(row.payload)!==row.digest)throw Error('Recovery integrity check failed. Original revision preserved.');return {meta:meta(row),snapshot:JSON.parse(row.payload)};}
async function remove(id){if(!validId(id))throw Error('Invalid recovery revision ID.');const db=await open();return transact(db,'readwrite',(s,done)=>{s.delete(id);done(true);});}
root.MangoArtRecovery=Object.freeze({MAX_BYTES,MAX_RECORD,MAX_COUNT,MAX_AUTO,plan,write,list,read,remove});if(typeof module==='object'&&module.exports)module.exports=root.MangoArtRecovery;
})(globalThis);
