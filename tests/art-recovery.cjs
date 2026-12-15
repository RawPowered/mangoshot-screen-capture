const assert=require('node:assert/strict'),R=require('../art-recovery-store.js');
const row=(id,projectId,kind,created,bytes=10)=>({id,projectId,kind,created,bytes});
const a=row('a','p','auto',1),b=row('b','p','auto',2),c=row('c','q','named',3),d=row('d','p','auto',4),e=row('e','p','auto',5);
assert.deepEqual(R.plan([a,b,c,d],e,{bytes:100,count:10,auto:3}).remove,['a']);
assert.deepEqual(R.plan([a,b,c],d,{bytes:25,count:4,auto:3}).remove,['a','b']);
assert.throws(()=>R.plan([c],d,{bytes:15,count:4}),/protected/);
assert.throws(()=>R.plan([a],a),/exists/);assert.throws(()=>R.plan([],row('bad','p','auto',1,999),{bytes:20}),/oversized/);
assert.deepEqual(R.plan([c],d,{bytes:20,count:2}),{remove:[],count:2,bytes:20});
console.log('Recovery retention, protected snapshots, duplicate rejection and byte limits passed');
