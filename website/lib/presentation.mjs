import {load} from 'cheerio';
import {rows,base,esc,url,link} from './inventory.mjs';
import {loadMetadata} from './metadata.mjs';
const authoredChapterEnds=new Map([['domain:01','how-the-fundamentals-connect'],['domain:02','how-search-engine-components-connect'],['domain:03','how-ranking-systems-connect'],['domain:04','how-information-retrieval-methods-connect'],['domain:05','how-keyword-research-connects'],['domain:06','how-serp-features-connect'],['domain:07','how-on-page-seo-connects']]);
const sort=(a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true});
const domains=()=>rows.filter(r=>r.type==='domain').sort(sort);
export const topics=domain=>rows.filter(r=>r.type==='topic'&&r.parent===domain.route).sort(sort);

const repoStat=(metric,label,route,icon)=>'<a class="repo-stat" href="https://github.com/k41x0/SEO-Playbook/'+route+'" title="View '+label.toLowerCase()+' on GitHub"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg><span class="repo-stat-label">'+label+'</span><span class="repo-stat-count" data-repo-metric="'+metric+'">0</span></a>';
const homeRepoStats='<div class="repo-stats" role="group" aria-label="GitHub repository activity">'+
 repoStat('subscribers_count','Watch','watchers','<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>')+
 repoStat('forks_count','Fork','forks','<circle cx="6" cy="4" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="20" r="2"/><path d="M6 6v12M18 8v3a5 5 0 0 1-5 5H6"/>')+
 repoStat('stargazers_count','Star','stargazers','<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2Z"/>')+
 '</div>';
