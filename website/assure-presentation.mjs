import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {load} from 'cheerio';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {rows,base,url} from './lib/inventory.mjs';
import {renderContent} from './lib/content.mjs';
import {groupTopics,topics,restoreAuthoredContent,footerPages} from './lib/presentation.mjs';
const issues=[],records=[],screens=[],add=(id,type,detail)=>issues.push({id,type,detail});
const groupMap=new Map();for(const r of rows.filter(r=>r.type==='domain'))groupMap.set(r.id,groupTopics(await renderContent(r),topics(r)));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
for(const r of rows){
 const html=fs.readFileSync('dist/'+r.route+'index.html','utf8'),$=load(html),original=(await renderContent(r)).html(),main=$('.knowledge-content');
 const generated=main.find('[data-generated-navigation="1"]');
 const authored=main.find('[data-authored-navigation="1"]');
 const discovery=generated.add(authored).find('a[href]').map((_,e)=>$(e).attr('href')).get(),expected=r.type==='root'?rows.filter(t=>t.type==='domain').flatMap(arc=>[url(arc),...topics(arc).map(url),url(arc)]):r.type==='domain'?topics(r).map(url):[];
 if(JSON.stringify([...discovery].sort())!==JSON.stringify([...expected].sort()))add(r.id,'discovery-coverage',discovery);
 if(r.type==='domain'||r.type==='topic'){
  const parent=r.type==='domain'?r:rows.find(t=>t.type==='domain'&&t.route===r.parent);
  const nav=$('nav.domain-sidebar');
  const chapterLinks=nav.find('#sidebar-chapters li>a').map((_,e)=>$(e).attr('href')).get();
  const arcLinks=nav.find('.sidebar-all-arcs-list a').map((_,e)=>$(e).attr('href')).get();
  const active=nav.find('[aria-current=page]');
  if(JSON.stringify([...chapterLinks].sort())!==JSON.stringify(topics(parent).map(url).sort())||
     JSON.stringify([...arcLinks].sort())!==JSON.stringify(rows.filter(t=>t.type==='domain').map(url).sort())||
     nav.find('.sidebar-all-arcs[open]').length!==0||
     nav.find('.sidebar-current-arc>a').attr('href')!==url(parent)||
     active.length!==1||active.attr('href')!==url(r))add(r.id,'domain-navigation',{chapterLinks,arcLinks,active:active.attr('href')});
 }
 restoreAuthoredContent($,main);
 const actual=main.html();if(main.length!==1||actual!==original)add(r.id,'authored-content-fidelity',{expected:sha(original),actual:sha(actual||'')});
 records.push({id:r.id,role:r.type,authoredContentDigest:sha(original),preserved:actual===original,discoveryLinks:discovery.length});
}
const root=path.resolve('dist'),server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');let p=path.resolve(root,u.pathname.slice(base.length).replace(/^\//,''));
 if(p!==root&&!p.startsWith(root+path.sep))return res.writeHead(404).end();
 if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');
 if(!fs.existsSync(p))return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.png':'image/png'})[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
