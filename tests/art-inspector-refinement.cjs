const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const C=require('../art-inspector-refinement.js');let count=0;
for(const width of [850,1024,1366,1920,3840])for(const start of [260,310,520])for(const delta of [-2000,-100,0,100,2000]){const n=C.sideWidth(start,delta,width);assert.ok(n>=260&&n<=520&&n<=width-330);count++;}
for(const height of [300,480,768,1080])for(const start of [.22,.36,.65])for(const delta of [-2000,-50,0,50,2000]){const n=C.layerShare(start,delta,height);assert.ok(n>=.22&&n<=.65);count++;}
assert.equal(C.sideWidth(310,-40,1366),350);assert.equal(C.layerShare(.36,-50,500),.45999999999999996);
new vm.Script(read('editor.js'));new vm.Script(read('art-inspector-refinement.js'));
const html=read('editor.html');assert.ok(html.includes('art-inspector-refinement.js'));for(const id of ['stroke-list','image-add-layer','art-context-fg','art-context-bg','image-context-menu'])assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1);
console.log('PASS: '+count+' bounded panel resize cases, source controls, context command syntax');
