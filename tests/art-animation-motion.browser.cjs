const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});try{
let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});await p.goto('chrome-extension://'+new URL(bg.url()).host+'/editor.html?animation=1&artnew=1&w=400&h=300&bg=transparent');await p.waitForFunction(()=>MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=400;c.height=300;c.getContext('2d').fillRect(20,20,30,30);await MangoPixelImageV0741.commit(c,0,0,'Bucket Fill',MangoPixelImageV0741.state().stamp);});
await p.locator('#anim-hold').fill('20');await p.locator('#anim-hold').press('Tab');await p.waitForFunction(()=>MangoArtAnimationUI.state().total===20);
await p.locator('#anim-transform-options').click();await p.locator('#anim-curve-details summary').click();await p.locator('#anim-curve-preset').selectOption('in');await p.locator('#anim-transform-key').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys[0]?.ease==='cubic');
await p.locator('#anim-curve-details summary').click();await p.locator('#anim-motion-copy').click();await p.locator('#anim-seek').evaluate(n=>{n.value='11';n.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForFunction(()=>MangoArtAnimationUI.state().frame===11);
await p.locator('#anim-motion-paste').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys.length===2);
await p.locator('#anim-transform-preview').click();await p.locator('#anim-motion-overlay').waitFor({state:'visible'});
const h=p.locator('[data-motion-handle="move"]');const b=await h.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2+30,b.y+b.height/2+10,{steps:4});await p.mouse.up();
await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys[1].pose.x>0);
await p.locator('#anim-motion-destination').fill('15');await p.locator('#anim-motion-move').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys[1].frame===15);
assert.equal(await p.evaluate(()=>MangoImageActions.state().layerCount),1);await p.locator('#anim-transform-preview').click();await p.locator('#anim-motion-overlay').waitFor({state:'hidden'});
console.log('MangoMotion easing preset, pose clipboard, interactive translation and key move passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
