import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {rows,url,root} from './lib/inventory.mjs';
import {renderContent} from './lib/content.mjs';
import {page} from './lib/template.mjs';
import {loadMetadata} from './lib/metadata.mjs';
import {observePageElements} from './lib/page-element-evidence.mjs';
import {groupTopics,topics,presentContent,restoreAuthoredContent,footerPages,utilityBody} from './lib/presentation.mjs';
const domain=rows.find(r=>r.id==='domain:07'),children=topics(domain);
test('Arc 02 navigation labels remain stable when Chapter editorial H1s change',async()=>{
 const arc=rows.find(r=>r.id==='domain:02'),chapters=topics(arc);
 const expected={
  'topic:02.8':'02.8 — Search Retrieval',
  'topic:02.9':'02.9 — Search Result Generation & Serving',
  'topic:02.10':'02.10 — Search Engine Infrastructure',
  'topic:02.11':'02.11 — Search Engine Types & Models',
  'topic:02.12':'02.12 — Search Engine Limitations'
 };
 assert.equal(chapters.length,12);
 const authored=await renderContent(arc);
 for(const [id,label] of Object.entries(expected)){
  const chapter=chapters.find(r=>r.id===id);
  assert.ok(chapter,'Missing Chapter identity: '+id);
  assert.equal(chapter.title,label);
  assert.equal(chapter.h1,chapter.body.match(/^# (.+)$/m)?.[1]);
  assert.notEqual(chapter.h1,label);
  const link=authored('h3 a[href="'+url(chapter)+'"]');
  assert.equal(link.length,1);
  assert.equal(link.text(),'Chapter '+label);
 }
});
test('Chapter 02.11 and 02.12 related navigation preserves labels and legacy fragment',async()=>{
 for(const id of ['topic:02.11','topic:02.12']){
  const chapter=rows.find(r=>r.id===id),$=await renderContent(chapter);
  assert.equal($('h2#related-chapters').length,1);
  assert.equal($('h2#related-topics').length,0);
  const links=$('h2#related-chapters').nextAll('ul').first().find('li > a');
  assert.equal(links.length,id==='topic:02.11'?9:15);
  links.each((_,e)=>{
   const label=$(e).text();
   assert.match(label,/^(?:Chapter \d{2}\.\d+|Arc \d{2}) — /);
  });
  if(id==='topic:02.12'){
   assert.equal($('#related-topics[data-legacy-anchor="1"]').length,1);
   assert.equal($('#related-topics').next('h2').attr('id'),'related-chapters');
  }
 }
});
test('public groups cover actual domain inventory exactly, ambiguous mappings fall back',async()=>{
 const groups=groupTopics(await renderContent(domain),children);
 assert.equal(groups.length,1);assert.equal(groups[0].label,null);assert.deepEqual(groups[0].items.map(t=>t.id),children.map(t=>t.id));
 const grouped=load([children.slice(0,2),children.slice(2,8),children.slice(8)].map((items,i)=>'<h3>Group '+String.fromCharCode(65+i)+' — Example</h3><ul>'+items.map(t=>'<li><a href="'+url(t)+'">'+t.id+'</a></li>').join('')+'</ul>').join(''),null,false);
 const explicit=groupTopics(grouped,children);
 assert.equal(explicit.length,3);assert.deepEqual(explicit.flatMap(g=>g.items.map(t=>t.id)),children.map(t=>t.id));
 const incomplete=load('<h3>Group A — Example</h3><p><a href="'+url(children[0])+'">Only one</a></p>',null,false);
 assert.equal(groupTopics(incomplete,children)[0].label,null);assert.equal(groupTopics(incomplete,children)[0].items.length,children.length);
});
for(const r of [rows[0],rows.find(t=>t.id==='domain:01'),rows.find(t=>t.id==='domain:02'),rows.find(t=>t.id==='domain:03'),rows.find(t=>t.id==='domain:04'),rows.find(t=>t.id==='domain:05'),rows.find(t=>t.id==='domain:06'),rows.find(t=>t.id==='topic:01.1'),rows.find(t=>t.id==='topic:01.2'),rows.find(t=>t.id==='topic:01.3'),...rows.filter(t=>t.id.startsWith('topic:06.')),domain,...children,rows.find(t=>t.id==='domain:09'),rows.find(t=>t.id==='domain:10'),rows.find(t=>t.id==='domain:11'),rows.find(t=>t.id==='domain:12'),...rows.filter(t=>t.id.startsWith('topic:12.'))]){
 test('presentation preserves authored nodes, anchors and metadata: '+r.id,async()=>{
  const {metadata}=loadMetadata(rows),groups=new Map([[domain.id,groupTopics(await renderContent(domain),children)]]);
  const content=await renderContent(r),original=content.html(),$=load(page(r,content,metadata[r.id].description,metadata[r.id].title,groups));
  assert.deepEqual(observePageElements($,r,metadata[r.id]).failures,[]);
  assert.equal($('main h1').text(),r.h1??r.title);assert.equal($('main').length,1);
  assert.equal($('head meta[name=description]').attr('content'),metadata[r.id].description);
  assert.equal($('header nav').length,0);
  assert.equal($('header .site-brand').text(),'k41');
  assert.equal($('header .site-brand').attr('href'),url(rows[0]));
  assert.equal($('header .site-brand').attr('aria-label'),'k41 — SEO Playbook home');
  assert.equal($('header a').length,9);
  assert.equal($('[data-generated-search-link] a').length,0);
  assert.equal($('header .top-search').length,1);
  assert.equal($('header .local-clock').length,1);
  assert.equal($('header .home-repository').length,1);
  const headerChildren=$('header .header-inner').children();
  assert.equal(headerChildren.eq(2).hasClass('home-repository'),true);
  assert.equal(headerChildren.eq(3).hasClass('local-clock'),true);
  assert.equal($('nav.domain-sidebar').length,r.type==='root'?0:1);
  if(r.type==='root'){
   assert.equal($('.nav-crumb-bar').length,0);
   assert.equal($('[data-layout-sidebar-toggle]').length,0);
  }else{
   assert.equal($('body>.nav-crumb-bar').length,1);
   assert.equal($('.nav-crumb-bar').prev('.site-header').length,1);
   assert.equal($('.nav-crumb-bar').next('.page-frame').length,1);
   assert.equal($('.nav-crumb-bar nav.breadcrumbs').length,1);
   assert.equal($('main .breadcrumbs').length,0);
   assert.equal($('.layout-sidebar-toggle').attr('aria-controls'),'global-arc-sidebar');
   assert.equal($('.layout-sidebar-toggle').attr('aria-expanded'),'true');
   assert.equal($('.layout-sidebar-toggle').attr('aria-label'),'Hide sidebar');
   assert.equal($('#global-arc-sidebar').length,1);
  }
  if(r.type!=='root'){
   const parent=r.type==='topic'?rows.find(x=>x.type==='domain'&&x.route===r.parent):r;
   assert.equal($('.sidebar-content .nav-home a').attr('href'),url(rows[0]));
   assert.equal($('.domain-sidebar>details>summary').text(),'Knowledge navigation');
   assert.equal($('.sidebar-all-arcs>summary').text(),'All Arcs');
   assert.equal($('.sidebar-all-arcs[open]').length,0);
   assert.equal($('.sidebar-all-arcs-list a').length,rows.filter(x=>x.type==='domain').length);
   assert.equal($('.sidebar-current-arc>a').attr('href'),url(parent));
   assert.equal($('#sidebar-chapters').length,1);
   assert.deepEqual($('#sidebar-chapters li>a').map((_,e)=>$(e).attr('href')).get().sort(),topics(parent).map(url).sort());
   assert.equal($('[data-sidebar-toggle]').length,0);
   assert.equal($('#sidebar-arcs').length,0);
   if(r.type==='topic'){
    assert.equal($('.sidebar-current-arc a[aria-current="page"]').length,0);
    assert.equal($('#sidebar-chapters a[aria-current="page"]').attr('href'),url(r));
   }else{
    assert.equal($('.sidebar-current-arc a[aria-current="page"]').attr('href'),url(r));
    assert.equal($('#sidebar-chapters a[aria-current="page"]').length,0);
   }
  }
  const expectedFooter=[...footerPages].sort((a,b)=>a.title.localeCompare(b.title,'en'));
  assert.deepEqual($('footer nav a[href]').map((_,e)=>$(e).text()).get(),expectedFooter.map(p=>p.title));
  assert.deepEqual($('footer nav a[href]').map((_,e)=>$(e).attr('href')).get(),expectedFooter.map(p=>url(rows[0])+p.route));
  assert.equal($('.home-brand-row > .site-brand').length,1);
  assert.equal($('.repo-stat-label').length,6);
  assert.equal($('header .mobile-search-control summary[aria-label="Open search"]').length,1);
  assert.equal($('header .mobile-search-form[role="search"]').length,1);
  assert.equal($('header .mobile-more-control summary[aria-label="Open more options"]').length,1);
  assert.equal($('header .mobile-repository').attr('href'),'https://github.com/k41x0/SEO-Playbook');
  assert.equal($('header .mobile-local-clock').length,1);
  assert.deepEqual($('.mobile-more-control .repo-stat-label').map((_,el)=>$(el).text()).get(),['Watch','Fork','Star']);
  assert.deepEqual($('.repo-stat-count').map((_,el)=>$(el).attr('data-repo-metric')).get(),['subscribers_count','forks_count','stargazers_count','subscribers_count','forks_count','stargazers_count']);
  assert.equal($('header .home-repository').attr('href'),'https://github.com/k41x0/SEO-Playbook');
  assert.equal($('header .top-search').attr('aria-label'),'Search from navigation');
  assert.equal($('.footer-coffee').next('.footer-contribute').length,1);
  assert.equal($('.footer-contribute h2').text(),'No sacred claims. Better evidence.');
  assert.match($('.footer-contribute p').text(),/Bring evidence, propose a correction/);
  assert.equal($('.footer-contribute a.footer-pr-button').text(),'Submit a pull request');
  assert.equal($('.footer-contribute a.footer-pr-button').attr('href'),'https://github.com/k41x0/SEO-Playbook/pulls');
  assert.equal($('footer .footer-copyright').text(),'k41 © 2026');
  const authored=$('.knowledge-content [data-authored-navigation="1"]');
  if(r.type==='root'){
   assert.equal($('header .home-repository').attr('href'),'https://github.com/k41x0/SEO-Playbook');
   assert.equal($('.home-brand-row > .site-brand').length,1);
   assert.deepEqual($('.repo-stat-label').map((_,el)=>$(el).text()).get(),['Watch','Fork','Star','Watch','Fork','Star']);
   assert.deepEqual($('.repo-stat-count').map((_,el)=>$(el).attr('data-repo-metric')).get(),['subscribers_count','forks_count','stargazers_count','subscribers_count','forks_count','stargazers_count']);
   assert.deepEqual($('.repo-stat-count').map((_,el)=>$(el).text()).get(),['0','0','0','0','0','0']);
   assert.deepEqual($('.repo-stat').map((_,el)=>$(el).attr('href')).get(),['https://github.com/k41x0/SEO-Playbook/watchers','https://github.com/k41x0/SEO-Playbook/forks','https://github.com/k41x0/SEO-Playbook/stargazers','https://github.com/k41x0/SEO-Playbook/watchers','https://github.com/k41x0/SEO-Playbook/forks','https://github.com/k41x0/SEO-Playbook/stargazers']);
   assert.equal($('.footer-coffee').next('.footer-contribute').length,1);
   assert.equal($('.footer-coffee .support-coffee').length,1);
   assert.equal($('.footer-contribute .support-coffee').length,0);
   assert.equal($('header .search-shortcut').text(),'Ctrl K');
   assert.equal($('nav.toc').length,0);
   assert.equal(authored.length,1);
   assert.equal($('header .top-search').attr('action'),url(rows[0])+'search/');
   assert.equal($('header .top-search').attr('aria-label'),'Search from navigation');
   assert.equal($('.knowledge-content>h2').first().text(),'Understand Search. Question the Noise.');
   const heroSearch=$('#home-search');
   assert.equal(heroSearch.find('svg').length,0);
   assert.equal($('header .top-search input').attr('placeholder'),'Search or ask k41 Atlas');
   assert.equal(heroSearch.length,1);
   assert.equal(heroSearch.attr('action'),url(rows[0])+'search/');
   assert.equal(heroSearch.attr('aria-label'),'Search the Playbook');
   assert.equal(heroSearch.prev('h2').text(),'Understand Search. Question the Noise.');
   assert.equal($('.footer-coffee .support-coffee').text().trim(),'☕ Support k41 for some coffee');
   assert.equal($('footer .footer-copyright').text(),'k41 © 2026');
   assert.equal($('head title').text(),'SEO Playbook: Probably Not Another SEO Guru Guide by k41');
   assert.equal($('main h1').text(),'SEO Playbook: Probably Not Another SEO Guru Guide by k41');
   assert.equal($('head meta[name=description]').attr('content'),'SEO Playbook by k41 is an evidence-driven knowledge base for search engine optimization (SEO), search engines, information retrieval, and AI-powered search.');
   assert.deepEqual(authored.find('a[data-arc-explorer-link]').map((_,e)=>$(e).attr('href')).get(),rows.filter(t=>t.type==='domain').map(url));
   assert.equal(authored.find('a[data-arc-explorer-link][href="'+url(rows.find(t=>t.id==='domain:01'))+'"]').length,1);
   for(const arc of rows.filter(t=>t.type==='domain')){
    const number=arc.id.split(':')[1],a=authored.find('a[data-arc-explorer-link][href="'+url(arc)+'"]');
    assert.equal(a.find('.arc-number').text(),'Arc '+number);
    assert.equal(a.find('.arc-title').text(),arc.title.replace(/^(?:Domain\s+|Arc\s+)?\d{2}\s*[—–:-]\s*/i,''));
    assert.equal($('#'+a.attr('aria-describedby')).text(),metadata[arc.id].description);
    const item=a.parent(),panel=item.children('.arc-explorer-panel');
    assert.equal(item.children('button,.arc-explorer-toggle').length,0);
    assert.equal(panel.attr('id'),'arc-explorer-panel-'+number);assert.ok(!panel.is('[hidden]'));
    assert.equal(a.attr('role'),undefined);assert.equal(a.attr('aria-expanded'),undefined);
    assert.deepEqual(panel.find('.arc-explorer-chapters a').map((_,e)=>$(e).attr('href')).get(),topics(arc).map(url));
    assert.deepEqual(panel.find('.arc-explorer-chapters a').map((_,e)=>$(e).text()).get(),topics(arc).map(t=>'Chapter '+t.title.replace(/^Chapter\s+/i,'')));
    assert.equal(panel.find('.arc-explorer-count').text(),topics(arc).length+' '+(topics(arc).length===1?'Chapter':'Chapters'));
    assert.equal(panel.find('a.arc-explorer-open').attr('href'),url(arc));
   }
  }
  if(['domain:01','domain:02','domain:03','domain:04','domain:05','domain:06','domain:07','domain:08','domain:09','domain:10','domain:11','domain:12'].includes(r.id)){
   const isArc01=r.id==='domain:01',isArc02=r.id==='domain:02',isArc04=r.id==='domain:04',isArc05=r.id==='domain:05',isArc06=r.id==='domain:06',isArc07=r.id==='domain:07',isArc08=r.id==='domain:08',isArc09=r.id==='domain:09',isArc10=r.id==='domain:10',isArc11=r.id==='domain:11',isArc12=r.id==='domain:12',count=isArc12?7:isArc11?8:isArc10?13:isArc01?5:isArc05?9:isArc06?11:(isArc07||isArc08||isArc09)?10:r.id==='domain:03'?13:12;
   assert.equal($('main h1').text(),metadata[r.id].title);
   assert.equal(r.title,isArc01?'Arc 01 — SEO Fundamentals':isArc02?'Arc 02 — Search Engine Fundamentals':isArc04?'Arc 04 — Information Retrieval':isArc05?'Arc 05 — Keyword & Search Intent':isArc06?'Arc 06 — SERP & Search Features':isArc12?'Arc 12 — Off-Page SEO':isArc11?'Arc 11 — Internal Linking':isArc10?'Arc 10 — Technical SEO':isArc09?'Arc 09 — Semantic SEO':isArc08?'Arc 08 — Content SEO':isArc07?'Arc 07 — On-Page SEO':'Arc 03 — Search Engine Algorithms');
   assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
   assert.equal($('head title').text(),isArc01?'SEO Fundamentals: Understand Before You Optimize | k41':isArc02?'Search Engine Fundamentals: How Search Works | k41':isArc04?'Information Retrieval: How Information Is Found | k41':isArc05?'Keyword Research & Search Intent: Beyond Search Volume | k41':isArc06?'SERP Features: Beyond the Ten Blue Links | k41':isArc12?"Off-Page SEO: Backlinks, Digital PR & Reputation | k41":isArc11?"Internal Linking SEO: Build a Connected Website | k41":isArc10?"Technical SEO: Build for Crawling, Indexing & Performance | k41":isArc09?'Semantic SEO: Model Meaning, Not Just Keywords | k41':isArc08?'Content SEO: Beyond Keywords and Word Counts | k41':isArc07?'On-Page SEO: Beyond the Keyword Checklist | k41':'Search Engine Algorithms: How Search Ranking Works | k41');
   assert.equal(authored.length,1);
   assert.equal($('[data-generated-navigation="1"]').length,0);
   assert.equal(authored.attr('id'),'knowledge-discovery');
   assert.equal(authored.find('.chapter-index-entry').length,count);
   assert.equal($('nav.toc').length,0);
   assert.deepEqual(authored.find('h3 a').map((_,e)=>$(e).attr('href')).get(),topics(r).map(url));
   for(const chapter of topics(r))assert.equal(authored.find('a[href="'+url(chapter)+'"]').length,1,r.id+': discovery link '+chapter.id);
   assert.equal(authored.find('.chapter-index-entry p').length>=count*2,true);
   assert.ok(authored.hasClass('chapter-index'));
   assert.equal(authored.children('.chapter-index-count').text(),count+' Chapters');
   for(const chapter of topics(r)){
    const a=authored.find('h3 a[href="'+url(chapter)+'"]');
    assert.equal(a.text(),'Chapter '+chapter.title.replace(/^Chapter\s+/i,''));
    assert.equal(a.find('.chapter-index-number').text(),'Chapter '+chapter.id.split(':')[1]);
    assert.ok(a.parent().attr('id'));
   }
   if(isArc01){
    for(const id of ['domain-purpose','approach','knowledge-structure','scope-boundaries','documentation-standards','content-navigation','relationships-between-topics'])assert.equal($('[id="'+id+'"]').length,1);
   }else if(isArc02){
    assert.equal($('.knowledge-content h2#references').length,0);
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'How Do Search Engines Work?|Knowledge Architecture|How Search Engine Components Connect|Beyond Search Engine Fundamentals');
    for(const id of ['the-two-sides-of-a-search-engine','why-search-engine-fundamentals-matter-for-seo','content-preparation','query-time-processing','references'])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc04){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'What Is Information Retrieval?|Knowledge Architecture|How Information Retrieval Methods Connect|Beyond Information Retrieval');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ['domain-purpose','scope','knowledge-structure','information-retrieval-conceptual-model','canonical-ownership-cross-domain-integration'])assert.equal($('[id="'+id+'"]').length,1);
   }else if(isArc05){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Understand What People Search For—and Why|Knowledge Architecture|How Keyword Research Connects|Beyond Keyword Research');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ['domain-purpose','scope-and-ownership','domain-structure','research-principles','development-status','related-domains'])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc12){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Authority Is Earned, Not Manufactured|Knowledge Architecture|How Off-Page SEO Connects|Beyond Off-Page SEO|References');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ["language-and-canonical-versions","domain-purpose","scope-and-ownership","what-domain-12-owns","what-domain-12-does-not-own","canonical-boundary-rules","domain-structure","group-a--foundations-and-acquisition","group-b--earned-media-and-evaluation","group-c--risk-and-reputation","cross-domain-relationships","development-status","related-domains"])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc11){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'A Website Is a Network, Not a Collection of Pages|Knowledge Architecture|How Internal Linking Connects|Beyond Internal Linking|References');
    for(const id of ["language-and-canonical-versions","domain-purpose","scope-and-ownership","what-domain-11-owns","what-domain-11-does-not-own","canonical-boundary-rules","domain-structure","group-a--foundations-and-structural-design","group-b--navigation-and-contextual-linking","group-c--strategy-and-evaluation","group-d--maintenance","cross-domain-relationships","development-status","related-topics"])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc10){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Build a Website Search Engines Can Actually Process|Knowledge Architecture|How Technical SEO Connects|Beyond Technical SEO|References');
    for(const id of ["language-and-canonical-versions","domain-purpose","scope-and-ownership","what-domain-10-owns","what-domain-10-does-not-own","canonical-boundary-rules","domain-structure","group-a--technical-seo-foundations","group-b--crawling-indexability--url-management","group-c--rendering-mobile--performance","group-d--structured-data-diagnostics--quality-control","cross-domain-integration","technical-seo-working-model","research-and-evidence-principles"])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc09){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Understand the Subject Before You Optimize It|Knowledge Architecture|How Semantic SEO Connects|Beyond Semantic SEO');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ["language-and-canonical-versions","domain-purpose","scope-and-ownership","what-domain-09-owns","what-domain-09-does-not-own","canonical-boundary-rules","domain-structure","group-a--semantic-seo--entity-foundations","group-b--semantic-relationships--knowledge-representation","group-c--topical-modeling--coverage","group-d--semantic-information-architecture","audit-findings-and-boundary-decisions","topic-dependency-and-handoff-sequence","audit-conclusion","domain-workflow","inputs-and-outputs","typical-inputs","typical-outputs","research-and-modeling-principles","development-status","related-domains","references"])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc08){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Create Content Worth Discovering|Knowledge Architecture|How Content SEO Connects|Beyond Content SEO');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ["language-and-canonical-versions","domain-purpose","scope-and-ownership","what-domain-08-owns","what-domain-08-does-not-own","canonical-boundary-rules","domain-structure","group-a--foundations","group-b--content-planning--development","group-c--content-creation--quality","group-d--content-optimization--lifecycle","cross-domain-integration","research-and-documentation-principles","development-status","related-domains","references"])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc07){
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Understand the Page Before You Optimize It|Knowledge Architecture|How On-Page SEO Connects|Beyond On-Page SEO');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ['language-and-canonical-versions','domain-purpose','scope-and-ownership','domain-structure','cross-domain-integration','research-and-documentation-principles','development-status','related-domains','references'])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else if(isArc06){
     assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'Understand What Search Engines Actually Show You|Knowledge Architecture|How SERP Features Connect|Beyond SERP Features');
     for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
    for(const id of ['domain-purpose','scope-and-ownership','domain-structure','documentation-and-research-principles','related-domains','development-status'])assert.equal($('[id="'+id+'"][data-legacy-anchor="1"]').length,1);
   }else{
    assert.equal($('.knowledge-content h2').map((_,e)=>$(e).text()).get().join('|'),'How Do Search Engines Rank Results?|Knowledge Architecture|How Ranking Systems Connect|Beyond Search Engine Algorithms');
    for(const card of authored.find('.chapter-index-entry').toArray())assert.equal($(card).children('h3').length,1);
   }
  }else if(r.type==='domain'){
   const index=$('[data-generated-navigation="1"]');
   assert.equal(index.length,1);assert.ok(index.hasClass('chapter-index'));
   assert.equal(index.children('.chapter-index-count').text(),topics(r).length+' Chapters');
   assert.deepEqual(index.find('a[href]').map((_,e)=>$(e).attr('href')).get().sort(),topics(r).map(url).sort());
   for(const chapter of topics(r))assert.equal(index.find('a[href="'+url(chapter)+'"]').text(),chapter.title);
   assert.equal($('nav.toc').length,0);
  }
  if(r.id.startsWith('topic:12.')){
   assert.equal($('main h1').text(),metadata[r.id].title);
   assert.equal($('head title').text(),metadata[r.id].title);
   assert.match(r.title,/^12\.\d+ — /);
   assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
   const aliases={"topic:12.1":"121--off-page-seo-fundamentals-and-external-signals","topic:12.2":"122--link-earning-and-ethical-link-acquisition","topic:12.3":"123--link-prospecting-outreach-and-relationship-development","topic:12.4":"124--digital-pr-and-earned-media","topic:12.5":"125--backlink-profile-analysis-and-link-evaluation","topic:12.6":"126--link-spam-policies-risk-and-remediation","topic:12.7":"127--brand-mentions-and-off-site-reputation"};
   assert.equal($('[id="'+aliases[r.id]+'"][data-legacy-anchor="1"]').length,1);
  }
  if(r.id.startsWith('topic:06.')){
   assert.match(r.title,/^06\.\d+ — /);
   assert.notEqual(r.h1,r.title);
   assert.equal($('h2#related-chapters').length,1);
   assert.equal($('#related-topics[data-legacy-anchor="1"]').length,1);
  }
  if(r.id==='topic:06.11'){
   for(const alias of ['0611--ai-powered-serp-features--search-experiences','related-topics','scope'])assert.equal($('[id="'+alias+'"][data-legacy-anchor="1"]').length,1);
  }
  if(r.id==='topic:01.1'){
   assert.equal($('main h1').text(),metadata[r.id].title);
   assert.equal(r.title,'01.1 — SEO Core Concepts');
   assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
   assert.equal($('main table').length,2);
   assert.equal($('nav.toc').length,1);
   for(const id of ["2-what-is-the-goal-of-seo","3-how-does-seo-work-in-the-search-ecosystem","4-seo-and-organic-search","5-what-does-seo-include","seo-and-generative-ai-search","6-what-seo-is-not","seo-is-not-a-ranking-guarantee","seo-is-not-just-keyword-placement","seo-is-not-buying-organic-rankings","seo-is-not-unlimited-manipulation","seo-is-not-a-one-time-task","7-mental-model-seo-as-a-connection","related-topics"])assert.equal($('[id="'+id+'"]').length,1);
  }
  if(r.id==='topic:01.2'){
   assert.equal($('main h1').text(),metadata[r.id].title);
   assert.equal(r.title,'01.2 — Search Visibility');
   assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
   assert.equal($('main table').length,5);
   assert.equal($('nav.toc').length,1);
   for(const id of ["2-search-visibility-is-not-ranking","4-dimensions-that-provide-visibility-context","5-query-visibility-and-page-visibility","social-and-video-platform-visibility-in-google-search","6-search-visibility-in-a-changing-serp","7-how-to-read-search-visibility-changes","do-not-compare-periods-carelessly","8-search-visibility-data-limitations","9-search-visibility-and-seo-value","related-topics"])assert.equal($('[id="'+id+'"]').length,1);
  }
  if(r.id==='topic:01.3'){
   assert.equal($('main h1').text(),metadata[r.id].title);
   assert.equal(r.title,'01.3 — SEO Ecosystem');
   assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
   assert.equal($('main table').length,4);
   assert.equal($('nav.toc').length,1);
   for(const id of ["2-the-main-participants","3-how-the-participants-connect","33-incentives-are-not-identical","4-the-search-ecosystem-is-not-just-google","5-organic-search-paid-search-and-other-discovery-channels","6-where-seo-fits-in-the-ecosystem","7-common-misunderstandings","seo-is-just-about-google","the-seo-team-controls-everything-that-affects-rankings","more-tools-mean-better-seo","paid-ads-improve-organic-rankings","every-search-platform-works-like-google","every-user-interaction-is-a-ranking-signal","related-topics"])assert.equal($('[id="'+id+'"]').length,1);
  }
  restoreAuthoredContent($,$('.knowledge-content'));
  assert.equal($('.knowledge-content').html(),original);
 });
}
test('generated discovery ID collision fails closed',()=>{
 assert.throws(()=>presentContent(rows[0],load('<h2 id="knowledge-discovery">Existing</h2>',null,false),new Map()),/conflicts/);
});

