import path from 'node:path';
import {unified} from 'unified';
import parse from 'remark-parse';
import gfm from 'remark-gfm';
import math from 'remark-math';
import rehype from 'remark-rehype';
import katex from 'rehype-katex';
import slugger from 'rehype-slug';
import stringify from 'rehype-stringify';
import {visit} from 'unist-util-visit';
import {load} from 'cheerio';
import {map,url,base} from './inventory.mjs';
const processor=unified().use(parse).use(gfm).use(math).use(rehype).use(katex).use(slugger).use(stringify);
export function parseKnowledgeSource(body){
 let fence=null;const source=body.split('\n').map(line=>{const m=line.match(/^\s*(\x60{3,}|~{3,})/);if(m){if(!fence)fence=m[1][0];else if(fence===m[1][0])fence=null;return line}return !fence&&/^\s*\\[\[\]]\s*$/.test(line)?'$$':line}).join('\n');
 return {source,tree:processor.parse(source)};
}
export async function renderContent(r,{onStructure}={}){
 const {source,tree}=parseKnowledgeSource(r.body);const h=tree.children.findIndex(n=>n.type==='heading'&&n.depth===1);if(h>=0)tree.children.splice(h,1);
 visit(tree,['link','definition'],n=>{const [d,a]=n.url.split('#');if(!d.endsWith('.md'))return;const t=map.get(path.posix.normalize(path.posix.join(path.posix.dirname(r.f),d)));if(t)n.url=url(t)+(a?'#'+(t.type==='root'&&a==='domain-structure'?'knowledge-architecture':a):'');else if(r.type==='utility'&&path.posix.normalize(path.posix.join(path.posix.dirname(r.f),d))==='EDITORIAL-POLICY.md')n.url=base+'/editorial-policy/'+(a?'#'+a:'')});
 visit(tree,'listItem',n=>{if(typeof n.checked==='boolean'){const p=n.children.find(x=>x.type==='paragraph');if(p)p.children.unshift({type:'text',value:n.checked?'[Checked] ':'[Unchecked] '});n.checked=null}});
 const hast=await processor.run(tree);
 if(onStructure){
  const headings=[];
  visit(hast,'element',n=>{if(/^h[1-6]$/.test(n.tagName)&&n.position&&typeof n.properties?.id==='string')headings.push({line:n.position.start.line,column:n.position.start.column,level:Number(n.tagName[1]),anchor:n.properties.id});});
  onStructure({source,headings});
 }
 const $=load(processor.stringify(hast),null,false);
 $('table').each((i,e)=>{
  $(e).find('thead th').attr('scope','col');
  const matrixHeaders={'topic:04.12':'Retrieval status','topic:05.8':'Opportunity potential','topic:16.8':'Discovery power'};
  if(matrixHeaders[r.id]&&matrixHeaders[r.id]===$(e).find('thead th').first().text().trim()){
    const axis=$(e).find('thead th').eq(1).text().trim();
    $(e).attr('data-qa-matrix',r.id==='topic:05.8'?(axis==='Lower effort'?'impact-effort':axis==='Higher confidence'?'opportunity-confidence':'unknown'):r.id==='topic:04.12'?'retrieval-confusion':'discovery-scenarios');
    $(e).find('tbody tr').each((_,tr)=>{
      const cell=$(tr).children('td').first();
      if(cell.length)cell.replaceWith($('<th scope="row"></th>').html(cell.html()));
    });
  }
  $(e).wrap('<div class="scroll" role="region" aria-label="Scrollable table '+(i+1)+'" tabindex="0"></div>')});
 $('.katex-display,pre').each((i,e)=>{$(e).wrap('<div class="scroll" role="region" aria-label="Scrollable expression or code '+(i+1)+'" tabindex="0"></div>')});
if(r.type==='root'&&$('#knowledge-architecture').length===1&&!$('#repository-navigation').length)$('#knowledge-architecture').before('<span id="repository-navigation"></span>');
// Keep published Arc 01 fragments resolvable after the editorial restructure.
// These are compatibility targets, not extra headings or authored content.
if(r.id==='domain:01'){
 const aliases={'understand-before-you-optimize':'seo-fundamentals-a-conceptual-foundation','domain-purpose':'seo-fundamentals-a-conceptual-foundation','approach':'seo-fundamentals-a-conceptual-foundation','documentation-standards':'seo-fundamentals-a-conceptual-foundation','knowledge-structure':'knowledge-architecture','content-navigation':'knowledge-architecture','relationships-between-topics':'how-the-fundamentals-connect','scope-boundaries':'beyond-the-fundamentals'};
 // rehype-slug removes the full stop from the opening heading.
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 01 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain inbound Arc 02 fragments while consolidating redundant sections.
if(r.id==='domain:02'){
 const connections=$('h2[id="how-search-engine-components-connect"]');
 const preparation=$('p').filter((_,e)=>$(e).text().trim()==='Content preparation');
 const query=$('p').filter((_,e)=>$(e).text().trim()==='Query-time processing');
 const sources=$('p').filter((_,e)=>$(e).text().startsWith('Google describes Search using three broad stages:'));
 const aliases=[
  ['the-two-sides-of-a-search-engine',connections],
  ['why-search-engine-fundamentals-matter-for-seo',connections],
  ['content-preparation',preparation],
  ['query-time-processing',query],
  ['references',sources]
 ];
 for(const [alias,target] of aliases){
  if(target.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 02 compatibility anchor mismatch: '+alias);
  target.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Preserve Arc 04 legacy fragments; raw Markdown HTML is not rendered by remark-rehype.
if(r.id==='domain:04'){
 const aliases={'domain-purpose':'what-is-information-retrieval','scope':'what-is-information-retrieval','knowledge-structure':'knowledge-architecture','information-retrieval-conceptual-model':'how-information-retrieval-methods-connect','canonical-ownership-cross-domain-integration':'beyond-information-retrieval'};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 04 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Arc 05 inbound fragments in generated HTML; remark-rehype discards raw Markdown HTML.
if(r.id==='domain:05'){
 const aliases={"domain-purpose":"_opening_","scope-and-ownership":"beyond-keyword-research","what-domain-05-owns":"beyond-keyword-research","what-domain-05-does-not-own":"beyond-keyword-research","canonical-boundary-rules":"beyond-keyword-research","domain-structure":"knowledge-architecture","group-a-keyword-research-foundations":"knowledge-architecture","group-b-search-intent--serp-interpretation":"knowledge-architecture","group-b-search-intent-serp-interpretation":"knowledge-architecture","group-c-keyword-strategy--research-outputs":"knowledge-architecture","group-c-keyword-strategy-research-outputs":"knowledge-architecture","research-principles":"how-keyword-research-connects","development-status":"beyond-keyword-research","related-domains":"beyond-keyword-research"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=target==='_opening_'?$('h2').first():$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 05 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Keep historic Arc 07 fragments when moving to authored Chapter cards.
// The Markdown renderer discards raw HTML anchors, so inject aliases into generated HTML.
if(r.id==='domain:07'){
 const aliases={"language-and-canonical-versions":"_opening_","domain-purpose":"_opening_","scope-and-ownership":"beyond-on-page-seo","what-domain-07-owns":"beyond-on-page-seo","what-domain-07-does-not-own":"beyond-on-page-seo","canonical-boundary-rules":"beyond-on-page-seo","domain-structure":"knowledge-architecture","group-a--foundations":"knowledge-architecture","group-b--core-on-page-elements":"knowledge-architecture","group-c--implementation--quality-control":"knowledge-architecture","cross-domain-integration":"how-on-page-seo-connects","research-and-documentation-principles":"how-on-page-seo-connects","development-status":"beyond-on-page-seo","related-domains":"beyond-on-page-seo","references":"beyond-on-page-seo"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=target==='_opening_'?$('h2').first():$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 07 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Arc 08 legacy hub and Chapter-title fragments after SP-026 metadata alignment.
if(r.id==='domain:08'){
 const aliases={"language-and-canonical-versions":"create-content-worth-discovering","domain-purpose":"create-content-worth-discovering","scope-and-ownership":"beyond-content-seo","what-domain-08-owns":"beyond-content-seo","what-domain-08-does-not-own":"beyond-content-seo","canonical-boundary-rules":"beyond-content-seo","domain-structure":"knowledge-architecture","group-a--foundations":"knowledge-architecture","group-b--content-planning--development":"knowledge-architecture","group-c--content-creation--quality":"knowledge-architecture","group-d--content-optimization--lifecycle":"knowledge-architecture","cross-domain-integration":"how-content-seo-connects","research-and-documentation-principles":"how-content-seo-connects","development-status":"beyond-content-seo","related-domains":"beyond-content-seo","references":"beyond-content-seo"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 08 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:08.')){
 const aliases={"topic:08.1":"081--introduction-to-content-seo","topic:08.2":"082--content-strategy--governance","topic:08.3":"083--content-planning--portfolio-management","topic:08.4":"084--content-briefs--editorial-specifications","topic:08.5":"085--content-outlining--information-development","topic:08.6":"086--content-creation--production-workflow","topic:08.7":"087--editorial-review-accuracy--quality-assurance","topic:08.8":"088--content-optimization--revision","topic:08.9":"089--content-maintenance-updating--lifecycle-management","topic:08.10":"0810--content-inventory--editorial-auditing"};
 const alias=aliases[r.id];
 if(!alias||$('[id="'+alias+'"]').length)throw Error('Arc 08 Chapter compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+alias+'" data-legacy-anchor="1"></span>');
}

// Preserve Arc 09 hub and Chapter-title fragments after SP-026 metadata alignment.
if(r.id==='domain:09'){
 const aliases={"language-and-canonical-versions":"understand-the-subject-before-you-optimize-it","domain-purpose":"understand-the-subject-before-you-optimize-it","scope-and-ownership":"beyond-semantic-seo","what-domain-09-owns":"beyond-semantic-seo","what-domain-09-does-not-own":"beyond-semantic-seo","canonical-boundary-rules":"beyond-semantic-seo","domain-structure":"knowledge-architecture","group-a--semantic-seo--entity-foundations":"knowledge-architecture","group-b--semantic-relationships--knowledge-representation":"knowledge-architecture","group-c--topical-modeling--coverage":"knowledge-architecture","group-d--semantic-information-architecture":"knowledge-architecture","audit-findings-and-boundary-decisions":"how-semantic-seo-connects","topic-dependency-and-handoff-sequence":"how-semantic-seo-connects","audit-conclusion":"how-semantic-seo-connects","domain-workflow":"how-semantic-seo-connects","inputs-and-outputs":"how-semantic-seo-connects","typical-inputs":"how-semantic-seo-connects","typical-outputs":"how-semantic-seo-connects","research-and-modeling-principles":"how-semantic-seo-connects","development-status":"beyond-semantic-seo","related-domains":"beyond-semantic-seo","references":"beyond-semantic-seo"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 09 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:09.')){
 const aliases={"topic:09.1":"091--introduction-to-semantic-seo","topic:09.2":"092--entity-fundamentals--entity-identification","topic:09.3":"093--entity-attributes-identity--disambiguation","topic:09.4":"094--semantic-relationships--relationship-modeling","topic:09.5":"095--ontologies-taxonomies--controlled-vocabularies","topic:09.6":"096--knowledge-graphs--knowledge-representation","topic:09.7":"097--topical-modeling--knowledge-domains","topic:09.8":"098--topical-coverage--semantic-completeness","topic:09.9":"099--semantic-information-architecture-for-websites","topic:09.10":"0910--semantic-model-validation-maintenance--governance"};
 const alias=aliases[r.id];
 if(!alias||$('[id="'+alias+'"]').length)throw Error('Arc 09 Chapter compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+alias+'" data-legacy-anchor="1"></span>');
}

// Preserve Arc 10 hub and Chapter-title fragments after SP-026 metadata alignment.
if(r.id==='domain:10'){
 const aliases={"language-and-canonical-versions":"build-a-website-search-engines-can-actually-process","domain-purpose":"build-a-website-search-engines-can-actually-process","scope-and-ownership":"beyond-technical-seo","what-domain-10-owns":"beyond-technical-seo","what-domain-10-does-not-own":"beyond-technical-seo","canonical-boundary-rules":"beyond-technical-seo","domain-structure":"knowledge-architecture","group-a--technical-seo-foundations":"knowledge-architecture","group-b--crawling-indexability--url-management":"knowledge-architecture","group-c--rendering-mobile--performance":"knowledge-architecture","group-d--structured-data-diagnostics--quality-control":"knowledge-architecture","cross-domain-integration":"beyond-technical-seo","technical-seo-working-model":"how-technical-seo-connects","research-and-evidence-principles":"how-technical-seo-connects"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 10 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:10.')){
 const aliases={"topic:10.1":"101--introduction-to-technical-seo","topic:10.2":"102--website-architecture--url-structure","topic:10.3":"103--crawlability--crawl-management","topic:10.4":"104--robotstxt--crawler-access-control","topic:10.5":"105--xml-sitemaps--url-discovery-support","topic:10.6":"106--indexability-canonicalization--duplicate-url-management","topic:10.7":"107--http-status-codes-redirects--url-migration","topic:10.8":"108--javascript-seo--rendering-optimization","topic:10.9":"109--mobile-seo--responsive-technical-implementation","topic:10.10":"1010--website-performance--core-web-vitals","topic:10.11":"1011--structured-data-implementation--validation","topic:10.12":"1012--server-logs-crawl-diagnostics--technical-monitoring","topic:10.13":"1013--technical-seo-auditing--quality-assurance"};
 const alias=aliases[r.id];
 if(!alias||$('[id="'+alias+'"]').length)throw Error('Arc 10 Chapter compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+alias+'" data-legacy-anchor="1"></span>');
}

// Preserve Arc 11 hub and Chapter-title fragments after SP-026 metadata alignment.
if(r.id==='domain:11'){
 const aliases={"language-and-canonical-versions":"a-website-is-a-network-not-a-collection-of-pages","domain-purpose":"a-website-is-a-network-not-a-collection-of-pages","scope-and-ownership":"beyond-internal-linking","what-domain-11-owns":"beyond-internal-linking","what-domain-11-does-not-own":"beyond-internal-linking","canonical-boundary-rules":"beyond-internal-linking","domain-structure":"knowledge-architecture","group-a--foundations-and-structural-design":"knowledge-architecture","group-b--navigation-and-contextual-linking":"knowledge-architecture","group-c--strategy-and-evaluation":"knowledge-architecture","group-d--maintenance":"knowledge-architecture","cross-domain-relationships":"beyond-internal-linking","development-status":"beyond-internal-linking","related-topics":"beyond-internal-linking"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 11 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:11.')){
 const aliases={"topic:11.1":"111--internal-linking-fundamentals-and-principles","topic:11.2":"112--internal-link-architecture-and-structural-design","topic:11.3":"113--navigation-links-menus-and-breadcrumbs","topic:11.4":"114--contextual-internal-linking-and-anchor-text","topic:11.5":"115--internal-link-strategy-and-page-prioritization","topic:11.6":"116--orphan-pages-link-depth-and-link-coverage","topic:11.7":"117--internal-link-auditing-and-analysis","topic:11.8":"118--internal-link-maintenance-and-governance"};
 const alias=aliases[r.id];
 if(!alias||$('[id="'+alias+'"]').length)throw Error('Arc 11 Chapter compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+alias+'" data-legacy-anchor="1"></span>');
}

// Preserve Arc 12 hub and Chapter-title fragments after SP-026 metadata alignment.
if(r.id==='domain:12'){
 const aliases={"language-and-canonical-versions":"authority-is-earned-not-manufactured","domain-purpose":"authority-is-earned-not-manufactured","scope-and-ownership":"beyond-off-page-seo","what-domain-12-owns":"beyond-off-page-seo","what-domain-12-does-not-own":"beyond-off-page-seo","canonical-boundary-rules":"beyond-off-page-seo","domain-structure":"knowledge-architecture","group-a--foundations-and-acquisition":"knowledge-architecture","group-b--earned-media-and-evaluation":"knowledge-architecture","group-c--risk-and-reputation":"knowledge-architecture","cross-domain-relationships":"how-off-page-seo-connects","development-status":"beyond-off-page-seo","related-domains":"beyond-off-page-seo"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 12 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:12.')){
 const aliases={"topic:12.1":"121--off-page-seo-fundamentals-and-external-signals","topic:12.2":"122--link-earning-and-ethical-link-acquisition","topic:12.3":"123--link-prospecting-outreach-and-relationship-development","topic:12.4":"124--digital-pr-and-earned-media","topic:12.5":"125--backlink-profile-analysis-and-link-evaluation","topic:12.6":"126--link-spam-policies-risk-and-remediation","topic:12.7":"127--brand-mentions-and-off-site-reputation"};
 const alias=aliases[r.id];
 if(!alias||$('[id="'+alias+'"]').length)throw Error('Arc 12 Chapter compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+alias+'" data-legacy-anchor="1"></span>');
}

// Preserve Chapter 12.1 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:12.1'){
 const aliases={
  "1-what-off-page-seo-includes": "1.2 What Off-Page SEO Includes",
  "2-external-signals-are-not-one-unified-ranking-factor": "8. External Signals and Google Ranking Factors",
  "3-why-external-presence-can-matter": "2. Why Is Off-Page SEO Important?",
  "4-distinguish-external-links-mentions-citations-and-reviews": "4. Types of External SEO Signals",
  "5-off-page-seo-is-not-search-engine-link-analysis": "5.1 How Search Engines Use Links",
  "6-what-off-page-seo-does-not-guarantee": "1.3 What Off-Page SEO Does Not Control",
  "7-a-practical-evaluation-model": "10. How to Evaluate Off-Page SEO Opportunities",
  "scope-boundaries": "15. Summary and Limitations",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 12.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 12.2 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:12.2'){
 const aliases={
  "1-link-earning-and-link-acquisition": "1. What Is Link Building in SEO?",
  "2-build-something-worth-referencing": "4. What Makes a Resource Link-Worthy?",
  "3-evaluate-the-reason-for-the-link": "6. How to Evaluate Link Building Opportunities",
  "4-paid-sponsored-gifted-and-other-commercial-links": "7. Natural, Paid, Sponsored, and Commercial Backlinks",
  "5-why-link-quantity-is-a-weak-objective": "10. How to Measure Link Building Success",
  "6-a-responsible-link-earning-workflow": "9. How to Earn Backlinks: A Practical Workflow",
  "7-ethical-decision-guardrails": "8. Ethical Link Building vs. Link Spam",
  "scope-boundaries": "13. Summary and Limitations",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 12.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 12.3 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:12.3'){
 const aliases={
  "1-start-with-a-resource-and-a-reason": "2.1 Resource and Audience Fit",
  "2-discover-potential-prospects": "3. How to Find Backlink Opportunities",
  "3-qualify-prospects-contextually": "4. How to Qualify Link Building Prospects",
  "4-prepare-outreach-around-editorial-utility": "6. How to Write a Link Building Outreach Email",
  "5-relationship-development-is-not-a-link-exchange-scheme": "8. Building Long-Term Publisher Relationships",
  "6-maintain-a-prospecting-record": "9. How to Manage a Link Prospecting Pipeline",
  "7-evaluate-results-without-overclaiming": "10. How to Measure Link Building Outreach Success",
  "8-common-prospecting-errors": "11. Common Link Building Outreach Mistakes",
  "scope-boundaries": "13. Summary and Limitations",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 12.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 12.4 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:12.4'){
 const aliases={
  "1-digital-pr-earned-media-and-seo": "1. What Is Digital PR in SEO?",
  "2-what-makes-a-story-worth-covering": "5.1 Newsworthiness and Editorial Angles",
  "3-plan-around-audiences-and-relationships": "6. How to Create a Digital PR Strategy",
  "4-media-relations-and-campaign-execution": "7. Digital PR Outreach and Media Relations",
  "5-earned-paid-shared-and-owned-are-different": "4. Earned, Paid, Shared, and Owned Media",
  "6-measure-pr-beyond-backlinks": "9. How to Measure Digital PR Success",
  "7-risks-and-editorial-integrity": "10. Digital PR Mistakes and Link Spam Risks",
  "scope-boundaries": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 12.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 12.5 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:12.5'){
 const aliases={
  "1-core-backlink-terms": "1.1 Understanding Backlinks and Backlink Profiles",
  "2-collect-data-with-provenance": "2. Backlink Data Sources and Analysis Tools",
  "3-evaluate-links-in-context": "4. How to Evaluate Backlink Quality",
  "4-interpret-anchor-text-carefully": "6. Anchor Text Analysis",
  "5-third-party-authority-metrics": "5. Domain Rating, Domain Authority, and URL-Level Metrics",
  "6-backlink-profile-patterns": "10. Backlink Profile Patterns and Risk Indicators",
  "7-competitor-analysis": "9. Competitor Backlink Analysis",
  "8-a-reproducible-review-record": "12.1 Building a Reproducible Analysis Record",
  "scope-boundaries": "14. Summary and Limitations",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 12.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.1 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.1'){
 const aliases={
  "2-why-semantic-modeling-matters": "2. Why Semantic SEO Matters",
  "3-the-core-concepts": "3. The Core Concepts of Semantic SEO",
  "4-semantic-seo-and-the-wider-seo-workflow": "7. Semantic SEO and Other SEO Disciplines",
  "5-a-practical-semantic-seo-workflow": "5. How Semantic SEO Works",
  "6-example-modeling-a-subject-before-planning-pages": "6. Semantic SEO in Practice",
  "7-what-semantic-seo-is-not": "8. Common Misconceptions About Semantic SEO",
  "8-evidence-boundaries-and-limitations": "8.1 Evidence Boundaries and Limitations",
  "9-expected-outputs-of-semantic-seo": "7.2 Outputs of Semantic SEO",
  "10-key-takeaways": "Summary",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.2 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.2'){
 const aliases={
  "1-what-is-an-entity": "1. What Are Entities in SEO?",
  "2-entity-concept-instance-term-and-document": "2. Entities vs. Keywords, Concepts, and Documents",
  "3-why-entity-identification-matters": "3. Why Entity Identification Matters for SEO",
  "4-entity-categories-for-initial-discovery": "4. Types of Entities in SEO",
  "5-entity-candidate-discovery": "5.2 Discover Candidate References",
  "6-a-first-pass-entity-identification-workflow": "5. How to Identify Entities for SEO",
  "step-1--define-the-models-scope": "5.1 Define the Subject and Scope",
  "step-2--collect-candidate-references": "5.2 Discover Candidate References",
  "step-3--identify-the-intended-subject": "5.3 Identify the Intended Subject",
  "step-4--assign-a-provisional-category": "5.4 Assign a Provisional Category",
  "step-5--distinguish-categories-from-instances": "5.5 Distinguish Classes From Instances",
  "step-6--record-source-and-confidence": "5.6 Record Evidence and Confidence",
  "step-7--hand-off-unresolved-identity-questions": "5.7 Flag Unresolved Identity Questions",
  "7-candidate-selection-what-deserves-an-entity-record": "6. Building a Candidate Entity Inventory",
  "8-naming-and-reference-capture-at-the-discovery-stage": "6.2 Capturing Names, References, and Evidence",
  "9-example-initial-entity-discovery-for-a-bicycle-maintenance-site": "7. Entity Identification in Practice",
  "10-common-entity-identification-errors": "8. Common Entity Identification Mistakes",
  "11-handoff-to-entity-attributes-identity--disambiguation": "9. From Entity Identification to Identity Resolution",
  "12-key-takeaways": "Summary",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.3 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.3'){
 const aliases={
  "1-from-candidate-to-defensible-entity-record": "1. What Is Entity Disambiguation in SEO?",
  "21-what-does-the-same-entity-mean": "2.1 What Makes Two Entities the Same?",
  "22-define-the-unit-before-merging-records": "2.2 Defining the Unit of Identity",
  "23-avoid-both-false-merges-and-needless-splits": "2.3 False Merges and False Splits",
  "3-attributes-describe-what-matters": "3. What Are Entity Attributes?",
  "31-attribute-selection-is-purpose-dependent": "3.1 Selecting Relevant Entity Attributes",
  "32-keep-attribute-values-precise": "3.2 Recording Precise Attribute Values",
  "33-attributes-can-change": "3.3 Managing Time-Sensitive Attributes",
  "4-identifiers-what-they-identifyand-within-which-system": "4. Entity Identifiers and Persistent Identity",
  "41-identifier-is-not-the-same-as-name-or-url": "4.1 Entity Names vs. Identifiers vs. URLs",
  "42-record-the-identifiers-scope": "4.2 Identifier Scope and Issuing Authority",
  "43-do-not-mint-identifiers-casually": "4.3 Maintaining Stable Entity Identifiers",
  "5-names-labels-aliases-and-language-variants": "5. Entity Names, Labels, and Aliases",
  "51-an-alias-is-a-candidate-expression-not-identity-proof": "5.1 Why an Alias Is Not Identity Proof",
  "52-keep-language-and-context-visible": "5.2 Language Variants and Historical Names",
  "6-disambiguation-resolve-the-referent-not-just-the-string": "6. How to Disambiguate Entities",
  "61-a-simple-example": "7. Entity Disambiguation: A Practical Example",
  "62-when-evidence-is-not-enough": "6.2 When Identity Evidence Is Insufficient",
  "7-identity-evidence-provenance-and-confidence": "8. Entity Identity, Provenance, and Confidence",
  "71-distinguish-evidence-from-inference": "8.1 Source Assertions vs. Verified Facts",
  "8-the-sameas-trap": "9. Using Schema.org sameAs Correctly",
  "9-a-practical-entity-record": "10. Building an Entity Record for Semantic SEO",
  "10-common-identity-and-disambiguation-failures": "11. Common Entity Disambiguation Mistakes",
  "11-handoff-to-relationship-modeling": "12. From Entity Identity to Semantic Relationships",
  "12-key-takeaways": "Summary",
  "related-topics": "Related Chapters",
  "key-takeaways": "Summary"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.4 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.4'){
 const aliases={
  "1-what-is-a-semantic-relationship": "1. What Are Semantic Relationships?",
  "11-entity-association-is-not-automatically-a-relationship-fact": "1.1 Semantic Relationships vs. Entity Associations",
  "2-the-components-of-a-relationship-assertion": "2. The Anatomy of a Relationship Assertion",
  "21-predicate-names-must-carry-a-precise-meaning": "2.2 Defining Meaningful Relationship Predicates",
  "3-relationship-types-model-the-meaning-not-just-the-wording": "3. Types of Semantic Relationships",
  "31-similar-words-can-encode-different-relationships": "3.2 Similar Terms, Different Relationships",
  "4-direction-inverses-and-symmetry": "4. Relationship Direction and Semantic Properties",
  "41-direction-is-part-of-the-meaning": "4.1 Direction and Inverse Relationships",
  "42-not-every-relationship-is-symmetric": "4.2 Symmetric and Asymmetric Relationships",
  "43-do-not-assume-transitivity": "4.3 Transitive and Non-Transitive Relationships",
  "6-context-qualifiers-and-time": "6. Relationship Context, Qualifiers, and Time",
  "61-relationship-facts-can-change": "6.2 Managing Changing Relationship Facts",
  "7-evidence-asserted-inferred-disputed-or-unknown": "7. Relationship Evidence, Provenance, and Uncertainty",
  "71-co-occurrence-is-not-proof": "7.2 Co-occurrence Is Not Relationship Evidence",
  "72-preserve-provenance-at-assertion-level": "7.3 Recording Provenance and Assertion Status",
  "8-when-a-binary-relationship-is-not-enough": "8. Binary and N-ary Relationships",
  "81-practical-modeling-example": "8.1 Modeling Relationships with Multiple Participants",
  "82-do-not-create-relation-objects-for-everything": "8.2 Choosing the Simplest Adequate Representation",
  "9-relationship-modeling-workflow": "9. How to Model Semantic Relationships",
  "10-worked-example-a-camera-knowledge-model": "10. Semantic Relationship Modeling: A Practical Example",
  "11-common-relationship-modeling-failures": "12. Common Semantic Relationship Modeling Mistakes",
  "12-boundary-with-adjacent-topics": "11. Semantic Relationships vs. Internal Links and Structured Data",
  "13-key-takeaways": "Summary",
  "related-topics": "Related Chapters",
  "key-takeaways": "Summary"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.5 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.5'){
 const aliases={
  "1-why-these-structures-exist": "1. Ontology vs. Taxonomy vs. Controlled Vocabulary",
  "2-ontology-define-the-conceptual-rules": "2. What Is an Ontology?",
  "21-common-ontology-components": "2.1 Classes, Individuals, Properties, and Axioms",
  "22-ontology-is-not-just-a-hierarchy": "2.2 Ontology vs. Hierarchy",
  "23-when-an-ontology-is-justified": "2.3 When You Actually Need an Ontology",
  "3-taxonomy-classify-concepts-into-categories": "3. What Is a Taxonomy?",
  "31-parentchild-logic-must-hold": "3.1 Broader and Narrower Relationships",
  "32-hierarchy-is-not-always-a-single-tree": "3.2 Hierarchy and Polyhierarchy",
  "33-taxonomy-versus-topic-grouping": "3.3 Taxonomy vs. Topic Clusters",
  "4-controlled-vocabulary-keep-terminology-consistent": "4. What Is a Controlled Vocabulary?",
  "41-common-vocabulary-elements": "4.1 Preferred, Alternative, and Hidden Labels",
  "42-preferred-label-is-not-the-same-as-the-only-valid-wording": "4.1 Preferred, Alternative, and Hidden Labels",
  "43-definitions-and-scope-notes-prevent-term-drift": "4.2 Definitions and Scope Notes",
  "5-the-three-structures-compared": "1.1 The Core Differences",
  "6-how-they-work-together": "5. How Ontologies, Taxonomies, and Controlled Vocabularies Work Together",
  "7-choosing-the-simplest-adequate-structure": "7. How to Choose the Right Knowledge Structure",
  "8-governance-a-model-needs-someone-to-maintain-it": "9. How to Build and Maintain a Semantic Knowledge Model",
  "9-common-modeling-failures": "10. Common Knowledge Modeling Mistakes",
  "10-boundaries-with-adjacent-topics": "11. The SEO Benefits and Limitations of Knowledge Organization",
  "11-key-takeaways": "Summary",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.6 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.6'){
 const aliases={
   "2-graph-building-blocks": "2. How Knowledge Graphs Work",
   "23-graph-structure-is-not-proof": "2.3 Graph Structure Is Not Evidence",
   "3-from-triples-to-a-graph": "3. Knowledge Graphs and RDF Triples",
   "31-the-rdf-triple-pattern": "3.1 Subject, Predicate, and Object",
   "4-graphs-datasets-and-named-graphs": "5. Graphs, Datasets, and Named Graphs",
   "5-provenance-and-context": "6. Provenance, Context, and Knowledge Quality",
   "51-conflicting-statements": "6.2 Conflicting Statements",
   "6-querying-a-knowledge-graph": "8. Querying Knowledge Graphs with SPARQL",
   "7-validation-and-quality-control": "9. Knowledge Graph Validation with SHACL",
   "8-a-practical-knowledge-graph-workflow": "10. How to Build a Knowledge Graph",
   "9-illustrative-example-a-bicycle-product-knowledge-graph": "7. Knowledge Graph Example: A Bicycle Store",
   "10-common-failure-modes": "11. Common Knowledge Graph Mistakes",
   "11-boundaries-with-adjacent-topics": "12. The SEO Benefits and Limitations of Knowledge Graphs",
   "12-key-takeaways": "Summary",
   "related-topics": "Related Chapters",
   "key-takeaways": "Summary"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.6 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.7 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.7'){
 const aliases={
  "1-what-is-a-topical-model": "1. What Is Topical Modeling?",
  "2-the-building-blocks-of-a-knowledge-domain": "2. How Topical Models Work",
  "21-domain-concept-topic-and-query-are-not-synonyms": "1.2 Domain, Concept, Topic, and Query",
  "3-why-build-a-topical-model": "4. Why Topical Modeling Matters in SEO",
  "4-model-the-subject-before-modeling-the-website": "10. Topical Modeling and Website Architecture",
  "5-a-practical-topical-modeling-workflow": "5. How to Build a Topical Model",
  "step-1--define-the-modeling-purpose": "5.1 Define the Purpose and Domain Boundary",
  "step-2--declare-the-domain-boundary": "5.1 Define the Purpose and Domain Boundary",
  "step-3--gather-concept-candidates-from-multiple-evidence-sources": "5.2 Discover Concept Candidates",
  "step-4--normalize-and-define-concepts": "5.3 Normalize and Define Concepts",
  "step-5--group-concepts-into-meaningful-subdomains": "5.4 Organize Concepts into Subdomains",
  "step-6--define-conceptual-relationships-and-dependencies": "5.5 Model Relationships and Dependencies",
  "step-7--set-the-right-level-of-granularity": "5.6 Resolve Granularity and Overlap",
  "step-8--record-uncertainty-and-competing-interpretations": "5.7 Document Evidence and Uncertainty",
  "step-9--publish-a-model-specification": "5.8 Produce a Reviewable Model Specification",
  "step-10--hand-off-to-coverage-assessment": "8. How to Evaluate Topical Model Readiness",
  "6-example-a-bicycle-braking-knowledge-domain": "6. Topical Modeling Example: Bicycle Braking Systems",
  "61-example-concept-map": "6.2 Build the Concept Inventory",
  "62-example-dependency-map": "6.3 Map Relationships and Dependencies",
  "63-what-this-model-is-not": "6.4 Separate Concepts from Search Queries",
  "7-topical-model-vs-keyword-cluster-content-cluster-and-taxonomy": "3. Topical Modeling vs. Keyword Clustering",
  "8-quality-checks-before-calling-the-model-usable": "8. How to Evaluate Topical Model Readiness",
  "9-common-modeling-mistakes": "9. Common Topical Modeling Mistakes",
  "10-boundaries-with-adjacent-topics": "10. Topical Modeling and Website Architecture",
  "11-key-takeaways": "Summary",
  "related-topics": "Related Chapters",
  "key-takeaways": "Summary"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.8 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.8'){
 const aliases={
  "1-what-is-topical-coverage": "1. What Is Topical Coverage in SEO?",
  "2-coverage-is-relative-to-scope": "1.2 Why Completeness Depends on Scope",
  "3-what-must-be-covered": "2. How Topical Coverage Works",
  "4-coverage-gaps-redundancy-and-noise": "3. Types of Topical Coverage Gaps",
  "41-missing-concept": "3.1 Missing Concepts and Relationships",
  "42-missing-relationship": "3.1 Missing Concepts and Relationships",
  "43-missing-attribute-or-distinction": "3.2 Missing Attributes and Context",
  "44-granularity-mismatch": "3.3 Redundancy and Granularity Mismatches",
  "45-redundant-representation": "3.3 Redundancy and Granularity Mismatches",
  "46-irrelevant-or-out-of-scope-concept": "3.4 Unsupported, Conflicting, and Irrelevant Knowledge",
  "47-unsupported-or-uncertain-concept": "3.4 Unsupported, Conflicting, and Irrelevant Knowledge",
  "48-contradiction-or-inconsistent-meaning": "3.4 Unsupported, Conflicting, and Irrelevant Knowledge",
  "5-information-requirements-and-competency-questions": "6. How to Define Coverage Requirements",
  "6-evidence-sources-for-coverage-assessment": "6.3 Evidence Sources",
  "7-a-practical-topical-coverage-workflow": "7. How to Evaluate Topical Coverage",
  "step-1--freeze-the-evaluation-scope": "7.1 Define the Evaluation Scope",
  "step-2--define-representative-information-requirements": "7.2 Specify Information Requirements",
  "step-3--build-a-coverage-matrix": "7.3 Map the Required Knowledge",
  "step-4--inspect-each-coverage-layer": "7.4 Inspect the Existing Model",
  "step-5--compare-with-independent-evidence": "7.4 Inspect the Existing Model",
  "step-6--classify-every-finding": "7.5 Classify Coverage Findings",
  "step-7--prioritize-by-relevance-and-consequence": "7.6 Prioritize Meaningful Gaps",
  "step-8--revise-the-model-and-preserve-provenance": "7.7 Revise and Retest the Model",
  "step-9--re-test-the-requirements": "7.7 Revise and Retest the Model",
  "step-10--produce-a-coverage-assessment": "7.8 Document the Assessment",
  "8-how-to-judge-coverage-without-fake-precision": "9. How to Measure Semantic Completeness",
  "9-topical-coverage-is-not-content-or-keyword-coverage": "4. Topical Coverage vs. Keyword and Content Coverage",
  "10-example-coverage-review-of-a-bicycle-braking-model": "8. Topical Coverage Matrix: A Practical Example",
  "11-common-mistakes": "10. Common Topical Coverage Mistakes",
  "12-boundaries-with-adjacent-topics": "11. From Topical Coverage to Website Architecture",
  "13-key-takeaways": "Summary",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.8 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.9 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.9'){
 const aliases={
  "11-the-translation-problem": "1.1 Knowledge Models, Website IA, and Implementation",
  "12-what-makes-it-semantic": "1.2 What Makes Information Architecture Semantic?",
  "2-start-with-people-and-information-needs": "2.1 Start with People and Information Needs",
  "3-translate-the-model-into-website-structures": "2. How Semantic Information Architecture Works",
  "31-concept-groups--content-groups": "2.2 Translate Knowledge into Information Structures",
  "32-concepts-and-information-needs--page-roles": "5.1 Give Every Page an Information Responsibility",
  "33-relationships--navigation-and-contextual-pathways": "2.3 Turn Relationships into Useful Pathways",
  "4-choose-an-information-organization-model": "4. Types of Website Information Architecture",
  "41-hierarchical-structure": "4.1 Hierarchical Information Architecture",
  "42-sequential-structure": "4.2 Sequential Information Architecture",
  "43-database-or-faceted-structure": "4.3 Faceted or Database Information Architecture",
  "44-networked-or-cross-linked-structure": "4.4 Networked Information Architecture",
  "5-define-page-boundaries-and-content-ownership": "5. How to Define Page Roles and Content Boundaries",
  "51-one-concept-does-not-always-equal-one-page": "5.2 Decide Between a Separate Page and a Section",
  "52-one-page-can-cover-multiple-concepts": "5.2 Decide Between a Separate Page and a Section",
  "6-labels-taxonomy-and-metadata": "6. Taxonomy, Navigation, Labels, and Metadata",
  "61-label-design": "6.1 Design Labels Around Meaning",
  "62-taxonomy-versus-navigation": "6.2 Taxonomy vs. Navigation",
  "63-metadata": "6.3 Define Conceptual Metadata",
  "7-translate-architecture-into-a-page-and-content-model": "7.7 Document the Website Information Architecture",
  "8-a-practical-semantic-ia-workflow": "7. How to Design Semantic Information Architecture",
  "9-example-bicycle-braking-website-architecture": "8. Semantic Information Architecture: A Practical Example",
  "10-quality-checks-for-semantic-information-architecture": "9. How to Validate Website Information Architecture",
  "model-alignment": "9.1 Model Alignment",
  "user-and-task-alignment": "9.2 User and Task Alignment",
  "page-boundaries-and-ownership": "9.3 Page Boundaries and Ownership",
  "structural-coherence": "9.4 Structural Coherence",
  "delivery-readiness": "9.5 Delivery Readiness",
  "11-common-mistakes": "10. Common Semantic Information Architecture Mistakes",
  "12-boundaries-with-adjacent-topics": "11. Semantic IA vs. Technical Website Architecture",
  "13-key-takeaways": "Summary",
  "related-topics": "Related Chapters",
  "key-takeaways": "Summary"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.9 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 09.10 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:09.10'){
 const aliases={
   "1-what-does-semantic-model-validation-mean": "1. What Is Semantic Model Governance?",
   "11-validation-is-not-the-same-as-truth": "1.2 Validation Is Not the Same as Truth",
   "2-what-must-be-validated": "4. What Should a Semantic Model Validate?",
   "21-entity-identity-and-boundaries": "4.1 Entity Identity and Attributes",
   "22-attribute-and-relationship-integrity": "4.2 Relationship Integrity",
   "23-schema-taxonomy-and-vocabulary-consistency": "4.3 Ontology, Taxonomy, and Vocabulary Consistency",
   "24-provenance-evidence-and-assertion-status": "4.4 Assertion Status and Evidence",
   "25-scope-and-model-boundaries": "4.5 Model Scope and Boundaries",
   "26-alignment-between-semantic-model-and-website-architecture": "4.6 Model-to-Website Alignment",
   "3-validation-methods-choose-the-right-tool-for-the-question": "5. Semantic Model Validation Methods",
   "31-manual-and-expert-review": "5.1 Manual and Expert Review",
   "32-rule-based-and-structural-validation": "5.2 SHACL and Rule-Based Validation",
   "33-ontology-reasoning-and-consistency-checks": "5.3 OWL Reasoning and Consistency Checks",
   "34-competency-questions-and-scenario-testing": "5.4 Competency Questions and Scenario Testing",
   "35-website-architecture-review": "5.5 Website Architecture Review",
   "4-build-a-validation-framework": "6. How to Build a Semantic Model Validation Framework",
   "41-define-the-validation-contract": "6.1 Define the Validation Contract",
   "42-use-severity-based-on-consequence": "6.2 Severity and Acceptance Criteria",
   "43-record-validation-outcomes": "6.3 Validation Reports and Exceptions",
   "5-semantic-model-governance": "7. Semantic Model Ownership and Governance",
   "51-define-roles-and-decision-rights": "7.1 Roles and Decision Rights",
   "52-establish-decision-policies": "7.2 Decision and Approval Policies",
   "53-maintain-provenance-and-decision-history": "7.3 Provenance and Decision History",
   "6-versioning-and-change-management": "8. Semantic Model Versioning and Change Management",
   "61-what-should-trigger-a-new-version": "8.1 When Should the Model Version Change?",
   "62-a-practical-versioning-convention": "8.2 Version Policies and Compatibility",
   "63-change-request-workflow": "8.3 Change Requests and Release Workflow",
   "64-deprecation-is-not-deletion": "8.4 Deprecation and Migration",
   "7-monitor-change-and-define-review-triggers": "9. How to Maintain a Semantic Model",
   "71-scheduled-review": "9.1 Scheduled Review",
   "72-event-based-review-triggers": "9.2 Event-Based Review Triggers",
   "73-maintenance-backlog": "9.3 Maintenance Backlog and Resolution",
   "8-align-model-changes-with-website-architecture": "10. Maintaining Website Information Architecture Alignment",
   "9-practical-end-to-end-governance-workflow": "8.3 Change Requests and Release Workflow",
   "10-example-maintaining-a-bicycle-braking-knowledge-model": "11. Semantic Model Governance: A Practical Example",
   "11-common-governance-failures": "12. Common Semantic Model Governance Mistakes",
   "12-boundaries-with-adjacent-topics": "10.2 Preserve Specialist Ownership",
   "13-key-takeaways": "Summary",
   "related-topics": "Related Chapters",
   "key-takeaways": "Summary"
 };
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 09.10 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.1 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.1'){
 const aliases={
  "1-the-technical-delivery-model": "2. How Technical SEO Works: The Technical Delivery Model",
  "2-what-technical-seo-covers": "3. What Does Technical SEO Cover?",
  "3-technical-eligibility-is-not-search-performance": "4. Technical Eligibility Is Not Search Performance",
  "4-technical-seo-as-an-engineering-responsibility": "5. Technical SEO as an Engineering Responsibility",
  "5-a-practical-technical-seo-lifecycle": "6. How to Build a Technical SEO Workflow",
  "51-establish-intended-behavior": "6.1 Define Intended Behavior",
  "52-inspect-delivery-and-access": "6.2 Inspect Technical Delivery",
  "53-inspect-rendered-representations": "6.3 Inspect Rendered Content",
  "54-validate-search-facing-signals": "6.4 Validate Search-Facing Signals",
  "55-monitor-and-diagnose": "6.5 Monitor and Diagnose",
  "56-remediate-and-verify": "6.6 Remediate and Verify",
  "6-evidence-led-diagnosis": "7. How to Diagnose Technical SEO Problems",
  "7-boundaries-with-adjacent-seo-disciplines": "8. Technical SEO vs Other SEO Disciplines",
  "8-common-misconceptions": "9. Common Technical SEO Misconceptions",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.2 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.2'){
 const aliases={
  "1-understand-the-layers-of-website-architecture": "1. What Is Website Architecture for SEO?",
  "11-conceptual-information-architecture": "1.1 Semantic Information Architecture",
  "13-navigation-and-crawl-paths": "1.3 Navigation and Crawl Architecture",
  "21-origin-and-host-boundaries": "2.1 Understanding Hosts and Origins",
  "22-path-query-and-fragment-are-not-interchangeable": "2.2 URL Paths, Query Parameters, and Fragments",
  "3-choose-a-host-and-directory-model-deliberately": "3. Subdomains vs. Subdirectories: Choosing a Website Architecture",
  "4-keep-technical-path-handling-deterministic": "4. How to Design Stable, SEO-Friendly URL Structures",
  "5-model-query-parameters-intentionally": "5. URL Parameters and Their Impact on SEO",
  "6-control-faceted-and-combinatorial-url-spaces": "6. Faceted Navigation and Combinatorial URL Spaces",
  "7-make-routing-deterministic-and-resource-aware": "7. Technical Routing and Resource Delivery",
  "8-coordinate-url-changes-as-migrations": "8. URL Architecture Changes and Website Migrations",
  "9-a-practical-architecture-and-url-review": "9. How to Audit Website Architecture and URL Structure",
  "91-inventory-the-public-resource-space": "9.1 Inventory Public Resources",
  "96-cross-check-search-facing-url-signals": "9.6 Cross-Check Search-Facing Signals",
  "10-common-misconceptions": "10. Common Website Architecture and URL Structure Myths",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.3 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.3'){
 const aliases={
  "1-the-crawl-lifecycle-discovery-is-not-retrieval": "1. What Is Crawlability in SEO?",
  "2-crawl-capacity-crawl-demand-and-crawl-budget": "2. How Crawl Budget Works",
  "3-manage-the-url-inventory-before-trying-to-increase-crawling": "3. URL Inventory Management and Crawl Efficiency",
  "4-crawl-paths-and-technical-accessibility": "4. How to Improve Website Crawlability",
  "link-and-route-reachability": "4.1 Maintain Crawlable Internal Links",
  "network-and-host-availability": "5.1 DNS, TLS, CDN, and Network Availability",
  "response-behavior-and-rate-limiting": "5.2 HTTP Status Codes and Crawl Behavior",
  "5-rendering-and-resource-dependencies": "6.1 JavaScript and Resource Dependencies",
  "6-http-caching-and-change-detection": "6.3 Conditional HTTP Requests",
  "7-diagnose-crawling-problems-with-evidence": "7. How to Diagnose Crawlability Issues",
  "8-crawl-diagnostics-and-their-limitations": "8. Measuring Crawl Efficiency and Technical Health",
  "9-a-practical-crawl-management-workflow": "9. Practical Crawl Budget Optimization Checklist",
  "10-common-misconceptions": "10. Common Crawlability and Crawl Budget Myths",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.4 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.4'){
 const aliases={
  "1-what-robotstxt-controlsand-what-it-does-not": "1. What Is Robots.txt in SEO?",
  "2-file-location-origin-and-scope": "2.1 File Location and Origin Scope",
  "3-file-structure-and-core-records": "3. Robots.txt Syntax and Directives",
  "group-boundaries-matter": "3.1 User-Agent Groups",
  "4-path-matching-specificity-and-wildcards": "4. How Robots.txt Rules Match URLs",
  "query-strings-and-url-encoding": "4.4 Query Strings and URL Encoding",
  "5-crawler-specific-rules-and-directive-support": "3.4 Supported and Unsupported Directives",
  "6-robotstxt-retrieval-outcomes-and-operational-behavior": "7. HTTP Status Codes, File Limits, and Caching",
  "7-file-size-encoding-and-caching": "7.3 File Size Limits",
  "8-robotstxt-and-adjacent-technical-controls": "6. Robots.txt vs. Other Technical SEO Controls",
  "9-deployment-and-validation-workflow": "9. Practical Robots.txt Optimization Checklist",
  "10-common-failure-patterns": "8.5 Diagnosing Common Robots.txt Issues",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.5 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.5'){
 const aliases={
  "1-what-a-sitemap-can-and-cannot-do": "1. What Is an XML Sitemap in SEO?",
  "2-decide-which-urls-belong-in-the-sitemap": "2. Which URLs Should Be Included in an XML Sitemap?",
  "3-xml-sitemap-structure": "3. XML Sitemap Structure, Syntax, and Examples",
  "4-the-meaning-of-lastmod-changefreq-and-priority": "4. Understanding Lastmod, Changefreq, and Priority",
  "lastmod-report-real-page-changes": "4.1 How to Use Lastmod Correctly",
  "changefreq-and-priority-protocol-fields-are-not-universal-controls": "4.3 Why Google Ignores Changefreq and Priority",
  "5-splitting-large-inventories-and-using-sitemap-indexes": "5. Sitemap Indexes and Large Website Management",
  "6-generate-from-a-controlled-url-source": "6. How to Create and Generate an XML Sitemap",
  "7-publish-discover-and-submit": "7. How to Submit an XML Sitemap to Search Engines",
  "8-validation-and-ongoing-maintenance": "8. How to Validate and Troubleshoot XML Sitemaps",
  "file-and-protocol-validation": "8.1 XML and Protocol Validation",
  "url-inventory-validation": "8.2 URL Inventory and Canonical Validation",
  "search-console-diagnostics": "8.3 Understanding the Search Console Sitemaps Report",
  "9-common-implementation-failures": "8.4 Diagnosing Common Sitemap Errors",
  "10-practical-implementation-workflow": "9. Practical XML Sitemap Optimization Checklist",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.6 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.6'){
 const aliases={
  "1-crawlability-indexability-and-indexing-are-different-states": "1. What Is Indexability in SEO?",
  "2-indexing-directives-robots-meta-and-x-robots-tag": "2. How to Control Page Indexability",
  "robots-meta-element": "2.1 Robots Meta Tags",
  "x-robots-tag-response-header": "2.2 X-Robots-Tag HTTP Headers",
  "the-crawler-must-be-able-to-see-the-directive": "2.3 Directive Conflicts and Crawler Accessibility",
  "3-canonicalization-and-duplicate-url-clusters": "3. What Is a Canonical URL?",
  "4-how-canonical-signals-work": "4. How to Implement Canonical Tags",
  "html-relcanonical": "4.1 HTML Canonical Tags",
  "http-canonical-link-header": "4.2 HTTP Canonical Headers",
  "canonical-targets-must-make-sense": "4.3 Self-Referencing Canonicals and Valid Targets",
  "5-choose-the-correct-control-for-the-actual-goal": "6. Noindex vs. Canonical vs. Redirect",
  "6-build-a-coherent-url-and-canonical-policy": "5. How to Manage Duplicate URLs",
  "establish-the-preferred-url-form": "5.1 Protocol, Hostname, and Route Variants",
  "align-the-publishers-signals": "4.4 Canonical Signal Strength and Consistency",
  "handle-parameters-and-faceted-urls-deliberately": "5.3 Faceted Navigation and Pagination",
  "7-localization-device-variants-and-cross-domain-duplicates": "7. Canonicalization in Complex Website Architectures",
  "language-and-regional-versions": "7.1 International and Multilingual Websites",
  "device-specific-versions": "7.2 Mobile and Desktop URL Variants",
  "cross-domain-canonicalization-and-syndication": "7.3 Cross-Domain Canonicals and Syndication",
  "8-canonicalization-with-javascript-rendered-pages": "7.4 JavaScript-Rendered Canonical Tags and Directives",
  "9-diagnose-indexability-and-canonical-selection": "8. How to Diagnose Indexability and Canonical Issues",
  "inspect-the-actual-response": "8.1 Inspecting HTTP Responses and HTML",
  "use-search-console-as-provider-specific-evidence": "8.2 Google Search Console URL Inspection",
  "interpret-outcomes-carefully": "8.3 Common Page Indexing Statuses",
  "10-common-failure-patterns": "8.4 Diagnosing Common Implementation Failures",
  "11-practical-implementation-workflow": "9. Indexability and Canonical Optimization Checklist",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.6 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}


// Preserve Chapter 10.7 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.7'){
 const aliases={
  "1-http-response-fundamentals": "1. What Are HTTP Status Codes in SEO?",
  "status-code-headers-and-body-must-agree": "1.3 Status Codes, Headers, and Response Bodies",
  "2-status-codes-that-commonly-matter": "2. HTTP Status Codes and Their SEO Implications",
  "404-versus-410": "5.1 When to Return 404 or 410",
  "401-and-403-are-not-crawl-controls": "5.4 Handling Restricted and Temporarily Unavailable Resources",
  "3-how-google-documents-crawler-handling-of-status-codes": "2.5 How Google Processes HTTP Responses",
  "4-redirect-semantics-and-selection": "3. What Are SEO Redirects?",
  "permanent-redirects-301-and-308": "3.1 Permanent Redirects: 301 and 308",
  "temporary-redirects-302-and-307": "3.2 Temporary Redirects: 302 and 307",
  "303-see-other": "3.4 Why 303 and 304 Serve Different Purposes",
  "304-not-modified-is-not-a-redirect": "3.4 Why 303 and 304 Serve Different Purposes",
  "5-redirect-implementation": "4. How to Implement SEO-Friendly Redirects",
  "prefer-server-side-http-redirects": "4.1 Server-Side, Meta Refresh, and JavaScript Redirects",
  "example-inspect-a-response": "4.4 How to Check Redirects Using cURL",
  "redirect-rules-should-be-deterministic": "4.2 Deterministic Redirect Rules",
  "redirect-chains-and-loops": "4.3 Redirect Chains and Redirect Loops",
  "6-match-the-response-to-the-resources-real-state": "5.3 Redirect, Canonicalize, or Remove?",
  "soft-404s": "5.2 What Is a Soft 404?",
  "7-url-migration-define-the-change-before-choosing-the-redirect": "6. What Is URL Migration in SEO?",
  "8-prepare-an-old-to-new-url-mapping": "7.2 Create an Old-to-New URL Mapping",
  "build-the-source-inventory": "7.1 Build a Complete URL Inventory",
  "map-each-source-to-the-correct-outcome": "7.2 Create an Old-to-New URL Mapping",
  "do-not-force-every-old-url-to-the-homepage": "5.3 Redirect, Canonicalize, or Remove?",
  "9-migration-preparation-and-launch": "7. How to Plan and Execute an SEO-Friendly URL Migration",
  "before-launch": "7.3 Prepare the Destination and Redirect Rules",
  "during-launch": "7.4 Execute the Migration",
  "after-launch": "7.5 Monitor and Validate Post-Migration Behavior",
  "10-domain-protocol-path-and-hosting-migrations-are-not-identical": "6.1 Types of Website and URL Migrations",
  "11-monitor-migration-outcomes-without-over-interpreting-signals": "9. How to Diagnose HTTP and Redirect Issues",
  "http-and-infrastructure-evidence": "9.2 Search Console and Server Log Evidence",
  "search-engine-evidence": "9.2 Search Console and Server Log Evidence",
  "define-migration-success-criteria-in-advance": "9.3 Migration Success Criteria",
  "12-common-migration-and-redirect-failure-patterns": "9.1 HTTP Response Diagnostics",
  "13-practical-http-and-migration-qa-checklist": "10. HTTP, Redirect, and URL Migration Checklist",
  "response-correctness": "10.1 Response Correctness",
  "redirect-integrity": "10.2 Redirect Integrity",
  "migration-consistency": "10.3 Migration Consistency",
  "monitoring-and-closure": "10.4 Monitoring and Closure",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.8 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.8'){
 const aliases={
  "1-rendering-is-a-delivery-process-not-a-framework-label": "1. What Is JavaScript SEO?",
  "2-rendering-architectures-and-their-trade-offs": "2. SSR vs. CSR vs. Static Rendering",
  "server-side-rendering-ssr": "2.1 Server-Side Rendering (SSR)",
  "static-rendering-and-static-site-generation": "2.2 Static Rendering and Static Site Generation (SSG)",
  "client-side-rendering-csr": "2.3 Client-Side Rendering (CSR)",
  "hybrid-and-incremental-rendering": "2.4 Hybrid and Incremental Rendering",
  "prerendering-hydration-and-rehydration": "2.5 Prerendering, Hydration, and Rehydration",
  "architecture-comparison": "2.6 Rendering Architecture Comparison",
  "3-how-google-documents-javascript-processing": "3. How Google Crawls, Renders, and Indexes JavaScript",
  "4-make-the-initial-response-useful-and-the-rendered-result-coherent": "4. Initial HTML vs. Rendered HTML",
  "5-content-apis-and-resource-dependencies": "5. JavaScript Content and Resource Dependencies",
  "do-not-make-essential-content-depend-on-user-only-state": "5.1 User State and Public Content",
  "use-supported-network-paths-and-graceful-fallbacks": "5.2 Network Dependencies and Graceful Fallbacks",
  "resource-access-and-failure-handling": "5.3 Resource Access and Failure Handling",
  "6-crawlable-navigation-and-client-side-routing": "6. SPA SEO: Crawlable Links and Client-Side Routing",
  "use-the-history-api-for-distinct-views": "6.1 History API and Addressable Routes",
  "handle-missing-routes-and-soft-404s": "6.2 Missing Routes and Soft 404 Errors",
  "7-metadata-canonical-signals-and-robots-directives-in-javascript": "7. JavaScript SEO Metadata and Indexing Directives",
  "titles-and-descriptions": "7.1 Titles and Meta Descriptions",
  "canonical-declarations": "7.2 Canonical Tags",
  "robots-directives-and-noindex": "7.3 Robots Directives and Noindex",
  "8-lazy-loaded-content-infinite-scroll-and-dynamic-components": "8. Lazy Loading and Infinite Scroll SEO",
  "infinite-scroll-needs-addressable-chunks": "8.2 Infinite Scroll and Paginated URLs",
  "test-the-actual-rendered-output": "8.3 Testing Lazy-Loaded Content",
  "9-structured-data-and-web-components": "9. JavaScript-Generated Structured Data and Web Components",
  "web-components-and-shadow-dom": "9.2 Web Components and Shadow DOM",
  "10-rendering-reliability-caching-and-security-considerations": "10. JavaScript Rendering Reliability and Optimization",
  "cache-versioning-and-stale-resources": "10.1 Cache Versioning and Stale Resources",
  "feature-detection-and-progressive-fallback": "10.2 Feature Detection and Progressive Fallback",
  "permission-dependent-interfaces": "10.3 Permission-Dependent Interfaces",
  "security-boundaries-remain-real": "10.4 Security and Access Control",
  "11-dynamic-rendering-is-a-workaround-not-the-default-architecture": "11. Dynamic Rendering: A Workaround, Not a Strategy",
  "12-a-practical-javascript-seo-diagnosis-workflow": "12. How to Audit and Diagnose JavaScript SEO Issues",
  "step-1--identify-the-route-and-expected-result": "12.1 Define the Route and Expected Output",
  "step-2--inspect-the-original-http-response": "12.2 Inspect the Initial HTTP Response",
  "step-3--render-in-a-browser": "12.3 Inspect the Browser-Rendered DOM",
  "step-4--test-failure-and-constrained-conditions": "12.4 Investigate Dependencies and Failure States",
  "step-5--inspect-crawler-facing-rendering": "12.5 Inspect Crawler-Facing Rendering",
  "step-6--validate-route-and-template-coverage": "12.6 Isolate the Cause and Validate the Fix",
  "step-7--re-test-after-release": "12.7 Verify After Deployment",
  "13-common-javascript-rendering-failure-patterns": "13. Common JavaScript SEO Problems and Solutions",
  "14-practical-javascript-seo-and-rendering-qa-checklist": "14. JavaScript SEO Best Practices and QA Checklist",
  "initial-response-and-rendering": "14.1 HTTP and Rendering",
  "navigation-and-url-behavior": "14.2 Navigation and URL Behavior",
  "metadata-and-directives": "14.3 Metadata and Indexing Directives",
  "resources-and-dynamic-content": "14.4 Resources and Dynamic Content",
  "release-verification": "14.5 Release Verification",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.8 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.9 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.9'){
 const aliases={
  "1-mobile-first-indexing-and-its-technical-implications": "2. How Google Mobile-First Indexing Works",
  "2-mobile-delivery-architectures": "3. Responsive Design vs. Dynamic Serving vs. Separate Mobile URLs",
  "21-responsive-web-design": "3.1 Responsive Web Design",
  "22-dynamic-serving": "3.2 Dynamic Serving",
  "23-separate-mobile-urls": "3.3 Separate Mobile URLs",
  "3-responsive-implementation-fundamentals": "4. How to Implement Responsive Web Design for SEO",
  "31-viewport-configuration": "4.1 Viewport Configuration",
  "32-flexible-layouts-and-content-driven-breakpoints": "4.2 Flexible Layouts and Responsive Breakpoints",
  "33-responsive-images-and-media": "4.3 Responsive Images and Media",
  "34-interaction-and-input-behavior": "4.4 Navigation, Interaction, and Input Behavior",
  "4-mobile-and-desktop-content-parity": "5. Mobile and Desktop Content Parity",
  "41-primary-content-and-headings": "5.1 Primary Content, Headings, and Internal Links",
  "42-metadata-and-indexing-directives": "5.2 Metadata and Indexing Directives",
  "43-structured-data-and-media": "5.3 Structured Data and Media",
  "5-resource-access-rendering-and-lazy-loading": "6. Mobile SEO: Resource Access, Rendering, and Lazy Loading",
  "6-mobile-usability-accessibility-and-performance-boundaries": "7. Mobile Usability, Accessibility, and Performance",
  "7-common-mobile-technical-failure-modes": "8. Common Mobile SEO Problems and Solutions",
  "8-validation-workflow": "9. How to Audit and Test Mobile SEO",
  "9-interpretation-and-limitations": "11. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.9 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.10 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.10'){
 const aliases={
  "1-current-core-web-vitals": "1. What Are Core Web Vitals?",
  "11-largest-contentful-paint-lcp": "4. Largest Contentful Paint (LCP): Loading Performance",
  "12-interaction-to-next-paint-inp": "5. Interaction to Next Paint (INP): Responsiveness",
  "13-cumulative-layout-shift-cls": "6. Cumulative Layout Shift (CLS): Visual Stability",
  "2-field-data-lab-data-and-real-user-monitoring": "3. How to Measure Core Web Vitals",
  "21-field-data": "3.1 Field Data and Chrome UX Report (CrUX)",
  "22-lab-data": "3.2 Lab Data and Lighthouse",
  "23-real-user-monitoring-rum": "3.3 Real User Monitoring (RUM)",
  "24-interpreting-data-responsibly": "3.5 How to Interpret the 75th Percentile",
  "3-diagnose-and-optimize-lcp": "4.4 How to Improve LCP",
  "4-diagnose-and-optimize-inp": "5.4 How to Improve INP",
  "5-diagnose-and-optimize-cls": "6.4 How to Improve CLS",
  "6-performance-beyond-core-web-vitals": "7. Website Performance Beyond Core Web Vitals",
  "7-performance-and-google-search": "2. Why Core Web Vitals Matter for SEO",
  "8-monitoring-prioritization-and-validation-workflow": "9. How to Audit and Optimize Core Web Vitals",
  "9-reporting-and-interpretation-limits": "11. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.10 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.11 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.11'){
 const aliases={
  "1-vocabulary-syntax-and-search-features-are-separate-layers": "1.3 Vocabulary, Syntax, and Search Features",
  "11-json-ld": "3.1 JSON-LD",
  "12-microdata-and-rdfa": "3.2 Microdata",
  "2-select-types-and-properties-responsibly": "4. How to Choose the Right Schema Markup",
  "21-required-and-recommended-properties": "4.2 Required and Recommended Properties",
  "22-stable-identifiers-and-entity-relationships": "4.3 Stable Entity Identifiers and @id",
  "23-multiple-entities-on-one-page": "4.4 Multiple Entities and Graph Relationships",
  "4-implementation-architecture-and-data-governance": "5. How to Implement Structured Data",
  "41-establish-one-authoritative-data-source": "5.1 Establish an Authoritative Data Source",
  "42-generate-markup-in-templates-or-application-code": "5.2 Generate Markup from Templates and Application Data",
  "43-prevent-duplication-and-conflicts": "5.5 Prevent Duplicate and Conflicting Markup",
  "44-treat-markup-as-production-data": "5.6 Treat Markup as Production Data",
  "3-match-markup-to-visible-content-and-page-identity": "6. Structured Data and Visible Content Consistency",
  "5-validation-is-a-layered-process": "7. How to Validate Structured Data",
  "51-validate-code-and-rendered-urls": "7.4 URL Inspection and Search Console",
  "52-interpret-errors-and-warnings": "7.5 Errors vs. Warnings",
  "53-verify-after-deployment": "7.6 Post-Deployment Validation",
  "6-google-search-support-and-feature-lifecycle": "8. Google Structured Data Support and Feature Changes",
  "7-common-implementation-failures": "9. Common Structured Data Errors and SEO Myths",
  "8-implementation-and-maintenance-workflow": "10. Structured Data Implementation and Maintenance Workflow",
  "9-reporting-and-interpretation-limits": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.11 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.12 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.12'){
 const aliases={
  "1-logging-layers-and-the-evidence-they-capture": "3.2 CDN, WAF, Proxy, and Origin Logs",
  "11-identify-the-source-before-interpreting-the-record": "5.1 Define the Investigation Scope",
  "12-access-logs-and-application-logs-answer-different-questions": "3.1 Access Logs, Error Logs, and Application Logs",
  "2-design-a-useful-and-safe-access-log-schema": "3.3 Essential Server Log Fields",
  "21-forwarded-client-addresses-and-proxy-trust": "4.5 Trusted Proxies and Crawler Identity",
  "22-preserve-useful-detail-without-logging-everything": "3.5 Log Collection, Privacy, and Security",
  "3-classify-and-verify-crawler-traffic": "4. How to Identify and Verify Googlebot",
  "31-separate-crawler-categories": "4.2 Googlebot, Special-Case Crawlers, and Fetchers",
  "32-verify-google-requests": "4.3 Googlebot Verification Using Reverse DNS",
  "33-maintain-classification-provenance": "4.4 Automated Verification Using IP Ranges",
  "4-analyze-requests-to-answer-specific-diagnostic-questions": "5. How to Perform SEO Log File Analysis",
  "41-build-a-reliable-analysis-dataset": "5.2 Normalize and Validate Log Data",
  "42-investigate-url-and-response-patterns": "5.3 Analyze Crawl Frequency and URL Patterns",
  "43-compare-logs-with-the-intended-url-inventory": "5.5 Compare Crawler Requests with the Intended URL Inventory",
  "5-crawl-diagnostics-and-google-search-console": "6. Google Search Console and Crawl Diagnostics",
  "51-crawl-stats-report": "6.1 Understanding the Crawl Stats Report",
  "52-host-availability-and-response-patterns": "6.3 Host Availability and Crawl Errors",
  "53-crawl-demand-is-not-the-same-as-observed-request-count": "7.1 Crawl Capacity, Crawl Demand, and Request Volume",
  "6-technical-monitoring-and-alert-design": "9. Technical SEO Monitoring and Alerting",
  "61-establish-baselines-before-alert-thresholds": "9.2 Establishing Baselines and Alert Thresholds",
  "62-monitor-the-monitoring-system": "9.4 Monitoring Log Pipeline Health",
  "7-common-diagnostic-mistakes": "8.6 Common Log File Analysis Myths",
  "8-repeatable-investigation-workflow": "10. SEO Log File Analysis Workflow",
  "9-privacy-security-and-operational-limitations": "3.5 Log Collection, Privacy, and Security",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.12 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 10.13 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:10.13'){
 const aliases={
  "1-define-the-audit-objective-and-scope": "3. How to Define Technical SEO Audit Scope",
  "11-choose-the-appropriate-audit-model": "3.1 Choose the Audit Model",
  "2-build-a-representative-url-and-template-inventory": "4. Building a Representative URL Inventory",
  "3-audit-technical-dimensions-against-explicit-criteria": "5. Technical SEO Audit Checklist",
  "31-separate-automated-checks-from-human-review": "7.2 Automated Checks vs. Human Review",
  "4-record-findings-and-assess-risk": "7.3 Record Reproducible Findings",
  "41-prioritize-by-impact-reach-and-confidence": "8.1 Impact, Reach, and Confidence",
  "5-convert-recurring-findings-into-quality-controls": "9. Technical SEO Quality Assurance and Regression Testing",
  "51-use-a-layered-qa-approach": "9.1 Layers of Technical SEO QA",
  "52-make-release-checks-actionable": "9.3 Release Gates and Accepted Risks",
  "6-verify-remediation-in-the-environment-that-matters": "10. How to Verify Technical SEO Fixes",
  "61-interpret-search-console-evidence-correctly": "10.2 Production Verification vs. Search Console Evidence",
  "7-reporting-and-audit-traceability": "11. Technical SEO Audit Reporting",
  "8-accessibility-and-other-adjacent-quality-disciplines": "5.8 Accessibility and Adjacent Quality Disciplines",
  "9-common-audit-and-qa-failure-modes": "13. Common Technical SEO Audit Mistakes",
  "10-repeatable-technical-seo-audit-workflow": "12.1 Repeatable Technical SEO Audit Workflow",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 10.13 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.1 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.1'){
 const aliases={
  "1-what-internal-linking-means": "1. What Is Internal Linking?",
  "2-why-websites-use-internal-links": "2. Why Is Internal Linking Important for SEO?",
  "21-help-people-move-between-resources": "2.1 Help Readers Navigate and Find Resources",
  "22-establish-navigational-relationships": "4.1 Navigational Links",
  "23-provide-context-and-a-route-to-supporting-information": "2.2 Communicate Context and Destination Expectations",
  "24-give-search-systems-link-based-discovery-paths": "2.3 Support Search-Engine Discovery",
  "3-basic-internal-link-terminology": "1.1 Anatomy of an Internal Link",
  "4-common-forms-of-internal-links": "4. Types of Internal Links",
  "5-foundational-principles": "8. Internal Linking Best Practices",
  "51-link-because-the-destination-is-useful": "8.1 Link With a Purpose and Support Important Pages",
  "52-make-the-destination-understandable": "8.2 Use Descriptive, Natural Anchor Text",
  "53-keep-link-text-natural-and-relevant": "8.2 Use Descriptive, Natural Anchor Text",
  "54-treat-the-link-as-a-relationship-between-two-resources": "8.3 Evaluate Both Ends of the Relationship",
  "55-do-not-confuse-internal-links-with-semantic-relationships": "5.2 Conceptual Relationships Are Not Automatically Hyperlinks",
  "56-do-not-confuse-link-strategy-with-technical-architecture": "5.3 Link Relationships vs. Technical Implementation",
  "57-do-not-promise-search-outcomes": "3.2 From a Hyperlink to Search Visibility",
  "58-maintain-links-as-the-site-changes": "8.4 Maintain Links as Content Changes",
  "6-what-internal-linking-does-not-guarantee": "10. Common Internal Linking Mistakes",
  "7-a-simple-decision-test": "9. How to Evaluate an Internal Link",
  "8-scope-boundary-and-further-development": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.2 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.2'){
 const aliases={
  "1-what-internal-link-architecture-means": "1. What Is an Internal Linking Structure?",
  "2-representing-a-website-as-an-internal-link-graph": "2. How Internal-Link Architecture Works",
  "21-basic-structural-properties": "3. Internal-Link Graph Metrics",
  "3-structural-patterns": "4. Types of Internal Linking Structures",
  "31-hierarchical-linking": "4.1 Hierarchical Linking",
  "32-hub-and-spoke-linking": "4.2 Hub-and-Spoke Linking",
  "33-sequential-linking": "4.3 Sequential Linking",
  "34-networked-and-contextual-linking": "4.4 Networked and Contextual Linking",
  "35-hybrid-structures": "4.5 Hybrid Structures",
  "4-design-principles-for-a-coherent-link-structure": "9. Internal-Link Architecture Best Practices",
  "41-start-from-user-tasks-and-page-roles": "6. How to Choose an Internal Linking Structure",
  "42-give-important-destinations-meaningful-routes": "9.1 Give Important Destinations Meaningful Routes",
  "43-provide-more-than-one-route-when-it-serves-a-real-purpose": "9.2 Make Alternative Pathways Purposeful",
  "44-keep-pathways-understandable": "9.3 Keep Pathways Understandable",
  "45-avoid-unnecessary-structural-depth": "9.4 Evaluate Depth and Connectivity in Context",
  "46-keep-the-graph-selective-not-maximally-dense": "9.5 Keep the Graph Selective",
  "47-separate-link-structure-from-search-engine-outcomes": "5. Why Internal Linking Structure Matters for SEO",
  "5-a-practical-architecture-design-workflow": "7. How to Design an Internal Linking Structure",
  "6-illustrative-example": "8. Internal Linking Structure Examples",
  "7-common-architecture-mistakes": "10. Common Internal Linking Structure Mistakes",
  "8-scope-boundaries": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.3 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.3'){
 const aliases={
  "1-scope-navigation-as-an-implemented-link-system": "1. What Is Website Navigation?",
  "11-navigation-information-architecture-and-link-architecture": "1.2 Navigation vs. Information and Link Architecture",
  "12-navigation-is-not-the-whole-internal-link-graph": "1.2 Navigation vs. Information and Link Architecture",
  "2-purposes-and-layers-of-website-navigation": "2. Why Website Navigation Matters for SEO",
  "21-orientation": "2.3 User Orientation and Findability",
  "22-findability-and-destination-selection": "2.3 User Orientation and Findability",
  "23-task-progression": "3.6 Sequential and Task Navigation",
  "24-search-engine-discovery-context": "2.1 Content Discovery and Crawlable Pathways",
  "3-navigation-components-and-their-roles": "3. Types of Website Navigation",
  "31-global-or-primary-navigation": "3.1 Global Navigation",
  "32-section-or-local-navigation": "3.2 Local and Section Navigation",
  "4-navigation-menu-patterns": "4. Website Navigation Menu Patterns",
  "41-static-menus": "4.1 Static Navigation Menus",
  "45-website-navigation-menus-are-not-application-menus": "6.1 Links vs. Interface Controls",
  "51-common-breadcrumb-models": "5.2 Hierarchical, Attribute-Based, and History-Based Trails",
  "52-breadcrumb-design-principles": "5.5 Breadcrumb Design Best Practices",
  "53-breadcrumbs-and-page-hierarchy": "5.3 Breadcrumbs vs. URL Structure",
  "6-current-page-and-current-location-indicators": "6.3 Current-Page and Current-Section Indicators",
  "7-consistency-and-multiple-navigation-methods": "6.4 Consistent Navigation and Multiple Discovery Methods",
  "71-consistent-navigation-across-pages": "6.4 Consistent Navigation and Multiple Discovery Methods",
  "72-multiple-ways-to-locate-pages": "6.4 Consistent Navigation and Multiple Discovery Methods",
  "73-navigation-and-repeated-content": "6.4 Consistent Navigation and Multiple Discovery Methods",
  "8-responsive-navigation-and-interaction-trade-offs": "6.2 Keyboard, Touch, and Focus Behavior",
  "9-navigation-and-search-engine-considerations": "2. Why Website Navigation Matters for SEO",
  "91-use-actual-links-for-destinations": "6.1 Links vs. Interface Controls",
  "92-do-not-rely-on-search-boxes-as-the-only-route-to-important-pages": "2.1 Content Discovery and Crawlable Pathways",
  "93-menu-inclusion-is-not-a-ranking-formula": "2.2 Website Structure and Page Relationships",
  "94-navigation-labels-and-anchor-text-ownership": "3.5 Related and In-Page Navigation",
  "10-a-practical-navigation-design-workflow": "7. How to Design SEO-Friendly Website Navigation",
  "11-common-navigation-design-mistakes": "10. Common Website Navigation SEO Mistakes",
  "12-scope-boundaries-and-handoffs": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.4 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.4'){
 const aliases={
  "11-contextual-links-and-other-internal-link-types": "1.2 Contextual Links vs. Navigational Links",
  "12-contextual-linking-is-a-deliberate-relationship-not-a-keyword-match": "3.3 Evaluating Destination Relevance",
  "2-the-sourcelinkdestination-relationship": "3. The Source–Anchor–Destination Relationship",
  "21-source-context": "3.1 Understanding Source Context",
  "22-destination-context": "3.3 Evaluating Destination Relevance",
  "23-the-readers-expectation": "5.2 Match the Reader's Expectations",
  "3-anchor-text-meaning-and-responsibilities": "4. What Is Anchor Text in SEO?",
  "31-characteristics-of-useful-anchor-text": "5. How to Write Effective Internal Link Anchor Text",
  "32-generic-descriptive-and-overlong-anchors": "4.2 Descriptive vs. Generic Anchor Text",
  "33-exact-match-and-partial-match-wording": "4.3 Exact-Match and Partial-Match Anchors",
  "34-anchor-text-should-represent-the-destination-not-manipulate-it": "5.1 Describe the Destination",
  "35-image-links-and-non-text-link-content": "4.4 Image Links and Alternative Text",
  "4-link-placement-and-surrounding-context": "6. Internal Link Placement and Surrounding Context",
  "41-place-links-where-the-information-need-occurs": "6.1 Where to Place Contextual Internal Links",
  "42-the-surrounding-sentence-and-paragraph-matter": "6.2 Why Surrounding Text Matters",
  "43-avoid-link-clusters-that-disrupt-reading": "6.3 Link Clustering and Reading Flow",
  "44-do-not-impose-a-universal-position-or-density-rule": "6.4 Link Frequency and Repetition",
  "5-relevance-when-should-one-page-link-to-another": "3. The Source–Anchor–Destination Relationship",
  "51-useful-relationship-patterns": "3.2 Identifying Reader Needs",
  "52-relevance-is-not-merely-topical-similarity": "3.3 Evaluating Destination Relevance",
  "53-avoid-redundant-and-circular-linking": "6.4 Link Frequency and Repetition",
  "6-contextual-linking-in-the-editorial-workflow": "7. How to Create Contextual Internal Links",
  "61-during-content-planning-and-outlining": "7.1 Identify a Genuine Information Need",
  "62-during-drafting": "7.3 Write and Place the Anchor Text",
  "63-during-editorial-review": "9.1 Editorial Quality Checklist",
  "7-search-engine-and-technical-considerations": "2. Why Contextual Internal Links Matter for SEO",
  "71-use-actual-destination-links": "7.4 Validate the Link and Its Context",
  "72-anchor-text-is-one-signal-of-context-not-a-complete-page-description": "2.1 Page Discovery and Link Context",
  "73-link-quantity-is-not-a-substitute-for-editorial-judgement": "6.4 Link Frequency and Repetition",
  "8-common-contextual-linking-mistakes": "10. Common Contextual Internal Linking Mistakes",
  "9-a-practical-contextual-link-review-checklist": "9.1 Editorial Quality Checklist",
  "10-scope-boundaries-and-handoffs": "12. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.5 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.5'){
 const aliases={
  "1-what-internal-link-strategy-is": "1. What Is an Internal Linking Strategy?",
  "11-strategy-is-not-the-same-as-a-link-inventory": "1.1 Strategy vs. Link Inventory",
  "12-strategy-is-conditional-on-the-website": "1.2 The Core Decisions Behind an Internal Linking Strategy",
  "2-define-objectives-before-selecting-pages": "6.1 Define Objectives and Scope",
  "21-separate-user-objectives-from-search-system-considerations": "2.2 User Journeys and Website Objectives",
  "3-identify-page-roles-and-strategic-importance": "3. How to Identify Your Most Important Pages",
  "31-common-page-roles": "3.1 Understanding Page Roles",
  "32-importance-is-not-a-single-metric": "3.2 Strategic Importance vs. Search Demand",
  "33-distinguish-page-importance-from-link-opportunity": "5.1 Page Priority vs. Link Opportunity Priority",
  "4-select-destination-pages": "4.1 Selecting Destination Pages",
  "41-existing-page-improved-page-or-new-page": "3.3 Destination Readiness",
  "5-select-source-pages-and-linking-opportunities": "4. How to Find Internal Linking Opportunities",
  "51-opportunity-patterns": "4.3 Common Source-to-Destination Relationships",
  "52-a-practical-source-selection-test": "4.2 Finding Relevant Source Pages",
  "53-do-not-manufacture-link-opportunities": "9. Common Internal Linking Strategy Mistakes",
  "6-prioritize-pages-and-link-opportunities": "5. How to Prioritize Internal Links",
  "61-priority-dimensions": "5.2 Prioritization Criteria",
  "62-priority-classes": "5.3 Priority Classes and Decision Confidence",
  "63-prioritize-the-opportunity-not-only-the-destination": "5.1 Page Priority vs. Link Opportunity Priority",
  "64-balance-strategic-support-with-editorial-independence": "9.2 Over-Prioritizing Money Pages",
  "7-build-an-internal-link-opportunity-plan": "7.3 Internal Linking Opportunity Plan",
  "71-minimum-planning-fields": "7.3 Internal Linking Opportunity Plan",
  "72-example-opportunity-records": "7.3 Internal Linking Opportunity Plan",
  "73-approval-and-implementation-handoff": "6.4 Plan, Implement, and Validate Changes",
  "8-evaluate-strategy-without-inventing-seo-metrics": "8. How to Measure Internal Linking Performance",
  "81-implementation-checks": "8.1 Implementation and Structural Validation",
  "82-user-and-task-measures": "8.2 User Behavior and Task Completion",
  "83-search-related-observations": "8.3 Organic Search Observations and Causality",
  "84-no-universal-link-count-or-equity-distribution-formula": "9.1 Link-Count Targets and Artificial Authority Scores",
  "9-common-strategy-and-prioritization-failures": "9. Common Internal Linking Strategy Mistakes",
  "10-a-practical-internal-link-strategy-workflow": "6. How to Build an Internal Linking Strategy",
  "11-scope-boundaries-and-handoffs": "11. Summary and Limitations",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.6 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.6'){
 const aliases={
  "1-why-orphan-pages-depth-and-coverage-matter": "2. Why Orphan Pages Matter for SEO",
  "2-define-the-page-and-link-population-before-diagnosing-it": "4.1 Define the Page and Link Population",
  "3-orphan-pages-and-missing-inbound-links": "1. What Are Orphan Pages in SEO?",
  "31-what-qualifies-as-an-orphan-page": "1.1 What Qualifies as an Orphan Page?",
  "32-orphan-does-not-automatically-mean-defective": "2.3 Why Not Every Orphan Page Is a Problem",
  "33-evaluate-the-page-before-adding-a-link": "5.1 Determine Whether the Page Should Exist",
  "4-link-depth-and-structural-reachability": "6. What Is Internal Link Depth in SEO?",
  "41-define-link-depth-precisely": "6.1 How Link Depth Is Calculated",
  "42-depth-is-not-the-same-as-other-kinds-of-nesting": "6.2 Link Depth vs. URL Depth and Crawl Depth",
  "43-interpret-depth-in-context-not-as-a-universal-score": "6.3 Is the Three-Click Rule a Real SEO Requirement?",
  "5-link-coverage-and-structural-gaps": "7. Internal Link Coverage and Structural Gaps",
  "6-a-practical-structural-diagnosis-workflow": "8. How to Diagnose Internal Linking Problems",
  "7-common-misinterpretations": "10. Common Orphan Page and Link Depth SEO Mistakes",
  "8-scope-boundaries-and-handoffs": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.6 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.7 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.7'){
 const aliases={
  "1-audit-objectives-and-scope": "3. How to Define Your Internal Link Audit Scope",
  "2-understand-the-audit-data-model": "5. Understanding Internal Link Audit Data",
  "21-page-records": "5.1 Page Records and Link Records",
  "22-link-records": "5.2 Raw Link Records",
  "23-distinguish-link-instances-unique-source-pages-and-page-relationships": "5.3 Link Instances vs. Unique Linking Pages",
  "3-collect-internal-link-evidence": "4. How to Collect Internal Link Data",
  "31-use-a-crawler-as-an-observation-instrument": "4.1 Internal Link Audit Tools and Data Sources",
  "32-select-the-collection-approach": "4.2 Website Crawls vs. URL-List Crawls",
  "33-reconcile-separate-inventories": "4.4 Building a Comparison Inventory",
  "4-validate-the-collected-dataset": "6. How to Validate Internal Link Audit Data",
  "41-check-crawl-coverage": "6.1 Validate Crawl Coverage",
  "42-validate-link-extraction": "6.2 Validate Link Extraction",
  "43-normalize-urls-carefully": "6.3 Normalize URLs Without Losing Evidence",
  "44-preserve-provenance": "6.4 Preserve Data Provenance",
  "5-analyse-internal-link-relationships": "7. How to Analyze Internal Links for SEO",
  "51-inlinks-and-outlinks": "7.1 Analyze Inlinks and Outlinks",
  "52-anchor-text-and-link-placement": "7.2 Analyze Anchor Text and Link Placement",
  "53-link-distribution-and-page-groups": "7.5 Compare Link Distribution Across Page Groups",
  "54-depth-orphan-candidates-and-coverage-findings": "7.4 Evaluate Orphan Candidates, Link Depth, and Coverage",
  "55-relationship-status-and-destination-outcomes": "7.3 Identify Broken and Redirected Internal Links",
  "6-classify-findings-and-prioritize-review": "10. How to Prioritize Internal Linking Issues",
  "61-prioritize-with-explicit-criteria": "10.2 Prioritize by Impact, Scope, and Confidence",
  "7-a-repeatable-internal-link-audit-workflow": "9. How to Perform an Internal Link Audit: Step-by-Step Guide",
  "8-reporting-and-comparing-audit-results": "12. How to Create an Internal Link Audit Report",
  "9-common-audit-failures-and-misinterpretations": "14. Common Internal Link Audit Mistakes",
  "10-scope-boundaries-and-handoffs": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 11.8 heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:11.8'){
 const aliases={
  "1-what-internal-link-maintenance-owns": "1. What Is Internal Link Maintenance?",
  "11-maintenance-is-not-automatic-link-preservation": "1.1 What Internal Link Maintenance Includes",
  "2-maintenance-triggers-across-the-page-lifecycle": "3. When Should You Update Internal Links?",
  "3-decide-what-to-do-with-an-affected-link": "5. How to Decide What to Do With an Internal Link",
  "31-update-the-destination": "5.1 Update the Destination",
  "32-replace-the-relationship": "5.2 Replace the Link",
  "33-remove-the-link": "5.3 Remove the Link",
  "34-retain-an-intentional-exception": "5.4 Retain an Intentional Exception",
  "35-escalate-technical-url-behavior": "5.5 Escalate Technical Problems",
  "4-ownership-and-governance": "7. Internal Link Governance and Ownership",
  "41-minimum-governance-record": "7.2 Documenting Maintenance Decisions",
  "42-exceptions-should-be-explicit": "7.3 Managing Intentional Exceptions",
  "5-build-maintenance-into-publishing-and-change-workflows": "8. Internal Link Maintenance Workflow",
  "51-before-publishing-or-changing-a-page": "8.1 Before Publishing or Updating Content",
  "52-during-implementation": "8.2 During Implementation",
  "53-after-implementation": "8.3 After Implementation",
  "6-review-cadence-and-risk-based-maintenance": "9. How Often Should You Review Internal Links?",
  "7-coordinate-maintenance-with-auditing-and-strategy": "8. Internal Link Maintenance Workflow",
  "8-common-maintenance-failures": "14. Common Internal Link Maintenance Mistakes",
  "9-scope-boundaries-and-handoffs": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 11.8 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.1's reorganized heading fragments; the Arc 08 title alias is handled above.
// Raw Markdown HTML anchors are discarded by remark-rehype.
if(r.id==='topic:08.1'){
 const aliases={
  "3-why-content-seo-exists": "2. Why Content SEO Matters",
  "31-help-people-complete-a-real-task": "2.1 Help People Accomplish Meaningful Tasks",
  "32-support-the-sites-purpose": "2.2 Support the Site's Legitimate Purpose",
  "33-make-useful-material-discoverable": "2.3 Make Useful Information Discoverable",
  "34-build-a-maintainable-body-of-knowledge": "2.4 Build Maintainable Content Assets",
  "2-what-counts-as-content": "3. What Counts as Content?",
  "5-core-principles-of-content-seo": "4. Core Principles of Content SEO",
  "51-people-first-purpose": "4.1 People-First Purpose",
  "52-purpose-before-production": "4.2 Purpose Before Production",
  "53-substance-over-volume": "4.3 Substance Over Volume",
  "54-evidence-and-accuracy": "4.4 Evidence and Accuracy",
  "55-meaningful-contribution": "4.5 Meaningful Contribution",
  "56-clear-editorial-accountability": "4.6 Editorial Accountability",
  "57-appropriate-maintenance": "4.7 Maintainability",
  "58-discoverability-without-manipulation": "4.8 Discoverability Without Manipulation",
  "4-the-content-seo-lifecycle": "5. The Content SEO Lifecycle",
  "8-a-simple-example-from-search-need-to-editorial-asset": "6. Content SEO in Practice",
  "6-what-content-seo-is-not": "7. Content SEO and Other SEO Disciplines",
  "9-scope-boundaries-across-seo-playbook": "7. Content SEO and Other SEO Disciplines",
  "7-inputs-outputs-and-handoffs": "7.1 Inputs to Content SEO",
  "10-key-takeaways": "Summary",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.2's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.2'){
 const aliases={
  "11-content-strategy": "1.1 What Is Content Strategy?",
  "12-content-governance": "1.2 What Is Content Governance?",
  "13-how-they-fit-together": "1.3 Content Strategy vs. Content Governance",
  "2-why-an-organization-needs-a-content-strategy": "2. Why Content Strategy and Governance Matter for SEO",
  "21-connect-content-to-a-real-purpose": "2.1 Connect Content to Audience Needs",
  "22-prevent-disconnected-content-activity": "2.2 Align Content With Organizational Objectives",
  "23-establish-sustainable-capability": "2.3 Establish Sustainable Editorial Capability",
  "32-audience-and-user-task-direction": "3.2 Audience Needs and User Tasks",
  "35-editorial-principles-and-content-standards": "3.5 Editorial Principles and Standards",
  "36-operating-model-and-required-capabilities": "3.6 Resources, Expertise and Capabilities",
  "4-content-governance-the-operating-system": "4. Building a Content Governance Framework",
  "41-content-ownership": "4.1 Content Ownership and Accountability",
  "42-roles-and-responsibilities": "4.2 Editorial Roles and Responsibilities",
  "43-decision-rights": "4.3 Decision Rights and Approval Authority",
  "5-governance-operating-models": "5. Content Governance Models",
  "51-centralized-governance": "5.1 Centralized Content Governance",
  "52-decentralized-governance": "5.2 Decentralized Content Governance",
  "53-federated-or-hybrid-governance": "5.3 Federated and Hybrid Governance",
  "54-choosing-a-model": "5.4 How to Choose a Governance Model",
  "6-editorial-policies-standards-and-guidelines": "6. Content Policies, Editorial Standards and Guidelines",
  "62-standards-need-operational-tests": "6.2 Make Editorial Standards Testable",
  "63-exceptions-and-escalation": "6.3 Exceptions, Escalation and Risk Acceptance",
  "71-risk-based-controls": "7.2 Risk-Based Governance Controls",
  "8-governance-for-ai-and-external-contributors": "8. Content Governance for AI and External Contributors",
  "9-governance-records-and-documentation": "9. Essential Content Governance Documentation",
  "10-common-governance-failures": "12. Common Content Strategy and Governance Mistakes",
  "11-a-practical-strategy-and-governance-setup": "10. How to Develop a Content Strategy and Governance Framework",
  "12-worked-example-governance-for-a-product-knowledge-hub": "11. Practical Example: Governance for a Product Knowledge Hub",
  "strategic-direction": "11.1 Strategic Direction",
  "governance-design": "11.2 Governance Design",
  "decision-rights": "11.3 Decision Rights",
  "governance-controls": "11.4 Editorial Controls",
  "13-boundaries-with-other-seo-playbook-topics": "13. How Content Strategy Connects to Other SEO Disciplines",
  "14-key-takeaways": "Summary",
  "related-topics": "Related Chapters",
  "key-takeaways": "Summary"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.3's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.3'){
 const aliases={
  "2-where-083-fits-in-the-editorial-lifecycle": "2. Why Content Planning Matters for SEO",
  "3-inputs-where-should-content-plans-come-from": "3. Essential Inputs for Content Planning",
  "4-content-portfolio-managing-assets-as-one-system": "4. Content Portfolio Management: Managing Assets as One System",
  "5-prioritizing-editorial-work": "5. How to Prioritize Content and Editorial Work",
  "6-planning-horizons-from-strategy-to-working-calendar": "6. Content Planning Horizons: Strategy, Roadmaps & Schedules",
  "7-editorial-calendar-a-schedule-the-team-can-trust": "7. How to Build an Editorial Calendar",
  "8-capacity-resources-and-dependencies": "8. Content Planning Capacity, Resources & Dependencies",
  "9-balancing-the-portfolio": "9. How to Balance a Content Portfolio",
  "10-portfolio-review-and-change-control": "10. Content Portfolio Review and Change Control",
  "11-practical-planning-workflow": "11. How to Create a Content Plan: A Practical Workflow",
  "12-worked-example-portfolio-for-a-coffee-equipment-retailer": "12. Practical Example: Planning a Content Portfolio",
  "portfolio-decision": "12.1 Portfolio Decision",
  "capacity-and-calendar": "12.2 Capacity and Calendar",
  "13-common-planning-failures": "13. Common Content Planning Mistakes",
  "14-boundaries-with-other-seo-playbook-topics": "14. How Content Planning Connects to Other SEO Disciplines",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.4's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.4'){
 const aliases={
  "1-what-is-a-content-brief": "1. What Is an SEO Content Brief?",
  "2-where-the-brief-fits-in-the-editorial-workflow": "2.3 Where Content Briefs Fit in the Editorial Workflow",
  "3-inputs-a-brief-should-carry-forward": "3. Essential Inputs for an SEO Content Brief",
  "4-core-components-of-a-content-brief": "4. What Should an SEO Content Brief Include?",
  "41-work-identity-and-status": "4.1 Content Identity and Ownership",
  "42-purpose-and-intended-outcomes": "4.2 Purpose, Audience, and Intended Outcomes",
  "43-audience-and-user-task": "4.2 Purpose, Audience, and Intended Outcomes",
  "44-needs-and-acceptance-criteria": "5.1 Turning Requirements Into Testable Conditions",
  "45-scope-boundaries-and-exclusions": "4.4 Content Scope and Exclusions",
  "46-key-questions-and-information-requirements": "4.5 Key Questions and Information Requirements",
  "47-research-evidence-and-source-requirements": "4.6 Research, Evidence, and Source Requirements",
  "48-format-and-deliverables": "4.7 Content Format and Deliverables",
  "49-voice-terminology-accessibility-and-constraints": "4.8 Editorial Standards and Accessibility",
  "410-ownership-review-and-approval": "4.9 Review, Approval, and Dependencies",
  "411-constraints-dependencies-and-open-questions": "4.9 Review, Approval, and Dependencies",
  "5-editorial-specification-from-brief-to-work-requirements": "5. Editorial Specifications and Acceptance Criteria",
  "6-writing-testable-acceptance-criteria": "5.1 Turning Requirements Into Testable Conditions",
  "7-set-brief-depth-according-to-risk": "5.3 Adjusting Brief Depth to Complexity and Risk",
  "8-brief-development-and-approval-process": "6. How to Create an SEO Content Brief",
  "9-managing-brief-changes": "9. Managing Content Brief Changes",
  "10-content-brief-template": "7. SEO Content Brief Template",
  "11-worked-example": "8. SEO Content Brief Example",
  "12-common-content-briefing-mistakes": "10. Common SEO Content Brief Mistakes",
  "13-cross-domain-ownership-boundaries": "12. How Content Briefs Connect to Other SEO Disciplines",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.5's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.5'){
 const aliases={
  "1-definitions-and-scope": "1. What Is a Content Outline?",
  "11-content-outlining": "1. What Is a Content Outline?",
  "12-information-development": "1.1 What Is Information Development?",
  "13-ownership-boundaries": "1.2 Content Brief vs. Content Outline vs. Heading Structure",
  "2-position-in-the-editorial-workflow": "2.3 Where Outlining Fits in the Editorial Workflow",
  "3-start-with-the-brief-not-a-blank-page": "3. Essential Inputs for a Content Outline",
  "4-turn-user-needs-into-information-structure": "4. How to Create a Content Outline",
  "41-group-genuinely-related-needs": "4.2 Group Related Information",
  "42-distinguish-core-and-supporting-needs": "4.1 Identify and Prioritize Reader Needs",
  "43-give-each-group-a-clear-function": "4.3 Define the Purpose of Each Section",
  "5-determine-information-order": "5. Content Structure and Information Flow",
  "51-put-the-most-important-needs-first": "5.1 Frontload the Most Important Information",
  "52-choose-a-sequence-based-on-the-task-and-dependencies": "5.2 Choose an Information Sequence That Fits the Task",
  "53-check-information-dependencies": "4.4 Sequence Information and Resolve Dependencies",
  "6-build-explanations-and-arguments": "6. Developing Explanations, Arguments, and Evidence",
  "62-separate-fact-interpretation-and-recommendation": "6.3 Distinguish Facts, Interpretations, and Recommendations",
  "63-show-trade-offs-and-unsuitable-cases": "6.4 Explain Limitations, Exceptions, and Trade-Offs",
  "7-develop-definitions-context-and-examples": "6.2 Develop Definitions, Context, and Examples",
  "71-definitions-should-serve-understanding": "6.2 Develop Definitions, Context, and Examples",
  "72-use-examples-to-explain-not-decorate": "6.2 Develop Definitions, Context, and Examples",
  "73-place-evidence-close-to-claims": "6.1 Build a Claim–Evidence–Reasoning Chain",
  "8-avoid-duplication-gaps-and-scope-creep": "4.5 Identify Information Gaps and Exclusions",
  "81-give-information-one-primary-home": "4.5 Identify Information Gaps and Exclusions",
  "82-audit-the-outline-with-three-questions": "7.2 Information Coverage and Evidence Matrix",
  "83-do-not-include-everything-you-know": "4.5 Identify Information Gaps and Exclusions",
  "9-choose-structures-for-different-content-formats": "5.3 Adapt the Outline to Different Content Formats",
  "10-visuals-tables-and-supporting-components": "6.5 Plan Visuals and Supporting Components",
  "11-review-the-outline-before-drafting": "11. Content Outline Review Checklist",
  "12-handoff-from-outline-to-drafting": "11.2 Prepare the Outline for Drafting",
  "13-worked-example": "8. SEO Content Outline Example",
  "14-common-outlining-mistakes": "10. Common Content Outlining Mistakes",
  "15-cross-domain-ownership-boundaries": "12. How Content Outlining Connects to Other SEO Disciplines",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.6's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.6'){
 const aliases={
  "1-definitions-and-scope": "1. What Is a Content Creation Workflow?",
  "2-production-inputs-do-not-start-with-an-immature-brief": "3. Essential Inputs for Content Production",
  "21-production-readiness": "3.4 Production Constraints and Readiness",
  "3-choose-a-production-format": "6. Content Formats and Asset Production",
  "31-one-idea-multiple-formats": "6.4 Content Repurposing and Format Adaptation",
  "4-production-roles-and-collaboration": "7. Editorial Collaboration and Production Management",
  "41-working-with-smes-and-external-contributors": "7.2 Working With Subject-Matter Experts",
  "42-collaboration-rules": "7.4 Version Control and Production Records",
  "5-source-packs-and-research-notes": "7.3 Managing Source Packs and Content Provenance",
  "51-separate-facts-interpretations-and-questions": "5.3 Preserve Evidence, Context, and Limitations",
  "52-quotations-data-images-and-third-party-material": "7.3 Managing Source Packs and Content Provenance",
  "6-drafting-turn-the-outline-into-content": "5. Content Drafting and Information Execution",
  "61-write-to-complete-the-task": "5.1 Write Around Reader Needs",
  "62-use-the-outline-adaptively": "5.4 Manage Information Gaps and Scope Changes",
  "63-do-not-hide-todos-in-the-draft": "5.4 Manage Information Gaps and Scope Changes",
  "7-producing-non-text-assets": "6. Content Formats and Asset Production",
  "71-visuals-and-diagrams": "6.2 Visual, Audio, and Video Content",
  "72-audio-and-video": "6.2 Visual, Audio, and Video Content",
  "73-data-and-interactive-assets": "6.3 Data and Interactive Content",
  "8-ai-assisted-production": "8. AI-Assisted Content Creation",
  "81-minimum-ai-controls": "8.4 Responsible AI Production Controls",
  "82-prohibited-production-shortcuts": "8.4 Responsible AI Production Controls",
  "9-production-workflow": "4. How to Build a Content Creation Workflow",
  "10-version-control-and-production-records": "7.4 Version Control and Production Records",
  "101-production-statuses": "9.3 Production Status and Handoff Requirements",
  "102-change-log": "7.4 Version Control and Production Records",
  "11-production-handoff-to-087": "12. Content Production Handoff Checklist",
  "111-handoff-checklist": "12. Content Production Handoff Checklist",
  "12-production-record-template": "9. Content Creation Workflow Template",
  "13-worked-example": "10. Content Creation Workflow Example",
  "14-common-production-failures": "11. Common Content Production Mistakes",
  "15-cross-domain-ownership-boundaries": "13. How Content Production Connects to Other SEO Disciplines",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.6 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.7's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.7'){
 const aliases={
  "1-definitions-and-scope": "1. What Is Content Quality Assurance?",
  "13-quality-assurance-qa": "1. What Is Content Quality Assurance?",
  "14-ownership-boundaries": "18. Content Quality Assurance Within the SEO Ecosystem",
  "2-why-review-must-be-split-into-different-functions": "3. Editorial Review Roles and Responsibilities",
  "3-start-with-the-brief-and-acceptance-criteria": "4. Essential Inputs for Editorial Review",
  "4-claim-verification-system": "6. How to Fact-Check Content",
  "41-break-content-into-checkable-claims": "6.1 Identify Material Claims",
  "42-use-a-claim-ledger": "6.3 Build a Claim Ledger",
  "43-distinguish-claim-statuses": "6.4 Verify Context and Claim Status",
  "44-check-context-not-just-numbers": "6.4 Verify Context and Claim Status",
  "5-source-verification-and-evidence-quality": "7. Source Verification and Evidence Quality",
  "51-select-sources-for-the-claim-type": "7.1 Selecting Appropriate Sources",
  "52-test-sources-with-concrete-questions": "7.2 Evaluating Source Reliability",
  "53-handle-conflicting-sources": "7.4 Handling Conflicting Evidence",
  "6-editorial-review-substance-clarity-and-consistency": "5. How to Conduct an Editorial Review",
  "61-review-purpose-and-reader-needs": "5.1 Evaluate Reader Needs and Content Purpose",
  "62-review-logic-and-explanations": "5.3 Evaluate Logic and Explanations",
  "63-review-language-and-editing": "5.4 Review Clarity, Consistency, and Accessibility",
  "64-do-not-turn-review-into-a-battle-of-preferences": "11.3 Feedback and Corrections",
  "7-attribution-quotations-originality-and-provenance": "8. Attribution, Originality, and Content Provenance",
  "71-attribution-does-not-replace-editorial-value": "8.2 Verifying Original Contributions",
  "72-check-quotations-and-paraphrases": "8.1 Quotations and Paraphrasing",
  "73-verify-original-contributions": "8.3 Authorship, Experience, and Evidence",
  "8-review-ai-assisted-or-ai-generated-content": "9. How to Review AI-Generated Content",
  "9-risk-based-review-and-escalation": "10. Risk-Based Editorial Quality Assurance",
  "91-risk-factors": "10.1 Identifying Editorial Risks",
  "92-review-level-model": "10.2 Determining Review Depth",
  "93-when-to-stop-publication": "10.3 Escalation and Publication Holds",
  "10-editorial-qa-workflow": "11. Content Quality Assurance Workflow",
  "11-feedback-revision-and-dispute-resolution": "11.3 Feedback and Corrections",
  "111-actionable-feedback": "11.3 Feedback and Corrections",
  "112-when-reviewers-disagree": "11.3 Feedback and Corrections",
  "113-keep-a-review-record": "14.2 Editorial Review Record",
  "12-publication-readiness-and-release-gate": "13. Publication Readiness and Approval",
  "13-corrections-and-post-publication-errors": "17. Corrections and Post-Publication Errors",
  "14-editorial-qa-record-template": "14. Editorial QA Records and Templates",
  "15-worked-example": "15. Content Quality Assurance Example",
  "16-common-editorial-qa-failures": "16. Common Content Quality Assurance Mistakes",
  "17-cross-domain-ownership-boundaries": "18. Content Quality Assurance Within the SEO Ecosystem",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.8's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.8'){
 const aliases={
  "1-definitions-and-scope": "1. What Is Content Optimization?",
  "ownership-boundaries": "1.4 Content Optimization vs. Content Maintenance",
  "2-when-does-content-need-revision": "3. When Should You Optimize Existing Content?",
  "21-performance-signals-are-not-editorial-diagnoses": "3.5 Content Performance Signals",
  "3-diagnose-before-rewriting": "4. How to Diagnose Content Problems",
  "4-evaluate-existing-content": "4. How to Diagnose Content Problems",
  "41-purpose-and-reader-task": "4.1 Establish the Content Purpose",
  "42-accuracy-and-evidence": "4.2 Evaluate Accuracy and Evidence",
  "43-completeness-and-explanatory-depth": "4.3 Assess Completeness and Explanatory Depth",
  "44-clarity-and-information-flow": "4.4 Evaluate Clarity and Information Flow",
  "5-choose-the-right-intervention": "5. Types of Content Optimization and Revision",
  "6-prioritize-revisions": "8. How to Prioritize Content Revisions",
  "7-execute-revisions-with-control": "6. How to Optimize Existing Content",
  "71-establish-a-baseline": "6.1 Establish a Content Baseline",
  "72-preserve-what-remains-valid": "7.3 Preserving Accurate and Useful Content",
  "73-maintain-claim-traceability": "6.5 Implement Substantive Improvements",
  "74-avoid-optimization-theater": "7.4 Avoiding Artificial Freshness",
  "8-search-intent-and-changing-reader-needs": "3.4 Changes in Search Intent and Reader Needs",
  "9-original-contribution-and-added-value": "7. Improving Content Quality and Original Contribution",
  "10-review-verification-and-release-gate": "6.6 Verify and Approve the Revised Content",
  "11-evaluate-after-revision": "9. Measuring Content Optimization Outcomes",
  "12-revision-record": "11.5 Content Revision Record",
  "13-worked-example": "10. Content Optimization Example",
  "14-common-content-optimization-failures": "12. Common Content Optimization Mistakes",
  "15-cross-domain-ownership-boundaries": "1.4 Content Optimization vs. Content Maintenance",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.8 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.9's prior heading fragments after SP-026 editorial restructuring.
if(r.id==='topic:08.9'){
 const aliases={
  "1-purpose-and-scope": "1. What Is Content Maintenance?",
  "2-maintenance-is-not-merely-changing-a-date": "8.3 Avoiding Artificial Freshness",
  "3-maintenance-objectives": "2. Why Content Maintenance Matters for SEO",
  "4-maintenance-triggers": "3. When Should You Update Published Content?",
  "5-review-cadence-set-it-by-risk": "4. How Often Should Content Be Reviewed?",
  "51-risk-based-cadence-model": "4.2 Risk-Based Content Review Schedules",
  "6-ownership-and-accountability": "5. Content Maintenance and Editorial Ownership",
  "7-maintenance-workflow": "7. How to Maintain Published Content",
  "stage-1--detect": "7.1 Detect Maintenance Triggers",
  "stage-2--triage": "7.2 Triage and Prioritize Issues",
  "stage-3--assess": "7.3 Assess Content and Evidence",
  "stage-4--decide": "7.4 Select a Lifecycle Action",
  "stage-5--execute": "7.5 Implement the Approved Changes",
  "stage-6--approve-and-publish": "7.6 Verify and Publish",
  "stage-7--record-and-monitor": "7.7 Record Decisions and Monitor",
  "8-choose-a-lifecycle-action": "6. Content Lifecycle Management Decisions",
  "81-update-versus-revision": "6.2 Correcting, Updating, and Revising Content",
  "82-consolidation": "6.4 Consolidating Overlapping Content",
  "83-retirement-and-preservation": "6.5 Archiving and Preserving Historical Content",
  "9-publication-dates-update-dates-and-change-logs": "8. Content Updates, Publication Dates, and Freshness",
  "91-minimum-change-record": "11.5 Content Maintenance Record",
  "10-coordination-with-other-domains": "1.4 Content Maintenance vs. Content Auditing",
  "11-maintenance-failures-to-avoid": "12. Common Content Maintenance Mistakes",
  "12-worked-example": "10. Content Maintenance Example",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.9 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Retain Chapter 08.10's pre-rewrite heading fragments.
if(r.id==='topic:08.10'){
 const aliases={
  "1-purpose-and-scope": "1. What Is a Content Audit?",
  "ownership-boundaries": "1.4 Editorial Audit vs. Other SEO Audits",
  "2-inventory-vs-audit-vs-maintenance": "1.3 Content Audit vs. Content Inventory",
  "3-inventory-and-audit-objectives": "2. Why Content Audits Matter for SEO",
  "4-define-objective-and-scope-before-collecting-data": "4.1 Define the Objective and Scope",
  "41-set-the-objective": "4.1 Define the Objective and Scope",
  "42-define-scope-boundaries": "4.1 Define the Objective and Scope",
  "43-choose-an-inventory-unit": "4.2 Choose the Inventory Unit",
  "5-discover-and-collect-assets": "4.3 Discover Content Assets",
  "51-coverage-and-reconciliation": "4.4 Normalize and Reconcile Records",
  "6-content-inventory-structure": "5. What Should a Content Inventory Include?",
  "61-identity-and-location": "5.1 Asset Identity and Location",
  "62-ownership-and-lifecycle": "5.2 Ownership and Lifecycle Metadata",
  "63-editorial-context": "5.3 Editorial Purpose and Reader Needs",
  "64-optional-diagnostic-data": "5.4 Dependencies and Diagnostic Data",
  "7-editorial-audit-what-should-be-assessed": "6. How to Evaluate Content Quality",
  "71-purpose-and-user-need": "6.1 Purpose and Search Intent",
  "72-accuracy-and-currency": "6.2 Accuracy and Information Currency",
  "73-completeness-and-usefulness": "6.3 Completeness and Original Value",
  "74-clarity-and-editorial-quality": "6.4 Clarity and Information Structure",
  "75-duplication-overlap-and-contradiction": "7.2 Duplication vs. Legitimate Overlap",
  "76-ownership-and-governance": "6.5 Ownership and Accountability",
  "77-accessibility-and-format-suitability": "6.6 Accessibility and Format Suitability",
  "8-evaluation-methods-and-evidence": "8.1 Quantitative and Qualitative Evidence",
  "81-quantitative-evidence": "8.1 Quantitative and Qualitative Evidence",
  "82-qualitative-evidence": "8.1 Quantitative and Qualitative Evidence",
  "83-do-not-create-one-magic-score": "8.5 Why a Single Content Score Is Insufficient",
  "84-confidence-and-limitations": "8.2 Finding Severity and Confidence",
  "9-content-inventory-and-audit-workflow": "9. How to Conduct a Content Audit",
  "stage-1--define": "9.1 Define",
  "stage-2--discover": "9.2 Discover",
  "stage-3--normalize": "9.3 Normalize",
  "stage-4--inventory": "9.4 Inventory",
  "stage-5--audit": "9.5 Evaluate",
  "stage-6--synthesize": "9.6 Synthesize",
  "stage-7--recommend": "9.7 Recommend",
  "stage-8--handoff-and-track": "9.8 Handoff and Track",
  "10-prioritization-decide-what-to-review-first": "8. How to Prioritize Content Audit Findings",
  "11-editorial-recommendations-and-action-taxonomy": "10. Content Audit Recommendations and Editorial Actions",
  "12-manage-duplication-findings-and-content-gaps": "7. How to Identify Content Gaps and Duplication",
  "121-content-overlap-is-not-automatically-duplication": "7.2 Duplication vs. Legitimate Overlap",
  "122-content-gaps": "7.1 Content Gaps vs. Keyword Gaps",
  "13-inventory-and-audit-record-templates": "12. Content Audit Checklist and Templates",
  "131-inventory-record": "5.5 Content Inventory Template",
  "132-audit-finding-record": "12.3 Audit Finding Record",
  "133-portfolio-summary": "12.4 Portfolio Audit Summary",
  "14-governance-data-quality-and-inventory-maintenance": "12.4 Portfolio Audit Summary",
  "15-common-inventory-and-audit-failures": "13. Common Content Audit Mistakes",
  "16-worked-example": "11. Content Audit Example",
  "objective": "11.1 Objective and Scope",
  "scope": "11.1 Objective and Scope",
  "inventory": "11.2 Content Inventory",
  "audit": "11.3 Editorial Findings",
  "recommendations": "11.4 Prioritized Recommendations",
  "outcome": "11.5 Handoff and Evaluation",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
};
 for(const [alias,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 08.10 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve pre-SP-026 Arc 06 and Chapter 06 fragments in rendered HTML.
// Raw Markdown anchor tags are not emitted by remark-rehype.
if(r.id==='domain:06'){
 const aliases={
  'domain-purpose':'_opening_','scope-and-ownership':'_opening_',
  'what-domain-06-owns':'beyond-serp-features',
  'what-domain-06-does-not-own':'beyond-serp-features',
  'canonical-boundary-rules':'how-serp-features-connect',
  'domain-structure':'knowledge-architecture',
  'group-a--serp-foundations--organic-result-presentation':'knowledge-architecture',
  'group-b--search-features--enhanced-results':'knowledge-architecture',
  'group-c--interactive--ai-powered-search-experiences':'knowledge-architecture',
  'documentation-and-research-principles':'how-serp-features-connect',
  'development-status':'beyond-serp-features',
  'related-domains':'beyond-serp-features'
 };
 for(const [alias,target] of Object.entries(aliases)){
  const heading=target==='_opening_'?$('h2').first():$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Arc 06 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id?.startsWith('topic:06.')){
 const aliases={
  'topic:06.1':'061--introduction-to-serps--serp-anatomy',
  'topic:06.2':'062--organic-search-result-elements--presentation',
  'topic:06.3':'063--rich-results--structured-data-search-appearance',
  'topic:06.4':'064--featured-snippets--direct-answers',
  'topic:06.5':'065--knowledge-panels--entity-based-search-features',
  'topic:06.6':'066--local--map-based-serp-features',
  'topic:06.7':'067--news--top-stories-search-features',
  'topic:06.8':'068--image--video-search-features',
  'topic:06.9':'069--shopping--product-search-features',
  'topic:06.10':'0610--interactive-serp--query-refinement-features',
  'topic:06.11':'0611--ai-powered-serp-features--search-experiences'
 };
 const related=$('h2#related-chapters'),old=aliases[r.id];
 if(related.length!==1||!old||$('[id="'+old+'"],[id="related-topics"]').length)throw Error('Chapter 06 compatibility anchor mismatch: '+r.id);
 $.root().prepend('<span id="'+old+'" data-legacy-anchor="1"></span>');
 related.before('<span id="related-topics" data-legacy-anchor="1"></span>');
 if(r.id==='topic:06.11'){
  const firstSection=$('h2').first();
  if(firstSection.length!==1||$('[id="scope"]').length)throw Error('Chapter 06.11 scope anchor mismatch');
  firstSection.before('<span id="scope" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.9 pre-rewrite headings and Summary fragments after SP-026 restructuring.
// The Markdown renderer drops raw HTML anchor tags; emit compatibility aliases in generated HTML.
if(r.id==='topic:06.9'){
 const aliases={
   "1-product-oriented-search-experiences": "1. What Are Google Shopping and Product Search Results?",
   "11-product-results-within-general-search": "2.1 Product Results in General Search",
   "12-google-shopping": "2.2 Google Shopping Is a Distinct Surface",
   "13-product-grids-cards-and-grouped-offers": "2.3 Anatomy of a Product Card",
   "2-product-snippets-and-merchant-listings": "3. Product Snippets vs. Merchant Listings: What's the Difference?",
   "21-product-snippets": "3.1 Product Snippets: Enhanced Text Results",
   "22-merchant-listings": "3.2 Merchant Listings: Purchase-Oriented Experiences",
   "3-free-product-listings-and-paid-shopping-ads": "4. Free Product Listings vs. Shopping Ads",
   "31-free-listings": "4.1 Free Listings: Unpaid Does Not Mean Guaranteed",
   "32-shopping-ads-and-sponsored-placements": "4.2 Shopping Ads and Sponsored Labels",
   "33-why-the-distinction-matters": "4.3 Do Not Force a Paid/Unpaid Answer From Incomplete Evidence",
   "4-product-information-and-visible-attributes": "5. What Product Information Can Appear in Search Results?",
   "41-price-and-currency": "5.1 Price, Currency, and Sale Information",
   "42-availability-and-stock": "5.2 Availability and Stock",
   "43-ratings-and-reviews": "5.3 Ratings and Reviews",
   "44-merchant-shipping-and-returns": "5.4 Merchants, Delivery, and Returns",
   "5-product-variants-and-offer-grouping": "6. How Do Product Variants and Grouped Offers Work?",
   "6-product-search-across-google-surfaces": "7. Where Can Google Show Shopping and Product Results?",
   "7-eligibility-data-sources-and-display-limits": "9. Eligibility vs. Actual Search Appearance",
   "8-observing-and-auditing-shopping--product-features": "10. How Should You Read and Audit a Shopping Result?",
   "9-canonical-ownership-boundaries": "11. What Can Publishers Control, Influence, and Measure?",
   "key-takeaways": "Summary"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.9 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.1 pre-rewrite H2/H3 fragments through descriptive restructuring.
// Raw Markdown anchors are not emitted by remark-rehype; keep them in generated HTML.
if(r.id==='topic:06.1'){
 const aliases={
  "1-what-is-a-search-engine-results-page": "1. What Is a SERP and Why Does It Matter?",
  "2-why-serp-anatomy-matters": "1.3 Why SERP Anatomy Matters for SEO",
  "3-a-practical-structural-model-of-a-serp": "2. The Anatomy of a Search Engine Results Page",
  "4-major-serp-regions-and-components": "2. The Anatomy of a Search Engine Results Page",
  "41-search-and-navigation-area": "2.1 Search Controls and Navigation",
  "42-main-results-area": "2.2 Main and Supplementary Result Regions",
  "43-supplementary-and-side-regions": "2.2 Main and Supplementary Result Regions",
  "44-continuation-and-refinement-area": "2.5 Continuation and Refinement Controls",
  "5-what-counts-as-a-result": "3. Organic Results, Paid Ads, and SERP Features",
  "51-organic-search-results": "3.1 Organic Search Results",
  "52-paid-search-advertisements": "3.2 Paid Search Advertisements",
  "53-specialized-result-types-and-modules": "3.3 Specialized Search Features",
  "54-direct-answers-and-information-panels": "4. Common Types of SERP Features",
  "6-serp-composition-is-query-dependent": "5.1 Query-Dependent Composition",
  "7-serp-layout-is-not-a-fixed-template": "5.3 Product Evolution and Feature Availability",
  "8-serp-anatomy-across-search-engines": "5.4 Google vs. Bing: Shared Functions, Different Interfaces",
  "9-a-practical-method-for-reading-a-serp": "6. How to Read and Document a SERP",
  "step-1--record-the-observation-context": "6.1 Establish the Observation Context",
  "step-2--map-the-major-page-regions": "6.2 Identify Regions, Modules, and Results",
  "step-3--classify-visible-result-groups": "6.3 Classify Visible Placements",
  "step-4--record-module-order-and-structure": "6.4 Preserve Evidence and Record Uncertainty",
  "step-5--distinguish-group-level-modules-from-individual-results": "6.2 Identify Regions, Modules, and Results",
  "step-6--preserve-evidence": "6.4 Preserve Evidence and Record Uncertainty",
  "step-7--link-to-the-correct-specialist-topic": "8. From SERP Anatomy to SEO Decisions",
  "10-common-misreadings": "7. What a SERP Can and Cannot Tell You",
  "101-treating-every-visible-item-as-an-organic-result": "3. Organic Results, Paid Ads, and SERP Features",
  "102-assuming-the-serp-always-contains-ten-blue-links": "1. What Is a SERP and Why Does It Matter?",
  "103-treating-a-feature-as-a-ranking-signal": "7.3 Search Features vs. Ranking Signals",
  "104-confusing-a-result-type-with-a-visual-component": "2.4 Individual Results and Visual Elements",
  "105-treating-ads-as-organic-competitors": "3.2 Paid Search Advertisements",
  "106-assuming-every-query-has-every-feature": "5.3 Product Evolution and Feature Availability",
  "107-treating-one-screenshot-as-a-permanent-specification": "5.3 Product Evolution and Feature Availability",
  "108-inferring-user-intent-directly-from-layout": "7.1 Observation vs. Inference",
  "11-what-061-does-not-own": "8. From SERP Anatomy to SEO Decisions",
  "key-takeaways": "Summary"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const target=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(target.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.1 compatibility anchor mismatch: '+legacy);
  target.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.2 historic heading fragments after its SP-026 rewrite.
// Raw Markdown HTML is discarded by the public renderer; emit aliases in HTML.
if(r.id==='topic:06.2'){
 const aliases={
  "1-scope-the-individual-result-not-the-whole-serp": "1. What Are Organic Search Results?",
  "2-a-practical-model-of-a-standard-organic-result": "2. Anatomy of an Organic Search Result",
  "3-source-attribution-identifying-the-publisher-and-destination": "3. Source Attribution: Site Names, Favicons, and Breadcrumbs",
  "33-visible-url-domain-and-breadcrumb": "3.3 Visible URL and Domain",
  "4-title-link-the-clickable-destination-label": "4. Title Links in Search Results",
  "41-title-link-is-not-always-the-html-title": "4.1 Title Link vs. HTML Title Tag",
  "42-why-a-title-link-may-change": "4.3 Why Google Displays a Different Title Link",
  "5-snippet-a-query-relevant-content-preview": "5. Search Result Snippets",
  "51-snippets-are-not-synonymous-with-meta-descriptions": "5.1 Snippet vs. Meta Description",
  "52-snippet-length-and-truncation": "5.3 Snippet Length and Truncation",
  "53-publisher-controls-are-not-display-guarantees": "5.4 Snippet Controls and Limitations",
  "6-byline-date-a-search-displayed-date-estimate": "6.1 Byline Dates",
  "7-sitelinks-additional-navigation-under-a-result": "6.2 Sitelinks",
  "8-optional-extensions-images-and-rich-attributes": "6. Additional Organic Search Result Elements",
  "81-text-result-image": "6.3 Text-Result Images",
  "82-rich-attributes": "6.4 Rich Attributes",
  "9-a-worked-example-reading-one-organic-result": "8.1 Worked Example: Reading One Organic Result",
  "10-how-to-observe-and-record-organic-result-components": "8.2 Recording Search Result Components",
  "11-common-misreadings": "9.3 What Search Appearance Cannot Tell You",
  "111-the-title-link-is-the-html-title": "4.1 Title Link vs. HTML Title Tag",
  "112-the-meta-description-is-the-snippet": "5.1 Snippet vs. Meta Description",
  "113-a-changed-snippet-means-the-page-changed": "5.2 Query-Dependent Snippet Generation",
  "114-the-breadcrumb-must-appear-on-every-device": "7.2 Desktop vs. Mobile",
  "115-sitelinks-can-be-manually-assigned": "6.2 Sitelinks",
  "116-a-favicon-or-site-name-proves-trustworthiness": "3.2 Favicon",
  "117-every-organic-result-should-show-every-component": "2.2 Optional Search Result Elements",
  "118-a-serp-component-reveals-the-ranking-formula": "9.3 What Search Appearance Cannot Tell You",
  "12-ownership-boundaries-and-handoffs": "9. From Search Appearance to SEO Decisions",
  "key-takeaways": "Summary"
};
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.2 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.3 historic heading fragments after its SP-026 rewrite.
// Raw Markdown HTML anchors are discarded by the public renderer; emit aliases in HTML.
if(r.id==='topic:06.3'){
 const aliases={
   "1-scope-markup-eligibility-and-visible-search-appearance": "1. What Are Rich Results?",
   "2-structured-data-as-an-input-to-search-appearance": "2. How Structured Data Supports Rich Results",
   "3-verify-the-current-google-search-feature-set": "3. Common Types of Google Rich Results",
   "4-what-counts-as-a-rich-result": "1. What Are Rich Results?",
   "41-rich-result-vs-standard-organic-result": "1.1 Rich Results vs. Rich Snippets",
   "42-rich-result-vs-featured-snippet": "1.2 Rich Results vs. Other SERP Features",
   "43-rich-result-vs-knowledge-panel": "1.2 Rich Results vs. Other SERP Features",
   "5-the-eligibility-model-five-states-that-must-not-be-collapsed": "4. How Rich Result Eligibility Works",
   "6-general-eligibility-conditions": "4.2 General and Feature-Specific Requirements",
   "61-the-markup-must-describe-the-actual-page": "4.2 General and Feature-Specific Requirements",
   "62-required-properties-must-be-present": "4.2 General and Feature-Specific Requirements",
   "63-content-and-spam-policies-still-apply": "4.2 General and Feature-Specific Requirements",
   "64-google-must-be-able-to-access-the-relevant-page-and-data": "4.2 General and Feature-Specific Requirements",
   "65-use-the-most-specific-applicable-type": "4.2 General and Feature-Specific Requirements",
   "66-feature-specific-rules-can-narrow-eligibility": "4.2 General and Feature-Specific Requirements",
   "7-why-valid-structured-data-may-not-appear": "5. Why Valid Structured Data May Not Produce Rich Results",
   "71-eligibility-is-not-a-display-guarantee": "5.3 Context-Dependent Result Selection",
   "72-the-markup-does-not-match-the-main-content": "5.1 Unsupported Features and Content Mismatches",
   "73-the-feature-has-additional-requirements": "5.1 Unsupported Features and Content Mismatches",
   "74-google-has-not-processed-the-latest-version-yet": "5.2 Processing, Access, and Policy Limitations",
   "75-the-feature-has-changed-or-been-retired": "7. Why Rich Result Features Change",
   "8-interpreting-validation-and-search-appearance": "6.1 Choose the Right Validation Tool",
   "9-feature-availability-is-not-static-documented-examples": "7. Why Rich Result Features Change",
   "91-faq-and-how-to-rich-results": "7.1 FAQ and How-To Rich Results",
   "92-retired-structured-data-search-appearances-in-2025": "7.2 Structured Data Feature Retirements",
   "93-dataset-and-practice-problem-clarifications": "7.2 Structured Data Feature Retirements",
   "10-a-practical-evaluation-framework": "6.2 A Practical Diagnostic Workflow",
   "11-common-misreadings": "8. Rich Results, Rankings, and SEO Performance",
   "111-schemaorg-supports-it-so-google-supports-it": "2.1 Schema.org Vocabulary vs. Google Search Support",
   "112-valid-markup-guarantees-a-rich-result": "4.3 Eligibility vs. Actual Display",
   "113-more-properties-mean-better-seo": "4.2 General and Feature-Specific Requirements",
   "114-structured-data-is-a-direct-ranking-boost": "8.1 Search Appearance vs. Organic Ranking",
   "115-a-successful-test-means-google-has-indexed-it": "6.1 Choose the Right Validation Tool",
   "116-a-warning-means-the-markup-is-useless": "6.1 Choose the Right Validation Tool",
   "117-retired-search-support-makes-the-schema-type-useless-everywhere": "7.3 Checking Current Feature Availability",
   "118-every-rich-looking-serp-element-comes-from-structured-data": "1.2 Rich Results vs. Other SERP Features",
   "12-ownership-boundaries-and-handoffs": "9. From Rich Result Eligibility to SEO Decisions",
   "key-takeaways": "Summary"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.3 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.4 historic heading fragments after its SP-026 substantive rewrite.
// Raw Markdown HTML anchors are discarded by the public renderer; emit compatibility IDs in HTML.
if(r.id==='topic:06.4'){
 const aliases={
  "1-what-a-featured-snippet-is":"1. What Are Featured Snippets?",
  "2-featured-snippets-direct-answers-and-other-serp-features":"3. Featured Snippets vs. Other Direct Answers",
  "3-where-featured-snippets-appear":"1.3 Where Google Displays Featured Snippets",
  "4-visible-structure-and-source-attribution":"2.4 Source Attribution and Destination Behavior",
  "5-how-google-selects-featured-snippets":"4. How Google Selects Featured Snippets",
  "6-eligibility-is-not-display":"4.2 Search Availability vs. Feature Selection",
  "7-snippet-controls-and-publisher-limitations":"6. How to Control or Remove Featured Snippets",
  "8-featured-snippet-policies-and-reliability":"7. Featured Snippet Accuracy, Policies, and Limitations",
  "9-serp-observation-and-documentation":"8.3 SERP Observation and Measurement Limits",
  "10-common-misreadings":"7.3 Common Featured Snippet Myths",
  "11-canonical-ownership-boundaries":"9. From Featured Snippet Optimization to SEO Decisions",
  "key-takeaways":"Summary"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.4 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.5 legacy heading fragments after its SP-026 rewrite.
// Raw Markdown HTML anchors are discarded by the public renderer; inject aliases in HTML.
if(r.id==='topic:06.5'){
 const aliases={
  "1-what-a-knowledge-panel-is": "1. What Is a Google Knowledge Panel?",
  "2-knowledge-panels-and-entity-oriented-presentation": "2. Anatomy of a Google Knowledge Panel",
  "3-knowledge-panels-featured-snippets-and-other-similar-displays": "4. Knowledge Panels vs. Other SERP Features",
  "4-information-sources-and-attribution": "3.1 Where Does Knowledge Panel Information Come From?",
  "5-how-google-generates-and-displays-knowledge-panels": "3. How Google Generates Knowledge Panels",
  "6-claiming-verification-and-suggesting-corrections": "6. How to Claim a Google Knowledge Panel",
  "7-knowledge-panels-versus-google-business-profiles": "4.3 Knowledge Panels vs. Google Business Profiles",
  "8-structured-data-entities-and-common-seo-misreadings": "5.3 What Organization Structured Data Can Influence",
  "9-observing-and-auditing-knowledge-panels": "9. How to Observe and Audit Knowledge Panels",
  "10-canonical-ownership-boundaries": "9.3 Measure Outcomes Without Inventing Causality",
  "key-takeaways": "Summary"
};
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.5 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.6 historical H2/H3 fragments after the substantive rewrite.
// Raw Markdown HTML anchors are dropped by the renderer; inject resolved targets in HTML.
if(r.id==='topic:06.6'){
 const aliases={
  "1-what-local-search-presentation-means": "1. What Are Local SERP Features?",
  "2-main-local-and-map-based-result-formats": "2. What Is the Google Local Pack?",
  "21-local-pack--map-pack": "2.1 Google Local Pack Anatomy",
  "22-expanded-local-results": "3.3 Expanded Local Results Are Not a Guaranteed Fixed Format",
  "23-google-maps-search-results": "3.2 Google Maps Is Not the Same Screen as Google Search",
  "24-business-profiles-in-local-results": "3.4 Business Profiles Are Not Knowledge Panels by Default",
  "3-where-local-features-appear": "3. Google Local Pack vs. Google Maps Results",
  "4-geographic-context-and-query-interpretation": "5. Why Do Local Search Results Change by Location?",
  "5-local-result-ranking-what-google-actually-discloses": "4. How Does Google Rank Local Search Results?",
  "6-where-business-information-comes-from": "6. Where Does Google Get Local Business Information?",
  "7-local-business-structured-data-is-not-a-local-ranking-shortcut": "8. Does LocalBusiness Schema Help Google Maps Rankings?",
  "8-organic-local-results-and-paid-placement": "9. Organic Local Results vs. Paid Placements",
  "9-publisher-opt-out-and-display-scope": "10. Can Website Owners Opt Out of Local Search Display?",
  "10-feature-availability-and-display-variability": "5.2 Context Beyond the Query Text",
  "11-observing-and-auditing-local-serp-features": "12. How to Observe and Audit Local SERP Features",
  "12-canonical-ownership-boundaries": "12.3 Visibility, Interactions, and Business Outcomes Are Different",
  "key-takeaways": "Summary",
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.6 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 06.7 historic H2/H3 fragments after its SP-026 substantive rewrite.
// Raw Markdown HTML anchors are discarded by the renderer; inject aliases in HTML.
if(r.id==='topic:06.7'){
 const aliases={
  "1-what-news-search-features-are": "1. What Are News Search Features?",
  "2-top-stories": "2. What Is Google Top Stories?",
  "21-common-presentation-patterns": "2.1 Google Top Stories Anatomy",
  "22-source-diversity-and-preferred-sources": "7. How Favorites Affect Google Top Stories",
  "3-news-tab-in-google-search": "3. Google Top Stories vs. Google News vs. the News Tab",
  "4-news-result-cards-and-visible-information": "4. News Article Cards and Story Grouping",
  "41-publication-time-and-freshness-labels": "6.1 Publication Dates vs. Modification Dates vs. Event Dates",
  "5-news-story-grouping-and-broader-context": "4.2 Related Stories and Full Coverage",
  "6-live-and-developing-news-coverage": "6.3 Live and Developing News Coverage",
  "7-google-news-is-not-the-same-as-news-in-google-search": "3.1 Google Search and Google News Are Different Surfaces",
  "8-eligibility-publisher-transparency-and-structured-data": "8. How to Appear in Google Top Stories",
  "81-article-structured-data-is-optional-for-top-stories-eligibility": "9. Is Article Structured Data Required for Top Stories?",
  "9-ranking-context-what-the-visible-feature-does-not-reveal": "5. How Does Google Select News Results?",
  "10-observing-and-auditing-news-serp-features": "11. How to Observe and Audit News SERP Features",
  "11-canonical-ownership-boundaries": "12.2 News Visibility vs. Measured Performance",
  "key-takeaways": "Summary",
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.7 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve pre-rewrite Chapter 06.8 H2/H3 inbound fragments after SP-026 editorial restructuring.
// Raw Markdown anchors are discarded by remark-rehype; inject aliases in generated HTML.
if(r.id==='topic:06.8'){
 const aliases={
   "1-image-search-features": "2. What Is Google Images and What Does an Image Result Show?",
   "11-google-images-and-image-results": "2.1 Anatomy of a Google Images Result",
   "12-image-modules-in-general-web-results": "4. How Do Images Appear in Regular Google Search Results?",
   "13-image-result-context-and-attribution": "2.1 Anatomy of a Google Images Result",
   "2-visual-search-and-google-lens": "3. Google Images vs. Google Lens: What's the Difference?",
   "3-video-search-features": "5. What Are Google Video Results and Video Mode?",
   "31-video-results-across-google-surfaces": "5.1 Anatomy of a Video Result",
   "32-video-thumbnails-and-previews": "6. Video Thumbnails, Moving Previews, and Watch Pages: What's the Difference?",
   "33-key-moments-and-video-chapters": "7.1 Key Moments and Video Chapters",
   "34-live-badges": "7.2 LIVE Badges and Their Limits",
   "4-image-and-video-result-presentation-what-to-observe": "11. How to Observe and Audit Visual Search Features",
   "5-eligibility-and-display-are-not-the-same-thing": "8. What Makes Images and Videos Eligible for Search Features?",
   "6-structured-data-a-presentation-connection-not-this-topics-owner": "9. Does Structured Data Guarantee Image or Video Features?",
   "7-google-images-video-mode-discover-and-lens-are-different-surfaces": "1.1 Search Surfaces vs. Result Elements",
   "8-observing-and-auditing-image--video-features": "11. How to Observe and Audit Visual Search Features",
   "9-canonical-ownership-boundaries": "12. What Do Image and Video Search Features Mean for SEO?",
   "key-takeaways": "Summary"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 06.8 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve pre-SP-026 Chapter 05.8 H2/H3 inbound fragments after the editorial rewrite.
// Markdown raw HTML anchors are discarded by the current renderer; inject aliases in generated HTML.
if(r.id==='topic:05.8'){
 const aliases={
   "1-what-is-keyword-opportunity-assessment": "1. What Is Keyword Prioritization?",
   "2-where-058-fits-in-the-keyword-research-workflow": "2.2 From Keyword Research to Strategic Decisions",
   "3-the-dimensions-of-a-keyword-opportunity": "3. How to Evaluate Keyword Opportunities",
   "31-business-and-strategic-relevance": "3.1 Strategic Relevance and Business Value",
   "34-intent-and-outcome-fit": "3.4 Search Intent and Outcome Fit",
   "36-competitive-context-and-feasibility": "3.6 Competition and Ranking Feasibility",
   "37-effort-resources-and-opportunity-cost": "3.7 Effort and Resource Requirements",
   "38-risk-uncertainty-and-confidence": "3.8 Risk, Uncertainty, and Evidence Confidence",
   "4-separate-potential-feasibility-and-priority": "4. Potential, Feasibility, and Priority",
   "5-building-a-practical-assessment-model": "5. Building a Keyword Prioritization Framework",
   "51-define-the-decision-before-scoring": "5.1 Define the Decision Context",
   "52-choose-a-small-non-redundant-set-of-criteria": "5.3 Choose Non-Redundant Assessment Criteria",
   "53-use-qualitative-ratings-first": "5.4 Qualitative Keyword Assessment",
   "54-optional-weighted-scoring": "5.5 Optional Weighted Keyword Scoring",
   "55-normalization-and-scaling": "5.6 Normalization and Scaling",
   "56-avoid-false-precision-and-double-counting": "9.4 Double-Counting Metrics",
   "57-sensitivity-and-robustness-checks": "5.7 Sensitivity and Robustness Analysis",
   "6-practical-prioritization-approaches": "6. Keyword Prioritization Methods",
   "62-impact-and-effort-matrix": "6.2 Impact–Effort Matrix",
   "63-opportunity-and-confidence-matrix": "6.3 Opportunity–Confidence Matrix",
   "64-portfolio-prioritization": "6.4 Keyword Opportunity Portfolio",
   "7-a-repeatable-keyword-opportunity-workflow": "7. A Practical Keyword Prioritization Workflow",
   "step-1--define-the-decision-context": "7.1 Define Context and Review Clusters",
   "step-2--start-with-validated-clusters": "7.1 Define Context and Review Clusters",
   "step-3--assemble-evidence": "7.2 Collect and Evaluate Evidence",
   "step-4--apply-hard-constraints": "7.3 Apply Constraints and Compare Opportunities",
   "step-5--assess-potential-feasibility-effort-risk-and-confidence": "7.3 Apply Constraints and Compare Opportunities",
   "step-6--compare-candidates": "7.3 Apply Constraints and Compare Opportunities",
   "step-7--test-the-decision": "7.4 Challenge Assumptions and Assign Decisions",
   "step-8--assign-a-decision-and-rationale": "7.4 Challenge Assumptions and Assign Decisions",
   "step-9--preserve-the-decision-record": "7.5 Document the Decision and Prepare the Handoff",
   "step-10--hand-selected-opportunities-to-059": "7.5 Document the Decision and Prepare the Handoff",
   "8-worked-example-prioritizing-home-espresso-grinder-clusters": "8. Worked Example: Prioritizing Espresso Grinder Keywords",
   "assessment": "8.2 Keyword Opportunity Assessment",
   "decision": "8.5 Final Priority Decisions",
   "9-common-prioritization-mistakes": "9. Common Keyword Prioritization Mistakes",
   "91-volume-worship": "9.1 Search Volume Worship",
   "92-tool-score-worship": "9.2 Keyword Difficulty Worship",
   "93-treating-intent-as-conversion-probability": "9.3 Confusing Intent With Conversion Probability",
   "94-confusing-existing-visibility-with-future-potential": "3.5 Existing Visibility and Website Position",
   "95-ignoring-the-sites-ability-to-help": "3.2 Audience Need and Usefulness",
   "96-scoring-everything-as-high": "9.7 Prioritizing Everything",
   "97-hiding-unknowns": "9.6 Treating Uncertainty as Certainty",
   "98-letting-scores-override-hard-constraints": "5.2 Apply Hard Constraints",
   "99-turning-every-cluster-into-a-page": "11. What Keyword Prioritization Does Not Decide",
   "10-opportunity-assessment-output": "10. Keyword Prioritization Deliverables",
   "11-what-058-does-not-decide": "11. What Keyword Prioritization Does Not Decide",
   "key-takeaways": "Summary",
   "related-topics": "Related Chapters"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 05.8 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve pre-SP-026 Chapter 05.9 H2/H3 fragments after SP-026 editorial restructuring.
// Markdown raw HTML anchors are discarded by the current renderer; inject compatibility aliases.
if(r.id==='topic:05.9'){
 const aliases={
   "1-what-is-keyword-to-page-mapping": "1. What Is Keyword Mapping?",
   "2-where-059-fits-in-domain-05": "2. Where Keyword Mapping Fits in Keyword Research",
   "ownership-boundaries": "13. What Keyword Mapping Does Not Decide",
   "3-the-core-mapping-principle-match-the-need-not-just-the-keyword": "3. Match the Search Need, Not Just the Keyword",
   "4-the-mapping-unit-and-relationship-model": "4. Keyword-to-Page Mapping Models",
   "41-one-cluster--one-primary-page": "4.1 One Cluster, One Primary Page",
   "42-multiple-clusters--one-page": "4.2 Multiple Clusters, One Page",
   "43-one-broad-topic--multiple-pages": "4.3 One Broad Topic, Multiple Pages",
   "44-one-query--multiple-plausible-destinations": "4.4 One Query, Multiple Plausible Destinations",
   "5-build-and-review-the-page-inventory": "5. How to Build a Page Inventory",
   "51-inventory-sources": "5.1 Page Inventory Sources",
   "52-recommended-page-inventory-fields": "5.2 Essential Page Inventory Fields",
   "53-verify-url-and-page-state": "5.3 Page Status and Verification",
   "6-evaluate-candidate-page-fit": "6. How to Evaluate Keyword-to-Page Fit",
   "7-choose-the-mapping-decision": "7. Choosing the Right Keyword Mapping Decision",
   "71-existing-page-vs-new-page": "7.2 Existing Page vs. New Page",
   "72-consolidation-is-not-automatic-deletion": "7.3 Content Consolidation and Separation",
   "81-types-of-mapping-conflict": "8.2 Types of Mapping Conflicts",
   "82-how-to-investigate-overlapping-urls": "8.3 How to Investigate Overlapping URLs",
   "83-possible-responses": "8.5 Choosing an Evidence-Based Response",
   "84-do-not-confuse-query-overlap-with-duplicate-urls": "8.6 Keyword Mapping vs. URL Canonicalization",
   "9-a-repeatable-keyword-to-page-mapping-workflow": "9. How to Do Keyword Mapping: A Practical Workflow",
   "step-1--import-prioritized-clusters": "9.1 Import Prioritized Clusters",
   "step-2--define-mapping-context": "9.2 Define the Mapping Context",
   "step-3--build-the-page-inventory": "9.3 Build and Verify the Page Inventory",
   "step-4--generate-candidate-matches": "9.4 Generate Candidate Matches",
   "step-5--evaluate-candidate-fit": "9.5 Evaluate Candidate Page Fit",
   "step-6--assign-one-mapping-decision": "9.6 Assign a Mapping Decision",
   "step-7--check-conflicts-across-the-map": "9.7 Investigate Cross-Page Conflicts",
   "step-8--validate-the-page-architecture": "9.8 Review Proposed Page Relationships",
   "step-9--prepare-the-handoff": "9.9 Prepare the Research Handoff",
   "step-10--preserve-version-and-review-history": "9.10 Preserve Decision and Review History",
   "10-worked-example-home-espresso-grinder-clusters": "10. Worked Example: Mapping Espresso Grinder Keywords",
   "candidate-mapping": "10.4 Final Keyword Mapping Table",
   "what-the-example-demonstrates": "10.5 Mapping Conflicts and Uncertainty",
   "11-research-deliverables": "11. Keyword Mapping Templates and Research Deliverables",
   "112-page-inventory": "11.2 Page Inventory Template",
   "12-common-mapping-mistakes": "12. Common Keyword Mapping Mistakes",
   "124-treating-search-volume-as-page-priority": "12.4 Confusing Demand with Page Fit",
   "125-treating-search-console-overlap-as-proof-of-cannibalization": "12.5 Treating Query Overlap as Cannibalization",
   "129-skipping-the-handoff": "12.9 Skipping the Research Handoff",
   "13-what-059-does-not-own": "13. What Keyword Mapping Does Not Decide",
   "key-takeaways": "Summary",
   "related-topics": "Related Chapters"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const target=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(target.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 05.9 compatibility anchor mismatch: '+legacy);
  target.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}

// Preserve Chapter 05.7 historic closing-section fragment IDs after SP-026 rewrite.
if(r.id==='topic:05.7'){
 const aliases={'key-takeaways':'summary','related-topics':'related-chapters'};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 05.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Preserve original Chapter 05.3 H2/H3 fragments after SP-026 editorial restructuring.
// Preserve pre-SP-026 Chapter 05.4 H2/H3 fragment URLs after editorial restructuring.
if(r.id==='topic:05.4'){
 const aliases={"1-what-is-keyword-data":"1-what-are-keyword-metrics-in-seo","2-the-main-keyword-data-sources":"2-keyword-research-data-sources","24-third-party-seo-platforms":"24-third-party-seo-tools","26-other-public-and-market-sources":"26-public-and-market-research-sources","3-core-keyword-metrics":"3-essential-keyword-metrics-and-what-they-measure","31-search-volume":"31-search-volume-and-average-monthly-searches","32-monthly-search-volume-history":"32-monthly-search-volume-and-seasonality","33-impressions":"33-search-impressions","34-clicks":"34-organic-search-clicks","37-cost-per-click-cpc":"37-cost-per-click-cpc-and-top-of-page-bids","38-advertiser-competition":"38-advertiser-competition-and-competition-index","39-competition-index":"38-advertiser-competition-and-competition-index","310-keyword-difficulty-kd":"39-keyword-difficulty-kd","311-traffic-potential":"310-organic-traffic-potential","312-trend-index-and-relative-interest":"311-google-trends-and-relative-search-interest","4-metric-categories-do-not-mix-the-measurement-layers":"12-observed-data-estimates-indices-and-forecasts","5-making-sources-comparable":"5-why-keyword-research-tools-report-different-numbers","51-geography":"51-geography-and-language-settings","52-language-and-query-interpretation":"51-geography-and-language-settings","53-search-network-and-search-type":"52-search-networks-devices-and-platforms","54-date-range-and-averaging":"53-date-ranges-and-averaging-periods","55-device-and-audience-scope":"52-search-networks-devices-and-platforms","56-match-behavior-and-close-variants":"54-close-variants-and-keyword-aggregation","57-currency-and-commercial-context":"57-currency-and-advertising-context","6-a-practical-keyword-data-workflow":"6-how-to-analyze-keyword-data-for-seo","step-1--define-the-research-question":"61-define-the-research-question","step-2--choose-sources-by-purpose":"62-select-the-appropriate-data-sources","step-3--capture-the-settings-and-provenance":"63-record-metric-definitions-and-settings","step-4--separate-historical-data-from-forecasts":"64-separate-observations-estimates-and-forecasts","step-5--compare-sources-without-forcing-agreement":"66-investigate-source-disagreements","step-6--record-missing-and-censored-data-honestly":"67-document-missing-data-and-uncertainty","step-7--hand-off-the-evidence-not-a-fake-verdict":"68-build-a-traceable-keyword-dataset","7-worked-example-interpreting-conflicting-metrics":"7-keyword-data-analysis-example","8-common-metric-and-data-source-mistakes":"8-common-keyword-metrics-mistakes","82-calling-advertiser-competition-organic-keyword-difficulty":"42-keyword-difficulty-vs-advertiser-competition","83-treating-trends-as-absolute-volume":"45-relative-search-interest-vs-absolute-search-volume","84-treating-search-console-queries-as-the-whole-market":"43-impressions-vs-total-search-demand","85-treating-missing-data-as-zero-demand":"84-treating-missing-data-as-zero-demand","86-adding-overlapping-volumes":"85-double-counting-close-keyword-variants","87-comparing-scores-across-vendors":"39-keyword-difficulty-kd","88-confusing-cpc-with-organic-value":"44-cpc-vs-organic-business-value","89-ignoring-time-and-market-context":"53-date-ranges-and-averaging-periods","9-output-and-handoff":"9-what-should-keyword-data-analysis-produce","key-takeaways":"summary","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 05.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:05.3'){
 const aliases={"11-seed-variation-and-query-are-not-interchangeable":"12-seed-keywords-keyword-variations-and-search-queries","2-expansion-dimensions":"2-keyword-expansion-techniques-and-query-variations","25-question-and-task-formulations":"25-question-based-keyword-variations","26-comparison-choice-and-alternative-modifiers":"26-comparisons-choices-and-alternatives","3-discovery-sources-and-their-limits":"3-keyword-expansion-tools-and-discovery-sources","31-keyword-research-tools":"31-google-keyword-planner-and-keyword-research-tools","33-google-trends-related-searches":"33-google-trends-and-associated-searches","34-existing-site-and-audience-evidence":"34-first-party-search-and-audience-evidence","4-a-practical-expansion-workflow":"4-how-to-expand-seed-keywords-for-seo","step-1--select-a-bounded-seed-batch":"41-select-a-relevant-seed-keyword-batch","step-2--generate-variations-deliberately":"42-generate-meaningful-keyword-variations","step-3--collect-source-generated-ideas":"43-collect-suggestions-and-record-provenance","step-4--review-relevance-before-deduplication":"44-review-candidate-relevance","step-5--normalize-without-destroying-meaning":"45-normalize-queries-without-losing-meaning","step-6--deduplicate-records-not-concepts":"46-deduplicate-records-not-concepts","step-7--preserve-unresolved-questions":"47-preserve-ambiguity-and-unresolved-questions","step-8--freeze-a-versioned-expansion-set":"48-build-a-versioned-candidate-query-inventory","5-worked-example-home-coffee-equipment":"6-keyword-expansion-example","6-common-expansion-mistakes":"7-common-keyword-expansion-mistakes","61-treating-every-permutation-as-a-keyword-opportunity":"71-generating-keywords-without-a-research-purpose","62-assuming-autocomplete-equals-search-volume-data":"73-using-autocomplete-as-a-search-volume-metric","63-treating-tool-suggestions-as-verified-audience-language":"72-treating-tool-suggestions-as-verified-demand","64-merging-similar-phrases-too-early":"74-merging-similar-queries-too-early","65-expanding-only-around-product-names":"75-expanding-only-around-product-names","66-generating-long-tail-phrases-and-assuming-they-are-valuable":"76-assuming-long-tail-keywords-are-easy-opportunities","67-confusing-seo-keyword-expansion-with-search-engine-query-expansion":"13-keyword-expansion-vs-search-engine-query-expansion","7-output-and-handoff":"8-what-should-keyword-expansion-produce","key-takeaways":"summary","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 05.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:05.2'){
 const aliases={"1-what-is-a-seed-keyword":"1-what-are-seed-keywords","2-start-with-the-audience-and-the-offering":"2-understanding-how-your-audience-searches","21-understand-what-the-site-can-genuinely-offer":"21-start-with-audience-needs","22-identify-the-people-and-situations-that-matter":"21-start-with-audience-needs","23-separate-audience-language-from-company-language":"22-company-language-vs-customer-language","3-sources-for-seed-and-audience-language-discovery":"3-where-to-find-seed-keywords","31-direct-audience-research":"31-customer-interviews-and-user-research","32-customer-facing-and-support-data":"32-customer-support-and-sales-conversations","33-existing-search-and-website-interactions":"33-first-party-search-and-website-data","34-public-audience-language":"34-public-discussions-and-customer-reviews","35-product-service-and-subject-matter-knowledge":"35-product-knowledge-and-subject-matter-expertise","36-keyword-discovery-tools-and-external-websites":"36-keyword-research-tools-and-competitor-websites","4-a-practical-seed-discovery-workflow":"4-how-to-find-seed-keywords-for-seo","step-1--define-the-research-boundary":"41-define-the-research-context","step-2--build-an-offering-and-expertise-inventory":"42-identify-relevant-products-problems-and-tasks","step-3--collect-audience-evidence":"43-collect-and-preserve-audience-language","step-4--extract-concepts-not-just-exact-phrases":"44-extract-meaningful-seed-concepts","step-5--normalize-carefully":"45-normalize-without-losing-context","step-6--create-and-annotate-the-seed-list":"46-build-an-annotated-seed-inventory","step-7--review-gaps-and-assumptions":"47-review-coverage-and-uncertainty","5-evaluating-seed-quality-and-evidence":"5-how-to-evaluate-seed-keyword-quality","51-keep-evidence-and-interpretation-separate":"52-observed-language-vs-researcher-interpretation","52-do-not-confuse-recurrence-with-demand":"54-why-recurrence-does-not-prove-search-demand","53-preserve-audience-diversity":"53-source-bias-and-audience-coverage","6-example-discovering-seeds-for-a-home-coffee-equipment-business":"6-seed-keyword-research-example","7-common-seed-discovery-mistakes":"7-common-seed-keyword-research-mistakes","71-starting-and-stopping-at-product-names":"71-starting-with-tools-instead-of-audience-needs","72-treating-internal-jargon-as-audience-language":"72-confusing-internal-jargon-with-customer-language","73-asking-people-to-invent-keywords":"73-asking-leading-questions","74-treating-every-mention-as-proof-of-demand":"74-treating-every-mention-as-search-demand","75-copying-competitor-vocabulary-without-context":"75-copying-competitor-keywords-without-context","76-expanding-before-the-seed-set-is-understood":"76-expanding-weak-or-irrelevant-seeds","8-key-takeaways":"summary","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 05.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:05.1'){
 const aliases={"051--introduction-to-keyword-research":"1-what-is-keyword-research","2-keyword-query-topic-and-information-need":"2-keywords-search-queries-topics-and-information-needs","3-why-keyword-research-matters":"3-why-keyword-research-matters-for-seo","31-discover-audience-language":"31-understanding-audience-language","32-understand-demand-patterns":"32-discovering-search-demand","33-understand-the-task-behind-a-query":"33-understanding-user-goals","34-find-relevant-opportunities":"34-identifying-relevant-seo-opportunities","35-support-decisions-across-seo-work":"83-from-research-to-seo-execution","4-the-core-workflow":"4-how-to-do-keyword-research-the-core-workflow","step-1--define-the-research-context":"41-define-the-research-context","step-2--discover-candidate-queries":"42-discover-seed-keywords-and-audience-language","step-3--clean-and-qualify-the-data":"43-expand-and-qualify-candidate-queries","step-4--interpret-intent-and-context":"45-analyze-and-validate-search-intent","step-5--evaluate-opportunity":"47-evaluate-and-prioritize-opportunities","step-6--group-queries-and-map-research-outcomes":"48-map-keywords-to-relevant-pages","step-7--record-decisions-and-revisit-the-evidence":"49-document-decisions-and-revisit-the-evidence","5-data-sources-are-evidence-not-reality":"5-keyword-research-tools-and-data-sources","6-what-keyword-research-is-not":"7-common-keyword-research-mistakes","61-it-is-not-just-collecting-high-volume-keywords":"71-chasing-search-volume-without-relevance","62-it-is-not-a-ranking-factor-checklist":"72-treating-tool-metrics-as-ranking-predictions","63-it-is-not-search-intent-certainty":"73-assuming-search-intent-is-certain","64-it-is-not-semantic-seo-or-topical-authority-by-another-name":"75-confusing-keyword-research-with-seo-implementation","65-it-is-not-a-substitute-for-audience-understanding":"75-confusing-keyword-research-with-seo-implementation","7-a-simple-example":"6-keyword-research-example-from-queries-to-decisions","8-quality-standards-for-keyword-research":"8-what-should-keyword-research-produce","9-key-takeaways":"summary","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 05.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:01.1'){
 const aliases={"2-what-is-the-goal-of-seo":"2-what-is-the-purpose-of-seo","3-how-does-seo-work-in-the-search-ecosystem":"3-how-does-seo-work","4-seo-and-organic-search":"5-seo-vs-paid-search","5-what-does-seo-include":"6-what-does-seo-include","seo-and-generative-ai-search":"7-is-seo-still-relevant-in-ai-powered-search","6-what-seo-is-not":"8-common-seo-misconceptions","seo-is-not-a-ranking-guarantee":"seo-guarantees-rankings","seo-is-not-just-keyword-placement":"seo-is-just-keywords-and-backlinks","seo-is-not-buying-organic-rankings":"5-seo-vs-paid-search","seo-is-not-unlimited-manipulation":"seo-is-manipulating-search-engines","seo-is-not-a-one-time-task":"seo-is-a-one-time-task","7-mental-model-seo-as-a-connection":"9-a-practical-mental-model-for-seo","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 01.1 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:01.2'){
 const aliases={"2-search-visibility-is-not-ranking":"2-search-visibility-vs-rankings","4-dimensions-that-provide-visibility-context":"4-search-visibility-depends-on-context","5-query-visibility-and-page-visibility":"4-search-visibility-depends-on-context","social-and-video-platform-visibility-in-google-search":"page-visibility","6-search-visibility-in-a-changing-serp":"5-search-visibility-beyond-traditional-rankings","7-how-to-read-search-visibility-changes":"6-how-to-interpret-search-visibility-changes","do-not-compare-periods-carelessly":"6-how-to-interpret-search-visibility-changes","8-search-visibility-data-limitations":"7-search-visibility-data-has-limitations","9-search-visibility-and-seo-value":"8-why-search-visibility-matters","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 01.2 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:01.3'){
 const aliases={"2-the-main-participants":"2-who-participates-in-the-seo-ecosystem","3-how-the-participants-connect":"3-how-the-seo-ecosystem-works","33-incentives-are-not-identical":"4-why-the-participants-have-different-interests","4-the-search-ecosystem-is-not-just-google":"5-the-search-ecosystem-is-not-just-google","5-organic-search-paid-search-and-other-discovery-channels":"6-seo-and-other-digital-discovery-channels","6-where-seo-fits-in-the-ecosystem":"7-where-seo-fits-in-the-ecosystem","7-common-misunderstandings":"7-where-seo-fits-in-the-ecosystem","seo-is-just-about-google":"5-the-search-ecosystem-is-not-just-google","the-seo-team-controls-everything-that-affects-rankings":"33-responsibilities-and-dependencies","more-tools-mean-better-seo":"27-tools-data-and-measurement-providers","paid-ads-improve-organic-rankings":"29-advertisers-and-paid-media-platforms","every-search-platform-works-like-google":"5-the-search-ecosystem-is-not-just-google","every-user-interaction-is-a-ranking-signal":"32-feedback-and-measurement-flow","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 01.3 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:01.4'){
 const aliases={"2-seo-goals-objectives-metrics-and-kpis-are-different":"2-seo-goals-objectives-metrics-and-kpis","3-the-main-categories-of-seo-objectives":"3-the-main-types-of-seo-objectives","31-search-discoverability":"3-the-main-types-of-seo-objectives","32-qualified-organic-traffic":"3-the-main-types-of-seo-objectives","33-leads-and-demand-generation":"3-the-main-types-of-seo-objectives","34-revenue-and-transactions":"3-the-main-types-of-seo-objectives","35-audience-growth-and-retention":"3-the-main-types-of-seo-objectives","36-brand-and-market-presence":"3-the-main-types-of-seo-objectives","37-information-access-and-public-value":"3-the-main-types-of-seo-objectives","4-match-objectives-to-the-websites-business-model":"match-objectives-to-the-websites-purpose","5-the-seo-value-chain":"4-how-seo-creates-value","6-metrics-that-connect-seo-to-value":"5-which-seo-metrics-actually-matter","61-search-performance-metrics":"5-which-seo-metrics-actually-matter","62-website-and-audience-metrics":"5-which-seo-metrics-actually-matter","63-outcome-metrics":"5-which-seo-metrics-actually-matter","64-economic-metrics":"5-which-seo-metrics-actually-matter","7-measuring-seo-contribution":"6-measuring-seo-contribution","71-attribution-is-a-measurement-model":"63-attribution-is-not-causation","72-organic-search-clicks-are-not-analytics-sessions":"61-search-console-clicks-are-not-analytics-sessions","73-incrementality-what-would-have-happened-without-seo":"64-incrementality-what-would-have-happened-without-seo","74-separate-direct-assisted-and-broader-effects":"63-attribution-is-not-causation","8-seo-roi-and-business-value":"7-seo-roi-and-business-value","illustrative-example":"illustrative-seo-roi-calculation","9-choosing-a-useful-seo-kpi-set":"52-diagnostic-metrics-and-guardrails","10-common-measurement-mistakes":"9-common-mistakes-when-defining-seo-success","treating-traffic-growth-as-business-growth":"treating-rankings-or-traffic-as-universal-outcomes","reporting-rankings-as-the-final-result":"treating-rankings-or-traffic-as-universal-outcomes","counting-every-event-as-a-conversion":"confusing-recorded-actions-with-meaningful-outcomes","claiming-all-organic-attributed-revenue-was-caused-by-seo":"treating-attributed-revenue-as-incremental-revenue","ignoring-business-economics":"7-seo-roi-and-business-value","comparing-incompatible-data":"61-search-console-clicks-are-not-analytics-sessions","setting-targets-without-a-baseline":"setting-targets-without-baselines","optimizing-for-outcomes-the-website-cannot-deliver":"ignoring-responsibilities-outside-seo","related-topics":"related-chapters"};
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"],h3[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 01.4 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:01.5'){
 const heading=$('h2[id="related-chapters"]');
 if(heading.length!==1||$('[id="related-topics"]').length)throw Error('Chapter 01.5 compatibility anchor mismatch');
 heading.before('<span id="related-topics" data-legacy-anchor="1"></span>');
}
// Preserve existing inbound Chapter 02.12 #related-topics links after the
// SP-026 navigation heading is aligned with the Related Chapters convention.
if(r.id==='topic:02.12'){
 const heading=$('h2[id="related-chapters"]');
 if(heading.length!==1||$('[id="related-topics"]').length)throw Error('Chapter 02.12 compatibility anchor mismatch');
 heading.before('<span id="related-topics" data-legacy-anchor="1"></span>');
}

// Preserve pre-SP-026 Chapter 05.6 fragments after editorial restructuring.
// Raw Markdown HTML is not retained in the current rendering pipeline.
if(r.id==='topic:05.6'){
 const aliases={
   "1-what-is-serp-based-intent-analysis": "1. What Is SERP Analysis in SEO?",
   "2-what-to-observe-on-a-serp": "3. What to Look for When Analyzing SERPs",
   "21-result-type": "3.1 Search Result Types",
   "22-destination-page-type": "3.2 Destination Page Types",
   "23-result-level-evidence": "3.4 User Goals and Task Completion",
   "24-serp-composition-and-result-diversity": "3.5 Result Diversity and Dominant Patterns",
   "3-set-the-observation-context-before-searching": "5. How to Establish a SERP Observation Protocol",
   "31-use-a-consistent-observation-protocol": "5. How to Establish a SERP Observation Protocol",
   "32-treat-personalization-and-context-honestly": "4.4 Personalization and Search State",
   "4-how-to-validate-an-intent-hypothesis": "6. How to Determine Search Intent From SERPs",
   "41-match-result-patterns-to-the-proposed-intent": "6. How to Determine Search Intent From SERPs",
   "42-inspect-more-than-the-first-result": "3.5 Result Diversity and Dominant Patterns",
   "43-inspect-the-destination-when-the-snippet-is-ambiguous": "5.4 Capture Results and Inspect Destinations",
   "44-record-contradictory-evidence": "6.7 Recognizing Contradictory Evidence",
   "5-a-practical-serp-validation-workflow": "7. A Practical SERP Analysis Workflow",
   "step-1--select-queries-that-need-validation": "Step 1 — Establish an Intent Hypothesis",
   "step-3--capture-the-serp": "Step 3 — Collect and Document Search Results",
   "step-4--classify-the-result-set": "Step 5 — Identify Recurring and Competing Patterns",
   "step-5--compare-the-serp-with-the-055-hypothesis": "Step 7 — Determine the Validation Outcome",
   "step-6--update-confidence-and-rationale": "Step 8 — Update Confidence and Record the Decision",
   "step-7--hand-off-to-clustering": "11.3 Handoff to Keyword Clustering",
   "6-worked-example-best-espresso-grinder": "9. Worked Example: SERP Analysis for Search Intent",
   "initial-hypothesis-from-055": "9.1 Initial Intent Hypotheses",
   "illustrative-serp-observation": "9.2 Hypothetical SERP Observations",
   "validation-outcome": "9.4 Revising Intent Hypotheses",
   "what-this-example-does-not-prove": "2. What SERPs Can and Cannot Tell You",
   "7-common-serp-analysis-mistakes": "10. Common SERP Analysis Mistakes",
   "71-treating-one-serp-snapshot-as-universal-truth": "10.1 Treating One SERP as Universal Truth",
   "72-assuming-the-first-result-defines-intent": "10.2 Copying the Highest-Ranking Page",
   "73-confusing-a-serp-feature-with-the-underlying-intent": "10.3 Confusing SERP Features With Search Intent",
   "74-treating-titles-and-snippets-as-exact-page-descriptions": "3.3 Content Formats and Information Presentation",
   "75-assuming-similar-keywords-must-share-intent": "10.7 Premature Keyword Clustering",
   "76-treating-serp-composition-as-a-ranking-factor-disclosure": "2.3 Why Rankings Do Not Reveal Ranking Factors",
   "77-ignoring-market-and-device-context": "4.2 Language and Device",
   "78-turning-a-result-count-into-a-fake-precision-score": "10.5 Turning Result Counts Into Fake Probabilities",
   "79-confusing-search-performance-data-with-a-live-serp-audit": "10.6 Confusing Search Console Data With SERP Observations",
   "8-output-and-handoff": "11. SERP Analysis Deliverables and Research Handoff",
   "key-takeaways": "Summary",
   "related-topics": "Related Chapters"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 05.6 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}
if(r.id==='topic:05.5'){
 // Preserve pre-SP-026 Chapter 05.5 H2/H3 fragments after the editorial rewrite.
 // Target matching uses visible headings; source Markdown HTML is not rendered.
 const aliases={
  "1-what-is-search-intent": "1. What Is Search Intent in SEO?",
  "2-intent-information-need-query-and-task": "1.2 Search Intent vs. Information Need, Query, and Task",
  "21-query-level-labels-are-not-user-level-truth": "1.3 Intent Classification Is an Inference",
  "3-the-core-web-search-intent-taxonomy": "3. Search Intent Taxonomies: Where the Four Types Come From",
  "31-informational-intent": "2.1 Informational Search Intent",
  "32-navigational-intent": "2.2 Navigational Search Intent",
  "33-transactional-intent": "2.3 Transactional Search Intent",
  "34-commercial-investigation": "2.4 Commercial Investigation Intent",
  "4-useful-subtypes-and-goal-patterns": "4.1 Common Search Goal Patterns",
  "5-mixed-layered-and-ambiguous-intent": "4. Search Intent Beyond the Four Categories",
  "51-mixed-intent": "4.2 Mixed Search Intent",
  "52-layered-intent": "4.3 Layered Search Intent",
  "53-ambiguous-intent": "4.4 Ambiguous Search Intent",
  "54-intent-can-change": "5. Why Search Intent Changes",
  "6-inferring-intent-from-query-evidence": "6. How to Identify Search Intent",
  "61-read-the-whole-query": "6.1 Interpret the Complete Query",
  "62-interpret-modifiers-as-clues-not-rules": "6.2 Use Query Modifiers as Evidence",
  "63-use-audience-and-offering-context": "6.3 Incorporate Audience and Market Context",
  "64-keep-the-inference-traceable": "7.5 Document Evidence and Uncertainty",
  "7-a-practical-intent-classification-framework": "7. A Practical Search Intent Classification Framework",
  "step-1--define-the-classification-unit": "7.1 Define the Classification Unit",
  "step-2--identify-the-immediate-goal": "7.2 Identify the Immediate Search Goal",
  "step-3--assign-a-primary-working-category": "7.3 Assign Primary and Secondary Intent",
  "step-4--record-secondary-or-mixed-goals": "7.3 Assign Primary and Secondary Intent",
  "step-5--set-confidence": "7.4 Assess Classification Confidence",
  "step-6--write-the-rationale": "7.5 Document Evidence and Uncertainty",
  "step-7--hand-off-for-serp-validation": "10. Search Intent Research Output and Handoff",
  "8-worked-example-home-coffee-equipment": "8. Worked Example: Classifying Search Intent",
  "9-common-intent-classification-mistakes": "9. Common Search Intent Mistakes",
  "92-assuming-one-query-has-one-permanent-intent": "9.2 Assuming Every Query Has One Permanent Intent",
  "93-using-modifiers-as-deterministic-rules": "9.3 Treating Modifiers as Classification Rules",
  "94-confusing-commercial-investigation-with-immediate-purchase": "9.4 Confusing Commercial Research With an Immediate Purchase",
  "95-treating-the-whole-user-journey-as-the-current-querys-intent": "9.5 Turning a Hypothetical Journey Into the Current Goal",
  "96-ignoring-ambiguity-to-make-the-spreadsheet-look-clean": "9.6 Hiding Uncertainty to Make a Dataset Look Clean",
  "97-treating-search-intent-as-a-ranking-factor-formula": "9.7 Claiming Intent Labels Are a Ranking Formula",
  "98-writing-for-a-label-instead-of-the-person": "9.8 Optimizing for a Label Instead of the Reader",
  "10-output-and-handoff": "10. Search Intent Research Output and Handoff",
  "key-takeaways": "Summary",
  "related-topics": "Related Chapters"
 };
 for(const [legacy,targetTitle] of Object.entries(aliases)){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Chapter 05.5 compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.5's pre-SP-026 title and closing-section fragment IDs.
// The Markdown pipeline drops raw HTML anchors, so aliases must be emitted here.
if(r.id==='topic:07.5'){
 const aliases={
  '075--heading-structure--hierarchy-optimization':'1-what-html-headings-are',
  'key-takeaways':'summary',
  'related-topics':'related-chapters'
 };
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.5 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.6's pre-SP-026 title and closing-section fragment IDs.
if(r.id==='topic:07.6'){
 const aliases={
  '076--url-structure--page-level-url-optimization':'1-what-a-page-url-represents',
  'key-takeaways':'summary',
  'related-topics':'related-chapters'
 };
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.6 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.7's pre-SP-026 title and closing-section fragment IDs.
if(r.id==='topic:07.7'){
 const aliases={
  '077--image-seo--image-element-optimization':'1-what-image-seo-covers',
  'key-takeaways':'summary',
  'related-topics':'related-chapters'
 };
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.7 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.8's pre-SP-026 title and closing-section fragment IDs.
if(r.id==='topic:07.8'){
 const aliases={
  '078--html-semantics--page-element-optimization':'1-what-is-semantic-html',
  'key-takeaways':'summary',
  'related-topics':'related-chapters'
 };
 for(const [alias,target] of Object.entries(aliases)){
  const heading=$('h2[id="'+target+'"]');
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.8 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.9's pre-SP-026 title and reorganized workflow fragments.
if(r.id==='topic:07.9'){
 const aliases=[
  [
    "079--on-page-optimization-workflow--implementation",
    "1. What Is an On-Page SEO Workflow?"
  ],
  [
    "1-workflow-purpose-and-outputs",
    "1.2 What an On-Page SEO Workflow Produces"
  ],
  [
    "2-principles-before-starting",
    "1.1 Workflow Purpose and Scope"
  ],
  [
    "21-page-purpose-outranks-the-checklist",
    "2.2 Understanding the Reader and Page Purpose"
  ],
  [
    "22-use-evidence-not-assumptions",
    "3.1 Documenting Existing Page Elements"
  ],
  [
    "23-do-not-optimize-elements-in-isolation",
    "7.1 Content and Page-Element Alignment"
  ],
  [
    "24-not-every-page-needs-a-change",
    "5.3 When Not to Optimize a Page"
  ],
  [
    "3-end-to-end-workflow",
    "1.3 The Evidence-Led Optimization Cycle"
  ],
  [
    "step-1--select-the-page",
    "2.1 Selecting Pages for Optimization"
  ],
  [
    "step-2--establish-page-purpose-and-search-context",
    "2.2 Understanding the Reader and Page Purpose"
  ],
  [
    "step-3--capture-the-baseline",
    "3. Capturing the On-Page SEO Baseline"
  ],
  [
    "step-4--inspect-the-actual-page",
    "4.1 Inspecting the Actual Page"
  ],
  [
    "step-5--diagnose-and-define-the-change",
    "4.2 Observation, Evidence, and Diagnosis"
  ],
  [
    "step-6--prioritize-the-work",
    "5. Prioritizing On-Page SEO Improvements"
  ],
  [
    "step-7--create-an-implementation-plan",
    "6. Creating an On-Page SEO Implementation Plan"
  ],
  [
    "step-8--implement-changes",
    "7. Implementing On-Page SEO Changes"
  ],
  [
    "step-9--quality-assurance-before-publishing",
    "8. On-Page SEO Quality Assurance"
  ],
  [
    "step-10--publish-and-record",
    "9.1 Publishing and Recording Changes"
  ],
  [
    "step-11--monitor-and-learn",
    "9.2 Selecting Relevant Evaluation Indicators"
  ],
  [
    "step-12--decide-keep-iterate-revert-or-escalate",
    "9.3 Keep, Iterate, Revert, or Escalate"
  ],
  [
    "4-workflow-for-new-vs-existing-pages",
    "10. On-Page SEO Workflow for New vs. Existing Pages"
  ],
  [
    "5-worked-example--illustrative-workflow",
    "11. Practical On-Page SEO Workflow Example"
  ],
  [
    "6-change-log-template",
    "12.2 Change Log Template"
  ],
  [
    "7-common-workflow-failures",
    "13. Common On-Page SEO Workflow Mistakes"
  ],
  [
    "8-scope-boundaries",
    "14. Scope Boundaries"
  ],
  [
    "key-takeaways",
    "Summary"
  ],
  [
    "related-topics",
    "Related Chapters"
  ]
];
 for(const [alias,targetTitle] of aliases){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.9 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
// Retain Chapter 07.10's pre-SP-026 title and reorganized audit fragments.
if(r.id==='topic:07.10'){
 const aliases=[
  [
    "0710--on-page-seo-auditing--quality-assessment",
    "1. What Is an On-Page SEO Audit?"
  ],
  [
    "purpose-of-an-on-page-audit",
    "1. What Is an On-Page SEO Audit?"
  ],
  [
    "1-what-does-an-on-page-audit-assess",
    "1. What Is an On-Page SEO Audit?"
  ],
  [
    "11-audit-scope",
    "2. Defining On-Page SEO Audit Scope"
  ],
  [
    "12-what-is-not-an-on-page-audit",
    "1.3 On-Page Audit vs. Other SEO Audits"
  ],
  [
    "2-defensible-audit-principles",
    "3. Establishing Page Context and Audit Evidence"
  ],
  [
    "21-audit-against-page-purpose",
    "3.1 Understanding Page Purpose and Search Intent"
  ],
  [
    "22-inspect-the-actual-page-not-only-a-source-snippet",
    "3.3 Source HTML, Rendered Content, and User Experience"
  ],
  [
    "23-separate-facts-interpretation-and-recommendation",
    "3.4 Observation, Evidence, Interpretation, and Recommendation"
  ],
  [
    "24-not-every-deviation-requires-a-fix",
    "8.4 When Not to Change a Page"
  ],
  [
    "25-an-audit-is-not-a-ranking-score",
    "12.2 Does an SEO Audit Score Predict Rankings?"
  ],
  [
    "3-audit-workflow",
    "4. How to Perform an On-Page SEO Audit"
  ],
  [
    "step-1--define-the-audit-scope",
    "2. Defining On-Page SEO Audit Scope"
  ],
  [
    "step-2--establish-page-purpose-and-context",
    "3.1 Understanding Page Purpose and Search Intent"
  ],
  [
    "step-3--capture-the-baseline",
    "3.2 Capturing the Page Baseline"
  ],
  [
    "step-4--inspect-page-purpose-and-main-content-fit",
    "4.1 Page Purpose and Main Content"
  ],
  [
    "step-5--inspect-each-on-page-element",
    "4. How to Perform an On-Page SEO Audit"
  ],
  [
    "51-html-title",
    "4.2 HTML Title Tags"
  ],
  [
    "52-meta-description",
    "4.3 Meta Descriptions"
  ],
  [
    "53-headings",
    "4.4 Heading Structure"
  ],
  [
    "54-url",
    "4.5 URL Structure"
  ],
  [
    "55-images",
    "4.6 Images and Alternative Text"
  ],
  [
    "56-semantic-html",
    "4.7 Semantic HTML"
  ],
  [
    "step-6--check-cross-element-consistency",
    "4.8 Cross-Element Consistency"
  ],
  [
    "step-7--check-search-and-technical-evidence-where-relevant",
    "5. On-Page SEO Audit Tools and Supporting Evidence"
  ],
  [
    "step-8--classify-findings",
    "6. Classifying On-Page SEO Audit Findings"
  ],
  [
    "step-9--assign-severity-and-priority",
    "7. Evaluating Audit Severity, Risk, and Priority"
  ],
  [
    "step-10--recommend-and-assign-remediation",
    "8. Recommending and Validating Remediation"
  ],
  [
    "step-11--recheck-and-close-findings",
    "8.3 Rechecking Findings and Updating Status"
  ],
  [
    "4-severity-vs-priority-keep-them-separate",
    "7.2 Severity vs. Remediation Priority"
  ],
  [
    "5-audit-coverage-single-page-template-or-site-wide",
    "2.2 Single-Page, Template, and Site-Wide Audits"
  ],
  [
    "6-audit-report-minimum-format",
    "10. On-Page SEO Audit Checklist and Report Template"
  ],
  [
    "61-audit-summary",
    "10.2 Audit Report Template"
  ],
  [
    "62-finding-register",
    "10.3 Finding Register"
  ],
  [
    "63-finding-statuses",
    "8.3 Rechecking Findings and Updating Status"
  ],
  [
    "7-common-audit-mistakes",
    "11. Common On-Page SEO Audit Mistakes"
  ],
  [
    "8-worked-example--illustrative-audit",
    "9. Practical On-Page SEO Audit Example"
  ],
  [
    "9-quality-control-checklist",
    "10.1 Audit Checklist"
  ],
  [
    "scope-and-evidence",
    "10.1 Audit Checklist"
  ],
  [
    "page-elements",
    "10.1 Audit Checklist"
  ],
  [
    "findings-and-follow-up",
    "10.1 Audit Checklist"
  ],
  [
    "10-scope-boundaries",
    "13. Scope Boundaries"
  ],
  [
    "key-takeaways",
    "Summary"
  ],
  [
    "related-topics",
    "Related Chapters"
  ]
];
 for(const [alias,targetTitle] of aliases){
  const heading=$('h2,h3').filter((_,el)=>$(el).text().trim()===targetTitle);
  if(heading.length!==1||$('[id="'+alias+'"]').length)throw Error('Chapter 07.10 compatibility anchor mismatch: '+alias);
  heading.before('<span id="'+alias+'" data-legacy-anchor="1"></span>');
 }
}
if(r.f==='ABOUT-K41.md'){
 for(const [legacy,target] of [['purpose-and-approach','The Meaning & Philosophy of k41'],['seo-playbook-by-k41','Projects & Knowledge Initiatives']]){
  const heading=$('h2').filter((_,el)=>$(el).text().trim()===target);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('About compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}
if(r.f==='DISCLAIMER.md'){
 for(const [legacy,target] of [['use-of-information','Responsible Use of Information'],['educational-purpose','Educational Purpose & Scope'],['scope-of-information','Educational Purpose & Scope'],['accuracy-and-limitations','Accuracy, Currency & Limitations'],['corrections--content-updates','Accuracy, Currency & Limitations']]){
  const heading=$('h2').filter((_,el)=>$(el).text().trim()===target);
  if(heading.length!==1||$('[id="'+legacy+'"]').length)throw Error('Disclaimer compatibility anchor mismatch: '+legacy);
  heading.before('<span id="'+legacy+'" data-legacy-anchor="1"></span>');
 }
}
return $;
}