export function siteHeader(){
 return '<a class="skip" href="#main">Skip to content</a><header class="site-header"><div class="header-inner">'+
  '<div class="home-brand-row"><a class="site-brand" href="'+esc(url(rows[0]))+'" aria-label="k41 — SEO Playbook home">k41</a>'+homeRepoStats+'</div>'+
  '<form class="top-search" action="'+esc(base+'/search/')+'" role="search" aria-label="Search from navigation">'+
   '<svg class="top-search-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg><input type="search" name="q" aria-label="Search knowledge" placeholder="Search or ask k41 Atlas" maxlength="300"><kbd class="search-shortcut" aria-hidden="true">Ctrl K</kbd><button type="submit">Search</button></form>'+
  '<a class="home-repository" href="https://github.com/k41x0/SEO-Playbook" aria-label="SEO Playbook on GitHub"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.15a10.75 10.75 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.62 1.55.23 2.7.12 2.98.72.79 1.15 1.79 1.15 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.1c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z"/></svg></a>'+
  '<time class="local-clock" aria-label="Local time" hidden></time>'+
  '<details class="mobile-search-control"><summary aria-label="Open search" title="Search"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg></summary><div class="mobile-search-panel"><form class="mobile-search-form" action="'+esc(base+'/search/')+'" role="search" aria-label="Mobile site search"><input type="search" name="q" aria-label="Search knowledge" placeholder="Search the Playbook…" maxlength="300"><button type="submit">Search</button></form></div></details>'+
  '<details class="mobile-more-control"><summary aria-label="Open more options" title="More options"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></summary><div class="mobile-more-panel"><a class="mobile-repository" href="https://github.com/k41x0/SEO-Playbook" aria-label="SEO Playbook repository on GitHub"><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-2.1c-3.13.68-3.79-1.33-3.79-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 1.72 2.63 1.22 3.27.93.1-.73.39-1.22.71-1.5-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.09 1.15a10.75 10.75 0 0 1 5.63 0c2.15-1.45 3.09-1.15 3.09-1.15.62 1.55.23 2.7.12 2.98.72.79 1.15 1.79 1.15 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.03.76 2.08v3.1c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z"/></svg><span>GitHub repository</span></a>'+homeRepoStats+'<div class="mobile-menu-clock"><span>Local time</span><time class="mobile-local-clock" aria-label="Local time" hidden></time></div></div></details>'+
 '</div></header>';
}
export const footerPages=[
 {
  "route": "references/",
  "indexable": true,
  "source": "REFERENCES.md",
  "title": "References",
  "h1": "SEO Playbook: References & Research Sources | k41",
  "documentTitle": "SEO Playbook: References & Research Sources | k41",
  "description": "Explore SEO research papers, official search engine documentation, technical standards, and research sources cited throughout SEO Playbook by k41."
 },
 {
  "route": "editorial-policy/",
  "indexable": true,
  "source": "EDITORIAL-POLICY.md",
  "title": "Editorial Policy",
  "h1": "SEO Playbook: Editorial Policy & Research Standards | k41",
  "documentTitle": "SEO Playbook: Editorial Policy & Research Standards | k41",
  "description": "Learn how SEO-Playbook by k41 researches, evaluates, writes, and maintains SEO knowledge through evidence-based editorial standards and transparent practices."
 },
 {
  "route": "about/",
  "indexable": true,
  "source": "ABOUT-K41.md",
  "title": "About",
  "h1": "SEO Playbook: About k41 — Identity & Philosophy",
  "documentTitle": "SEO Playbook: About k41 — Identity & Philosophy",
  "description": "Discover k41, an independent digital identity exploring technology, knowledge engineering, and AI, and the philosophy behind the creation of SEO-Playbook."
 },
 {
  "route": "disclaimer/",
  "indexable": true,
  "source": "DISCLAIMER.md",
  "title": "Disclaimer",
  "h1": "SEO Playbook: Disclaimer & Limitations of Use | k41",
  "documentTitle": "SEO Playbook: Disclaimer & Limitations of Use | k41",
  "description": "Understand the scope, limitations, and responsible use of SEO-Playbook by k41, including SEO advice, research findings, data, and search performance claims."
 },
 {
  "route": "ecosystem/",
  "source": "ECOSYSTEM.md",
  "title": "Ecosystem",
  "description": "An introduction to the k41 digital ecosystem and the role of SEO Playbook."
 },
 {
  "route": "privacy-policy/",
  "source": "PRIVACY-POLICY.md",
  "title": "Privacy Policy",
  "h1": "SEO Playbook: Privacy Policy & Cookie Usage | k41",
  "documentTitle": "SEO Playbook: Privacy Policy & Cookie Usage | k41",
  "description": "Learn how SEO-Playbook by k41 uses cookies, Google Tag Manager, and Google Analytics, processes website usage data, and respects your privacy choices."
 }
];
export function siteFooter(){
 const links=[...footerPages].sort((a,b)=>a.title.localeCompare(b.title,'en'))
  .map(p=>'<a href="'+esc(base+'/'+p.route)+'">'+esc(p.title)+'</a>').join('');
 return '<footer class="site-footer"><div class="footer-inner home-footer">'+
  '<aside class="footer-coffee" aria-label="Support k41"><p class="support-coffee"><span aria-hidden="true">☕</span> Support k41 for some coffee</p></aside>'+
  '<section class="footer-contribute"><h2>No sacred claims. Better evidence.</h2>'+
   '<p>Found a weak claim, an outdated source, or an explanation that misses the point? Challenge it. Bring evidence, propose a correction, and help make the Playbook sharper.</p>'+
   '<a class="footer-pr-button" href="https://github.com/k41x0/SEO-Playbook/pulls">Submit a pull request</a></section>'+
  '<nav aria-label="Footer navigation"><h2>Learn more about k41</h2>'+links+'</nav>'+
 '</div><div class="footer-copyright">k41 © 2026</div></footer>';
}
export function groupTopics($,children){
 const found=[],byUrl=new Map(children.map(t=>[url(t),t]));let group=null;
 for(const e of $.root().children().toArray()){
  const el=$(e);
  if(el.is('h2,h3')){group=null;if(/^Group\s+[A-Z]\s*[—–:-]/i.test(el.text().trim())){group={label:el.text().trim(),items:[]};found.push(group)}}
  if(group&&!el.is('h2,h3'))for(const a of el.find('a[href]').toArray()){
   const child=byUrl.get($(a).attr('href'));if(child&&!group.items.some(t=>t.id===child.id))group.items.push(child);
  }
 }
 const assigned=found.flatMap(g=>g.items.map(t=>t.id));
 return found.length&&found.every(g=>g.items.length)&&assigned.length===children.length&&new Set(assigned).size===children.length?found:[{label:null,items:[...children].sort(sort)}];
}
const navLink=(r,current)=>'<a href="'+esc(url(r))+'"'+(r.id===current.id?' aria-current="page"':'')+'>'+esc(r.title)+'</a>';
const groupList=(groups,current)=>groups.map(g=>(g.label?'<p class="nav-group">'+esc(g.label)+'</p>':'')+'<ul>'+g.items.map(t=>'<li>'+navLink(t,current)+'</li>').join('')+'</ul>').join('');
export function sideNavigation(r,groups){
 if(r.type==='root')return '';
 const parent=r.type==='topic'?rows.find(t=>t.type==='domain'&&t.route===r.parent):r;
 if(!parent)throw Error('Sidebar parent Arc is missing: '+r.id);
 const home='<p class="nav-home"><a href="'+esc(url(rows[0]))+'">Homepage</a></p>';
 // Keep all approved Arc destinations in the initial HTML. A native details
 // element adds progressive disclosure without replacing the current Arc list.
 const arcs='<details class="sidebar-all-arcs"><summary>All Arcs</summary><div class="sidebar-all-arcs-list">'+groupList([{label:null,items:domains()}],rows[0])+'</div></details>';
 const activeParent='<a href="'+esc(url(parent))+'"'+(r.type==='domain'?' aria-current="page"':'')+'>'+esc(parent.title)+'</a>';
 const chapters=groupList(groups.get(parent.id)||[{label:null,items:topics(parent)}],r);
 const current='<section class="sidebar-current-section" aria-label="Current Arc chapters"><p class="sidebar-current-arc">'+activeParent+'</p><div id="sidebar-chapters" class="sidebar-chapter-links">'+chapters+'</div></section>';
 return '<nav id="global-arc-sidebar" class="domain-sidebar" aria-label="Arc navigation"><details data-desktop-open="domain"><summary>Knowledge navigation</summary><div class="sidebar-content">'+home+arcs+current+'</div></details></nav>';
}
// Split only the literal public label; never infer a new navigation title.
function chapterIndexLabel(label){
 const m=label.match(/^((?:Chapter\s+)?\d{2}\.\d+)(\s+[—–:-]\s+)(.+)$/u);
 if(!m)return '<span class="chapter-index-title">'+esc(label)+'</span>';
 return '<span class="chapter-index-number">'+esc(m[1])+'</span><span class="chapter-index-separator">'+esc(m[2])+'</span><span class="chapter-index-title">'+esc(m[3])+'</span>';
}
const chapterIndexCount=children=>'<p class="chapter-index-count" data-generated-chapter-index-count="1">'+children.length+' '+(children.length===1?'Chapter':'Chapters')+'</p>';
const chapterIndexList=groups=>groups.map(g=>(g.label?'<p class="nav-group">'+esc(g.label)+'</p>':'')+'<ul>'+g.items.map(t=>'<li class="chapter-index-entry"><a class="chapter-index-link" href="'+esc(url(t))+'">'+chapterIndexLabel(t.title)+'</a></li>').join('')+'</ul>').join('');
// Remove only generated index decoration and navigation wrappers for authored-fidelity checks.
export function restoreAuthoredContent($,scope){
 scope.find('[data-generated-navigation="1"], [data-generated-home-search="1"]').remove();
 scope.find('[data-generated-arc-preview], [data-generated-search-link]').remove();
 scope.find('a[data-arc-explorer-link]').each((_,el)=>{
  const a=$(el),label=a.find('.arc-number').text()+' — '+a.find('.arc-title').text();
  a.text(label).removeAttr('data-arc-explorer-link').removeAttr('class').removeAttr('aria-describedby');
  a.parent().removeAttr('class').removeAttr('role');
 });
 scope.find('[data-arc-explorer-list]').removeAttr('data-arc-explorer-list').removeAttr('role');
 scope.find('[data-generated-chapter-index-count="1"]').remove();
 scope.find('a[data-chapter-index-label="1"]').each((_,el)=>{const a=$(el);a.text(a.text()).removeAttr('data-chapter-index-label');});
 scope.find('[data-generated-chapter-index-entry="1"]').each((_,el)=>$(el).replaceWith($(el).contents()));
 const authored=scope.find('[data-authored-navigation="1"]');
 if(authored.length)authored.replaceWith(authored.contents());
}
export function presentContent(r,$,groups){
 const source=$.html()||'';let body=load(source,null,false);
 if(r.type==='root'){
  if(body('[id="knowledge-discovery"]').length)throw Error('Generated discovery ID conflicts with authored content: '+r.id);
  const heading=body.root().children('h2#knowledge-architecture');
  const list=heading.nextAll('ul').first();
  const actual=list.find('a[href]').map((_,e)=>body(e).attr('href')).get();
  const expected=domains().map(url);
  if(heading.length!==1||list.length!==1||JSON.stringify(actual)!==JSON.stringify(expected))throw Error('Authored root Arc navigation mismatch: '+r.id);
  const headingHtml=heading.toString(),listHtml=list.toString(),start=source.indexOf(headingHtml),listStart=source.indexOf(listHtml,start+headingHtml.length);
  if(start<0||listStart<0)throw Error('Authored root Arc markup mismatch: '+r.id);
  const end=listStart+listHtml.length;
  // Wrap the exact serialized range, including inter-element whitespace, so unwrapping preserves authored fidelity.
  body=load(source.slice(0,start)+'<nav id="knowledge-discovery" class="knowledge-discovery domain-discovery" aria-label="Knowledge navigation" data-authored-navigation="1">'+source.slice(start,end)+'</nav>'+source.slice(end),null,false);
  const {metadata}=loadMetadata(rows),arcNav=body('#knowledge-discovery');
  arcNav.children('ul').attr('data-arc-explorer-list','1').attr('role','list');
  arcNav.children('ul').children('li').each((i,el)=>{
   const li=body(el),a=li.children('a'),arc=domains()[i],number=arc.id.split(':')[1],label='Arc '+number;
   const title=arc.title.replace(/^(?:Domain\s+|Arc\s+)?\d{2}\s*[—–:-]\s*/i,'');
   const summary=metadata[arc.id]?.description,previewId='arc-preview-'+number,panelId='arc-explorer-panel-'+number,titleId='arc-explorer-title-'+number,chapters=topics(arc);
   if(a.length!==1||li.text().trim()!==a.text()||a.text()!==label+' — '+title||!summary?.trim()||[previewId,panelId,titleId].some(id=>body('#'+id).length)||!chapters.length)throw Error('Arc explorer source or metadata mismatch: '+arc.id);
   li.attr('class','arc-explorer-item').attr('role','listitem');
   a.attr('class','arc-explorer-link').attr('data-arc-explorer-link','1').attr('aria-describedby',previewId)
    .html('<span class="arc-number">'+esc(label)+'</span> <span class="arc-title">'+esc(title)+'</span>');
   // Render every destination once in its panel at build time. Only presentation state is enhanced.
   const chapterLinks=chapters.map(chapter=>'<li><a href="'+esc(url(chapter))+'">'+esc('Chapter '+chapter.title.replace(/^Chapter\s+/i,''))+'</a></li>').join('');
   li.append('<button type="button" class="arc-explorer-toggle" data-generated-arc-preview="1" aria-label="'+esc('Preview '+label+' — '+title)+'" title="'+esc('Preview '+label)+'" aria-expanded="true" aria-controls="'+panelId+'" hidden><span aria-hidden="true" class="arc-explorer-chevron"></span></button>'+
    '<section class="arc-explorer-panel" id="'+panelId+'" aria-labelledby="'+titleId+'" data-generated-arc-preview="1"><div class="arc-explorer-eyebrow">'+esc(label)+'</div><h3 id="'+titleId+'">'+esc(title)+'</h3><p class="arc-explorer-description" id="'+previewId+'">'+esc(summary)+'</p>'+
    '<p class="arc-explorer-count">'+chapters.length+' '+(chapters.length===1?'Chapter':'Chapters')+'</p><ol class="arc-explorer-chapters" role="list">'+chapterLinks+'</ol><a class="arc-explorer-open" href="'+esc(url(arc))+'">'+esc('Explore '+label)+'</a></section>');
  });
 }else if(authoredChapterEnds.has(r.id)){
  // Use the same authored Chapter navigation contract for reviewed Arcs 01–07.
  if(body('[id="knowledge-discovery"]').length)throw Error('Generated discovery ID conflicts with authored content: '+r.id);
  const heading=body.root().children('h2#knowledge-architecture'),endHeading=body.root().children('h2#'+authoredChapterEnds.get(r.id));
  if(heading.length!==1||endHeading.length!==1)throw Error('Authored Chapter section missing: '+r.id);
  const section=heading.nextUntil(endHeading).filter((_,e)=>!body(e).is('[data-legacy-anchor]'));
  const children=topics(r),chapterHeadings=section.filter('h3');
  const actual=section.find('a[href]').map((_,e)=>body(e).attr('href')).get();
  if(chapterHeadings.length!==children.length||JSON.stringify(actual)!==JSON.stringify(children.map(url)))throw Error('Authored Chapter inventory mismatch: '+r.id);
  chapterHeadings.each((i,e)=>{
   const h=body(e),a=h.children('a'),chapter=children[i],label='Chapter '+chapter.title.replace(/^Chapter\s+/i,'');
   if(a.length!==1||a.attr('href')!==url(chapter)||h.text()!==label||!h.next().is('p'))throw Error('Authored Chapter label or description mismatch: '+chapter.id);
  });
  const last=section.last(),headingHtml=heading.toString(),lastHtml=last.toString(),start=source.indexOf(headingHtml),end=source.indexOf(lastHtml,start+headingHtml.length)+lastHtml.length;
  if(start<0||!last.length||end<=start||source.slice(end).indexOf(endHeading.toString())<0)throw Error('Authored Chapter range mismatch: '+r.id);
  const chapterMarkup=source.slice(start,end);
  const starts=chapterHeadings.map((_,e)=>chapterMarkup.indexOf(body(e).toString())).get();
  if(starts.some((v,i)=>v<0||(i>0&&v<=starts[i-1])))throw Error('Authored Chapter markup mismatch: '+r.id);
  const entries=starts.map((v,i)=>'<div class="chapter-index-entry" data-generated-chapter-index-entry="1">'+chapterMarkup.slice(v,starts[i+1]??chapterMarkup.length)+'</div>').join('');
  body=load(source.slice(0,start)+'<nav id="knowledge-discovery" class="knowledge-discovery topic-discovery chapter-index" aria-label="Chapter navigation" data-authored-navigation="1">'+chapterMarkup.slice(0,starts[0])+entries+'</nav>'+source.slice(end),null,false);
  const index=body('#knowledge-discovery');
  index.children('h2').after(chapterIndexCount(children));
  index.find('.chapter-index-entry>h3>a').each((_,el)=>{
   const a=body(el);
   if(a.children().length)throw Error('Chapter index requires plain authored label: '+a.attr('href'));
   a.attr('data-chapter-index-label','1').html(chapterIndexLabel(a.text()));
  });
 }else if(r.type==='domain'){
  const children=topics(r);
  const sets=groups.get(r.id)||[{label:null,items:children}];
  const discovery='<nav class="knowledge-discovery topic-discovery chapter-index" aria-label="Knowledge navigation" data-generated-navigation="1"><h2 id="knowledge-discovery">Explore chapters</h2>'+chapterIndexCount(children)+chapterIndexList(sets)+'</nav>';
  if(body('[id="knowledge-discovery"]').length)throw Error('Generated discovery ID conflicts with authored content: '+r.id);
  const h2=body.root().children('h2').toArray();
  const purpose=r.type==='root'?0:h2.findIndex(e=>body(e).text().trim()==='Domain Purpose');
  const next=purpose>=0?h2[purpose+1]:null;
  if(next)body(next).before(discovery);else body.root().prepend(discovery);
 }
 const rendered=body.html()||'';
 restoreAuthoredContent(body,body.root());
 if(body.html()!==source)throw Error('Presentation altered authored document: '+r.id);
 if(r.type==='root'){
  const heading=body.root().children('h2').first();
  if(heading.text().trim()!=='Understand Search. Question the Noise.')throw Error('Homepage search placement requires expected editorial intro heading');
  const headingHtml=heading.toString(),position=rendered.indexOf(headingHtml);
  if(position<0)throw Error('Homepage intro heading markup mismatch');
  const form='<form id="home-search" class="hero-search" data-generated-home-search="1" action="'+esc(base+'/search/')+'" role="search" aria-label="Search the Playbook"><input type="search" name="q" aria-label="Search the Playbook" placeholder="Search for anything..." maxlength="300"><button type="submit">Search</button></form>';
  const end=position+headingHtml.length;
  return '<div class="knowledge-content">'+rendered.slice(0,end)+form+rendered.slice(end)+'</div>';
 }
 return '<div class="knowledge-content">'+rendered+'</div>';
}
export function utilityBody(content){return siteHeader()+'<div class="utility-frame"><main id="main" tabindex="-1">'+content+'</main></div>'+siteFooter()+'<script src="'+esc(base+'/assets/presentation.js')+'" defer'+(process.env.SP028_LEGACY==='1'?'':' data-search-overlay')+'></script>'}

