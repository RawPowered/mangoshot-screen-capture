const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});try{
let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});await p.goto('chrome-extension://'+new URL(bg.url()).host+'/editor.html?animation=1&artnew=1&w=400&h=300&bg=transparent');await p.waitForFunction(()=>MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
const field=async(id,v)=>{await p.locator(id).fill(String(v));await p.locator(id).press('Tab');};
await field('#anim-duration',20);await p.waitForFunction(()=>MangoArtAnimationUI.state().total===20);
await p.locator('#anim-transform-options').click();await p.locator('#anim-transform-key').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys.length===1);
const seek=async f=>{await p.locator('#anim-seek').evaluate((n,v)=>{n.value=v;n.dispatchEvent(new Event('change',{bubbles:true}));},String(f));await p.waitForFunction(v=>MangoArtAnimationUI.state().frame===v&&!MangoArtAnimationUI.state().busy,f);};
await seek(11);await p.waitForFunction(()=>document.getElementById('anim-transform-info').textContent.includes('Sampled'));await field('#anim-tx',100);await p.locator('#anim-transform-key').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[0].keys.length===2);
await p.locator('#anim-static-add').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks.length===2&&!MangoArtAnimationUI.state().busy);
await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=400;c.height=300;c.getContext('2d').fillRect(20,20,30,30);await MangoPixelImageV0741.commit(c,0,0,'Bucket Fill',MangoPixelImageV0741.state().stamp);});
await seek(1);
await p.locator('#anim-rig-details summary').click();await p.locator('#anim-rig-parent').selectOption('track-1');await p.locator('#anim-rig-apply').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().tracks[1].parentId==='track-1');
await seek(11);await p.locator('#anim-transform-preview').click();await p.locator('#anim-playback-canvas').waitFor({state:'visible'});await p.waitForFunction(()=>{const g=document.getElementById('anim-playback-canvas').getContext('2d');return g.getImageData(130,30,1,1).data[3]>0&&g.getImageData(30,30,1,1).data[3]===0;});
await p.locator('.anim-rig-bone').waitFor({state:'attached'});assert.equal(await p.evaluate(()=>MangoImageActions.state().layerCount),1);
console.log('Rig parenting, inherited motion pixels and joint visualization passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
