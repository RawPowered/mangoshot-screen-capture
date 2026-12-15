/* Desktop-first, fixed-position tool groups: reuse live tool nodes and their handlers. */
(function(root){'use strict';
const d=root.document;if(!root.MangoDesktopHost)return;
function install(){const b=d.body,rail=d.querySelector('.art-fixed-rail'),workspace=d.getElementById('workspace');if(!rail||!workspace)return;b.classList.add('mango-desktop');workspace.tabIndex=0;workspace.setAttribute('aria-label','Artwork canvas workspace');
 const nodes=new Map([...rail.querySelectorAll('[data-art-tool]')].map(n=>[n.dataset.artTool,n.parentElement.classList.contains('art-rail-variant-slot')?n.parentElement:n]));
 const old=[...rail.querySelectorAll('.art-rail-section')],collections=rail.querySelector('.art-clean-collections');
 const groups=[['Select',['move','marquee','hand','crop']],['Paint',['brush','erase','sample','fill','gradient']],['Design',['bezier','nodes','shape','type']],['Retouch',['clone','dodge','burn','mask','privacy']]];
 for(const [name,ids] of groups){const section=d.createElement('section'),title=d.createElement('h3'),grid=d.createElement('div');section.className='art-rail-section mango-tool-group';title.textContent=name;grid.className='art-rail-grid';section.append(title,grid);for(const id of ids)if(nodes.has(id))grid.append(nodes.get(id));rail.insertBefore(section,collections);}
 for(const section of old)if(!section.querySelector('[data-art-tool]'))section.remove();
 // Mouse interactions return focus to the artwork, but keyboard navigation and
 // text entry keep their own focus. Never force focus away from open popups.
 d.addEventListener('click',e=>{if(!e.isTrusted||!e.detail||!e.target.closest?.('.art-rail-button'))return;requestAnimationFrame(()=>{if(!d.querySelector('dialog[open]')&&d.getElementById('art-tool-flyout')?.hidden!==false&&!root.MangoBrushWorkbench?.state().open&&!b.classList.contains('anim-empty-frame')&&!b.classList.contains('anim-locked-track'))workspace.focus({preventScroll:true});});});
 for(const n of d.querySelectorAll('.studio-tabs a'))if(!n.href.includes('editor.html')){n.setAttribute('aria-disabled','true');n.title='Available in the browser extension; not yet ported to Desktop';n.removeAttribute('href');n.classList.add('desktop-unavailable');}
 const brand=d.querySelector('.studio-local');if(brand)brand.textContent='DESKTOP ALPHA · LOCAL';
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(globalThis);
