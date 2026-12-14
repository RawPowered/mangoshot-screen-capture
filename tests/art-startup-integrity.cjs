const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.resolve(__dirname,'..'),{required,missing}=require('../art-loader.js'),html=fs.readFileSync(path.join(dir,'editor.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
const sheets=[...html.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)].map(m=>m[1]);
for(const f of [...scripts,...sheets]){assert(fs.existsSync(path.join(dir,f)),f+' missing');if(f.endsWith('.js'))new vm.Script(fs.readFileSync(path.join(dir,f),'utf8'),{filename:f});}
for(const [id,f] of Object.entries(required)){assert(scripts.includes(f),f+' not loaded by editor');const src=fs.readFileSync(path.join(dir,f),'utf8');assert(src.includes('.'+id+'='),id+' not exported by '+f);}
const scope=Object.fromEntries(Object.keys(required).map(id=>[id,{}]));assert.deepEqual(missing(scope),[]);delete scope.MangoArtStack;delete scope.MangoArtStackUI;assert.deepEqual(missing(scope),[{id:'MangoArtStack',file:'art-stack-engine.js'},{id:'MangoArtStackUI',file:'art-stack-ui.js'}]);
const sandbox={};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(dir,'art-stack-engine.js'),'utf8'),sandbox);assert.equal(typeof sandbox.MangoArtStack.checkFill,'function');
console.log('Startup dependency audit, script syntax, missing stack diagnosis and real stack export passed');