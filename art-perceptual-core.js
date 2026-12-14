/* Float64 OKLab / OKLCH, D65 sRGB, reference mathematics. */
(function(root){'use strict';
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),rad=Math.PI/180,hue=h=>((h%360)+360)%360;
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4,encoded=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
function rgbToLab(rgb){const [r,g,b]=rgb.map(linear),l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return {L:.2104542553*l+.793617785*m-.0040720468*s,a:1.9779984951*l-2.428592205*m+.4505937099*s,b:.0259040371*l+.7827717662*m-.808675766*s};}
function labToLinear({L,a,b}){const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];}
function lchToLab({L,C,h}){const a=hue(h)*rad;return {L,a:C*Math.cos(a),b:C*Math.sin(a)};}
const inGamut=rgb=>rgb.every(v=>Number.isFinite(v)&&v>=-2e-7&&v<=1+2e-7);
function maxChroma(L,h){if(!Number.isFinite(L)||!Number.isFinite(h))throw Error('Invalid color');L=clamp(L);if(L===0||L===1)return 0;let lo=0,hi=.5;for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(inGamut(labToLinear(lchToLab({L,C:mid,h}))))lo=mid;else hi=mid;}return lo;}
function map(x){if(!x||![x.L,x.C,x.h].every(Number.isFinite)||x.C<0)throw Error('Invalid OKLCH');const L=clamp(x.L),h=hue(x.h),p={L,C:x.C,h};/* Preserve all already-in-gamut colors, including nonmonotonic blue boundary. */return inGamut(labToLinear(lchToLab(p)))?p:{L,C:Math.min(x.C,maxChroma(L,h)),h};}
function rgb(x){return labToLinear(lchToLab(x)).map(v=>clamp(encoded(clamp(v))));}
function hexToRgb(s){if(typeof s!=='string'||!/^#[0-9a-f]{6}$/i.test(s))throw Error('Enter #RRGGBB');return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);}
const rgbToHex=a=>'#'+a.map(v=>Math.round(clamp(v)*255).toString(16).padStart(2,'0')).join('');
function fromHex(s,fallback=0){const {L,a,b}=rgbToLab(hexToRgb(s)),C=Math.hypot(a,b);return {L:clamp(L),C,h:C<1e-6?hue(fallback):hue(Math.atan2(b,a)/rad)};}
const toHex=x=>rgbToHex(rgb(map(x)));
function luminance(s){const [r,g,b]=hexToRgb(s).map(linear);return .2126*r+.7152*g+.0722*b;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
function wheel(size,L){if(!Number.isInteger(size)||size<16||size>512||!Number.isFinite(L))throw Error('Invalid wheel');L=clamp(L);const bounds=Array.from({length:720},(_,i)=>maxChroma(L,i/2)),data=new Uint8ClampedArray(size*size*4),r=size/2;for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(x+.5-r)/r,dy=(y+.5-r)/r,t=Math.hypot(dx,dy),i=(y*size+x)*4;if(t>1)continue;const h=hue(Math.atan2(dy,dx)/rad),k=h*2,j=Math.floor(k),c=bounds[j]+(bounds[(j+1)%720]-bounds[j])*(k-j),a=rgb({L,C:t*c,h});for(let j=0;j<3;j++)data[i+j]=Math.round(a[j]*255);data[i+3]=Math.round(clamp((1-t)*r)*255);}return data;}
function fit(w,h,W,H,pad=0){if(![w,h,W,H,pad].every(Number.isFinite)||Math.min(w,h,W-2*pad,H-2*pad)<=0||pad<0)throw Error('Invalid preview geometry');const scale=Math.min((W-2*pad)/w,(H-2*pad)/h),width=w*scale,height=h*scale;return {x:(W-width)/2,y:(H-height)/2,width,height,scale};}
function viewport(s,a){if(!a.width||!a.height)return null;const x=clamp((s.left-a.left)/a.width),y=clamp((s.top-a.top)/a.height),r=clamp((s.right-a.left)/a.width),b=clamp((s.bottom-a.top)/a.height);return {x,y,width:Math.max(0,r-x),height:Math.max(0,b-y)};}
function point(r,x,y){return {x:clamp((x-r.x)/r.width),y:clamp((y-r.y)/r.height)};}
function centerDelta(s,a,p){return {x:(s.left+s.right)/2-(a.left+a.width*p.x),y:(s.top+s.bottom)/2-(a.top+a.height*p.y)};}
const api=Object.freeze({rgbToLab,labToLinear,lchToLab,maxChroma,map,hexToRgb,rgbToHex,fromHex,toHex,contrast,wheel,harmony:x=>[0,30,-30,120,180,240].map(d=>toHex({...x,h:x.h+d})),fit,viewport,point,centerDelta});root.MangoArtPerceptual=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);