/* Fixed tool positions and a single action registry; presentation only. */
(function(root){'use strict';
const groups=[
 ['Selection',[
 ['move','Move','Select / Move','tool','select','select','V'],
 ['marquee','Marquee','Marquee selection','tool','marquee','marquee',''],
 ['crop','Crop','Output crop','action','crop','crop','C'],
 ['hand','Hand','Hand / pan canvas','action','hand','hand','']]],
 ['Drawing',[
 ['brush','Brush','Pressure brush','tool','pen','pen','B'],
 ['erase','Eraser','Brush eraser','tool','erase-brush','erase-brush','E'],
 ['sample','Sample','Eyedropper','action','sampleColor','sample','I'],
 ['fill','Fill','Bucket fill','target','ux41-tool-fill','fill',''],
 ['gradient','Gradient','Gradient fill','target','ux41-tool-gradient','gradient',''],
 ['clone','Clone','Clone stamp','target','ux41-tool-clone','clone','']]],
 ['Vector & type',[
 ['bezier','Pen','Bézier pen','target','art-vector-new','bezier',''],
 ['nodes','Nodes','Edit path nodes','target','art-vector-edit','nodes',''],
 ['shape','Shape','Rectangle shape','tool','rectangle','rectangle','R'],
 ['type','Text','Text tool','tool','text','text','T']]],
 ['Retouch',[
 ['dodge','Dodge','Dodge pixels','target','ux41-tool-dodge','dodge',''],
 ['burn','Burn','Burn pixels','target','ux41-tool-burn','burn',''],
 ['mask','Mask','Erase image mask','tool','mask-erase','mask-erase',''],
 ['privacy','Redact','Privacy redaction','tool','redact','redact','']]],
 ['Libraries',[
 ['brushes','Brushes','Brush library','target','art-brush-library-open','pen','Shift+B'],
 ['shapes','Shapes','Shape library','target','art-shape-library-open','rectangle','Shift+R'],
 ['fonts','Fonts','Font library','target','ux40-creative-open-v079','text',''],
 ['colors','Color','Color & swatches','target','art-color-hub-open','color','']]]
].map(([name,entries])=>Object.freeze({name,entries:Object.freeze(entries.map(([id,label,title,kind,target,icon,key])=>Object.freeze({id,label,title,kind,target,icon,key,group:name})))}));
const extras=[
 ['Highlighter','Drawing','tool','highlighter'],['Whole-stroke eraser','Drawing','tool','erase-stroke'],['Restore mask','Retouch','tool','mask-restore'],
 ['Ellipse','Vector & type','tool','ellipse'],['Line','Vector & type','tool','line'],['Arrow','Vector & type','tool','arrow'],['Rounded rectangle','Vector & type','tool','rounded-rectangle'],['Triangle','Vector & type','tool','triangle'],['Diamond','Vector & type','tool','diamond'],['Pentagon','Vector & type','tool','pentagon'],['Hexagon','Vector & type','tool','hexagon'],['Star','Vector & type','tool','star'],['Speech bubble','Vector & type','tool','speech-bubble'],
 ['Brush settings','Libraries','target','bs-open-v0725'],['Text styles','Libraries','target','ux45-shelf-styles'],['Pixel selection & masks','Retouch','target','ps-open-v0728'],['Raster filters','Retouch','target','rl-open-v0727'],['Raster Lab','Retouch','target','mr-open-v0722'],['Precision dials','Advanced','target','ci-open-v0720'],['Effects Studio','Effects','target','ux40-effects-studio-menu-v0712'],['Layer styles','Effects','target','ce-open-v0726'],['Compositing','Effects','target','ac-open-v0724'],['3D Scene','Advanced','target','us-image-open'],['Spatial object','Advanced','target','sa-image-open'],['Extrude','Advanced','target','mc-image-open'],['Edit tool pins','Workspace','target','ux46-pin-manage'],['Navigator','Workspace','target','art-navigator-open'],['Interaction preferences','Workspace','target','art-interaction-open']
].map(([title,group,kind,target],i)=>Object.freeze({id:'extra-'+i,label:title,title,group,kind,target}));
const entries=Object.freeze(groups.flatMap(g=>g.entries).concat(extras));function search(items,query=''){const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return items.filter(x=>terms.every(t=>(x.title+' '+x.group+' '+x.label+' '+(x.key||'')).toLowerCase().includes(t)));}
const variants=Object.freeze({brush:['pen','highlighter'],erase:['erase-brush','erase-stroke'],shape:['rectangle','rounded-rectangle','ellipse','line','arrow','triangle','diamond','pentagon','hexagon','star','speech-bubble'],mask:['mask-erase','mask-restore']});
function active(item,s){if(s.path)return item.id===(s.path==='edit'?'nodes':'bezier');if(s.pixel)return item.target==='ux41-tool-'+s.pixel;if(s.hand)return item.id==='hand';if(s.sampling)return item.id==='sample';if(s.crop)return item.id==='crop';return item.kind==='tool'&&(item.target===s.tool||variants[item.id]?.includes(s.tool)===true);}
function current(s){if(!s.path&&!s.pixel&&!s.hand&&!s.sampling&&!s.crop){const exact=entries.find(x=>x.kind==='tool'&&x.target===s.tool);if(exact)return exact.title;}return entries.find(x=>active(x,s))?.title||'Artwork';}
function allowed(item,s){if(!s.ready||s.modal)return false;if(s.path||s.crop)return false;if(s.pixel)return item.kind==='target'&&item.target==='ux41-tool-'+s.pixel;return true;}
function choices(id){return (variants[id]||[]).map(target=>entries.find(x=>x.kind==='tool'&&x.target===target)).filter(Boolean);}
function preferred(id,remembered){return choices(id).find(x=>x.target===remembered)||choices(id)[0]||null;}
function flyoutPosition(anchor,size,viewport){const gap=6,maxW=Math.max(1,viewport.width-2*gap),maxH=Math.max(1,viewport.height-2*gap),width=Math.min(size.width,maxW),height=Math.min(size.height,maxH);let x=anchor.right+gap;if(x+width>viewport.width-gap)x=anchor.left-width-gap;return {left:Math.max(gap,Math.min(x,viewport.width-width-gap)),top:Math.max(gap,Math.min(anchor.top,viewport.height-height-gap)),width,maxHeight:maxH};}
root.MangoArtToolOrganizerCore=Object.freeze({groups:Object.freeze(groups),entries,search,active,allowed,current,variants,choices,preferred,flyoutPosition});
})(globalThis);