/* Pagination commune CORVIANE, sans accès aux données ni au panier. */
(function(g){
 'use strict';
 function numbers(current,total){
  const set=new Set([1,total]);
  for(let i=Math.max(1,current-2);i<=Math.min(total,current+2);i++)set.add(i);
  if(current<=3)for(let i=1;i<=Math.min(5,total);i++)set.add(i);
  if(current>=total-2)for(let i=Math.max(1,total-4);i<=total;i++)set.add(i);
  return [...set].sort((a,b)=>a-b);
 }
 const translations={fr:['Précédent','Suivant','Page','sur','Pages du catalogue'],nl:['Vorige','Volgende','Pagina','van','Cataloguspagina’s'],en:['Previous','Next','Page','of','Catalogue pages']};
 function render(anchorId, legacyIds, current, total, onChange, language='fr'){
  const anchor=document.getElementById(anchorId);
  if(!anchor)return;
  for(const id of legacyIds){const el=document.getElementById(id);if(el){el.hidden=true;el.setAttribute("data-corviane-legacy","");}}
  let root=document.getElementById('corviane-pagination-'+anchorId);
  if(!root){
   root=document.createElement('div');root.id='corviane-pagination-'+anchorId;root.className='corviane-pagination';root.setAttribute('role','navigation');
   anchor.before(root);
   if(!document.getElementById('corviane-pagination-style')){
    const style=document.createElement('style');style.id='corviane-pagination-style';
    style.textContent='[data-corviane-legacy]{display:none!important}.corviane-pagination{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:6px;margin:1.2rem auto;width:100%;max-width:100%;font:16px/1.3 Arial,sans-serif}.corviane-pagination button{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:8px 10px;border:1px solid #efb13e;border-radius:5px;background:#efb13e;color:#080808;font:inherit;font-weight:700;cursor:pointer;box-shadow:none;margin:0}.corviane-pagination button[aria-current=page]{background:#080808;color:#f4c466;border-color:#080808}.corviane-pagination button:hover:not(:disabled):not([aria-current]){background:#f4c466}.corviane-pagination button:disabled{opacity:.55;cursor:default}.corviane-pagination button:focus-visible{outline:2px solid #a36a00;outline-offset:2px}.corviane-pagination .page-count{flex-basis:100%;text-align:center;color:#665024;font-size:14px}.corviane-pagination[hidden]{display:none!important}@media(max-width:480px){.corviane-pagination{gap:4px}.corviane-pagination button{padding:6px;min-width:40px;min-height:44px}}';
    document.head.append(style);
   }
  }
  const labels=translations[language]||translations.fr;
  root.setAttribute('aria-label',labels[4]);root.hidden=total<2;root.replaceChildren();
  if(total<2)return;
  const active=Math.max(1,Math.min(total,current+1));
  const button=(label,target,disabled=false,selected=false,aria=label)=>{
   const el=document.createElement('button');el.type='button';el.textContent=label;el.disabled=disabled;el.setAttribute('aria-label',aria);
   if(selected)el.setAttribute('aria-current','page');
   el.addEventListener('click',()=>{if(!disabled&&target!==active){onChange(target-1);}});
   root.append(el);
  };
  button('‹',active-1,active===1,false,labels[0]);
  let last=0;
  for(const n of numbers(active,total)){
   if(last&&n-last>1){const dots=document.createElement('span');dots.textContent='…';dots.setAttribute('aria-hidden','true');root.append(dots);}
   button(String(n),n,false,n===active,labels[2]+' '+n);last=n;
  }
  button('›',active+1,active===total,false,labels[1]);
  const count=document.createElement('span');count.className='page-count';count.textContent=labels[2]+' '+active+' '+labels[3]+' '+total;root.append(count);
 }
 g.corvianePagination={render,numbers};
})(window);
