// Original native implementation inspired by the GitHub Docs search presentation.
// Public-only SP-028 resource retrieval; no new search index, inference or query telemetry.
import {rankIndexed,autocomplete,prefixSuggestions,typoSuggestions} from './structured-search-engine.mjs';
import {loadIndex,loadDiscovery} from './structured-search-transport.mjs';
const searchPage=new URL('../search/',import.meta.url);
const icon=(name)=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');
 p.setAttribute('d',({search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',close:'m6 6 12 12M18 6 6 18',open:'M7 17 17 7M7 7h10v10',complete:'M17 17 7 7m0 0v10M7 7h10'})[name]);svg.append(p);return svg;
};
const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(cls,label,glyph)=>{const b=element('button',cls);b.type='button';b.setAttribute('aria-label',label);b.append(icon(glyph));return b};
const fullHref=q=>{const u=new URL(searchPage);u.hash='q='+encodeURIComponent(q);return u.href};
export function createSearchOverlay(onClose){
 const dialog=element('dialog','search-overlay');dialog.id='global-search-overlay';dialog.setAttribute('aria-label','Search SEO Playbook');
 const frame=element('div','search-overlay-frame'),header=element('div','search-overlay-header');
 const input=element('input','search-overlay-input');input.type='search';input.maxLength=300;input.placeholder='Search for anything...';input.autocomplete='off';input.setAttribute('aria-label','Search the Playbook');input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls','global-search-options');input.setAttribute('aria-expanded','false');
 const clear=button('search-overlay-icon-button','Clear search','close'),close=button('search-overlay-icon-button','Close search','close');clear.hidden=true;header.append(icon('search'),input,clear,close);
 const status=element('p','search-overlay-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const list=element('div','search-overlay-listbox');list.id='global-search-options';list.setAttribute('role','listbox');list.setAttribute('aria-label','Search suggestions and knowledge results');
 const scroller=element('div','search-overlay-scroller');scroller.setAttribute('role','presentation');
 const all=element('a','search-overlay-all');all.id='search-overlay-view-all';all.setAttribute('role','option');all.setAttribute('aria-selected','false');all.tabIndex=-1;all.hidden=true;list.append(scroller,all);
 frame.append(header,status,list);dialog.append(frame);document.body.append(dialog);
 let timer,request=0,selected=-1,options=[],origin=null,previousOverflow='',previousPadding='',query='',composing=false,backdropDown=false;
 const resetSelection=()=>{selected=-1;input.removeAttribute('aria-activedescendant');for(const e of options)e.setAttribute('aria-selected','false')};
 function collect(){options=[...scroller.querySelectorAll('[role=option]'),...(all.hidden?[]:[all])];resetSelection();input.setAttribute('aria-expanded',String(options.length>0))}
 function select(i){resetSelection();if(i<0||i>=options.length)return;selected=i;const e=options[i];e.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',e.id);if(e!==all)e.scrollIntoView({block:'nearest'})}
 function group(label){const g=element('div','search-overlay-group');g.setAttribute('role','group');g.setAttribute('aria-label',label);const h=element('div','search-overlay-heading',label);h.setAttribute('aria-hidden','true');g.append(h);scroller.append(g);return g}
 function row(g,id,title,glyph,href){
  const e=element(href?'a':'button','search-overlay-option');e.id=id;e.setAttribute('role','option');e.setAttribute('aria-selected','false');e.tabIndex=-1;
  if(href)e.href=href;else e.type='button';
  e.append(element('span','search-overlay-label',title),icon(glyph));g.append(e);return e;
 }
 function showAll(q,count){all.href=fullHref(q);all.textContent=count>0?'View all search results ('+count+')':'View all search results';all.hidden=!q}
 function schedule(immediate=false){
  clearTimeout(timer);const seq=++request;query=input.value.trim();const q=query;clear.hidden=!input.value;scroller.replaceChildren();all.hidden=true;collect();
  if(!q){status.textContent='Search the knowledge corpus.';return}
  status.textContent='Searching…';showAll(q,0);collect();
  const run=async()=>{
   // Discovery failure cannot prevent normal resource retrieval.
   const discovery=loadDiscovery().catch(()=>null);
   try{
    const index=await loadIndex('resource');if(seq!==request||!dialog.open)return;
    const hits=rankIndexed(index,q);
    if(hits.length){const g=group('Knowledge results');for(const [i,{r}] of hits.slice(0,6).entries())row(g,'overlay-result-'+i,r.title,'open',r.url)}
    status.textContent=hits.length?hits.length+' results':'No matching results.';showAll(q,hits.length);collect();
    const d=await discovery;if(seq!==request||!dialog.open)return;
    let terms=[];
    if(d&&/(^|\s)[\p{L}\p{N}]{2,32}$/u.test(q)&&!q.includes('"'))terms=autocomplete({vocabulary:d.vocabularies.resource},q,5);
    if(!hits.length)terms=[...new Set([...terms,...prefixSuggestions(index,q),...typoSuggestions(index,q)])].slice(0,5);
    terms=terms.filter(t=>t!==q);
    if(terms.length){const active=options[selected]?.id;const g=group('Search suggestions');scroller.prepend(g);for(const [i,t] of terms.entries()){const e=row(g,'overlay-suggestion-'+i,t,'complete');e.addEventListener('click',()=>{input.value=t;input.focus();schedule(true)})}collect();if(active)select(options.findIndex(e=>e.id===active))}

   }catch{if(seq===request&&dialog.open){status.textContent='Search unavailable. Open the full search page or try again.';showAll(q,0);collect()}}
  };
  if(immediate)void run();else timer=setTimeout(run,200);
 }
 input.addEventListener('compositionstart',()=>{composing=true;clearTimeout(timer);request++});
 input.addEventListener('compositionend',()=>{composing=false;schedule()});
 input.addEventListener('input',()=>{if(!composing)schedule()});
 input.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||composing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(selected===-1?(e.key==='ArrowDown'?0:options.length-1):selected+(e.key==='ArrowDown'?1:-1))}
  else if(e.key==='Enter'){e.preventDefault();if(selected>=0)options[selected]?.click();else if(query)location.assign(fullHref(query))}
 });
 clear.addEventListener('click',()=>{input.value='';input.focus();schedule(true)});
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('pointerdown',e=>{backdropDown=e.target===dialog});
 dialog.addEventListener('click',e=>{if(e.target===dialog&&backdropDown)dialog.close();backdropDown=false});
 dialog.addEventListener('cancel',e=>{if(composing){e.preventDefault();return}});
 dialog.addEventListener('close',()=>{
  clearTimeout(timer);request++;document.body.style.overflow=previousOverflow;document.body.style.paddingRight=previousPadding;
  const target=origin;origin=null;if(target?.isConnected&&target.getClientRects().length)target.focus({preventScroll:true});onClose();
 });
 return {
  get isOpen(){return dialog.open},
  open(value='',trigger=null){
   if(dialog.open){if(value!==input.value){input.value=value;schedule(true)}input.focus({preventScroll:true});return}
   origin=trigger??document.activeElement;previousOverflow=document.body.style.overflow;previousPadding=document.body.style.paddingRight;
   const scrollbar=window.innerWidth-document.documentElement.clientWidth;if(scrollbar>0)document.body.style.paddingRight=(parseFloat(getComputedStyle(document.body).paddingRight)||0)+scrollbar+'px';
   document.body.style.overflow='hidden';input.value=String(value).slice(0,300);
   try{dialog.showModal()}catch(e){document.body.style.overflow=previousOverflow;document.body.style.paddingRight=previousPadding;throw e}
   input.focus({preventScroll:true});schedule(true);
  },
  close(){if(dialog.open)dialog.close()}
 };
}
