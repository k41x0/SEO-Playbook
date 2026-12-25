// Progressive enhancement only; all links and knowledge are delivered in HTML.
(()=>{for(const d of document.querySelectorAll('details[data-desktop-open]')){
 const media=matchMedia(d.dataset.desktopOpen==='toc'?'(min-width: 1200px)':'(min-width: 960px)');
 const update=()=>{d.open=media.matches};update();media.addEventListener('change',update);
 }

 // The explorer retains the authored link order and static panels in the DOM.
 const explorer=document.querySelector('.page-root #knowledge-discovery[data-authored-navigation]');
 if(explorer){
  const list=explorer.querySelector(':scope > ul[data-arc-explorer-list]');
  const items=list?[...list.children]:[];
  const entries=items.map(item=>({item,link:item.querySelector(':scope > a.arc-explorer-link[href]'),panel:item.querySelector(':scope > .arc-explorer-panel')}));
  if(entries.length&&entries.every(e=>e.link&&e.panel&&e.panel.id)){
   const desktop=matchMedia('(min-width:960px)');let active=0;
   const setActive=index=>{
    active=index;
    entries.forEach(({item,link,panel},i)=>{
     const selected=i===active;
     if(!selected&&panel.contains(document.activeElement))link.focus({preventScroll:true});
     link.setAttribute('aria-expanded',String(selected));panel.hidden=!selected;item.toggleAttribute('data-arc-selected',selected);
    });
   };
   list.style.setProperty('--arc-count',String(entries.length));
   entries.forEach(({item,link,panel},i)=>{
    item.style.setProperty('--arc-row',String(i+1));
    // Native canonical link without JS; disclosure control when enhanced.
    link.setAttribute('role','button');link.setAttribute('aria-controls',panel.id);
    link.addEventListener('click',event=>{
     // Preserve browser-native modified clicks and the canonical href.
     if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     event.preventDefault();setActive(!desktop.matches&&active===i?-1:i);
    });
    link.addEventListener('keydown',event=>{
     if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
     if(event.key===' '){event.preventDefault();if(!event.repeat)link.click();return}
     const next=event.key==='ArrowDown'?(i+1)%entries.length:event.key==='ArrowUp'?(i+entries.length-1)%entries.length:event.key==='Home'?0:event.key==='End'?entries.length-1:null;
     if(next===null)return;event.preventDefault();entries[next].link.focus();if(desktop.matches)setActive(next);
    });
   });
   setActive(0);explorer.setAttribute('data-arc-explorer-ready','1');
   desktop.addEventListener('change',()=>{if(desktop.matches&&active<0)setActive(0)});
  }
 }

 const navToggle=document.querySelector('[data-layout-sidebar-toggle]');
 const navPanel=document.getElementById('global-arc-sidebar');
 const crumbBar=document.querySelector('.nav-crumb-bar');
 if(navToggle&&navPanel&&crumbBar){
  const mobile=matchMedia('(max-width:959px)');
  const panelDetails=navPanel.querySelector(':scope>details');
  // Scroll only the navigation rail, not the whole document. The active item
  // may be far below the fold in an Arc with many Chapters.
  const revealActiveChapter=()=>{
   const active=navPanel.querySelector('#sidebar-chapters a[aria-current="page"]');
   if(!active||navPanel.hidden)return;
   const scroller=mobile.matches?navPanel:panelDetails;
   if(!scroller)return;
   const bounds=scroller.getBoundingClientRect();
   const item=active.getBoundingClientRect();
   const inset=24;
   if(item.top<bounds.top+inset)scroller.scrollTop-=bounds.top+inset-item.top;
   else if(item.bottom>bounds.bottom-inset)scroller.scrollTop+=item.bottom-(bounds.bottom-inset);
  };
  const measure=()=>{
   const headerHeight=document.querySelector('.site-header')?.getBoundingClientRect().height||0;
   const crumbHeight=crumbBar.getBoundingClientRect().height;
   document.documentElement.style.setProperty('--docs-header-height',headerHeight+'px');
   document.documentElement.style.setProperty('--docs-crumb-height',crumbHeight+'px');
   document.documentElement.style.setProperty('--docs-scroll-offset',headerHeight+crumbHeight+16+'px');
  };
  measure();
  if(typeof ResizeObserver!=='undefined'){
   const observer=new ResizeObserver(measure);
   observer.observe(document.querySelector('.site-header'));
   observer.observe(crumbBar);
  }else addEventListener('resize',measure,{passive:true});
  const setOpen=(opened,focusToggle=false)=>{
   // Hidden removes the navigation from layout and the accessibility tree:
   // translating it off-canvas alone can leave a rail or focusable links behind.
   if(!opened&&navPanel.contains(document.activeElement))navToggle.focus();
   navPanel.hidden=!opened;
   document.body.classList.toggle('docs-sidebar-open',mobile.matches&&opened);
   document.body.classList.toggle('docs-sidebar-hidden',!opened);
   navToggle.setAttribute('aria-expanded',String(opened));
   const label=opened?'Hide sidebar':'Show sidebar';
   navToggle.setAttribute('aria-label',label);
   navToggle.title=label;
   if(panelDetails)panelDetails.open=opened;
   if(opened)requestAnimationFrame(revealActiveChapter);
   if(focusToggle)navToggle.focus();
  };
  document.body.classList.add('docs-sidebar-enhanced');
  setOpen(!mobile.matches);
  // The native details summary should collapse the entire navigation,
  // not leave an empty left rail. Without JS the native fallback remains.
  panelDetails?.querySelector('summary')?.addEventListener('click',event=>{
   event.preventDefault();setOpen(false,true);
  });
  navToggle.addEventListener('click',()=>{
   const open=navToggle.getAttribute('aria-expanded')==='true';
   setOpen(!open);
   if(mobile.matches&&!open)panelDetails?.querySelector('summary')?.focus();
  });
  mobile.addEventListener('change',()=>{setOpen(!mobile.matches);measure()});
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!document.querySelector('.search-overlay[open]')&&mobile.matches&&document.body.classList.contains('docs-sidebar-open'))setOpen(false,true);
  });
  document.addEventListener('click',event=>{
   if(mobile.matches&&document.body.classList.contains('docs-sidebar-open')&&!navPanel.contains(event.target)&&!navToggle.contains(event.target))setOpen(false);
  });
 }
 const overlayEnabled=document.currentScript?.hasAttribute('data-search-overlay')&&typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
 const mobileSearch=document.querySelector('.mobile-search-control');
 const mobileMore=document.querySelector('.mobile-more-control');
 const mobileMenus=[mobileSearch,mobileMore].filter(Boolean);
 for(const menu of mobileMenus)menu.addEventListener('toggle',()=>{
  if(!menu.open)return;
  for(const other of mobileMenus)if(other!==menu)other.open=false;
  if(menu===mobileSearch)menu.querySelector('input')?.focus();
 });
 if(mobileMenus.length){
  document.addEventListener('click',event=>{
   for(const menu of mobileMenus)if(menu.open&&!menu.contains(event.target))menu.open=false;
  });
  document.addEventListener('keydown',event=>{
   if(event.key!=='Escape')return;
   const opened=mobileMenus.find(menu=>menu.open);
   if(opened){opened.open=false;opened.querySelector('summary')?.focus()}
  });
 }
 const searches=[...document.querySelectorAll('form.top-search,form.hero-search,form.mobile-search-form')];
 const fallback=(search,q)=>{if(!overlayEnabled){location.assign(search.action+(q?'#q='+encodeURIComponent(q):''));return}const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent='Search unavailable. Reload to try again, or browse the Playbook.';search.after(notice);}
 const trigger=()=>matchMedia('(max-width:700px)').matches?mobileSearch?.querySelector('summary'):searches[0]?.querySelector('[data-global-search-trigger],input:not([hidden])');
 if(overlayEnabled&&searches.length){
  let instance,pending,opening=0,suppressClose=false;
  const moduleURL=new URL('./structured-search-overlay.js',document.currentScript.src);
  const urlState=()=>new URL(location.href);
  const isOpenURL=()=>urlState().searchParams.get('search-overlay-open')==='true';
  function cleanURL(){const u=urlState();u.searchParams.delete('search-overlay-open');u.searchParams.delete('search-overlay-input');const state={...history.state};delete state.k41SearchOverlayEntry;history.replaceState(state,'',u)}
  function prepare(){
    if(!pending)pending=import(moduleURL.href).then(m=>m.createSearchOverlay(()=>{
     if(suppressClose){suppressClose=false;return}
     if(isOpenURL()){if(history.state?.k41SearchOverlayEntry===true)history.back();else cleanURL();}
    },target=>{
     suppressClose=true;instance.close();if(isOpenURL())cleanURL();
     if(target.origin===location.origin&&target.pathname===location.pathname&&target.search===location.search&&target.hash===location.hash){const id=decodeURIComponent(target.hash.slice(1));document.getElementById(id)?.scrollIntoView()}
     else location.assign(target.href);
    })).then(value=>{instance=value;return value}).catch(e=>{pending=null;throw e});
    return pending;
  }
  async function open(q='',opener=trigger(),fromURL=false){
   const seq=++opening;
   try{
    if(!instance)await prepare();if(seq!==opening)return;
    if(!fromURL&&!isOpenURL()){const u=urlState();u.searchParams.set('search-overlay-open','true');history.pushState({...history.state,k41SearchOverlayEntry:true},'',u)}
    // Direct links may supply a query. Never put typed queries into the page URL.
    if(urlState().searchParams.has('search-overlay-input')){const u=urlState();u.searchParams.delete('search-overlay-input');history.replaceState(history.state,'',u)}
    if(mobileSearch)mobileSearch.open=false; if(mobileMore)mobileMore.open=false;
    instance.open(q,opener);
   }catch{if(seq===opening){if(isOpenURL())cleanURL();fallback(searches[0],q)}}
  }
  // Keep the HTML forms as a fallback; enhanced desktop/hero controls are real buttons.
  for(const search of searches.filter(s=>!s.matches('.mobile-search-form'))){
   const field=search.querySelector('input'),submit=search.querySelector('button[type=submit]');
   const launch=document.createElement('button');launch.type='button';launch.className='global-search-trigger';launch.dataset.globalSearchTrigger='';
   launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-keyshortcuts','Control+K Meta+K /');
   // Use the visible label as the button's accessible name; the shortcut is decorative.
   const label=document.createElement('span');label.textContent=search.matches('.top-search')?'Search or ask k41 Atlas':'Search for anything...';
   const hint=document.createElement('kbd');hint.textContent='/';hint.setAttribute('aria-hidden','true');
   launch.append(label,hint);launch.addEventListener('click',()=>void open('',launch));
   field.hidden=true;submit.hidden=true;search.append(launch);search.classList.add('search-trigger-enhanced');
   search.addEventListener('click',e=>{if(!launch.contains(e.target)){e.preventDefault();void open('',launch)}});
   search.addEventListener('submit',e=>{e.preventDefault();void open(field.value,launch)});
  }
  const summary=mobileSearch?.querySelector('summary');if(summary){summary.setAttribute('aria-haspopup','dialog');summary.addEventListener('click',e=>{e.preventDefault();void open('',summary)})}
  document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.keyCode===229)return;
   const target=e.target,editable=target instanceof Element&&target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
   const shortcut=((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k')||(!editable&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key==='/');
   if(!shortcut)return;e.preventDefault();if(!instance?.isOpen)void open('',trigger());
  });
  function sync(){if(isOpenURL()){if(!instance?.isOpen){const u=urlState();let q=u.searchParams.get('search-overlay-input')??'';if(u.hash.startsWith('#q=')){try{q=decodeURIComponent(u.hash.slice(3))}catch{}u.hash=''}u.searchParams.delete('search-overlay-input');history.replaceState(history.state,'',u);void open(q,trigger(),true)}}
   else{opening++;if(instance?.isOpen){suppressClose=true;instance.close()}}}
  window.addEventListener('popstate',sync);if(isOpenURL())sync();else void prepare().catch(()=>{});
 }else{
  for(const search of searches)search.addEventListener('submit',event=>{event.preventDefault();const query=search.querySelector('input').value.trim();if(query)fallback(search,query)});
  document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
   event.preventDefault();if(matchMedia('(max-width:700px)').matches&&mobileSearch){mobileSearch.open=true;mobileSearch.querySelector('input')?.focus()}else (document.querySelector('#home-search input')||searches[0]?.querySelector('input'))?.focus();
  }});
 }
 const repoStats=[...document.querySelectorAll('.repo-stat-count[data-repo-metric]')];
 if(repoStats.length){
  fetch('https://api.github.com/repos/k41x0/SEO-Playbook',{headers:{Accept:'application/vnd.github+json'}})
   .then(response=>{if(!response.ok)throw Error('GitHub API unavailable');return response.json()})
   .then(data=>{for(const counter of repoStats){const value=data[counter.dataset.repoMetric];if(Number.isSafeInteger(value)&&value>=0){counter.textContent=new Intl.NumberFormat().format(value);counter.title='Current GitHub count'}}})
   .catch(()=>{for(const counter of repoStats)counter.title='Last verified count; live update unavailable'});
 }
 const clocks=[...document.querySelectorAll('.local-clock,.mobile-local-clock')];
 if(clocks.length){
  const formatter=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  const tick=()=>{const now=new Date(),text=formatter.format(now),iso=now.toISOString();for(const clock of clocks){clock.textContent=text;clock.dateTime=iso;clock.hidden=false}};
  tick();setInterval(tick,1000);
 }
 const links=[...document.querySelectorAll('nav.toc a[href^="#"]')];
 const pairs=links.map(a=>[a,document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(([,h])=>h);
 if(!pairs.length)return;
 let pending=false,active=null;
 const update=()=>{pending=false;const offset=Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--docs-scroll-offset'))||100;let next=pairs[0][0];for(const [a,h] of pairs){if(h.getBoundingClientRect().top<=offset+6)next=a;else break}if(next===active)return;active?.removeAttribute('aria-current');next.setAttribute('aria-current','location');active=next};
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(update)}};
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);schedule();
})();
