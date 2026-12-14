/* Stable document-space contract. Flat legacy layer storage remains the migration authority. */
(function(root){'use strict';
const clone=v=>JSON.parse(JSON.stringify(v));
function checkMode(v){if(v!=='legacy'&&v!=='layers')throw Error('Invalid document source mode.');return v;}
function dimensions(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8192||h>8192||w*h>16000000)throw Error('New artwork must be 1–8192 px per side and at most 16 MP.');return {width:w,height:h};}
function checkNew(w,h,bg){const size=dimensions(w,h);if(!['transparent','white'].includes(bg))throw Error('Invalid document background.');return {...size,background:bg};}
function capture(layers,composition,crop,sourceMode,selected){return {layers:clone(layers),composition:clone(composition),crop:crop?{...crop}:null,sourceMode:checkMode(sourceMode),selected:typeof selected==='string'?selected:null};}
function selectedIndex(layers,id){return id==null?-1:layers.findIndex(l=>l.id===id);}
function requirePromotion(w,h,layers,composition,assets,mattes,mode){
 if(checkMode(mode)!=='legacy')throw Error('The original is already outside the active layer stack.');
 dimensions(w,h);if(layers.length>=500)throw Error('Project layer limit reached.');
 if(composition.adjustments.length)throw Error('Remove source adjustments before converting the original; their editable recipes cannot yet be moved to a layer.');
 if(layers.some(l=>['eraser','erase-brush','erase-stroke'].includes(l.type)))throw Error('Existing legacy erasers would affect the promoted background. Remove them or keep the original protected.');
 const ids=new Set(layers.filter(l=>l.type==='image').map(l=>l.assetId)),mids=new Set(layers.map(l=>l.cutoutKey).filter(Boolean));
 if(ids.size>=128)throw Error('Project asset limit reached.');
 let total=w*h*2;for(const id of ids){const a=assets.get(id);if(!a)throw Error('Missing image asset.');total+=a.width*a.height;}for(const id of mids){const m=mattes.get(id);if(!m)throw Error('Missing matte.');total+=m.width*m.height;}
 if(total>32000000)throw Error('Converting the original exceeds the decoded project budget.');return total;
}
function backgroundLayer(id,w,h){dimensions(w,h);return {type:'image',id:'layer-'+id,assetId:id,name:'Background',points:[{x:0,y:0,p:1}],width:w,height:h,visible:true,locked:false,opacity:1,mask:{paths:[],feather:0},cutoutKey:null};}
function outline(layers,composition,mode,tree){const nodes=tree(composition.groups,layers);const walk=items=>items.map(n=>n.group?{kind:'group',id:n.group.id,name:n.group.name,visible:n.group.visible!==false,children:walk(n.children)}:{kind:'layer',id:n.layer.id,name:n.layer.name||n.layer.type,type:n.layer.type,visible:n.layer.visible!==false,locked:!!n.layer.locked});return {sourceMode:checkMode(mode),nodes:walk(nodes)};}
function paintSource(ctx,source,composition,mode,paint){if(checkMode(mode)==='layers'){ctx.save();try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);}finally{ctx.restore();}}else paint(ctx,source,composition);}
const api=Object.freeze({checkMode,dimensions,checkNew,capture,selectedIndex,requirePromotion,backgroundLayer,outline,paintSource});root.MangoArtDocumentEngine=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
