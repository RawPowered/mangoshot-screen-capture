/* Local, bounded ISO BMFF writer for AVC (AVCC, no reordered frames) and AAC-LC. */
(function(root){'use strict';
const U=Uint8Array, cat=(...xs)=>{const out=new U(xs.reduce((n,x)=>n+x.length,0));let p=0;for(const x of xs){out.set(x,p);p+=x.length;}return out;};
const bytes=(...n)=>U.from(n), str=s=>U.from([...s].map(c=>c.charCodeAt(0))),zero=n=>new U(n);
const u16=n=>bytes(n>>>8,n),u32=n=>bytes(n>>>24,n>>>16,n>>>8,n),i32=u32;
const box=(name,...data)=>{const size=8+data.reduce((s,x)=>s+x.length,0);if(size>0xffffffff)throw Error('MP4 box exceeds 32-bit bound');return cat(u32(size),str(name),...data);};
const full=(name,version,flags,...data)=>box(name,bytes(version,flags>>>16,flags>>>8,flags),...data);
const matrix=cat(u32(65536),zero(12),u32(65536),zero(12),u32(0x40000000));
const sum=a=>a.reduce((n,x)=>n+x.duration,0),scale=(n,a,b)=>Math.round(n*b/a);
function descriptor(tag,payload){let n=payload.length,arr=[n&127];while(n>>=7)arr.unshift(128|(n&127));return cat(bytes(tag,...arr),payload);}
function esds(t){const config=descriptor(5,t.config),decoder=descriptor(4,cat(bytes(0x40,0x15,0,0,0),u32(t.bitrate||192000),u32(t.bitrate||192000),config)),sl=descriptor(6,bytes(2));return full('esds',0,0,descriptor(3,cat(u16(2),bytes(0),decoder,sl)));}
function sampleEntry(t){if(t.kind==='video')return box('avc1',zero(6),u16(1),zero(16),u16(t.width),u16(t.height),u32(0x00480000),u32(0x00480000),zero(4),u16(1),zero(32),u16(24),u16(0xffff),box('avcC',t.config));return box('mp4a',zero(6),u16(1),zero(8),u16(t.channels),u16(16),zero(4),u32(t.timescale*65536),esds(t));}
function stts(samples){const rows=[];for(const s of samples){const r=rows.at(-1);if(r&&r[1]===s.duration)r[0]++;else rows.push([1,s.duration]);}return full('stts',0,0,u32(rows.length),...rows.map(r=>cat(u32(r[0]),u32(r[1]))));}
function sampleTable(t,offset){const s=t.samples,keys=s.flatMap((x,i)=>x.key?[i+1]:[]);return box('stbl',full('stsd',0,0,u32(1),sampleEntry(t)),stts(s),full('stsc',0,0,u32(1),u32(1),u32(s.length),u32(1)),full('stsz',0,0,u32(0),u32(s.length),...s.map(x=>u32(x.data.length))),full('stco',0,0,u32(1),u32(offset)),...(t.kind==='video'?[full('stss',0,0,u32(keys.length),...keys.map(u32))]:[]));}
function track(t,id,offset,movieScale,presentation){const isVideo=t.kind==='video',mediaDuration=sum(t.samples),movieDuration=presentation;
 const tkhd=full('tkhd',0,7,zero(8),u32(id),zero(4),u32(movieDuration),zero(8),u16(0),u16(0),u16(isVideo?0:0x100),u16(0),matrix,u32(isVideo?t.width*65536:0),u32(isVideo?t.height*65536:0));
 const mediaTime=t.skip||0;const edts=box('edts',full('elst',0,0,u32(1),u32(movieDuration),i32(mediaTime),u16(1),u16(0)));
 const mdhd=full('mdhd',0,0,zero(8),u32(t.timescale),u32(mediaDuration),u16(0x55c4),u16(0));
 const hdlr=full('hdlr',0,0,zero(4),str(isVideo?'vide':'soun'),zero(12),str(isVideo?'VideoHandler\0':'SoundHandler\0'));
 const header=isVideo?full('vmhd',0,1,zero(8)):full('smhd',0,0,zero(4));
 const dinf=box('dinf',full('dref',0,0,u32(1),full('url ',0,1)));
 return box('trak',tkhd,edts,box('mdia',mdhd,hdlr,box('minf',header,dinf,sampleTable(t,offset))));}
function mux(video,audio,presentationUs){const tracks=[video,...(audio?[audio]:[])],movieScale=1000000;
 if(!Number.isSafeInteger(presentationUs)||presentationUs<=0||presentationUs>1800000000)throw Error('Timestamped MP4 limited to 30 minutes per render');
 let dataBytes=0;for(const t of tracks){if(!t||!(t.config instanceof U)||t.config.length<2||t.config.length>65536||!Number.isInteger(t.timescale)||t.timescale<1||!Array.isArray(t.samples)||!t.samples.length||t.samples.length>120000)throw Error('Invalid encoded track');if(t.kind==='video'&&(!t.samples[0].key||!Number.isInteger(t.width)||!Number.isInteger(t.height)||t.width<2||t.height<2||t.width>8192||t.height>8192))throw Error('Invalid AVC track');if(t.kind==='audio'&&(t.timescale!==48000||![1,2].includes(t.channels)))throw Error('Invalid AAC track');for(const s of t.samples){if(!(s.data instanceof U)||!s.data.length||!Number.isInteger(s.duration)||s.duration<1)throw Error('Invalid encoded sample');dataBytes+=s.data.length;if(dataBytes>1024*1024*1024)throw Error('Encoded output exceeds 1 GiB budget');}const available=sum(t.samples)-(t.skip||0);if(available<scale(presentationUs,movieScale,t.timescale)-2||sum(t.samples)>0xffffffff)throw Error('Encoded track does not cover the requested presentation');}
 const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'));
 const mvhd=full('mvhd',0,0,zero(8),u32(movieScale),u32(presentationUs),u32(65536),u16(0x100),zero(10),matrix,zero(24),u32(tracks.length+1));
 let offset=ftyp.length+8;const traks=[];for(let i=0;i<tracks.length;i++){const t=tracks[i];traks.push(track(t,i+1,offset,movieScale,presentationUs));offset+=t.samples.reduce((n,s)=>n+s.data.length,0);}
 const moov=box('moov',mvhd,...traks);return [ftyp,u32(dataBytes+8),str('mdat'),...tracks.flatMap(t=>t.samples.map(s=>s.data)),moov];}
const api=Object.freeze({mux});root.MangoMP4MuxV0800=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
