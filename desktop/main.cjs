'use strict';
const {app,BrowserWindow,Menu,protocol,session,net,ipcMain,dialog,shell}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),P=require('./policy.cjs');
const smoke=process.argv.includes('--smoke'),R=require('./releases.cjs'),version=require('./package.json').version;
const LAUNCHER=P.ORIGIN+'/launcher.html';let launcher=null,latest=null,downloaded=null,updating=false,installing=false,checking=false;
app.setName('MangoShot Desktop');
if(smoke)app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'mangoshot-smoke-')));
protocol.registerSchemesAsPrivileged([{scheme:'mango',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true,codeCache:true}}]);
const runtime=path.join(__dirname,'runtime'),windows=new Map();
function checkedSender(event){const win=BrowserWindow.fromWebContents(event.sender);if(!win||!windows.has(win.id)||event.senderFrame!==event.sender.mainFrame||!P.editorUrl(event.senderFrame.url))throw Error('Untrusted desktop sender');return win;}
function create(url=P.DEFAULT){if(installing)throw Error('An update is being installed.');const target=P.editorUrl(url);if(!target)throw Error('Invalid editor destination');const win=new BrowserWindow({width:1600,height:980,minWidth:850,minHeight:600,show:true,backgroundColor:'#25282b',title:'MangoShot Desktop',autoHideMenuBar:true,icon:path.join(runtime,'icons','icon-128.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});
 windows.set(win.id,win);win.on('closed',()=>{windows.delete(win.id);updateEvents();});updateEvents();const wc=win.webContents;
 wc.setWindowOpenHandler(({url})=>{const target=P.editorUrl(url);if(target)create(target);return {action:'deny'};});
 wc.on('will-navigate',(event,url)=>{if(!P.editorUrl(url))event.preventDefault();});
 wc.on('will-redirect',(event,url)=>{if(!P.editorUrl(url))event.preventDefault();});
 wc.on('will-attach-webview',event=>event.preventDefault());
 // No native menu accelerators, browser tab commands or automatic page zoom.
 wc.on('before-input-event',()=>wc.setIgnoreMenuShortcuts(true));
 wc.setVisualZoomLevelLimits(1,1).catch(()=>{});wc.setZoomFactor(1);
 win.loadURL(target);return win;}
function launcherSender(e){if(!launcher||launcher.isDestroyed()||e.sender!==launcher.webContents||e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==LAUNCHER)throw Error('Untrusted launcher sender.');}
function createLauncher(){if(launcher&&!launcher.isDestroyed()){launcher.focus();return launcher;}launcher=new BrowserWindow({width:1100,height:760,minWidth:880,minHeight:640,show:true,backgroundColor:'#14171d',title:'MangoShot · Creative desktop',autoHideMenuBar:true,icon:path.join(runtime,'icons','icon-128.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});
 const wc=launcher.webContents;wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-navigate',(e,url)=>{if(url!==LAUNCHER)e.preventDefault();});wc.on('will-redirect',(e,url)=>{if(url!==LAUNCHER)e.preventDefault();});wc.on('will-attach-webview',e=>e.preventDefault());launcher.on('closed',()=>launcher=null);launcher.loadURL(LAUNCHER);return launcher;}
function releaseView(){return {current:version,release:latest?{version:latest.version,name:latest.name,notes:latest.notes,size:latest.size}:null,downloaded:!!downloaded,editorCount:windows.size,updating};}
function updateEvents(){if(launcher&&!launcher.isDestroyed())launcher.webContents.send('mango:release-state',releaseView());}
function registerLauncher(){
 ipcMain.handle('mango:launch-workspace',(e,mode)=>{launcherSender(e);if(!['art','animation','clipboard'].includes(mode))throw Error('Unknown workspace.');create(mode==='art'?P.DEFAULT:mode==='animation'?P.BASE+'?animation=1&artnew=1&w=1920&h=1080&bg=transparent':P.BASE+'?clipboard=1');return true;});
 ipcMain.handle('mango:release-info',e=>{launcherSender(e);return releaseView();});
 ipcMain.handle('mango:release-check',async e=>{launcherSender(e);if(checking||updating||installing)throw Error('An update operation is active.');checking=true;try{const next=await R.check(version);if(latest?.version!==next?.version||latest?.sha256!==next?.sha256){if(downloaded)await fs.promises.rm(path.dirname(downloaded),{recursive:true,force:true});downloaded=null;}latest=next;return releaseView();}finally{checking=false;}});
 ipcMain.handle('mango:release-download',async e=>{launcherSender(e);if(process.platform!=='win32'||process.arch!=='x64'||!latest||updating||checking||installing)throw Error('No Windows x64 update is available.');if(downloaded)return releaseView();updating=true;updateEvents();try{downloaded=await R.download(latest,path.join(app.getPath('userData'),'updates'),(n,total)=>{if(launcher&&!launcher.isDestroyed())launcher.webContents.send('mango:release-progress',{n,total});});return releaseView();}finally{updating=false;updateEvents();}});
 ipcMain.handle('mango:release-install',async e=>{launcherSender(e);if(!downloaded||!latest||updating||checking||installing)throw Error('Download and verify an update first.');if(windows.size)throw Error('Save and close all editor windows before installing.');installing=true;try{await R.verify(downloaded,latest);const a=await dialog.showMessageBox(launcher,{type:'warning',title:'Install MangoShot update',message:'Install '+latest.version+'?',detail:'Unsigned alpha build from RawPowered. Windows may display a publisher warning. MangoShot will close before setup.',buttons:['Cancel','Install update'],defaultId:0,cancelId:0});if(a.response!==1)return false;if(windows.size)throw Error('Close all editors before installing.');const result=await shell.openPath(downloaded);if(result)throw Error(result);app.quit();return true;}finally{installing=false;}});
 ipcMain.handle('mango:release-page',e=>{launcherSender(e);return shell.openExternal(R.PAGE);});
}
async function wait(w,expr,ms=45000){const end=Date.now()+ms;while(Date.now()<end){if(w.isDestroyed())throw Error('Window closed during smoke');try{if(await w.webContents.executeJavaScript(expr))return;}catch{}await new Promise(r=>setTimeout(r,120));}throw Error('Desktop smoke timed out: '+expr);}
async function runSmoke(){const l=createLauncher();await wait(l,"document.getElementById('launcher-version')?.textContent.includes('0.1.0-alpha.2')");await l.webContents.executeJavaScript("document.getElementById('launch-art').click()");const end=Date.now()+15000;while(!windows.size&&Date.now()<end)await new Promise(r=>setTimeout(r,100));const w=[...windows.values()][0];if(!w)throw Error('Launcher did not open Art Studio');await wait(w,"document.getElementById('art-startup')?.hidden && MangoImageActions?.state().ready && document.body.classList.contains('mango-desktop')");
 const input=(key,modifiers=[])=>{w.webContents.sendInputEvent({type:'keyDown',keyCode:key,modifiers});w.webContents.sendInputEvent({type:'keyUp',keyCode:key,modifiers});};
 await w.webContents.executeJavaScript("document.querySelector('[data-art-tool=brush]').click();document.getElementById('workspace').focus()");
 input('E');await wait(w,"MangoBrushImageV0725.state().tool==='erase-brush'");input('B');await wait(w,"MangoBrushImageV0725.state().tool==='pen'");
 const a=create(P.BASE+'?animation=1&artnew=1&w=800&h=600&bg=transparent');await wait(a,"document.getElementById('art-startup')?.hidden && MangoArtAnimationUI?.state()?.tracks.length");
 if(await a.webContents.executeJavaScript("typeof require !== 'undefined' || typeof process !== 'undefined'"))throw Error('Unexpected Node exposure');
 console.log('Desktop Art/Animation boot, sandbox and artwork tool keys passed');app.exit(0);}
app.whenReady().then(async()=>{
 if(!fs.existsSync(path.join(runtime,'editor.html')))throw Error('Missing staged runtime. Run prepare.py.');
 const allowed=new Set(JSON.parse(fs.readFileSync(path.join(__dirname,'runtime-files.json'),'utf8')));
 protocol.handle('mango',async req=>{const file=P.assetPath(req.url,runtime,allowed);if(!file||req.method!=='GET')return new Response('Not found',{status:404});try{const r=await net.fetch(pathToFileURL(file).href);if(file.endsWith('.html')){const headers=new Headers(r.headers);headers.set('Content-Security-Policy',P.CSP);return new Response(r.body,{status:r.status,headers});}return r;}catch{return new Response('Not found',{status:404});}});
 const ses=session.defaultSession;ses.setPermissionRequestHandler((_wc,permission,callback)=>callback(permission==='clipboard-sanitized-write'));ses.setPermissionCheckHandler((_wc,permission,origin)=>(origin===P.ORIGIN||origin===P.ORIGIN+'/')&&permission==='clipboard-sanitized-write');
 ses.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_details,callback)=>callback({cancel:true}));
 Menu.setApplicationMenu(null);registerLauncher();
 ipcMain.handle('mango:open-editor',(event,url)=>{checkedSender(event);const w=create(url);return {id:w.id,windowId:w.id};});
 ipcMain.handle('mango:current-window',event=>{const w=checkedSender(event);return {id:w.id,windowId:w.id};});
 ipcMain.handle('mango:focus-window',(event,id)=>{checkedSender(event);if(!Number.isSafeInteger(id)||!windows.has(id))throw Error('Unknown artwork window');const w=windows.get(id);if(w.isMinimized())w.restore();w.focus();return {id,windowId:id};});
 if(smoke)await runSmoke();else{createLauncher();if(process.argv.includes('--animation'))create(P.BASE+'?animation=1&artnew=1&w=1920&h=1080&bg=transparent');}
}).catch(e=>{console.error(e);app.exit(1);});
app.on('window-all-closed',()=>app.quit());
