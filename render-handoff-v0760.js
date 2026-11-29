/* Capture-to-editor contract. Never silently export a clean master with missing live effects. */
(function(root){'use strict';
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const intent=raw=>({liveFxFrames:count(raw?.liveFxFrames),liveCameraFrames:count(raw?.liveCameraFrames),liveAnnotationCount:count(raw?.liveAnnotationCount),missingPointerFrames:count(raw?.missingPointerFrames),metadataFailed:raw?.metadataFailed===true});
 function namedRecording(name){const m=/^MangoShot-(clean|composite)-([a-zA-Z0-9_-]{1,90})(?: \(\d+\))?\.(mp4|webm)$/i.exec(name||'');return m?{master:m[1].toLowerCase(),id:m[2]}:null;}
 async function sameBytes(a,b){if(!a||!b||a.size!==b.size||!a.size)return false;if(a===b)return true;const step=1024*1024;for(let i=0;i<a.size;i+=step){const [x,y]=await Promise.all([a.slice(i,i+step).arrayBuffer(),b.slice(i,i+step).arrayBuffer()]);const p=new Uint8Array(x),q=new Uint8Array(y);if(p.length!==q.length)return false;for(let j=0;j<p.length;j++)if(p[j]!==q[j])return false;}return true;}
 function masterOf(capture,trace,name=''){return capture?.master||trace?.capture?.master||namedRecording(name)?.master||null;}
 function restoreFramePath(trace){if(!trace||trace.baked||trace.capture?.master!=='clean'||trace.samples.some(s=>s[1]!==null))return trace;const meta=trace.capture;if(!meta.sourceSamples.some(s=>s[1]!==null)||!meta.cameraFrames.length)return trace;let i=0;
  const samples=meta.sourceSamples.map(s=>{while(i+1<meta.cameraFrames.length&&meta.cameraFrames[i+1][0]<=s[0])i++;const f=meta.cameraFrames[i];if(s[1]===null||f[0]>s[0]+.002||s[0]-f[0]>.55)return [s[0],null,null];return [s[0],Math.max(0,Math.min(1,f[4]+f[6]*s[1])),Math.max(0,Math.min(1,f[5]+f[7]*s[2]))];});return {...trace,samples};
 }
 function assess({capture,trace,master,regions=[],zoomFrames=[],errors=[],coverage=null}){if(master!=='clean')return '';const meta=trace?.capture,stats=intent(capture?.effectIntent),messages=[...errors];
  if(!meta||meta.master!=='clean'||trace.baked)messages.push('The clean master is missing compatible live-effect telemetry.');
  else {const fx=meta.states.some(s=>s[3]?.spotlight&&s[3]?.dim>0||s[3]?.ring),zoom=meta.cameraFrames.some(s=>s[1]>1.0001),path=trace.samples.some(s=>s[1]!==null);
   if((fx||stats.liveFxFrames>0)&&(!path||!regions.length||coverage===0))messages.push(path?'Captured cursor effects were not reconstructed.':'Live cursor effects were enabled but no recorded pointer positions are available.');
   if((zoom||stats.liveCameraFrames>0)&&!zoomFrames.length&&!root.MangoCapturedCameraV0800?.active(trace))messages.push('Captured camera motion was not reconstructed.');
   if(trace.truncated||meta.truncated||capture?.telemetryPartial)messages.push('Only partial cursor or camera history is available.');
  }if(stats.liveAnnotationCount>(meta?.annotations?.length||0))messages.push('Some captured desktop annotations are missing from the handoff.');if(stats.metadataFailed)messages.push('Recorder reported a live metadata failure.');return [...new Set(messages)].filter(Boolean).join(' ');
 }
 function canInstant({matching,graphics,creative,issue,draft=false}){return !!matching&&!graphics&&!creative&&!issue&&!draft;}
 const api=Object.freeze({intent,namedRecording,sameBytes,masterOf,restoreFramePath,assess,canInstant});root.MangoRenderHandoffV0760=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
