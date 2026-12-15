const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));
const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});
try{let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});
for(const animation of [false,true]){
 await p.goto('chrome-extension://'+new URL(bg.url()).host+'/editor.html?'+(animation?'animation=1&':'')+'artnew=1&w=320&h=200&bg=transparent');
 await p.waitForFunction(()=>window.MangoPixelImageV0741?.state().ready&&window.MangoPixelUIV0741&&document.getElementById('art-startup').hidden&&(!location.search.includes('animation=1')||window.MangoArtAnimationUI?.state()?.tracks.length));
 const ink=await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=320;c.height=200;c.getContext('2d').fillRect(150,0,20,200);return MangoPixelImageV0741.commit(c,0,0,'Bucket Fill',MangoPixelImageV0741.state().stamp);});
 await p.evaluate(()=>{if(!MangoPixelUIV0741.open('fill'))throw Error('Open failed');});
 await p.locator('#ux41-source').selectOption('reference');await p.locator('#ux41-commit-mode').selectOption('direct');
 assert.equal(await p.evaluate(()=>MangoPixelUIV0741.state().referenceId),ink.id);
 assert.equal(await p.evaluate(()=>MangoArtPaletteUI.commit('#ff5500')),true);
 const tap=async(x,y)=>{const b=await p.locator('#ux41-overlay').boundingBox();await p.mouse.click(b.x+b.width*x/320,b.y+b.height*y/200);};
 const pixel=(x,y)=>p.evaluate(([x,y])=>{const c=MangoPixelImageV0741.capture(MangoPixelImageV0741.state().stamp);return Array.from(c.getContext('2d').getImageData(x,y,1,1).data);},[x,y]);
 await tap(40,80);await p.waitForFunction(()=>MangoLayerImageV0712.state().layers.length===2&&!MangoPixelUIV0741.state().busy);assert.deepEqual(await pixel(40,80),[255,85,0,255]);assert.deepEqual(await pixel(160,80),[0,0,0,255]);assert.equal((await pixel(250,80))[3],0);
 assert.equal(await p.evaluate(()=>MangoArtPaletteUI.commit('#0088ff')),true);
 await tap(250,80);await p.waitForFunction(()=>MangoLayerImageV0712.state().layers.length===3&&!MangoPixelUIV0741.state().busy);
 assert.deepEqual(await pixel(250,80),[0,136,255,255]);assert.deepEqual(await pixel(40,80),[255,85,0,255]);
 assert.equal(await p.evaluate(()=>MangoPixelUIV0741.finishClean()),true);await p.waitForFunction(()=>!MangoPixelUIV0741.state().mode);
 if(animation){await p.locator('#anim-duplicate').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().cels.length===2&&!MangoArtAnimationUI.state().busy);assert.deepEqual(await pixel(250,80),[0,136,255,255]);}
}
console.log('MangoPaint pinned reference, palette colors, repeated direct commits, and animation duplicate passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
