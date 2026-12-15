'use strict';
const path=require('node:path');
const ORIGIN='mango://studio',BASE=ORIGIN+'/editor.html';
const DEFAULT=BASE+'?artnew=1&w=1920&h=1080&bg=transparent';
const CSP="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self' blob:; worker-src 'self' blob:; media-src 'self' data: blob:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
function editorUrl(value){try{const u=new URL(value,BASE);if(u.protocol!=='mango:'||u.hostname!=='studio'||u.port||u.username||u.password||u.pathname!=='/editor.html')return null;const q=u.searchParams,allowed=new Set(['artnew','w','h','bg','animation','clipboard']);for(const k of q.keys())if(!allowed.has(k)||q.getAll(k).length!==1)return null;
 if(q.has('clipboard')){if(q.get('clipboard')!=='1'||q.size!==1)return null;return BASE+'?clipboard=1';}
 if(q.get('artnew')!=='1'||!['transparent','white','black'].includes(q.get('bg'))||q.has('animation')&&q.get('animation')!=='1')return null;const w=Number(q.get('w')),h=Number(q.get('h'));if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>16384||h>16384||w*h>64000000||q.has('animation')&&(w>4096||h>4096||w*h>4000000))return null;return BASE+'?'+q.toString();}catch{return null;}}
function assetPath(value,root,allowed){try{const u=new URL(value);if(u.protocol!=='mango:'||u.hostname!=='studio'||u.port||u.username||u.password)return null;const key=decodeURIComponent(u.pathname).slice(1);if(!allowed.has(key)||key.includes('\\')||key.split('/').some(x=>!x||x==='.'||x==='..'))return null;const full=path.resolve(root,key),relative=path.relative(root,full);return relative.startsWith('..')||path.isAbsolute(relative)?null:full;}catch{return null;}}
module.exports={ORIGIN,BASE,DEFAULT,CSP,editorUrl,assetPath};
