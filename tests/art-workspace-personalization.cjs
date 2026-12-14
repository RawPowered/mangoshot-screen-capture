const assert=require('node:assert/strict'),{validate,defaults,presets}=require('../art-workspace-personalization.js');let count=0;
assert.deepEqual(validate(null),defaults);assert.deepEqual(validate({rail:'bad',share:'0.5',compactLayers:'yes'}),defaults);
for(const rail of ['single','double','unknown',null])for(const share of [-10,.22,.36,.65,10,NaN,Infinity,'0.5'])for(const flag of [true,false,1,null]){const v=validate({rail,share,compactLayers:flag,densePresets:flag,colorOpen:flag,navigatorOpen:flag,brushExpanded:flag});assert.ok(['single','double'].includes(v.rail));assert.ok(v.share>=.22&&v.share<=.65);assert.ok(typeof v.compactLayers==='boolean');assert.deepEqual(validate(v),v);count++;}
for(const p of Object.values(presets)){assert.deepEqual(validate(p.art),p.art);assert.ok(p.layout.side>=260&&p.layout.side<=520);}
assert.equal(validate({__proto__:{rail:'single'},share:.9}).share,.65);console.log('PASS: '+count+' workspace normalization cases and four preset contracts');
