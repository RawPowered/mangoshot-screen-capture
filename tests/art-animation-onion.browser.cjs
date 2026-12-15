const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});try{
 let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});await p.goto('chrome-extension://'+new URL(bg.url()).host+'/editor.html?animation=1&artnew=1&w=400&h=300&bg=transparent');await p.waitForFunction(()=>MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
 const field=async(id,v)=>{await p.locator(id).fill(String(v));await p.locator(id).press('Tab');};
 await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d');g.fillStyle='#ffffff';g.fillRect(50,50,100,100);await MangoPixelImageV0741.commit(c,0,0,'Bucket Fill',MangoPixelImageV0741.state().stamp);});
 await field('#anim-duration',20);await p.waitForFunction(()=>MangoArtAnimationUI.state().total===20);
 await p.locator('#anim-onion-options').click();await p.locator('#anim-onion-pin').click();
 await p.locator('#anim-seek').evaluate(n=>{n.value='5';n.dispatchEvent(new Event('change',{bubbles:true}));});await p.waitForFunction(()=>MangoArtAnimationUI.state().frame===5&&!MangoArtAnimationUI.state().busy);
 assert.equal(await p.evaluate(()=>MangoArtAnimationUI.state().currentId),null);
 await p.locator('#anim-onion-canvas').waitFor({state:'visible'});
 await p.locator('#anim-onion-mode').selectOption('outline');await p.waitForFunction(()=>MangoArtAnimationUI.state().onionPrefs.mode==='outline'&&MangoArtAnimationUI.state().ghostCount===1&&!document.getElementById('anim-onion-canvas').hidden);
 await p.waitForFunction(()=>{const c=document.getElementById('anim-onion-canvas'),g=c.getContext('2d');return g.getImageData(50,50,1,1).data[3]>0&&g.getImageData(100,100,1,1).data[3]===0;});
 await p.locator('#anim-onion-mode').selectOption('light');await p.waitForFunction(()=>{const c=document.getElementById('anim-onion-canvas');return !c.hidden&&c.getContext('2d').getImageData(100,100,1,1).data[3]>0;});
 await p.locator('#anim-onion-clear').click();assert.deepEqual(await p.evaluate(()=>MangoArtAnimationUI.state().onionPins),[]);
 await p.locator('#anim-onion').uncheck();await p.locator('#anim-onion-canvas').waitFor({state:'hidden'});
 console.log('MangoOnion empty-frame reference, pin, outline pixels, light table and toggle passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
