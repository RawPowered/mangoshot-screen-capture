const assert=require('node:assert/strict'),{arithmetic,adjustment,fit}=require('../art-precision-interactions.js');
for(const [s,n] of [['50*2',100],['(50+10)*2',120],['1+2*3',7],['-(-2+3)*4',-4],['.5+1.25',1.75],['2/4',.5],['  12 - 3 - 2 ',7]])assert.equal(arithmetic(s),n);
for(const s of ['','1/0','Math.sqrt(4)','2**3','1;2','1e9','(1+2','2abc','1'+ '0'.repeat(97),'('.repeat(17)+'1'+')'.repeat(17)])assert.throws(()=>arithmetic(s));
assert.equal(fit(12.4,1,240,1),12);assert.throws(()=>fit(241,1,240,1));let count=0;
for(const size of [1,48,120,240])for(const hardness of [0,50,100])for(const dx of [-500,-30,0,30,500])for(const dy of [-500,-20,0,20,500])for(const scale of [.125,.5,1,2,4]){const a=adjustment({size,hardness},dx,dy,scale);assert.ok(a.size>=1&&a.size<=240&&a.hardness>=0&&a.hardness<=100);count++;}
assert.deepEqual(adjustment({size:20,hardness:50},10,-10,.5),{size:40,hardness:60});console.log('PASS: '+count+' bounded brush drag cases, expression precedence and rejection');
