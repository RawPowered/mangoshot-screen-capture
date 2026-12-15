const assert=require('node:assert/strict'),{hsv,rgb}=require('../art-clean-workspace.js');
for(const c of ['#000000','#ffffff','#ff0000','#00ff00','#0000ff','#f5b230','#3979bc','#123456','#9e9e9e'])assert.equal(rgb(...hsv(c)),c);
assert.equal(rgb(360,1,1),'#ff0000');assert.equal(rgb(-120,1,1),'#0000ff');assert.throws(()=>hsv('bad'));console.log('HSV conversion and color roundtrip passed');