test('reviewed Arc Chapter discovery fails closed for missing or reordered inventory',async()=>{
 for(const id of ['domain:01','domain:02','domain:03','domain:04','domain:05','domain:06','domain:07','domain:08','domain:09','domain:10','domain:11']){
  const r=rows.find(t=>t.id===id),$=await renderContent(r);
  $('h3 a').first().attr('href',url(topics(r)[1]));
  assert.throws(()=>presentContent(r,$,new Map()),/inventory mismatch/);
 }
});

// Supporting pages are deliberately scoped; FAQ is retired pending demonstrated reader need.
test('supporting navigation excludes the retired FAQ scaffold',()=>{assert.deepEqual(footerPages.map(p=>p.route),['references/','editorial-policy/','about/','disclaimer/','ecosystem/','privacy-policy/']);});

test('contextual chapter links outside discovery preserve authored content without duplicating discovery',async()=>{
 const r=rows.find(t=>t.id==='domain:05'),chapter=topics(r).find(t=>t.id==='topic:05.4'),href=url(chapter),source=await renderContent(r);
 const {metadata}=loadMetadata(rows),$=load(page(r,source,metadata[r.id].description,metadata[r.id].title,new Map()));
 assert.equal($('#knowledge-discovery a[href="'+href+'"]').length,1);
 assert.ok($('.knowledge-content a[href="'+href+'"]').length>1);
 const duplicate=await renderContent(r);
 duplicate('h3 a[href="'+href+'"]').parent().after('<p><a href="'+href+'">Duplicate discovery link</a></p>');
 assert.throws(()=>presentContent(r,duplicate,new Map()),/inventory mismatch/);
});

