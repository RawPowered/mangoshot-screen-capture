/* Curated local presets, backed by the real brush and editable vector engines. */
(function(root){'use strict';
const B=root.MangoBrushV0725,V=root.MangoArtVector,Q=root.MangoImageVectorV0615;
if(!B||!V||!Q)throw Error('Creative library engines unavailable.');
const clone=x=>JSON.parse(JSON.stringify(x));
const extra=[
 ['technical','Technical pen','Ink',3,{minWidth:.85,pressureWidth:false,spacing:.07}],
 ['fine-liner','Fine liner','Ink',6,{minWidth:.55,spacing:.08}],
 ['flex-nib','Flexible nib','Ink',16,{minWidth:.05,curve:[0,.1,.32,.67,1],spacing:.06}],
 ['comic-ink','Comic ink','Ink',24,{minWidth:.07,curve:[0,.18,.43,.78,1],spacing:.08}],
 ['dry-ink','Dry-style nib','Ink',20,{tip:'chisel',aspect:.35,angle:-28,flow:.7,spacing:.32}],
 ['broad-nib','Broad nib','Calligraphy',36,{tip:'chisel',aspect:.22,angle:-45,spacing:.06,minWidth:.7}],
 ['italic','Italic nib','Calligraphy',28,{tip:'square',aspect:.24,angle:-32,spacing:.06,minWidth:.65}],
 ['flat-letter','Flat lettering','Calligraphy',44,{tip:'square',aspect:.28,angle:0,spacing:.08,pressureWidth:false}],
 ['round-letter','Round lettering','Calligraphy',26,{minWidth:.42,spacing:.06,curve:[0,.3,.55,.82,1]}],
 ['soft-pencil','Soft pencil-style','Sketch',9,{hardness:.65,flow:.33,spacing:.17,pressureFlow:true,minWidth:.2}],
 ['hard-pencil','Hard pencil-style','Sketch',4,{hardness:.86,flow:.56,spacing:.12,pressureFlow:true,minWidth:.35}],
 ['loose-sketch','Loose sketch','Sketch',18,{hardness:.45,flow:.2,spacing:.27,pressureFlow:true,minWidth:.16}],
 ['soft-shade','Soft shading','Paint',64,{hardness:.06,flow:.11,spacing:.1,pressureFlow:true,minWidth:.4}],
 ['glaze','Glaze','Paint',50,{hardness:.28,flow:.12,spacing:.07,pressureFlow:true,minWidth:.55}],
 ['round-paint','Round paint','Paint',32,{hardness:.78,flow:.68,spacing:.08,minWidth:.28}],
 ['flat-paint','Flat paint','Paint',42,{tip:'square',aspect:.42,angle:20,hardness:.9,flow:.8,spacing:.09}],
 ['soft-wash','Soft wash-style','Paint',70,{hardness:.02,flow:.08,spacing:.12,pressureFlow:true,minWidth:.5}],
 ['dot-stamp','Dot stamp','Specialty',26,{hardness:1,spacing:.95,pressureWidth:false}],
 ['square-stamp','Square stamp','Specialty',24,{tip:'square',spacing:.95,pressureWidth:false}],
 ['ribbon','Ribbon','Specialty',38,{tip:'chisel',aspect:.2,angle:45,spacing:.22,minWidth:.5}],
 ['soft-stamp','Soft stamp','Specialty',38,{hardness:.3,spacing:.85,flow:.5,pressureWidth:false}],
 ['block','Block marker','Specialty',48,{tip:'square',aspect:.7,hardness:1,flow:.8,spacing:.1,pressureWidth:false}],
["micro-ink","Micro technical","Ink",1,{"minWidth":1,"pressureWidth":false,"spacing":0.05}],
["architect-ink","Architect pen","Ink",2,{"minWidth":1,"pressureWidth":false,"spacing":0.06}],
["draft-ink","Drafting pen","Ink",5,{"minWidth":0.9,"spacing":0.05}],
["contour-ink","Contour ink","Ink",12,{"minWidth":0.25,"spacing":0.05,"curve":[0,0.2,0.48,0.8,1]}],
["expressive-ink","Expressive ink","Ink",38,{"minWidth":0.05,"spacing":0.09,"curve":[0,0.05,0.25,0.7,1]}],
["dense-ink","Dense round ink","Ink",52,{"minWidth":0.45,"spacing":0.05}],
["hairline-pencil","Hairline pencil-style","Sketch",2,{"hardness":0.72,"flow":0.4,"spacing":0.12,"pressureFlow":true}],
["graphite-light","Light graphite-style","Sketch",7,{"hardness":0.42,"flow":0.18,"spacing":0.22,"pressureFlow":true}],
["graphite-medium","Medium graphite-style","Sketch",11,{"hardness":0.6,"flow":0.42,"spacing":0.19,"pressureFlow":true}],
["graphite-dark","Dark graphite-style","Sketch",15,{"hardness":0.82,"flow":0.65,"spacing":0.14,"pressureFlow":true}],
["contour-sketch","Contour sketch","Sketch",22,{"hardness":0.58,"flow":0.42,"spacing":0.24,"minWidth":0.08}],
["charcoal-soft","Soft charcoal-style","Sketch",42,{"tip":"chisel","aspect":0.55,"angle":28,"hardness":0.22,"flow":0.24,"spacing":0.33,"pressureFlow":true}],
["charcoal-edge","Charcoal edge-style","Sketch",26,{"tip":"chisel","aspect":0.21,"angle":-50,"hardness":0.64,"flow":0.44,"spacing":0.27}],
["wide-calligraphy","Wide calligraphy","Calligraphy",72,{"tip":"chisel","aspect":0.2,"angle":-35,"spacing":0.05,"minWidth":0.7}],
["upright-nib","Upright nib","Calligraphy",34,{"tip":"square","aspect":0.2,"angle":90,"spacing":0.07,"pressureWidth":false}],
["slanted-nib","Slanted nib","Calligraphy",22,{"tip":"square","aspect":0.3,"angle":35,"spacing":0.06,"minWidth":0.5}],
["ruling-pen","Ruling pen","Calligraphy",18,{"tip":"square","aspect":0.15,"angle":0,"spacing":0.05,"pressureWidth":false}],
["ribbon-wide","Wide ribbon","Calligraphy",64,{"tip":"chisel","aspect":0.16,"angle":55,"spacing":0.13,"minWidth":0.8}],
["soft-round-small","Soft round small","Paint",16,{"hardness":0.18,"flow":0.38,"spacing":0.08}],
["soft-round-large","Soft round large","Paint",96,{"hardness":0.15,"flow":0.28,"spacing":0.08}],
["hard-round-large","Hard round large","Paint",112,{"hardness":1,"flow":0.9,"spacing":0.06,"minWidth":0.4}],
["flat-opaque","Opaque flat","Paint",60,{"tip":"square","aspect":0.48,"angle":0,"hardness":1,"flow":1,"spacing":0.06}],
["filbert-style","Filbert-style","Paint",46,{"tip":"chisel","aspect":0.65,"angle":-18,"hardness":0.74,"flow":0.72,"spacing":0.12}],
["dry-flat-style","Dry flat-style","Paint",62,{"tip":"square","aspect":0.33,"angle":24,"hardness":0.7,"flow":0.36,"spacing":0.45}],
["scumble-style","Scumble-style","Paint",55,{"tip":"chisel","aspect":0.77,"angle":32,"hardness":0.38,"flow":0.28,"spacing":0.41,"pressureFlow":true}],
["airbrush-detail","Detail airbrush","Airbrush",12,{"hardness":0.02,"flow":0.13,"spacing":0.08,"pressureFlow":true}],
["airbrush-soft","Soft mist","Airbrush",80,{"hardness":0,"flow":0.06,"spacing":0.05,"pressureFlow":true}],
["airbrush-wide","Wide mist","Airbrush",160,{"hardness":0.04,"flow":0.09,"spacing":0.08,"pressureFlow":true}],
["airbrush-build","Build-up airbrush","Airbrush",52,{"hardness":0.25,"flow":0.32,"spacing":0.1}],
["retouch-light","Light retouch brush","Airbrush",36,{"hardness":0.08,"flow":0.07,"spacing":0.06,"pressureFlow":false}],
["round-dots-small","Small dot trail","Stamps",12,{"hardness":1,"spacing":1,"pressureWidth":false}],
["round-dots-large","Large dot trail","Stamps",64,{"hardness":1,"spacing":0.99,"pressureWidth":false}],
["diamond-stamp","Diamond stamp","Stamps",30,{"tip":"square","angle":45,"spacing":1,"pressureWidth":false}],
["dash-stamp","Dash stamp","Stamps",40,{"tip":"square","aspect":0.15,"angle":0,"spacing":1,"pressureWidth":false}],
["oval-stamp","Oval stamp","Stamps",45,{"tip":"chisel","aspect":0.35,"angle":35,"spacing":1,"pressureWidth":false}],
["soft-dot-trail","Soft dot trail","Stamps",52,{"hardness":0.05,"flow":0.44,"spacing":0.9,"pressureWidth":false}]
];
const meta={precision:['Ink',12],soft:['Paint',56],ink:['Ink',18],calligraphy:['Calligraphy',32],marker:['Specialty',35],chalk:['Paint',32]};
const brushes=Object.freeze([...B.presets.map(x=>({id:x.id,name:x.name,category:meta[x.id][0],size:meta[x.id][1],profile:B.check(x.profile)})),...extra.map(([id,name,category,size,patch])=>({id,name,category,size,profile:B.check({...B.defaults(),...patch})})),...[["grain-pencil","Graphite grain","Textured",12,{"hardness":0.8,"flow":0.55,"spacing":0.14,"pressureFlow":true,"recipe":{"texture":"grain","strength":0.88}}],["grain-ink","Grainy ink","Textured",20,{"hardness":0.9,"flow":0.85,"spacing":0.12,"recipe":{"texture":"grain","strength":0.73}}],["chalk-block","Chalk block","Textured",58,{"tip":"square","aspect":0.48,"hardness":0.76,"flow":0.5,"spacing":0.23,"recipe":{"texture":"chalk","strength":0.94,"angleJitter":9}}],["chalk-edge","Chalk edge","Textured",26,{"tip":"chisel","aspect":0.3,"angle":38,"flow":0.55,"spacing":0.18,"recipe":{"texture":"chalk","strength":0.85,"sizeJitter":0.23}}],["bristle-oil","Bristle paint","Textured",54,{"tip":"chisel","aspect":0.62,"angle":-32,"flow":0.76,"spacing":0.11,"recipe":{"texture":"bristle","strength":0.95}}],["bristle-dry","Dry bristle","Textured",64,{"tip":"square","aspect":0.4,"flow":0.35,"spacing":0.3,"recipe":{"texture":"bristle","strength":1,"angleJitter":12,"flowJitter":0.4}}],["speckle-dust","Dust scatter","Scatter",38,{"hardness":0.7,"flow":0.45,"spacing":0.45,"recipe":{"texture":"speckle","strength":1,"scatter":0.7,"sizeJitter":0.6,"angleJitter":180}}],["speckle-spray","Speckled spray","Scatter",80,{"hardness":0.3,"flow":0.22,"spacing":0.24,"recipe":{"texture":"speckle","strength":1,"scatter":0.5,"angleJitter":180,"flowJitter":0.5}}],["ink-spatter","Ink spatter","Scatter",32,{"hardness":0.95,"flow":0.85,"spacing":0.55,"recipe":{"texture":"speckle","strength":0.85,"scatter":1.3,"sizeJitter":0.8,"angleJitter":180}}],["confetti-tip","Confetti","Scatter",24,{"tip":"square","aspect":0.5,"hardness":1,"spacing":0.85,"recipe":{"texture":"smooth","strength":0,"scatter":1.25,"sizeJitter":0.6,"angleJitter":180}}],["foliage-tip","Foliage scatter","Scatter",48,{"tip":"chisel","aspect":0.3,"hardness":0.95,"flow":0.7,"spacing":0.5,"recipe":{"texture":"grain","strength":0.52,"scatter":0.95,"sizeJitter":0.6,"angleJitter":180}}],["soft-particles","Soft particles","Scatter",58,{"hardness":0.08,"flow":0.28,"spacing":0.6,"recipe":{"texture":"smooth","strength":0,"scatter":0.85,"sizeJitter":0.7,"flowJitter":0.5}}]].map(([id,name,category,size,patch])=>({id,name,category,size,profile:B.check({...B.defaults(),...patch,recipe:{...B.recipeDefaults(),...patch.recipe}})}))].map(x=>Object.freeze(x)));
const nativeCats={rectangle:'Basic','rounded-rectangle':'Basic',ellipse:'Basic',triangle:'Basic',diamond:'Basic',pentagon:'Polygons',hexagon:'Polygons',star:'Decorative',line:'Lines & arrows',arrow:'Lines & arrows','speech-bubble':'Callouts'};
const radial=(n,r=.45,inner=null,offset=-Math.PI/2)=>Array.from({length:inner?n*2:n},(_,i)=>{const a=offset+i*Math.PI*2/(inner?n*2:n),rr=inner&&i%2?inner:r;return [.5+rr*Math.cos(a),.5+rr*Math.sin(a)];});
const polygon=a=>a.flatMap(([x,y])=>V.node({x,y}));
const custom=[
 ['octagon','Octagon','Polygons',()=>polygon(radial(8,.46,null,Math.PI/8))],
 ['heptagon','Heptagon','Polygons',()=>polygon(radial(7))],
 ['decagon','Decagon','Polygons',()=>polygon(radial(10))],
 ['burst-12','12-point burst','Decorative',()=>polygon(radial(12,.47,.30))],
 ['burst-16','16-point seal','Decorative',()=>polygon(radial(16,.47,.38))],
 ['star-8','8-point star','Decorative',()=>polygon(radial(8,.47,.21))],
 ['sparkle','Four-point sparkle','Decorative',()=>polygon(radial(4,.48,.13))],
 ['cross','Cross','Basic',()=>polygon([[.36,.05],[.64,.05],[.64,.36],[.95,.36],[.95,.64],[.64,.64],[.64,.95],[.36,.95],[.36,.64],[.05,.64],[.05,.36],[.36,.36]])],
 ['chevron','Chevron','Lines & arrows',()=>polygon([[.1,.1],[.5,.45],[.9,.1],[.9,.45],[.5,.85],[.1,.45]])],
 ['block-arrow','Block arrow','Lines & arrows',()=>polygon([[.05,.32],[.58,.32],[.58,.09],[.95,.5],[.58,.91],[.58,.68],[.05,.68]])],
 ['double-arrow','Double arrow','Lines & arrows',()=>polygon([[.04,.5],[.32,.16],[.32,.34],[.68,.34],[.68,.16],[.96,.5],[.68,.84],[.68,.66],[.32,.66],[.32,.84]])],
 ['shield','Shield','Callouts',()=>polygon([[.1,.1],[.9,.1],[.85,.57],[.7,.78],[.5,.95],[.3,.78],[.15,.57]])],
 ['tag','Label tag','Callouts',()=>polygon([[.04,.22],[.72,.22],[.96,.5],[.72,.78],[.04,.78]])],
 ['trapezoid','Trapezoid','Basic',()=>polygon([[.25,.12],[.75,.12],[.95,.88],[.05,.88]])],
 ['parallelogram','Parallelogram','Basic',()=>polygon([[.3,.13],[.95,.13],[.7,.87],[.05,.87]])],
 ['heart','Heart','Decorative',()=>[...V.node({x:.5,y:.28},{x:.4,y:.02},{x:.6,y:.02}),...V.node({x:.94,y:.36},{x:.94,y:.04},{x:.94,y:.62}),...V.node({x:.5,y:.94},{x:.7,y:.76},{x:.3,y:.76}),...V.node({x:.06,y:.36},{x:.06,y:.62},{x:.06,y:.04})]]
];
const shapes=Object.freeze([...Q.kinds.map(id=>({id,name:Q.labels[id],category:nativeCats[id],native:true})),...custom.map(([id,name,category])=>({id,name,category,native:false}))].map(Object.freeze));
const getShape=id=>shapes.find(x=>x.id===id);
function shape(id,rect,style){const s=getShape(id);if(!s||![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite)||rect.width<=0||rect.height<=0)throw Error('Invalid library shape.');const {x,y,width:w,height:h}=rect;if(s.native)return Q.make(id,{x,y},{x:x+w,y:y+h},style);const points=custom.find(a=>a[0]===id)[3]().map(p=>({...p,x:x+p.x*w,y:y+p.y*h}));return {...V.make('preview',points,true,style),name:s.name};}
function catalog(mode,customs=[]){if(mode==='shapes')return shapes.slice();if(mode!=='brushes')throw Error('Unknown library');return [...brushes,...customs.slice(0,B.MAX_CUSTOM).map(x=>({id:'custom:'+x.name,name:x.name,category:'My brushes',size:0,profile:B.check(x.profile)}))];}
function preferences(raw){const ids=a=>Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'&&x.length<=90))].slice(0,80):[];return {favorites:ids(raw?.favorites),recent:ids(raw?.recent).slice(0,16)};}
function filter(items,{query='',category='all',view='all',prefs={}}={}){const p=preferences(prefs),q=query.trim().toLowerCase();let out=items.filter(x=>(category==='all'||x.category===category)&&(!q||(x.name+' '+x.category).toLowerCase().includes(q))&&(view!=='favorites'||p.favorites.includes(x.id))&&(view!=='recent'||p.recent.includes(x.id)));if(view==='recent')out.sort((a,b)=>p.recent.indexOf(a.id)-p.recent.indexOf(b.id));return out;}
root.MangoArtLibrary=Object.freeze({brushes,shapes,catalog,shape,preferences,filter,clone});
})(globalThis);