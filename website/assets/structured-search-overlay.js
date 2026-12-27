// Original native implementation inspired by the GitHub Docs search presentation.
// Public-only SP-028 retrieval; load engine and transport only after search activation.
let retrievalPending;
function retrieval(){return retrievalPending??=(Promise.all([import('./structured-search-engine.mjs'),import('./structured-search-transport.mjs')]).then(([engine,transport])=>({...engine,...transport})).catch(e=>{retrievalPending=null;throw e}))}
const icon=(name)=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');
 p.setAttribute('d',({search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',clear:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9l6 6m0-6-6 6',close:'m6 6 12 12M18 6 6 18',open:'M7 17 17 7M7 7h10v10',complete:'M17 17 7 7m0 0v10M7 7h10'})[name]);svg.append(p);return svg;
};
const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(cls,label,glyph)=>{const b=element('button',cls);b.type='button';b.setAttribute('aria-label',label);b.append(icon(glyph));return b};
// Optional query prefixes preserve the existing scopes and Arc filter without dropdowns.
export function parseOverlayQuery(value){
 let q=String(value).trim(),kind='resource',arc='',explicit=false;
 while(q){
  const m=q.match(/^(knowledge|passage|reference|arc):\s*/i);
  if(!m)break;
  const name=m[1].toLowerCase();
  if(name==='arc'){
   const a=q.slice(m[0].length).match(/^(\d{2})(?:\s+|$)/);
   if(!a)break;
   arc=a[1];q=q.slice(m[0].length+a[0].length).trim();
  }else{kind=name==='knowledge'?'resource':name;explicit=true;q=q.slice(m[0].length).trim()}
 }
 if(!explicit&&/^SRC-\d+$/i.test(q))kind='reference';
 const prefix=(explicit?(kind==='resource'?'knowledge':kind)+': ':'')+(arc?'arc:'+arc+' ':'');
 return {q,kind,arc,prefix};
}
export function sampleKnowledge(records,random=Math.random){
 const pool=records.filter(r=>/^(domain|topic):/.test(r.id)&&r.title&&r.url);
 const result=[];
 while(pool.length&&result.length<5){const i=Math.floor(random()*pool.length);result.push(pool[i]);pool.splice(i,1)}
 return result;
}
export function createSearchOverlay(onClose,onNavigate){
 const dialog=element('dialog','search-overlay');dialog.id='global-search-overlay';dialog.setAttribute('aria-label','Search SEO Playbook');
 const frame=element('div','search-overlay-frame'),header=element('div','search-overlay-header');
 const input=element('input','search-overlay-input');input.type='search';input.maxLength=300;input.placeholder='Search for anything...';input.autocomplete='off';input.setAttribute('aria-label','Search the Playbook');input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-controls','global-search-options');input.setAttribute('aria-expanded','false');
 const clear=button('search-overlay-icon-button search-overlay-clear','Clear search','clear'),close=button('search-overlay-icon-button search-overlay-close','Close search','close');clear.hidden=true;header.append(icon('search'),input,clear,close);
 const atlas=element('div','search-overlay-atlas');atlas.append(element('span','search-overlay-atlas-title','Ask k41 Atlas'),element('span','search-overlay-atlas-note','AI answers not available yet.'));
 const help=element('p','search-overlay-help','Optional search prefixes: passage:, reference:, knowledge:, and arc:04.');help.id='search-overlay-help';input.setAttribute('aria-describedby',help.id);
 const status=element('p','search-overlay-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const list=element('div','search-overlay-listbox');list.id='global-search-options';list.setAttribute('role','listbox');list.setAttribute('aria-label','Search suggestions and knowledge results');
 const scroller=element('div','search-overlay-scroller');scroller.setAttribute('role','presentation');
 const all=element('button','search-overlay-all');all.type='button';all.id='search-overlay-view-all';all.setAttribute('role','option');all.setAttribute('aria-selected','false');all.tabIndex=-1;all.hidden=true;list.append(scroller,all);
 frame.append(header,atlas,help,status,list);dialog.append(frame);document.body.append(dialog);
 let timer,request=0,selected=-1,options=[],origin=null,previousOverflow='',previousPadding='',query='',composing=false,backdropDown=false,hits=[],shown=0,resultGroup=null,expanded=false,engine,activeKind='resource',defaultSample=null;
 const resetSelection=()=>{selected=-1;input.removeAttribute('aria-activedescendant');for(const e of options)e.setAttribute('aria-selected','false')};
 function collect(){options=[...scroller.querySelectorAll('[role=option]'),...(all.hidden?[]:[all])];resetSelection();input.setAttribute('aria-expanded',String(options.length>0))}
 function select(i){resetSelection();if(i<0||i>=options.length)return;selected=i;const e=options[i];e.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',e.id);if(e!==all)e.scrollIntoView({block:'nearest'})}
 function group(label){const g=element('div','search-overlay-group');g.setAttribute('role','group');g.setAttribute('aria-label',label);const h=element('div','search-overlay-heading',label);h.setAttribute('aria-hidden','true');g.append(h);scroller.append(g);return g}
 function row(g,id,title,glyph,href){
  const e=element(href?'a':'button','search-overlay-option');e.id=id;e.setAttribute('role','option');e.setAttribute('aria-selected','false');e.tabIndex=-1;
  if(href){e.href=href;e.addEventListener('click',event=>{
   if(event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
   event.preventDefault();const target=new URL(e.href,location.href);
   onNavigate(target);
  })}else e.type='button';
  e.append(element('span','search-overlay-label',title),icon(glyph));g.append(e);return e;
 }
 function showAll(){all.hidden=shown>=hits.length;all.textContent=expanded?'Show more results ('+(hits.length-shown)+' remaining)':'View all search results ('+hits.length+')'}
 function appendHits(limit){
  if(!resultGroup)resultGroup=group(activeKind==='resource'?'Knowledge results':activeKind==='passage'?'Passage results':'Reference results');
  const before=shown;
  for(const [i,{r,textMatch}] of hits.slice(before,limit).entries()){
   const e=row(resultGroup,'overlay-result-'+(before+i),r.title,'open',r.url);
   if(activeKind!=='resource')e.querySelector('.search-overlay-label').append(element('small','search-overlay-context',r.label??''));
   if(expanded){const snippet=element('small','search-overlay-context');for(const part of engine.snippetParts(r,query,textMatch)){if(part.match)snippet.append(element('mark','',part.text));else snippet.append(document.createTextNode(part.text))}e.querySelector('.search-overlay-label').append(snippet)}
  }
  shown=Math.min(limit,hits.length);showAll();collect();
 }
 function expand(){if(shown>=hits.length)return;const prev=shown,first=!expanded;if(first){expanded=true;resultGroup?.remove();resultGroup=null;shown=0}appendHits(first?20:prev+20);select(options.findIndex(e=>e.id==='overlay-result-'+prev));input.focus()}
 all.addEventListener('click',expand);
 function schedule(immediate=false){
  clearTimeout(timer);const seq=++request,raw=input.value.trim(),{q,kind,arc:arcId,prefix}=parseOverlayQuery(raw);query=q;activeKind=kind;clear.hidden=!input.value;scroller.replaceChildren();all.hidden=true;hits=[];shown=0;expanded=false;resultGroup=null;collect();
  if(!q&&raw){status.textContent='Enter a search query.';return}
  status.textContent=q?'Searching…':'Loading knowledge results…';collect();
  const run=async()=>{
   try{
    engine=await retrieval();if(seq!==request||!dialog.open)return;
    const {loadIndex,loadDiscovery,rankIndexed,groupPassages,autocomplete,prefixSuggestions,typoSuggestions}=engine;
    if(!q){
     const index=await loadIndex('resource');if(seq!==request||!dialog.open)return;
     defaultSample??=sampleKnowledge(index.records);
     hits=defaultSample.map(r=>({r}));appendHits(5);
     status.textContent=hits.length?'Explore the knowledge corpus.':'No knowledge results available.';return;
    }
    // Discovery failure cannot prevent normal resource retrieval.
    const discovery=loadDiscovery().catch(()=>null);
    const index=await loadIndex(kind);if(seq!==request||!dialog.open)return;
    const ranked=rankIndexed(index,q,arcId);hits=kind==='passage'?groupPassages(ranked):ranked;
    if(hits.length)appendHits(6);
    status.textContent=hits.length?hits.length+' results':'No matching results.';collect();document.dispatchEvent(new CustomEvent('knowledge-search-complete',{detail:{result_count:hits.length,search_surface:'overlay'}}));
    const d=await discovery;if(seq!==request||!dialog.open)return;
    let terms=[];
    if(d&&/(^|\s)[\p{L}\p{N}]{2,32}$/u.test(q)&&!q.includes('"'))terms=autocomplete({vocabulary:d.vocabularies[kind]},q,5);
    if(!hits.length)terms=[...new Set([...terms,...prefixSuggestions(index,q),...typoSuggestions(index,q)])].slice(0,5);
    terms=terms.filter(t=>t!==q);
    if(terms.length){const active=options[selected]?.id;const g=group('Search suggestions');scroller.prepend(g);for(const [i,t] of terms.entries()){const e=row(g,'overlay-suggestion-'+i,t,'complete');e.addEventListener('click',()=>{input.value=prefix+t;input.focus();schedule(true)})}collect();if(active)select(options.findIndex(e=>e.id===active))}

   }catch{if(seq===request&&dialog.open){status.textContent='Search unavailable. Try again or browse the homepage.';all.hidden=true;collect()}}
  };
  if(immediate)void run();else timer=setTimeout(run,200);
 }
 input.addEventListener('compositionstart',()=>{composing=true;clearTimeout(timer);request++});
 input.addEventListener('compositionend',()=>{composing=false;schedule()});
 input.addEventListener('input',()=>{if(!composing)schedule()});
 input.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||composing)return;
  // A populated search input may consume Escape to clear its value before
  // the browser dispatches the dialog's native cancel event. Close explicitly.
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(dialog.open)dialog.close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(selected===-1?(e.key==='ArrowDown'?0:options.length-1):selected+(e.key==='ArrowDown'?1:-1))}
  else if(e.key==='Enter'){e.preventDefault();if(selected>=0)options[selected]?.click();else if(hits.length)options.find(e=>e.id==='overlay-result-0')?.click();else if(query)schedule(true)}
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
   defaultSample=null;input.focus({preventScroll:true});schedule(true);
  },
  close(){if(dialog.open)dialog.close()}
 };
}
