const assert=require('node:assert/strict'),C=require('../art-stack-engine.js'),F=require('../compositor-core-v0714.js');
const fill={kind:'linear',colors:['#123456','#abcdef','#ffffff'],midpoint:.5,angle:30};
assert.deepEqual(C.checkFill(fill),fill);assert.throws(()=>C.checkFill({...fill,midpoint:0}));assert.throws(()=>C.checkFill({...fill,colors:['red','#ffffff','#000000']}));
const base=C.fillLayer('base',100,80,fill),clip={...C.fillLayer('clip',100,80,fill),clipBase:'base'},other={id:'other',type:'redact'};
assert(C.validBase([{layer:base},{layer:clip}],'clip','base'));assert(!C.validBase([{layer:clip},{layer:base}],'clip','base'));assert(!C.validBase([{group:{id:'g'},children:[{layer:base}]},{layer:clip}],'clip','base'));assert(!C.validBase([{layer:other},{layer:clip}],'clip','other'));
const adj=C.adjustmentLayer('a',{kind:'exposure',value:0},F);assert.throws(()=>C.requireProject([adj],100,100,'legacy',F));C.requireProject([adj],100,100,'layers',F);assert.throws(()=>C.requireProject([clip],8192,8192,'layers',F));assert.throws(()=>C.checkLayer({...clip,clipBase:'clip'},F));assert.throws(()=>C.checkLayer({...other,clipBase:'base'},F));
console.log('Professional layer recipe, scope, ordering, protected-layer and budget checks passed');
