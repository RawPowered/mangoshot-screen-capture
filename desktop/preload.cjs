'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('MangoDesktopHost',Object.freeze({
 openEditor:url=>ipcRenderer.invoke('mango:open-editor',url),
 currentWindow:()=>ipcRenderer.invoke('mango:current-window'),
 focusWindow:id=>ipcRenderer.invoke('mango:focus-window',id),
 launchWorkspace:mode=>ipcRenderer.invoke('mango:launch-workspace',mode),releaseInfo:()=>ipcRenderer.invoke('mango:release-info'),checkReleases:()=>ipcRenderer.invoke('mango:release-check'),downloadRelease:()=>ipcRenderer.invoke('mango:release-download'),installRelease:()=>ipcRenderer.invoke('mango:release-install'),releasePage:()=>ipcRenderer.invoke('mango:release-page'),onReleaseState:fn=>{if(typeof fn==='function')ipcRenderer.on('mango:release-state',(_e,v)=>fn(v));},onReleaseProgress:fn=>{if(typeof fn==='function')ipcRenderer.on('mango:release-progress',(_e,v)=>fn(v));}
}));
