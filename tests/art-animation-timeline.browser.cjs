const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});try{
let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});await p.goto('chrome-extension://'+new URL(bg.url()).host+'/editor.html?animation=1&artnew=1&w=400&h=300&bg=transparent');await p.waitForFunction(()=>window.MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
const field=async(id,v)=>{await p.locator(id).fill(String(v));await p.locator(id).press('Tab');};
await field('#anim-duration',24);await p.waitForFunction(()=>MangoArtAnimationUI.state().total===24);
await p.locator('#anim-seek').evaluate(n=>{n.value='10';n.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForFunction(()=>MangoArtAnimationUI.state().frame===10&&!MangoArtAnimationUI.state().busy);
assert.equal(await p.evaluate(()=>MangoArtAnimationUI.state().currentId),null);assert.equal(await p.evaluate(()=>document.body.classList.contains('anim-empty-frame')),true);
await p.locator('#anim-blank').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().cels.length===2&&!MangoArtAnimationUI.state().busy);
assert.equal(await p.evaluate(()=>MangoArtAnimationUI.state().frame),10);
await field('#anim-hold',3);await p.waitForFunction(()=>MangoArtAnimationUI.state().cels[1].hold===3);
const b=p.locator('.anim-exposure[data-start="10"]');await b.waitFor();let box=await b.boundingBox();await p.mouse.move(box.x+box.width-3,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width-3+56,box.y+box.height/2,{steps:4});await p.mouse.up();await p.waitForFunction(()=>MangoArtAnimationUI.state().cels[1].hold===5);
await p.waitForFunction(()=>Math.round(document.querySelector('.anim-exposure[data-start="10"]').getBoundingClientRect().width)===140);box=await b.boundingBox();await p.mouse.move(box.x+10,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+10-84,box.y+box.height/2,{steps:4});await p.mouse.up();await p.waitForFunction(()=>MangoArtAnimationUI.state().frame===7);
await p.locator('.anim-exposure[data-start="7"]').waitFor({state:'visible'});assert.equal(await p.locator('.anim-exposure[data-start="7"]').count(),1);
await p.locator('#anim-view-xsheet').click();await p.locator('#anim-xsheet tbody tr[data-frame="4"] td button').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().frame===4&&!MangoArtAnimationUI.state().busy);assert.equal(await p.evaluate(()=>MangoArtAnimationUI.state().currentId),null);
console.log('Sparse timeline: duration, gap navigation, creation, resize, move, X-sheet gap passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
