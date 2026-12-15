/* Desktop-only compatibility boundary for the existing editor. No extension permissions are granted. */
(function(root){'use strict';
const host=root.MangoDesktopHost;if(!host)return;
const runtime={lastError:null,getURL:file=>new URL(file,'mango://studio/').href,getManifest:()=>({version_name:'0.1.0-alpha.4 Desktop · Creative engine 0.9.52'}),onMessage:{addListener(){}}};
function callback(p,cb){Promise.resolve(p).then(v=>cb?.(v),e=>{runtime.lastError={message:String(e.message||e)};try{cb?.();}finally{runtime.lastError=null;}});}
const api={runtime,tabs:{create:(options,cb)=>callback(host.openEditor(options.url),cb),getCurrent:cb=>callback(host.currentWindow(),cb),update:(id,options,cb)=>callback(host.focusWindow(id),cb)},windows:{update:(id,options,cb)=>callback(host.focusWindow(id),cb)}};
root.MangoDesktopRuntime=Object.freeze(api);
document.addEventListener('DOMContentLoaded',()=>document.body.classList.add('mango-desktop'),{once:true});
})(globalThis);
