'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('MangoDesktopHost',Object.freeze({
 openEditor:url=>ipcRenderer.invoke('mango:open-editor',url),
 currentWindow:()=>ipcRenderer.invoke('mango:current-window'),
 focusWindow:id=>ipcRenderer.invoke('mango:focus-window',id)
}));
