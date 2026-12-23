// Progressive enhancement only; all links and knowledge are delivered in HTML.
(()=>{for(const d of document.querySelectorAll('details[data-desktop-open]')){
 const media=matchMedia(d.dataset.desktopOpen==='toc'?'(min-width: 1200px)':'(min-width: 960px)');
 const update=()=>{d.open=media.matches};update();media.addEventListener('change',update);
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
   if(event.key==='Escape'&&mobile.matches&&document.body.classList.contains('docs-sidebar-open'))setOpen(false,true);
  });
  document.addEventListener('click',event=>{
   if(mobile.matches&&document.body.classList.contains('docs-sidebar-open')&&!navPanel.contains(event.target)&&!navToggle.contains(event.target))setOpen(false);
  });
 }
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
 for(const search of searches)search.addEventListener('submit',event=>{event.preventDefault();const query=search.querySelector('input').value.trim();if(query)location.assign(search.action+'#q='+encodeURIComponent(query))});
 document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
  event.preventDefault();
  if(matchMedia('(max-width:700px)').matches&&mobileSearch){
   mobileSearch.open=true;mobileSearch.querySelector('input')?.focus();
  }else (document.querySelector('#home-search input')||searches[0]?.querySelector('input'))?.focus();
 }});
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