// Supporting resources remain outside the knowledge inventory.
export const indexableSupportingPages=(origin)=>footerPages.filter(p=>p.indexable===true).map(p=>({...p,id:'support:'+p.route.slice(0,-1),type:'support',canonical:origin+base+'/'+p.route,sitemap:true}));
export const supportingMetadata=p=>({title:p.documentTitle??(p.title+' | SEO-Playbook'),description:p.description});
const genericSupportingGraph=(p,origin)=>({'@context':'https://schema.org','@graph':[{'@type':'WebSite','@id':origin+base+'/#website',url:origin+base+'/',name:'SEO-Playbook',inLanguage:'en'},{'@type':'WebPage','@id':p.canonical+'#page',url:p.canonical,name:p.h1??p.title,description:p.description,inLanguage:'en',isPartOf:{'@id':origin+base+'/#website'}}]});

export const supportingGraph=(p,origin)=>{
 const graph=genericSupportingGraph(p,origin);
 if(p.route==='references/')graph['@graph'][1]['@type']='CollectionPage';
 if(p.route==='about/'){
  const personId=p.canonical+'#person';
  graph['@graph'][1]['@type']='AboutPage';
  graph['@graph'][1].mainEntity={'@id':personId};
  graph['@graph'].push({'@type':'Person','@id':personId,name:'k41',description:"An independent digital identity representing an individual who explores, engineers, and builds technology-driven systems, knowledge resources, and interconnected digital projects."});
 }
 return graph;
};
