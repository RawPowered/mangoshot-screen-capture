/* Pure numeric, zoom and gesture policy; no document mutations. */
(function(root){'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function precision(n){const s=String(n).toLowerCase(),[m,e='0']=s.split('e');return Math.max(0,Math.min(10,(m.split('.')[1]?.length||0)-Number(e)));}
function stepValue(value,delta,{min=-Infinity,max=Infinity,step=1,shift=false,alt=false}={}){
 if(!Number.isFinite(value)||!Number.isFinite(delta)||!Number.isFinite(step)||step<=0||min>max)return null;
 // Alt is finer only where a fractional step is meaningful. Integer fields stay integer.
 const multiplier=shift&&!alt?10:alt&&!shift&&step<1?.1:1;
 const increment=step*multiplier,base=Number.isFinite(min)?min:0,p=Math.max(precision(step),precision(increment),Number.isFinite(base)?precision(base):0);
 const n=base+Math.round((value-base)/increment+delta)*increment;
 return Number(clamp(n,min,max).toFixed(p));
}
function wheelDelta(e){const n=Number(e.deltaY);return Number.isFinite(n)?n*(e.deltaMode===1?16:e.deltaMode===2?240:1):0;}
function nextZoom(current,direction,steps){if(!Number.isFinite(current)||!direction||!steps.length)return current;return direction>0?(steps.find(v=>v>current+1e-6)??steps.at(-1)):([...steps].reverse().find(v=>v<current-1e-6)??steps[0]);}
function anchorOffset(old,after,offset,x,y){const u=old.width?clamp((x-old.left)/old.width,0,1):.5,v=old.height?clamp((y-old.top)/old.height,0,1):.5;return {x:offset.x+old.left+old.width*u-after.left-after.width*u,y:offset.y+old.top+old.height*v-after.top-after.height*v};}
const api=Object.freeze({stepValue,wheelDelta,nextZoom,anchorOffset});root.MangoArtInteractionCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