test('utility pages share the global header and footer',()=>{
 const $=load(utilityBody('<h1>Example</h1>'));
 assert.equal($('header .top-search').attr('action'),url(rows[0])+'search/');
 assert.equal($('header .local-clock').length,1);
 assert.equal($('.repo-stat-count').length,6);
 assert.equal($('.home-repository').length,1);
 assert.equal($('.footer-pr-button').length,1);
 assert.equal($('.footer-contribute h2').text(),'No sacred claims. Better evidence.');
 assert.deepEqual($('footer nav a').map((_,e)=>$(e).text()).get(),[...footerPages].sort((a,b)=>a.title.localeCompare(b.title,'en')).map(p=>p.title));
 assert.equal($('footer a[href="'+url(rows[0])+'about/"]').text(),'About');
 assert.equal($('script[src="'+url(rows[0])+'assets/presentation.js"]').length,1);
});

// Match the production build's supporting-page input shape (no inventory id).
test('all supporting Markdown pages render without a knowledge inventory id',async()=>{
 for(const p of footerPages){
  const body=fs.readFileSync(root+'/'+p.source,'utf8');
  const $=await renderContent({f:p.source,body,type:'utility',route:p.route});
  assert.ok($.root().text().trim(),p.source);
  assert.equal($('h1').length,0,p.source);
 }
});

