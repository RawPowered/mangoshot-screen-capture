const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{const dir=path.resolve(process.env.MANGO_EXTENSION_ROOT||path.resolve(__dirname,'..'));const ctx=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--no-sandbox']});try{
let [bg]=ctx.serviceWorkers();if(!bg)bg=await ctx.waitForEvent('serviceworker',{timeout:20000});const p=await ctx.newPage();await p.setViewportSize({width:1600,height:900});const url='chrome-extension://'+new URL(bg.url()).host+'/editor.html?animation=1&artnew=1&w=400&h=300&bg=transparent';
await p.goto(url);await p.waitForFunction(()=>MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=400;c.height=300;c.getContext('2d').fillRect(50,50,100,100);await MangoPixelImageV0741.commit(c,0,0,'Bucket Fill',MangoPixelImageV0741.state().stamp);});
await p.locator('#anim-recovery-open').click();await p.locator('#anim-recovery-point').fill('Ink complete');await p.locator('#anim-recovery-named').click();await p.waitForFunction(async()=>!(MangoArtAnimationUI.state().recovery.busy)&&(await MangoArtRecovery.list()).some(r=>r.point==='Ink complete'));
const named=await p.evaluate(async()=>(await MangoArtRecovery.list()).find(r=>r.point==='Ink complete'));
assert.equal(named.kind,'named');assert.equal(named.digest.length,64);
await p.locator('#anim-recovery-close').click();await p.locator('#anim-blank').click();await p.waitForFunction(()=>MangoArtAnimationUI.state().cels.length===2&&!MangoArtAnimationUI.state().busy);
await p.waitForFunction(async()=> (await MangoArtRecovery.list()).some(r=>r.kind==='auto'),{},{timeout:25000});
await p.locator('#anim-recovery-open').click();await p.locator('#anim-recovery-now').click();await p.waitForFunction(()=>!MangoArtAnimationUI.state().recovery.busy);
await p.locator('#anim-recovery-close').click();p.on('dialog',d=>d.accept());await p.reload();await p.waitForFunction(()=>MangoArtAnimationUI?.state()?.tracks.length&&document.getElementById('art-startup').hidden);
await p.locator('#anim-recovery-open').click();const row=p.locator('.anim-recovery-row').filter({hasText:'Ink complete'});await row.getByRole('button',{name:'Restore',exact:true}).click();await p.waitForFunction(()=>!MangoArtAnimationUI.state().busy&&document.getElementById('anim-recovery-dialog').open===false&&MangoImageActions.state().layerCount===1);
assert.equal(await p.evaluate(()=>MangoArtAnimationUI.state().cels.length),1);assert.equal(await p.evaluate(async id=>(await MangoArtRecovery.read(id)).snapshot.tracks[0].cels.length,named.id),1);
// Corrupt one stored payload through IDB; verify it is rejected without deleting evidence.
await p.evaluate(async id=>{const db=await new Promise((res,rej)=>{const r=indexedDB.open('MangoShotArtRecovery',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});await new Promise((res,rej)=>{const tx=db.transaction('revisions','readwrite'),s=tx.objectStore('revisions'),q=s.get(id);q.onsuccess=()=>{const r=q.result;r.payload=r.payload.replace('Untitled','Xntitled');s.put(r);};tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});db.close();},named.id);
assert.equal(await p.evaluate(async id=>{try{await MangoArtRecovery.read(id);return false;}catch(e){return /integrity/.test(e.message);}},named.id),true);
console.log('Named recovery, timed autosave, reload restore, editable artwork and tamper detection passed');
}finally{await ctx.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