fs.mkdirSync('evidence/presentation',{recursive:true});
const selected=[rows[0],rows.find(r=>r.id==='domain:01'),rows.find(r=>r.id==='domain:02'),rows.find(r=>r.id==='domain:03'),rows.find(r=>r.id==='domain:04'),rows.find(r=>r.id==='domain:05'),rows.find(r=>r.id==='domain:06'),rows.find(r=>r.id==='domain:07'),rows.find(r=>r.id==='domain:08'),rows.find(r=>r.id==='domain:09'),rows.find(r=>r.id==='domain:10'),rows.find(r=>r.id==='domain:11'),rows.find(r=>r.id==='domain:12'),rows.find(r=>r.id==='topic:07.5'),rows.find(r=>r.route.includes('evaluation-metrics')),rows.find(r=>r.route.includes('seo-metrics-kpis'))].filter(Boolean);
let browser;
try{
 browser=await chromium.launch();
 for(const r of selected){
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),p=await context.newPage();
  for(const [width,height] of [[1440,1000],[1280,800],[768,1024],[390,844],[320,720]]){
   await p.setViewportSize({width,height});await p.goto(origin+url(r));await p.evaluate(()=>document.fonts.ready);
   const geo=await p.evaluate(()=>{const m=document.querySelector('main'),content=document.querySelector('.knowledge-content'),h=document.querySelector('h1');return {overflow:document.documentElement.scrollWidth>innerWidth,mainWidth:m.getBoundingClientRect().width,contentWidth:content.getBoundingClientRect().width,h1Visible:h.getBoundingClientRect().width>0,sidebar:document.querySelector('.domain-sidebar details')?.open??null,toc:document.querySelector('.toc details')?.open??null,columns:getComputedStyle(m).gridTemplateColumns}});
   if(geo.overflow||!geo.h1Visible||geo.mainWidth<=0||geo.contentWidth<=0)add(r.id,'viewport-geometry',{width,...geo});
   if(r.type==='domain'&&geo.toc!==null)add(r.id,'unexpected-arc-toc',width);
   if(r.type==='domain'){
    const directory=await p.evaluate(()=>{
     const d=document.querySelector('main .chapter-index'),entries=d?[...d.querySelectorAll('.chapter-index-entry')]:[];
     if(!d)return null;
     const rect=d.getBoundingClientRect(),style=getComputedStyle(d);
     return {count:entries.length,transparent:style.backgroundColor==='rgba(0, 0, 0, 0)',borderless:style.borderTopWidth==='0px',overflow:d.scrollWidth>d.clientWidth+1,
      linksVisible:entries.every(e=>{const a=e.querySelector('a[href]'),b=a?.getBoundingClientRect();return b&&b.width>0&&b.height>0&&b.left>=rect.left-1&&b.right<=rect.right+1}),
      proseVisible:entries.every(e=>[...e.querySelectorAll('p')].every(x=>x.getBoundingClientRect().height>0&&x.scrollWidth<=x.clientWidth+1))};
    });
    if(!directory||directory.count!==topics(r).length||!directory.transparent||!directory.borderless||directory.overflow||!directory.linksVisible||!directory.proseVisible)add(r.id,'editorial-chapter-index',{width,...directory});
   }
   if(r.type!=='root'){
    const measure=await p.evaluate(()=>{
     const m=document.querySelector('main'),h=m.querySelector(':scope>h1'),c=m.querySelector(':scope>.knowledge-content'),toc=m.querySelector(':scope>nav.toc');
     const b=m.getBoundingClientRect(),cs=getComputedStyle(m),hb=h.getBoundingClientRect(),cb=c.getBoundingClientRect(),cc=getComputedStyle(c);
     const right=toc&&innerWidth>=1200?toc.getBoundingClientRect().left:b.right-parseFloat(cs.paddingRight);
     const left=b.left+parseFloat(cs.paddingLeft);
     const proseLeft=cb.left+parseFloat(cc.paddingLeft),proseRight=cb.right-parseFloat(cc.paddingRight);
     const paragraphs=[...c.querySelectorAll(':scope>p')].slice(0,2);
     return {articleWidth:right-left,titleWidth:hb.width,contentWidth:cb.width,aligned:Math.abs(hb.left-left)<2&&Math.abs(cb.left-left)<2,
      fills:Math.abs(hb.right-right)<2&&Math.abs(cb.right-right)<2,
      paragraphsFull:paragraphs.every(e=>{const x=e.getBoundingClientRect();return Math.abs(x.left-proseLeft)<2&&Math.abs(x.right-proseRight)<2}),
      titleWrap:getComputedStyle(h).textWrapStyle!=='balance'};
    });
    if(!measure.aligned||!measure.fills||!measure.paragraphsFull||!measure.titleWrap)add(r.id,'full-article-measure',{width,...measure});
   }
   if(r.type==='topic'&&width>=1200&&geo.toc!==null){
    const rail=await p.evaluate(()=>{
     const main=document.querySelector('main'),toc=main?.querySelector(':scope>nav.toc');
     if(!toc)return null;
     const title=main.querySelector(':scope>h1').getBoundingClientRect();
     const nav=toc.getBoundingClientRect();
     const content=main.querySelector(':scope>.knowledge-content').getBoundingClientRect();
     const styles=getComputedStyle(main),divider=getComputedStyle(main,'::after');
     return {width:Math.round(content.width),tocWidth:Math.round(nav.width),
      headingsAligned:Math.abs(title.left-content.left)<1,
      railOnRight:nav.left>=title.right-1,
      divider:divider.width,
      columns:styles.gridTemplateColumns.trim().split(/\s+/).length};
    });
    if(!rail||!rail.headingsAligned||!rail.railOnRight||rail.width<480||rail.tocWidth<190||rail.divider!=='1px'||rail.columns!==2)add(r.id,'desktop-three-rail-layout',{width,...rail});
   }
   if(r.type!=='root'&&width>=960){
    const spacing=await p.evaluate(()=>{
     const sidebar=document.querySelector('#global-arc-sidebar')?.getBoundingClientRect();
     const title=document.querySelector('main>h1')?.getBoundingClientRect();
     return sidebar&&title?Math.round(title.left-sidebar.right):null;
    });
    if(spacing===null||spacing<0||spacing>68)add(r.id,'sidebar-to-main-excessive-gap',{width,pixels:spacing});
   }
   if(r.type!=='root'&&geo.sidebar!==(width>=960))add(r.id,'responsive-sidebar',{width,...geo});
   if(geo.toc!==null&&geo.toc!==(width>=1200))add(r.id,'responsive-toc',{width,...geo});
   if((r.type==='domain'||r.type==='topic')&&(width===1440||width===390)){
    const grid=await p.evaluate(()=>{
     const main=document.querySelector('.page-frame>main');
     const before=getComputedStyle(main,'::before');
     const after=getComputedStyle(main,'::after');
     const size=getComputedStyle(main).getPropertyValue('--docs-grid-cell').trim();
     return {
      cell:size,
      width:before.width,
      height:before.height,
      image:before.backgroundImage,
      sizeApplied:before.backgroundSize,
      mask:before.maskImage||before.webkitMaskImage,
      overlayPointerEvents:before.pointerEvents,
      afterDisplay:after.display,
      afterImage:after.backgroundImage
     };
    });
    const expectedCell=width<=959?'56px':'72px';
    if(grid.cell!==expectedCell||!grid.image.includes('linear-gradient')||grid.image.split('linear-gradient').length<3||!grid.sizeApplied.includes(expectedCell)||grid.overlayPointerEvents!=='none'||!grid.mask.includes('radial-gradient')||(width<=959?grid.afterDisplay!=='none':!grid.afterImage.includes('linear-gradient')))add(r.id,'document-grid-background',{width,...grid});
   }
   if(width<=700){
    if(!await p.locator('.mobile-search-control summary').isVisible()||!await p.locator('.mobile-more-control summary').isVisible())add(r.id,'mobile-header-visible',width);
   }else if(!await p.locator('.top-search').isVisible()||!await p.locator('.local-clock').isVisible())add(r.id,'global-header-visible',width);
   const axe=await new AxeBuilder({page:p}).analyze(),blocking=axe.violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>v.id);
   if(blocking.length)add(r.id,'accessibility',{width,blocking});
   if([1440,390].includes(width)){
    const file='evidence/presentation/'+r.id.replace(':','-')+'-'+width+'.png';await p.screenshot({path:file,animations:'disabled'});screens.push({id:r.id,width,height,file,geo,blocking});
   }
  }
  await p.setViewportSize({width:390,height:844});await p.goto(origin+url(r));
  await p.keyboard.press('Tab');if(!await p.locator('.skip').evaluate(e=>e===document.activeElement))add(r.id,'skip-focus',390);
  await p.keyboard.press('Enter');if(!await p.locator('main').evaluate(e=>e===document.activeElement))add(r.id,'skip-activation',390);
  if(['domain:01','domain:02','domain:03','domain:04','domain:05','domain:06','domain:07','domain:08','domain:09','domain:10','domain:11','domain:12'].includes(r.id)){
   const cards=p.locator('.chapter-index-entry');if(await cards.count()!==topics(r).length)add(r.id,'chapter-index-count',390);
   for(const card of await cards.all())if(!await card.locator('p').first().isVisible())add(r.id,'chapter-description-hidden',390);
  }
  if(r.id==='domain:07'||r.id==='topic:07.5'){
   for(const width of [390,1440]){
    await p.setViewportSize({width,height:844});await p.goto(origin+url(r));
    const sidebar=p.locator('#global-arc-sidebar'),button=p.locator('[data-layout-sidebar-toggle]');
    if(width===390){
     if(!await sidebar.evaluate(el=>el.hidden))add(r.id,'sidebar-mobile-initial-visible',width);
     await button.click();
     if(await sidebar.evaluate(el=>el.hidden)||!await sidebar.isVisible()||await button.getAttribute('aria-expanded')!=='true')add(r.id,'sidebar-mobile-open',width);
     await button.click();
    }else{
     await button.click();
    }
    if(!await sidebar.evaluate(el=>el.hidden)||await sidebar.isVisible()||await button.getAttribute('aria-expanded')!=='false')add(r.id,'sidebar-collapse-not-full',width);
    if(width===1440){
     const cols=await p.evaluate(()=>getComputedStyle(document.body).gridTemplateColumns.trim().split(/\s+/).length);
     if(cols!==1)add(r.id,'sidebar-collapsed-rail-remains',cols);
    }
    await button.click();
    if(await sidebar.evaluate(el=>el.hidden)||!await sidebar.isVisible()||await button.getAttribute('aria-expanded')!=='true')add(r.id,'sidebar-restore',width);
   }
  }
  if(r.type==='domain'||r.type==='topic'){
   await p.setViewportSize({width:1440,height:900});await p.goto(origin+url(r));
   const all=p.locator('.sidebar-all-arcs'),chapters=p.locator('#sidebar-chapters li>a');
   if(await all.evaluate(e=>e.open)||!await chapters.first().isVisible())add(r.id,'sidebar-contextual-list-initial',1440);
   await all.locator('summary').click();
   if(!await all.evaluate(e=>e.open)||!await chapters.first().isVisible())add(r.id,'sidebar-all-arcs-displaces-chapters',1440);
   await all.locator('summary').click();
   if(await all.evaluate(e=>e.open)||!await chapters.first().isVisible())add(r.id,'sidebar-all-arcs-restoration',1440);
  }
  if(r.type==='topic'){
   const details=p.locator('.toc details');if(await details.count()){await details.locator('summary').click();if(!await details.evaluate(e=>e.open))add(r.id,'toc-toggle',390);const link=details.locator('a').first(),href=await link.getAttribute('href');await link.click();if(new URL(p.url()).hash!==href)add(r.id,'toc-fragment',href)}
  }
  if(r.type==='root'){
   await p.setViewportSize({width:390,height:844});await p.goto(origin+url(r));
   await p.locator('.mobile-more-control summary').click();
   const cards=p.locator('.mobile-more-panel .repo-stat');
   const cardGeometry=await cards.evaluateAll(nodes=>nodes.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,labelVisible:!!el.querySelector('.repo-stat-label')?.getClientRects().length})));
   if(cardGeometry.length!==3||cardGeometry.some(v=>v.width<60||!v.labelVisible)||Math.max(...cardGeometry.map(v=>v.width))-Math.min(...cardGeometry.map(v=>v.width))>2)add(r.id,'mobile-github-card-geometry',cardGeometry);
   if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))add(r.id,'mobile-menu-overflow',390);
   await p.locator('.mobile-more-control summary').click();
   await p.setViewportSize({width:1280,height:800});await p.goto(origin+url(r));
   const explorer=p.locator('#knowledge-discovery'),toggles=explorer.locator('.arc-explorer-link'),panels=explorer.locator('.arc-explorer-panel');
   await p.waitForFunction(()=>document.querySelector('#knowledge-discovery')?.hasAttribute('data-arc-explorer-ready'));
   if(await panels.count()!==rows.filter(t=>t.type==='domain').length)add(r.id,'arc-explorer-count',1280);
   if(!await panels.first().isVisible()||await panels.nth(1).isVisible())add(r.id,'arc-explorer-default',1280);
   const homeURL=p.url();await toggles.nth(3).click();
   if(p.url()!==homeURL||await explorer.locator('.arc-explorer-toggle').count()||await toggles.nth(3).getAttribute('role')!=='button'||await toggles.nth(3).getAttribute('aria-controls')!==await panels.nth(3).getAttribute('id'))add(r.id,'arc-explorer-unified-control',1280);
   if(await panels.first().isVisible()||!await panels.nth(3).isVisible()||await toggles.nth(3).getAttribute('aria-expanded')!=='true')add(r.id,'arc-explorer-selection',1280);
   const geometry=await explorer.evaluate(e=>{const l=e.querySelector('.arc-explorer-link').getBoundingClientRect(),p=e.querySelector('.arc-explorer-panel:not([hidden])').getBoundingClientRect();return {right:p.left>l.right,aligned:Math.abs(p.top-l.top)<3,overflow:e.scrollWidth>e.clientWidth+1}});
   if(!geometry.right||!geometry.aligned||geometry.overflow)add(r.id,'arc-explorer-desktop-geometry',geometry);
   await toggles.nth(3).press('ArrowDown');
   if(!await panels.nth(4).isVisible()||!await toggles.nth(4).evaluate(e=>document.activeElement===e))add(r.id,'arc-explorer-keyboard',1280);
   await toggles.nth(2).press('Space');if(!await panels.nth(2).isVisible()||p.url()!==homeURL)add(r.id,'arc-explorer-space',1280);
   await toggles.nth(5).press('Enter');if(!await panels.nth(5).isVisible()||p.url()!==homeURL)add(r.id,'arc-explorer-enter',1280);
   if(!await p.locator('.local-clock').isVisible())add(r.id,'local-clock-visible',1280);
   const touch=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),mobile=await touch.newPage();
   await mobile.goto(origin+url(r));const mobileExplorer=mobile.locator('#knowledge-discovery'),mobileToggles=mobileExplorer.locator('.arc-explorer-link'),mobilePanels=mobileExplorer.locator('.arc-explorer-panel');
   await mobileToggles.nth(1).tap();
   if(await mobilePanels.first().isVisible()||!await mobilePanels.nth(1).isVisible())add(r.id,'arc-explorer-mobile-disclosure',390);
   await mobileToggles.nth(1).tap();
   if(await mobilePanels.nth(1).isVisible())add(r.id,'arc-explorer-mobile-collapse',390);
   await mobileToggles.first().tap();
   const tap=mobilePanels.first().locator('.arc-explorer-open'),target=await tap.getAttribute('href');
   await Promise.all([mobile.waitForURL(u=>u.pathname===target),tap.tap()]);
   await touch.close();
  }
  await context.close();
  const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false}),n=await nojs.newPage();await n.goto(origin+url(r));if(!(await n.locator('.knowledge-content').textContent())?.trim())add(r.id,'nojs-content',390);
  if(r.type==='root'){
   const nav=n.locator('#knowledge-discovery'),links=nav.locator('.arc-explorer-link'),panels=nav.locator('.arc-explorer-panel');
   if(await links.count()!==rows.filter(t=>t.type==='domain').length||await nav.locator('.arc-explorer-chapters a').count()!==rows.filter(t=>t.type==='topic').length||!await panels.last().isVisible()||await nav.locator('.arc-explorer-toggle').count()!==0||await links.first().getAttribute('role')!==null)add(r.id,'nojs-arc-explorer',390);
   const target=await links.first().getAttribute('href');await Promise.all([n.waitForURL(u=>u.pathname===target),links.first().click()]);
  }
   if(r.type==='domain'){
    const index=n.locator('main .chapter-index'),entries=index.locator('.chapter-index-entry');
    if(await entries.count()!==topics(r).length||!await entries.first().locator('a').first().isVisible())add(r.id,'nojs-chapter-discovery',390);
    if(await index.getAttribute('data-authored-navigation')==='1'&&!await entries.first().locator('p').first().isVisible())add(r.id,'nojs-chapter-prose',390);
   }
  if(r.type==='domain'||r.type==='topic'){
   const d=n.locator('.domain-sidebar>details');await d.locator('summary').click();
   if(!await d.evaluate(e=>e.open)||!await n.locator('#sidebar-chapters li>a').first().isVisible())add(r.id,'nojs-navigation',390);
   const all=n.locator('.sidebar-all-arcs');await all.locator('summary').click();
   if(!await all.evaluate(e=>e.open)||!await all.locator('a').first().isVisible()||!await n.locator('#sidebar-chapters li>a').first().isVisible())add(r.id,'nojs-all-arcs',390);
  }
  await nojs.close();
 }
 for(const route of [...footerPages.map(p=>p.route),'404.html']){
  const p=await browser.newPage({viewport:{width:390,height:844}});await p.goto(origin+base+'/'+route);if(!await p.locator('.mobile-search-control summary').isVisible()||!await p.locator('.mobile-more-control summary').isVisible())add(route,'mobile-header-visible',390);if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))add(route,'utility-overflow',390);await p.screenshot({path:'evidence/presentation/'+route.replace('/','').replace('.html','')+'-390.png',animations:'disabled'});await p.close();
 }
}finally{await browser?.close();server.close()}
const report={scope:'generated authored-document fidelity and representative presentation/browser checks; no manual design certification',resources:records.length,preserved:records.filter(r=>r.preserved).length,groupedDomains:[...groupMap].filter(([,g])=>g[0]?.label).map(([id])=>id),screens,records,issues};
fs.writeFileSync('evidence/presentation/report.json',JSON.stringify(report,null,2));console.log('PRESENTATION_RESULT '+JSON.stringify({resources:report.resources,preserved:report.preserved,groupedDomains:report.groupedDomains,samples:screens.map(s=>({id:s.id,width:s.width,geo:s.geo,blocking:s.blocking})),issues}));
assert.deepEqual(issues,[]);
