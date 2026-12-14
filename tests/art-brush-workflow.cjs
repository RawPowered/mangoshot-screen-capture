const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const B=require('../brush-core-v0725.js'),{tuned}=require('../art-brush-workflow.js');let count=0;
for(const source of [null,...B.presets.map(p=>p.profile)])for(const k of ['hardness','flow'])for(let n=k==='flow'?5:0;n<=100;n++){const old=JSON.stringify(source),p=tuned(B,source,k,n);assert.equal(p[k],n/100);assert.deepEqual({...p,[k]:(source||B.defaults())[k]},source||B.defaults());assert.equal(JSON.stringify(source),old);count++;}
for(const v of [-1,101,NaN,Infinity,1.5])assert.throws(()=>tuned(B,null,'hardness',v));assert.throws(()=>tuned(B,null,'flow',0));assert.throws(()=>tuned(B,null,'tip',10));
for(const n of ['art-brush-workflow.js','art-library-ui.js'])new vm.Script(read(n));console.log('PASS: '+count+' brush tuning cases, original presets unchanged, invalid value rejection');
