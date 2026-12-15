'use strict';
const {app,BrowserWindow,Menu,protocol,session,net,ipcMain}=require('electron');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),P=require('./policy.cjs');
const smoke=process.argv.includes('--smoke');
app.setName('MangoShot Desktop');
if(smoke)app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'mangoshot-smoke-')));
protocol.registerSchemesAsPrivileged([{scheme:'mango',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true,codeCache:true}}]);
const runtime=path.join(__dirname,'runtime'),windows=new Map();
function checkedSender(event){const win=BrowserWindow.fromWebContents(event.sender);if(!win||!windows.has(win.id)||event.senderFrame!==event.sender.mainFrame||!P.editorUrl(event.senderFrame.url))throw Error('Untrusted desktop sender');return win;}
function create(url=P.DEFAULT){const target=P.editorUrl(url);if(!target)throw Error('Invalid editor destination');const win=new BrowserWindow({width:1600,height:980,minWidth:850,minHeight:600,show:true,backgroundColor:'#25282b',title:'MangoShot Desktop',autoHideMenuBar:true,icon:path.join(runtime,'icons','icon-128.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});
 windows.set(win.id,win);win.on('closed',()=>windows.delete(win.id));const wc=win.webContents;
 wc.setWindowOpenHandler(({url})=>{const target=P.editorUrl(url);if(target)create(target);return {action:'deny'};});
 wc.on('will-navigate',(event,url)=>{if(!P.editorUrl(url))event.preventDefault();});
 wc.on('will-redirect',(event,url)=>{if(!P.editorUrl(url))event.preventDefault();});
 wc.on('will-attach-webview',event=>event.preventDefault());
 // No native menu accelerators, browser tab commands or automatic page zoom.
 wc.on('before-input-event',()=>wc.setIgnoreMenuShortcuts(true));
 wc.setVisualZoomLevelLimits(1,1).catch(()=>{});wc.setZoomFactor(1);
 win.loadURL(target);return win;}
async function wait(w,expr,ms=45000){const end=Date.now()+ms;while(Date.now()<end){if(w.isDestroyed())throw Error('Window closed during smoke');try{if(await w.webContents.executeJavaScript(expr))return;}catch{}await new Promise(r=>setTimeout(r,120));}throw Error('Desktop smoke timed out: '+expr);}
async function runSmoke(){const w=create();await wait(w,"document.getElementById('art-startup')?.hidden && MangoImageActions?.state().ready && document.body.classList.contains('mango-desktop')");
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
 Menu.setApplicationMenu(null);
 ipcMain.handle('mango:open-editor',(event,url)=>{checkedSender(event);const w=create(url);return {id:w.id,windowId:w.id};});
 ipcMain.handle('mango:current-window',event=>{const w=checkedSender(event);return {id:w.id,windowId:w.id};});
 ipcMain.handle('mango:focus-window',(event,id)=>{checkedSender(event);if(!Number.isSafeInteger(id)||!windows.has(id))throw Error('Unknown artwork window');const w=windows.get(id);if(w.isMinimized())w.restore();w.focus();return {id,windowId:id};});
 if(smoke)await runSmoke();else create(process.argv.includes('--animation')?P.BASE+'?animation=1&artnew=1&w=1920&h=1080&bg=transparent':P.DEFAULT);
}).catch(e=>{console.error(e);app.exit(1);});
app.on('window-all-closed',()=>app.quit());