test('global topbar and documentation linework are scoped to presentation CSS',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.match(css,/\.site-header \.header-inner\{\s*width:100%;\s*max-width:none;/);
 assert.match(css,/\.page-domain \.topic-discovery\.chapter-index\{/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\) \.page-frame>main::before/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\) \.knowledge-content>h2/);
});

test('mobile topbar menus and footer presentation are scoped to responsive CSS',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.match(css,/\.mobile-search-control,\.mobile-more-control\{display:none\}/);
 assert.match(css,/:is\(body,\.page-root\) \.mobile-more-panel \.repo-stats/);
 assert.match(css,/:is\(body,\.page-root\) \.home-footer nav\{/);
});

test('collapse mechanics fully remove the sidebar rail and restore it on toggle',()=>{
 const js=fs.readFileSync(new URL('./assets/presentation.js',import.meta.url),'utf8');
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.match(js,/navPanel\.hidden=!opened/);
 assert.match(js,/if\(panelDetails\)panelDetails\.open=opened/);
 assert.match(css,/#global-arc-sidebar\[hidden\]\{display:none!important\}/);
 assert.match(css,/\.docs-sidebar-hidden\{\s*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.docs-sidebar-hidden \.page-frame>main/);
});
test('mobile GitHub stats retain visible labels and equal-width three-card grid',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.match(css,/\.mobile-more-panel \.repo-stats\{\s*display:grid;\s*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.mobile-more-panel \.repo-stat-label\{[\s\S]*?clip-path:none;/);
 assert.match(css,/\.mobile-more-panel \.mobile-repository\{/);
});

test('desktop Arc and Chapter main content sits close to the navigation rail',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.match(css,/@media\(min-width:960px\)\{\s*:is\(\.page-domain,\.page-topic\)\{\s*--docs-rail-width:clamp\(14\.5rem,19vw,18rem\)/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\) \.page-frame>main\{\s*margin-inline:0;\s*max-width:none;/);
 assert.match(css,/\.page-topic \.page-frame>main\{\s*justify-content:start;/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\)\.docs-sidebar-hidden \.page-frame>main\{\s*margin-inline:0;\s*max-width:none;/);
});


test('Arc and Chapter document canvases use a real responsive square background grid',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 const grid=css.slice(css.indexOf('/* GitHub Docs-inspired background GRID'));
 assert.ok(grid.startsWith('/* GitHub Docs-inspired background GRID'));
 assert.match(grid,/:is\(\.page-domain,\.page-topic\) \.page-frame>main::before\{/);
 assert.match(grid,/:is\(\.page-domain,\.page-topic\) \.page-frame>main::after\{/);
 assert.equal((grid.match(/linear-gradient\(to right,var\(--docs-grid-stroke\) 1px,transparent 1px\)/g)||[]).length,2);
 assert.equal((grid.match(/linear-gradient\(to bottom,var\(--docs-grid-stroke\) 1px,transparent 1px\)/g)||[]).length,2);
 assert.match(grid,/background-size:var\(--docs-grid-cell\) var\(--docs-grid-cell\)/);
 assert.match(grid,/mask-image:radial-gradient\(ellipse at 84% 14%/);
 assert.match(grid,/@media\(max-width:959px\)/);
 assert.match(grid,/--docs-grid-cell:56px/);
 assert.match(grid,/\.page-frame>main::after\{\s*display:none;/);
});

test('Arc and Chapter TOC respects original headings while using the three-rail layout',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 const js=fs.readFileSync(new URL('./assets/presentation.js',import.meta.url),'utf8');
 assert.match(css,/GitHub Docs three-rail document layout/);
 assert.match(css,/@media\(min-width:1200px\)\{\s*:is\(\.page-domain,\.page-topic\) \.page-frame>main:has\(>nav\.toc\)/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) var\(--docs-toc-rail\)/);
 assert.match(css,/\.page-frame>main:has\(>nav\.toc\)::after/);
 assert.match(css,/\.toc li a\[aria-current="location"\]/);
 assert.match(css,/\.page-frame>#global-arc-sidebar::before/);
 assert.match(js,/getPropertyValue\('--docs-scroll-offset'\)/);
});

test('Arc hubs never render On this page while Chapters preserve their in-page TOC',async()=>{
 const {metadata}=loadMetadata(rows);
 const arc=rows.find(r=>r.id==='domain:07'),chapter=rows.find(r=>r.id==='topic:07.5');
 const arcHtml=load(page(arc,await renderContent(arc),metadata[arc.id].description,metadata[arc.id].title));
 const chapterHtml=load(page(chapter,await renderContent(chapter),metadata[chapter.id].description,metadata[chapter.id].title));
 assert.equal(arcHtml('main>nav.toc').length,0);
 assert.equal(arcHtml('#knowledge-discovery').length,1);
 assert.equal(chapterHtml('main>nav.toc').length,1);
 assert.equal(chapterHtml('main>nav.toc a[href^="#"]').length>0,true);
});


test('Arc and Chapter sidebar keeps current Arc chapters beside independent native All Arcs',async()=>{
 const {metadata}=loadMetadata(rows);
 for(const id of ['domain:01','domain:07','domain:08','domain:09','domain:10','domain:11','topic:07.5']){
  const r=rows.find(x=>x.id===id),parent=r.type==='topic'?rows.find(x=>x.type==='domain'&&x.route===r.parent):r;
  const $=load(page(r,await renderContent(r),metadata[r.id].description,metadata[r.id].title));
  assert.equal($('nav.domain-sidebar').length,1);
  assert.equal($('.sidebar-all-arcs>summary').text(),'All Arcs');
  assert.equal($('.sidebar-all-arcs[open]').length,0);
  assert.equal($('#sidebar-chapters li>a').length,topics(parent).length);
  assert.equal($('.sidebar-all-arcs-list a').length,rows.filter(x=>x.type==='domain').length);
  assert.equal($('.sidebar-current-arc>a').attr('href'),url(parent));
  assert.equal($('nav.toc').length,r.type==='domain'?0:1);
 }
 const js=fs.readFileSync(new URL('./assets/presentation.js',import.meta.url),'utf8');
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.doesNotMatch(js,/querySelector\('\[data-sidebar-toggle\]'\)/);
 assert.match(js,/requestAnimationFrame\(revealActiveChapter\)/);
 assert.match(css,/\.sidebar-all-arcs>summary/);
 assert.match(css,/\.sidebar-current-arc a\[aria-current="page"\]/);
 assert.match(css,/\.sidebar-chapter-links li a\[aria-current="page"\]/);
});


test('knowledge page typography uses the full article measure without removing the TOC',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/max-width:(?:25ch|34ch|88ch|min\(100%,75ch\))/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\) \.knowledge-content\{\s*width:100%;\s*max-width:100%;/);
 assert.match(css,/:is\(\.page-domain,\.page-topic\) \.page-frame>main>h1\{\s*width:100%;\s*min-width:0;\s*max-width:100%;/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) var\(--docs-toc-rail\)/);
});


test('unified Arc disclosure and mobile Chapter table layout preserve native fallback',()=>{
 const css=fs.readFileSync(new URL('./assets/site.css',import.meta.url),'utf8');
 const js=fs.readFileSync(new URL('./assets/presentation.js',import.meta.url),'utf8');
 assert.doesNotMatch(css,/\.arc-explorer-toggle\b/);
 assert.match(js,/link\.setAttribute\('role','button'\)/);
 assert.match(js,/event\.preventDefault\(\);setActive/);
 assert.match(css,/\.page-topic \.knowledge-content \.scroll>table:has\(>thead>tr>th:nth-child\(2\)\) :is\(th,td\)\{min-width:9rem\}/);
 assert.match(css,/white-space:normal;overflow-wrap:anywhere;word-break:normal/);
});

// Arc 08 metadata alignment retains canonical labels and legacy Chapter-title fragments.
test('Arc 08 Chapter title identity and compatibility',async()=>{
 const {metadata}=loadMetadata(rows);
 for(const [id,alias] of Object.entries({"topic:08.1":"081--introduction-to-content-seo","topic:08.2":"082--content-strategy--governance","topic:08.3":"083--content-planning--portfolio-management","topic:08.4":"084--content-briefs--editorial-specifications","topic:08.5":"085--content-outlining--information-development","topic:08.6":"086--content-creation--production-workflow","topic:08.7":"087--editorial-review-accuracy--quality-assurance","topic:08.8":"088--content-optimization--revision","topic:08.9":"089--content-maintenance-updating--lifecycle-management","topic:08.10":"0810--content-inventory--editorial-auditing"})){
  const r=rows.find(t=>t.id===id),source=await renderContent(r),$=load(page(r,source,metadata[id].description,metadata[id].title,new Map()));
  assert.equal($('main h1').text(),metadata[id].title);
  assert.equal($('head title').text(),metadata[id].title);
  assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
  assert.equal($('[id="'+alias+'"][data-legacy-anchor="1"]').length,1);
 }
});

// Arc 09 metadata alignment preserves stable navigation labels and former Chapter-title fragments.
test('Arc 09 Chapter title identity and compatibility',async()=>{
 const {metadata}=loadMetadata(rows);
 for(const [id,alias] of Object.entries({"topic:09.1":"091--introduction-to-semantic-seo","topic:09.2":"092--entity-fundamentals--entity-identification","topic:09.3":"093--entity-attributes-identity--disambiguation","topic:09.4":"094--semantic-relationships--relationship-modeling","topic:09.5":"095--ontologies-taxonomies--controlled-vocabularies","topic:09.6":"096--knowledge-graphs--knowledge-representation","topic:09.7":"097--topical-modeling--knowledge-domains","topic:09.8":"098--topical-coverage--semantic-completeness","topic:09.9":"099--semantic-information-architecture-for-websites","topic:09.10":"0910--semantic-model-validation-maintenance--governance"})){
  const r=rows.find(t=>t.id===id),source=await renderContent(r),$=load(page(r,source,metadata[id].description,metadata[id].title,new Map()));
  assert.equal($('main h1').text(),metadata[id].title);
  assert.equal($('head title').text(),metadata[id].title);
  assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
  assert.equal($('[id="'+alias+'"][data-legacy-anchor="1"]').length,1);
 }
});

// Arc 10 Chapter metadata alignment retains canonical labels and former title fragments.
test('Arc 10 Chapter title identity and compatibility',async()=>{
 const {metadata}=loadMetadata(rows);
 const arc=rows.find(r=>r.id==='domain:10');
 assert.equal(topics(arc).length,13);
 for(const [id,alias] of Object.entries({"topic:10.1":"101--introduction-to-technical-seo","topic:10.2":"102--website-architecture--url-structure","topic:10.3":"103--crawlability--crawl-management","topic:10.4":"104--robotstxt--crawler-access-control","topic:10.5":"105--xml-sitemaps--url-discovery-support","topic:10.6":"106--indexability-canonicalization--duplicate-url-management","topic:10.7":"107--http-status-codes-redirects--url-migration","topic:10.8":"108--javascript-seo--rendering-optimization","topic:10.9":"109--mobile-seo--responsive-technical-implementation","topic:10.10":"1010--website-performance--core-web-vitals","topic:10.11":"1011--structured-data-implementation--validation","topic:10.12":"1012--server-logs-crawl-diagnostics--technical-monitoring","topic:10.13":"1013--technical-seo-auditing--quality-assurance"})){
  const r=rows.find(t=>t.id===id),source=await renderContent(r);
  assert.equal(r.h1,metadata[id].title);
  assert.match(r.title,/^10\.\d+ — /);
  assert.equal(source('[id="'+alias+'"][data-legacy-anchor="1"]').length,1);
  const $=load(page(r,source,metadata[id].description,metadata[id].title,new Map()));
  assert.equal($('main h1').text(),metadata[id].title);
  assert.equal($('head title').text(),metadata[id].title);
  assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
 }
});

// Arc 11 Chapter metadata alignment retains canonical labels and former title fragments.
test('Arc 11 Chapter title identity and compatibility',async()=>{
 const {metadata}=loadMetadata(rows);
 const arc=rows.find(r=>r.id==='domain:11');
 assert.equal(topics(arc).length,8);
 for(const [id,alias] of Object.entries({"topic:11.1":"111--internal-linking-fundamentals-and-principles","topic:11.2":"112--internal-link-architecture-and-structural-design","topic:11.3":"113--navigation-links-menus-and-breadcrumbs","topic:11.4":"114--contextual-internal-linking-and-anchor-text","topic:11.5":"115--internal-link-strategy-and-page-prioritization","topic:11.6":"116--orphan-pages-link-depth-and-link-coverage","topic:11.7":"117--internal-link-auditing-and-analysis","topic:11.8":"118--internal-link-maintenance-and-governance"})){
  const r=rows.find(t=>t.id===id),source=await renderContent(r);
  assert.equal(r.h1,metadata[id].title);
  assert.match(r.title,/^11\.\d+ — /);
  assert.equal(source('[id="'+alias+'"][data-legacy-anchor="1"]').length,1);
  const $=load(page(r,source,metadata[id].description,metadata[id].title,new Map()));
  assert.equal($('main h1').text(),metadata[id].title);
  assert.equal($('head title').text(),metadata[id].title);
  assert.equal($('nav.breadcrumbs [aria-current=page]').text(),r.title);
 }
});
