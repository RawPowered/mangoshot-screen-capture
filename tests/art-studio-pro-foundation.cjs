const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const sandbox={};vm.createContext(sandbox);vm.runInContext(read('art-system-fonts.js'),sandbox);const F=sandbox.MangoSystemFonts;
for(const name of ['ArialMT','Arial-BoldMT','Segoe UI','A'.repeat(57)]){const id=F.idFor(name);assert.ok(id.length<=80);assert.equal(F.nameFor(id),name);assert.equal(F.font(id).min,400);}
assert.throws(()=>F.idFor('x'.repeat(58)));assert.equal(F.nameFor('sys_!'),null);assert.equal(F.loaded(F.idFor('ArialMT')),false);
const editor=read('editor.js');assert.ok(editor.includes('flatten(true,false);selectionCore.apply'));assert.ok(editor.includes('dimensions(s.width,s.height);return flatten(true,false)'));assert.ok(editor.includes('MangoArtBoot.start(begin)'));
for(const n of ['art-loader.js','art-system-fonts.js','creative-core-v079.js','editor.js'])new vm.Script(read(n),{filename:n});
console.log('Art Studio foundation: font ID roundtrip, crop source-space routing and syntax passed');
