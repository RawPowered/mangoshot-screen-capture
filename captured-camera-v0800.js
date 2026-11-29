/* Source-time camera samples: original capture coordinates, explicit project mode. */
(function(root){'use strict';
 const neutral=()=>({scale:1,x:.5,y:.5,tx:0,ty:0,fit:null}),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function hasSamples(trace){return !trace?.baked&&trace?.capture?.master==='clean'&&trace.capture.cameraFrames.some(s=>s[1]>1.0001);}
 function active(trace){return !!trace&&!trace.baked&&trace.capture?.master==='clean'&&trace.capture.cameraMode==='sampled'&&trace.capture.cameraFrames.length>0;}
 function mode(trace,next){if(!hasSamples(trace)||!['sampled','editable','off'].includes(next))throw Error('No compatible captured camera path.');return {...trace,capture:{...trace.capture,cameraMode:next}};}
 function before(list,t){let lo=0,hi=list.length;while(lo<hi){const m=(lo+hi)>>1;if(list[m][0]<=t+1e-9)lo=m+1;else hi=m;}return lo-1;}
 function atSource(trace,t){if(!active(trace)||!Number.isFinite(t)||t<0)return neutral();
  const meta=trace.capture,list=meta.cameraFrames,i=before(list,t),a=list[i],b=list[i+1];
  if(!a||t-a[0]>.55||meta.states[before(meta.states,t)]?.[1]==='off'||meta.states[before(meta.states,a[0])]?.[2]!==meta.states[before(meta.states,t)]?.[2])return neutral();
  const ea=meta.states[before(meta.states,a[0])]?.[2],eb=b?meta.states[before(meta.states,b[0])]?.[2]:null;
  const f=b&&b[0]-a[0]<=.55&&ea===eb&&a.slice(4).every((v,k)=>Math.abs(v-b[k+4])<.00011)?clamp((t-a[0])/(b[0]-a[0]),0,1):0;
  const value=(v,k)=>v+(b?b[k]-v:0)*f,z=value(a[1],1),cx=value(a[2],2),cy=value(a[3],3);
  const fit={x:a[4],y:a[5],w:a[6],h:a[7]},tx=fit.x*(1-z)+fit.w*(.5-z*cx),ty=fit.y*(1-z)+fit.h*(.5-z*cy);
  return {scale:z,x:z>1.000001?clamp(-tx/(z-1),0,1):.5,y:z>1.000001?clamp(-ty/(z-1),0,1):.5,tx,ty,fit};
 }
 function at(trace,parts,t){const m=root.MangoSequenceMedia?.atOutput(parts,t);return m?atSource(trace,m.source):neutral();}
 function draw(ctx,media,trace,parts,t,w,h){const z=at(trace,parts,t);ctx.save();try{if(z.fit){ctx.beginPath();ctx.rect(z.fit.x*w,z.fit.y*h,z.fit.w*w,z.fit.h*h);ctx.clip();}ctx.translate(z.tx*w,z.ty*h);ctx.scale(z.scale,z.scale);ctx.drawImage(media,0,0,w,h);}finally{ctx.restore();}return z;}
 function transform(p,z){if(!p)return null;const x=Number.isFinite(z.tx)?p.x*z.scale+z.tx:z.x+(p.x-z.x)*z.scale,y=Number.isFinite(z.ty)?p.y*z.scale+z.ty:z.y+(p.y-z.y)*z.scale,f=z.fit;
  if(x<0||x>1||y<0||y>1||f&&(x<f.x-1e-6||x>f.x+f.w+1e-6||y<f.y-1e-6||y>f.y+f.h+1e-6))return null;return {x,y};}
 const api=Object.freeze({active,hasSamples,mode,atSource,at,draw,transform});root.MangoCapturedCameraV0800=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
