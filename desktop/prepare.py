"""Stage the existing creative runtime without copying extension background scripts into a privileged process."""
import json, shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
HERE=ROOT/'desktop'
DEST=HERE/'runtime'
if DEST.exists(): shutil.rmtree(DEST)
DEST.mkdir()
files=set(p for ext in ('*.js','*.css','*.html') for p in ROOT.glob(ext) if p.is_file())
files.update(p for p in (ROOT/'icons').glob('*.png') if p.is_file())
files.update(p for p in (ROOT/'assets').glob('*.webp') if p.is_file())
files.update(p for p in (ROOT/'assets'/'fonts').glob('*') if p.is_file() and p.suffix in ('.ttf','.txt','.json'))
files.update(p for p in (ROOT/'mango-engine-v0722.wasm',ROOT/'LICENSE') if p.is_file())
for p in sorted(files):
    target=DEST/p.relative_to(ROOT)
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(p,target)
# Adapt only the staged runtime, leaving the browser extension untouched.
for name,a,b in [
 ('editor.js','const api=globalThis.chrome??globalThis.browser;','const api=globalThis.MangoDesktopRuntime??globalThis.chrome??globalThis.browser;'),
 ('art-document-workspace.js','const api=root.browser||root.chrome,','const api=root.MangoDesktopRuntime||root.browser||root.chrome,'),
 ('studio-build-v0738.js','const api=root.browser||root.chrome,','const api=root.MangoDesktopRuntime||root.browser||root.chrome,')]:
    p=DEST/name;s=p.read_text(encoding='utf-8')
    if s.count(a)!=1: raise RuntimeError('Adapter anchor changed: '+name)
    p.write_text(s.replace(a,b),encoding='utf-8')
# Desktop keymap policy is staged only, leaving browser restrictions intact.
p=DEST/'shortcut-core-v0617.js';s=p.read_text(encoding='utf-8')
anchor=' const special=new Set('
if s.count(anchor)!=1: raise RuntimeError('Desktop keymap anchor changed')
# Desktop has no browser tab/navigation accelerators. Keep OS/system keys reserved.
s=s.replace(anchor,''' const desktop=!!root.MangoDesktopHost;
 if(desktop){
  for(const k of ['Ctrl+N','Ctrl+S','Ctrl+D','Ctrl+F','Ctrl+0','Ctrl+-','Ctrl+=','F5','F6'])reserved.delete(k);
  const art={pen:'B',brushAlias:'',bezierPath:'P',marquee:'M',maskErase:'Alt+M',maskRestore:'Alt+Shift+M',highlighter:'Shift+H',hand:'H',canvasFocus:'Shift+F2',deselect:'Ctrl+D',selectAllLayers:'Alt+A',newArtwork:'Ctrl+N',saveProject:'Ctrl+S',zoomFit:'Ctrl+0',zoomIn:'Ctrl+=',zoomOut:'Ctrl+-'};
  for(const studio of ['image','animation'])for(const def of definitions[studio])if(Object.hasOwn(art,def.id))def.key=art[def.id];
  for(const def of definitions.animation){
   if(def.id==='animSave')def.key='Ctrl+S';
   if(def.id==='animNewDrawing')def.key='F6';
   if(def.id==='animExtend')def.key='F5';
   if(def.id==='animNewAlternate')def.key='Alt+N';
   if(def.id==='saveProject')def.key='';
  }
  // Keep the scene New command on Ctrl+N, not a new drawing.
 }
 const special=new Set(''',1)
# Fixed legacy timeline keys remain reserved from arbitrary remapping. Explicit
# default animation bindings for F5/F6 are permitted only for their commands.
s=s.replace("['Space','F7','Enter','Home','End'].includes(value)","(['Space','F7','Enter','Home','End'].includes(value)||desktop&&((value==='F5'&&d.id!=='animExtend')||(value==='F6'&&d.id!=='animNewDrawing')))",1)
s=s.replace("if(['newArtwork','saveProject'].includes(d.id)){next[d.id]='';continue;}","if(['newArtwork','saveProject'].includes(d.id)){if(!desktop||d.id==='saveProject')next[d.id]='';continue;}")
# Desktop animation starts from its complete scoped map, not a partially
# migrated extension profile whose defaults differ.
p.write_text(s,encoding='utf-8')
p=DEST/'studio-shortcuts-v0617.js';s=p.read_text(encoding='utf-8')
s=s.replace("if(animation&&!checked?.ok){","if(animation&&!checked?.ok&&!root.MangoDesktopHost){",1)
p.write_text(s,encoding='utf-8')
# Do not navigate to unsupported extension HTML routes. Main process additionally
# rejects any navigation outside the validated editor route.
for name in ('runtime-adapter.js','desktop-ui.js','desktop.css','launcher.html','launcher.css','launcher.js','launcher-art.svg','prism.webp','splash.html','splash.css'):
    shutil.copy2(HERE/name,DEST/name)
p=DEST/'editor.html';s=p.read_text(encoding='utf-8')
s=s.replace('<script src="pdf-export.js">','<script src="runtime-adapter.js"></script><script src="pdf-export.js">',1)
s=s.replace('</head>','<link rel="stylesheet" href="desktop.css"></head>',1)
s=s.replace('</body>','<script src="desktop-ui.js"></script></body>',1)
p.write_text(s,encoding='utf-8')
allowed=sorted(p.relative_to(DEST).as_posix() for p in DEST.rglob('*') if p.is_file() and (p.suffix!='.html' or p.name in ('editor.html','launcher.html','splash.html')))
(HERE/'runtime-files.json').write_text(json.dumps(allowed),encoding='utf-8')
print('Staged',len(allowed),'allowed local assets')
