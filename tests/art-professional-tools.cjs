const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const scope={};vm.runInNewContext(read('art-tool-organizer-core.js'),scope);const C=scope.MangoArtToolOrganizerCore;
assert.equal(C.choices('shape').length,11);assert.equal(C.choices('brush').length,2);assert.equal(C.preferred('shape','star').target,'star');assert.equal(C.preferred('shape','missing').target,'rectangle');assert.equal(C.preferred('move','select'),null);
for(const width of [320,760,1366,1920])for(const height of [480,768,1080])for(const left of [0,width-24])for(const top of [0,height-24]){const v=C.flyoutPosition({left,right:left+24,top},{width:254,height:390},{width,height});assert.ok(v.left>=6&&v.left+v.width<=width-6);assert.ok(v.top>=6&&v.top<=height-6);assert.ok(v.maxHeight<=height-12);}
const org=read('art-tool-organizer-ui.js'),shell=read('art-clean-workspace.js');new vm.Script(org);new vm.Script(shell);assert.ok(org.includes("menuitemradio"));assert.ok(org.includes("remembered.set(id,x.target)"));assert.ok(shell.includes("rail.append(section)"));assert.ok(shell.includes("aria-labelledby"));assert.ok(read('editor.html').includes('data-art-clean-target="@rail"'));
console.log('PASS: 48 bounded flyout placements, remembered variants, rail and inspector accessibility contracts');
