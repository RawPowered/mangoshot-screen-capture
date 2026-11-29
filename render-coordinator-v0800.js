/* Timestamped, local AVC/AAC export. No real-time playback or canvas capture in this backend. */
(function(root){'use strict';
 const RATE=48000, US=1000000, MAX_SECONDS=600, MAX_PCM=256*1024*1024, MAX_OUTPUT=1024*1024*1024;
 const total=parts=>parts.reduce((n,p)=>n+p.end-p.start,0);
 const integer=(v,min,max,name)=>{v=Number(v);if(!Number.isInteger(v)||v<min||v>max)throw Error('Invalid '+name);return v;};
 function settings(raw,w,h){
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<2||h<2)throw Error('Load a video to choose output settings.');
  const fps=integer(raw.fps,24,60,'frame rate');if(![24,30,60].includes(fps))throw Error('Choose 24, 30 or 60 fps.');
  const height=raw.resolution==='source'?h:integer(raw.resolution,720,2160,'output resolution');
  if(raw.resolution!=='source'&&![720,1080,1440,2160].includes(height))throw Error('Unsupported resolution.');
  const factor=raw.resolution==='source'?1:Math.min(height/h,Math.round(height*16/9)/w),even=v=>Math.max(2,Math.round(v/2)*2);
  const width=even(w*factor),outHeight=even(h*factor);if(width>8192||outHeight>8192||width*outHeight>33000000)throw Error('Output exceeds safe canvas size.');
  const videoBitrate=integer(raw.bitrate,1,100,'video bitrate')*1000000,audioBitrate=integer(raw.audioBitrate,96,320,'audio bitrate')*1000;
  if(!['timestamped','compatibility'].includes(raw.backend))throw Error('Unknown render backend.');
  return {width,height:outHeight,fps,videoBitrate,audioBitrate,backend:raw.backend,includeAudio:raw.includeAudio!==false,forceRender:raw.forceRender===true};
 }
 function sections(parts){let end=0;return parts.map(p=>{if(!Number.isFinite(p.start)||!Number.isFinite(p.end)||p.start<0||p.end<=p.start)throw Error('Invalid retained segment');const start=end;end+=p.end-p.start;return {start,end,source:p.start};});}
 function at(rows,t){let lo=0,hi=rows.length;while(lo<hi){const m=(lo+hi)>>1;if(rows[m].end<=t+1e-9)lo=m+1;else hi=m;}const r=rows[Math.min(lo,rows.length-1)];return r.source+Math.max(0,Math.min(r.end-r.start-1e-7,t-r.start));}
 function plan(parts,fps){const rows=sections(parts),durationUs=Math.round(total(parts)*US);if(!rows.length||durationUs<1||durationUs>MAX_SECONDS*US)throw Error('Timestamped backend supports sequences up to 10 minutes. Choose compatibility for longer recordings.');const count=Math.ceil(durationUs*fps/US-1e-9);return {rows,durationUs,count,frame(i){const timestamp=Math.round(i*US/fps),end=Math.min(durationUs,Math.round((i+1)*US/fps));return {timestamp,duration:end-timestamp,source:at(rows,timestamp/US),time:timestamp/US};}};}
 function codecCandidates(w,h,fps){const pixels=w*h*fps;return pixels>1920*1080*60?['avc1.420034']:pixels>1920*1080*30?['avc1.420033','avc1.420034']:pixels>1280*720*30?['avc1.420028','avc1.420033','avc1.420034']:['avc1.42001f','avc1.420028','avc1.420033','avc1.420034'];}
 async function videoConfig(q){if(!root.VideoEncoder||!root.VideoFrame)throw Error('WebCodecs AVC encoder is unavailable. Select compatibility rendering.');for(const codec of codecCandidates(q.width,q.height,q.fps)){const candidate={codec,width:q.width,height:q.height,framerate:q.fps,bitrate:q.videoBitrate,latencyMode:'realtime',avc:{format:'avc'}};try{if((await root.VideoEncoder.isConfigSupported(candidate)).supported)return candidate;}catch{}}throw Error('This browser cannot encode the requested AVC settings. Select compatibility or lower the resolution/frame rate.');}
 async function audioConfig(q){if(!root.AudioEncoder||!root.AudioData)throw Error('WebCodecs AAC encoder is unavailable. Select compatibility rendering.');const c={codec:'mp4a.40.2',sampleRate:RATE,numberOfChannels:2,bitrate:q.audioBitrate};if(!(await root.AudioEncoder.isConfigSupported(c)).supported)throw Error('AAC configuration unsupported. Select compatibility rendering.');return c;}
 const copyDescription=d=>d instanceof ArrayBuffer?new Uint8Array(d.slice(0)):ArrayBuffer.isView(d)?new Uint8Array(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength)):null;
 function collector(){let error=null,config=null,bytes=0;const chunks=[];return {chunks,get config(){return config;},check(){if(error)throw error;},fail(e){error=e instanceof Error?e:Error(String(e));},output(chunk,meta){try{const next=copyDescription(meta?.decoderConfig?.description);if(next){if(config&&(config.length!==next.length||config.some((v,i)=>v!==next[i])))throw Error('Encoder configuration changed during render.');config=next;}const b=new Uint8Array(chunk.byteLength);chunk.copyTo(b);bytes+=b.length;if(bytes>MAX_OUTPUT)throw Error('Encoded output exceeds 1 GiB budget.');if(chunks.length&&chunk.timestamp<=chunks.at(-1).timestamp)throw Error('Reordered or duplicated encoder timestamps are unsupported.');chunks.push({timestamp:chunk.timestamp,duration:chunk.duration,data:b,key:chunk.type==='key'});}catch(e){error=e;}}};}
 function checkVideo(c,p,q){c.check();if(!c.config||c.config[0]!==1||c.chunks.length!==p.count)throw Error('AVC encoder dropped frames or did not return an AVCC configuration.');return {kind:'video',width:q.width,height:q.height,timescale:US,config:c.config,samples:c.chunks.map((x,i)=>{const f=p.frame(i);if(Math.abs(x.timestamp-f.timestamp)>1)throw Error('AVC output timestamp mismatch.');return {data:x.data,duration:f.duration,key:x.key};})};}
 async function decode(blob,context,label){if(blob.size>512*1024*1024)throw Error(label+' exceeds local decode budget.');try{return await context.decodeAudioData(await blob.arrayBuffer());}catch(e){throw Error(label+' audio could not be decoded. Choose compatibility or explicitly export video only: '+e.message);}}
 async function encodeAudio({blob,voice,p,q,guard,progress,sourceHasAudio}){
  if(!q.includeAudio||sourceHasAudio===false&&!voice?.blob)return null;const config=await audioConfig(q);guard();
  const AudioCtx=root.OfflineAudioContext||root.webkitOfflineAudioContext;if(!AudioCtx)throw Error('Local audio decoding unavailable.');
  const ac=new AudioCtx(2,1,RATE),source=sourceHasAudio===false?null:await decode(blob,ac,'Primary source'),voiceBuffer=voice?.blob?await decode(voice.blob,ac,'Narration'):null;if(!source&&!voiceBuffer)return null;
  const bytes=((source?.length||0)*(source?.numberOfChannels||0)+(voiceBuffer?.length||0)*(voiceBuffer?.numberOfChannels||0))*4;if(bytes>MAX_PCM)throw Error('Decoded audio exceeds 256 MiB budget. Choose compatibility.');
  if(source?.numberOfChannels>2||voiceBuffer?.numberOfChannels>2)throw Error('Multichannel source requires the compatibility mixer.');
  if(source&&source.sampleRate!==RATE||voiceBuffer&&voiceBuffer.sampleRate!==RATE)throw Error('Audio resampling did not produce 48 kHz PCM.');
  const sourceChannels=source?[source.getChannelData(0),source.getChannelData(Math.min(1,source.numberOfChannels-1))]:[[],[]],narration=voiceBuffer?[voiceBuffer.getChannelData(0),voiceBuffer.getChannelData(Math.min(1,voiceBuffer.numberOfChannels-1))]:null;
  const n=Math.round(p.durationUs*RATE/US),voiceStart=Math.round((voice?.start||0)*RATE),voiceLimit=Math.round((voice?.duration||0)*RATE),c=collector(),enc=new root.AudioEncoder({output:(x,m)=>c.output(x,m),error:e=>c.fail(e)});
  // One exact sample-index edit map; cut boundaries and voice placement use the same timebase.
  const rows=p.rows.map(r=>({start:Math.round(r.start*RATE),end:Math.round(r.end*RATE),source:Math.round(r.source*RATE)}));let row=0;
  try{enc.configure(config);for(let start=0;start<n;start+=1024){guard();c.check();const data=new Float32Array(2048);for(let k=0;k<1024&&start+k<n;k++){const i=start+k;while(row+1<rows.length&&i>=rows[row].end)row++;const src=rows[row].source+i-rows[row].start,v=i-voiceStart;for(let ch=0;ch<2;ch++){const a=sourceChannels[ch][src]||0,b=narration&&v>=0&&v<voiceLimit?narration[ch][v]||0:0;data[ch*1024+k]=Math.max(-1,Math.min(1,a+b));}}
   const a=new root.AudioData({format:'f32-planar',sampleRate:RATE,numberOfFrames:1024,numberOfChannels:2,timestamp:Math.round(start*US/RATE),data});try{enc.encode(a);}finally{a.close();}if(enc.encodeQueueSize>16)await enc.flush();if(start%32768===0)progress?.(.82+.12*start/n);}
   await enc.flush();c.check();if(!c.config||!c.chunks.length)throw Error('AAC encoder returned no codec configuration or samples.');
   const first=Math.round(c.chunks[0].timestamp*RATE/US);if(first>1||first< -8192)throw Error('Unexpected AAC timestamp origin.');for(let i=0;i<c.chunks.length;i++)if(Math.abs(Math.round(c.chunks[i].timestamp*RATE/US)-first-i*1024)>2)throw Error('AAC packet clock is discontinuous.');
   return {kind:'audio',timescale:RATE,channels:2,config:c.config,bitrate:q.audioBitrate,skip:Math.max(0,-first),samples:c.chunks.map(x=>({data:x.data,duration:1024,key:true}))};
  }finally{if(enc.state!=='closed')enc.close();}
 }
 function thumbnail(canvas,media){const c=root.document.createElement('canvas');c.width=24;c.height=14;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(media||canvas,0,0,24,14);return new Uint8Array(x.getImageData(0,0,24,14).data);}
 function distance(a,b){let n=0;for(let i=0;i<a.length;i++)if(i%4!==3)n+=Math.abs(a[i]-b[i]);return n/(a.length/4*3);}
 async function render({blob,voice,parts,media,sourceCanvas,outputCanvas,q,seek,draw,guard,progress,sourceHasAudio}){
  const p=plan(parts,q.fps);if(blob.size>512*1024*1024||media.duration>MAX_SECONDS*2)throw Error('Source exceeds timestamped renderer budget. Select compatibility.');
  const config=await videoConfig(q);if(q.includeAudio&&(sourceHasAudio!==false||voice?.blob))await audioConfig(q);guard();
  const c=collector(),enc=new root.VideoEncoder({output:(x,m)=>c.output(x,m),error:e=>c.fail(e)}),out=outputCanvas.getContext('2d',{alpha:false}),witnesses=[];let activeWitness=false;
  try{enc.configure(config);for(let i=0;i<p.count;i++){guard();c.check();const f=p.frame(i);await seek(f.source,media);guard();const result=draw(f.time,false);if(!result?.ready)throw Error('Compositor did not return a ready frame at '+f.time.toFixed(3)+'s');out.drawImage(sourceCanvas,0,0,q.width,q.height);
   if(i===0||i===Math.floor(p.count/2)||i===p.count-1||(result.cursor||result.ink)&&!activeWitness){const pixels=thumbnail(outputCanvas),raw=thumbnail(outputCanvas,media);witnesses.push({time:f.time,pixels,raw,visibleChange:distance(pixels,raw),cursor:!!(result.cursor||result.ink)});activeWitness ||= !!(result.cursor||result.ink);}
   const vf=new root.VideoFrame(outputCanvas,{timestamp:f.timestamp,duration:f.duration});try{enc.encode(vf,{keyFrame:i===0||i%(q.fps*2)===0});}finally{vf.close();}if(enc.encodeQueueSize>6)await enc.flush();if(i%5===0)progress?.(.8*(i+1)/p.count);}
   await enc.flush();const video=checkVideo(c,p,q);guard();const audio=await encodeAudio({blob,voice,p,q,guard,progress,sourceHasAudio});guard();
   const result=new Blob(root.MangoMP4MuxV0800.mux(video,audio,p.durationUs),{type:'video/mp4'});progress?.(.95);return {blob:result,witnesses,frames:p.count,audio:!!audio,duration:p.durationUs/US};
  }finally{if(enc.state!=='closed')enc.close();}
 }
 async function verifyWitnesses(probe,seek,witnesses,q,guard){for(const w of witnesses){guard();await seek(Math.min(w.time+.001,Math.max(0,probe.duration-.00001)),probe);const actual=thumbnail(null,probe),error=distance(w.pixels,actual);if(error>24)throw Error('Encoded pixels differ from composed preview at '+w.time.toFixed(3)+'s (mean RGB error '+error.toFixed(1)+').');if(w.cursor&&w.visibleChange>12&&distance(w.raw,actual)<w.visibleChange*.45)throw Error('Encoded cursor witness resembles the unmodified source at '+w.time.toFixed(3)+'s.');}return witnesses.length;}
 const api=Object.freeze({settings,plan,render,verifyWitnesses,videoConfig,audioConfig});root.MangoRenderCoordinatorV0800=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
