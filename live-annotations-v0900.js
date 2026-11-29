/* Source-time native annotations. Clean source stays unmodified. */
(function(root){'use strict';
 const MAX=512,POINTS=30000,DAY=86400,kinds=['pen','highlight','arrow'],finite=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,round=v=>Math.round(v*10000)/10000;
 function check(raw,d=DAY){if(!Array.isArray(raw)||raw.length>MAX)throw Error('Invalid live annotation list');let n=0;const ids=new Set();return raw.map(a=>{
  if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(a.id)||ids.has(a.id)||!kinds.includes(a.kind)||!/^#[0-9a-f]{6}$/i.test(a.color)||!finite(a.width,.001,.05)||!finite(a.start,0,d)||!finite(a.end,a.start,d)||typeof a.enabled!=='boolean'||!Array.isArray(a.points)||!a.points.length)throw Error('Invalid live annotation');ids.add(a.id);let last=a.start;n+=a.points.length;if(n>POINTS)throw Error('Live annotation point limit');const points=a.points.map(p=>{if(!Array.isArray(p)||p.length!==3||!finite(p[0],last,d)||!finite(p[1],0,1)||!finite(p[2],0,1))throw Error('Invalid live annotation point');last=p[0];return [...p];});return {id:a.id,kind:a.kind,color:a.color,width:a.width,start:a.start,end:a.end,enabled:a.enabled,points};
 });}
 function create(){let rows=[],active=null,total=0;
  function finish(){active=null;}
  function close(t,lastOnly=false){finish();const visible=rows.filter(a=>a.end===null);if(lastOnly){const a=visible.at(-1);if(a)a.end=Math.max(a.start,t);}else for(const a of visible)a.end=Math.max(a.start,t);}
  function accept(m,t,fit){if(!finite(t,0,DAY))throw Error('Invalid recording clock');t=round(t);if(m.op==='clear'||m.op==='undo'){close(t,m.op==='undo');return;}
   if(!['begin','point','end'].includes(m.op)||typeof m.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(m.id))throw Error('Invalid native ink operation');
   if(m.op==='end'){if(active?.id!==m.id)throw Error('Unexpected ink end');finish();return;}
   if(!finite(m.x,0,1)||!finite(m.y,0,1)||!fit||!finite(fit.x,0,1)||!finite(fit.y,0,1)||!finite(fit.w,0,1)||!finite(fit.h,0,1))throw Error('Invalid native ink coordinates');
   const point=[t,round(fit.x+m.x*fit.w),round(fit.y+m.y*fit.h)];
   if(m.op==='begin'){if(active||rows.length>=MAX||rows.some(a=>a.id===m.id)||!kinds.includes(m.kind)||!/^#[0-9a-f]{6}$/i.test(m.color)||!finite(m.width,.001,.05))throw Error('Invalid stroke or annotation limit');active={id:m.id,kind:m.kind,color:m.color,width:m.width*Math.min(fit.w,fit.h),start:t,end:null,enabled:true,points:[]};active.width=Math.max(.001,active.width);rows.push(active);}
   if(!active||active.id!==m.id||total>=POINTS)throw Error('Native annotation point limit or sequence mismatch');
   point[0]=Math.max(active.points.at(-1)?.[0]||t,t);active.points.push(point);total++;
  }
  function snapshot(t){t=finite(t,0,DAY)?t:DAY;return trim(rows.map(a=>({...a,end:a.end??t})),t);}
  return Object.freeze({accept,close,finish,snapshot,paint:(ctx,t,z,w,h)=>draw(ctx,rows,t,z,w,h)});
 }
 function trim(raw,end){return check(raw.filter(a=>a.start<end).map(a=>({...a,end:Math.min(a.end,end),points:a.points.filter(p=>p[0]<=end)})).filter(a=>a.points.length),end);}
 function activeAt(rows,t){return (rows||[]).filter(a=>a.enabled&&a.start<=t&&(a.end===null||t<a.end));}
 function pose(camera,fit){const z=camera.zoom??camera.scale??1,cx=camera.cx??camera.x??.5,cy=camera.cy??camera.y??.5;return {scale:z,tx:fit.x*(1-z)+fit.w*(.5-z*cx),ty:fit.y*(1-z)+fit.h*(.5-z*cy),fit};}
 function draw(ctx,rows,t,z,w,h){if(!Number.isFinite(t)||!z)return false;const scale=z.scale||1,tx=Number.isFinite(z.tx)?z.tx:(z.x??.5)*(1-scale),ty=Number.isFinite(z.ty)?z.ty:(z.y??.5)*(1-scale);let painted=false;ctx.save();try{if(z.fit){ctx.beginPath();ctx.rect(z.fit.x*w,z.fit.y*h,z.fit.w*w,z.fit.h*h);ctx.clip();}
  for(const a of activeAt(rows,t)){let points=a.points.filter(p=>p[0]<=t);if(!points.length)continue;if(a.kind==='arrow'&&points.length>1)points=[points[0],points.at(-1)];const xy=p=>[(p[1]*scale+tx)*w,(p[2]*scale+ty)*h],first=xy(points[0]),width=Math.max(1,a.width*Math.min(w,h)*scale);ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=a.color;ctx.fillStyle=a.color;ctx.lineWidth=a.kind==='highlight'?width*3:width;ctx.globalAlpha*=a.kind==='highlight'?.38:1;ctx.beginPath();ctx.moveTo(...first);for(const p of points.slice(1))ctx.lineTo(...xy(p));if(points.length===1){ctx.arc(first[0],first[1],ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
   if(a.kind==='arrow'&&points.length>1){const last=xy(points.at(-1)),ang=Math.atan2(last[1]-first[1],last[0]-first[0]),len=Math.min(Math.hypot(last[0]-first[0],last[1]-first[1])*.65,Math.max(width*4,12));ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(last[0]-len*Math.cos(ang-.48),last[1]-len*Math.sin(ang-.48));ctx.lineTo(last[0]-len*Math.cos(ang+.48),last[1]-len*Math.sin(ang+.48));ctx.closePath();ctx.fill();}
   ctx.restore();painted=true;
  }
 }finally{ctx.restore();}return painted;}
 function project(rows,parts){let out=0;return parts.flatMap(p=>{const a=out;out+=p.end-p.start;return (rows||[]).flatMap(r=>{const start=Math.max(p.start,r.start),end=Math.min(p.end,r.end);return end>start?[{id:r.id,start:a+start-p.start,end:a+end-p.start,kind:r.kind,color:r.color,enabled:r.enabled}]:[];});});}
 const api=Object.freeze({MAX,POINTS,check,create,trim,activeAt,pose,draw,project});root.MangoLiveAnnotationsV0900=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
