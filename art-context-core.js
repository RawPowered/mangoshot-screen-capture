/* Stable workspace presentation policy. No document state. */
(function(root){'use strict';
const transform=['image-layer-x','image-layer-y','image-layer-width','image-layer-height','image-layer-rotation-v0715','image-layer-opacity'];
const drawing=['color','size','image-tool-opacity'];
const shape=['color','size','image-shape-fill-enabled','image-shape-fill','image-tool-opacity'];
const type=['text-font-family','text-font-size','text-font-weight','text-fill-color'];
const mask=['size','image-mask-feather'];
const vectorTools=new Set(['rectangle','rounded-rectangle','ellipse','line','arrow','triangle','diamond','pentagon','hexagon','star','speech-bubble']);
function context(s={}){if(!s.ready)return {kind:'empty',fields:[]};if(s.selectionCount>1)return {kind:'multiple',fields:[]};const l=s.layer;
 if(s.tool==='select'&&l?.type==='adjustment')return {kind:'adjustment',fields:['image-layer-opacity']};
 if(s.tool==='text'||s.tool==='select'&&l?.type==='text')return {kind:'type',fields:type};
 if(s.tool?.startsWith('mask-'))return {kind:'mask',fields:mask};
 if(s.tool==='select'&&l)return {kind:l.artFill?'fill':l.vector?'vector':'transform',fields:l.vector&&!l.artFill?[...transform,...shape.filter(x=>x!=='image-tool-opacity')]:transform};
 if(vectorTools.has(s.tool))return {kind:'shape',fields:['line','arrow'].includes(s.tool)?['color','size','image-shape-line-style',...(s.tool==='arrow'?['image-shape-heads']:[]),'image-tool-opacity']:shape};
 if(['erase-brush','erase-stroke','eraser'].includes(s.tool))return {kind:'eraser',fields:s.tool==='erase-stroke'?[]:['size']};
 if(['pen','highlighter','redact'].includes(s.tool))return {kind:'drawing',fields:drawing};
 return {kind:'select',fields:[]};
}
const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
function palette(primary,secondary,command){if(!hex(primary)||!hex(secondary))throw Error('Invalid paint colors.');if(command==='swap')return {primary:secondary.toLowerCase(),secondary:primary.toLowerCase()};if(command==='reset')return {primary:'#000000',secondary:'#ffffff'};throw Error('Unknown color command.');}
const api=Object.freeze({context,palette});root.MangoArtContextCore=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
