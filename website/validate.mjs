import {rssText} from './lib/rss.mjs';
import fs from 'node:fs';
import {footerPages,indexableSupportingPages,supportingMetadata,supportingGraph} from './lib/presentation.mjs';
import {documentContract,utilityContract,graphEvidence} from './lib/document-contract.mjs';
import {robotsText,llmsText} from './lib/discovery.mjs';
import {verify} from './lib/sitemap.mjs';
import {rows as sourceRows} from './lib/inventory.mjs';
import {prepareReferencePublication,verifyReferencePublication,referenceAssets} from './lib/reference-publication.mjs';
import {loadMetadata} from './lib/metadata.mjs';
import {socialModel,cardPath,inspectHead,inspectCard} from './lib/social-head.mjs';
import {observePageElements,summarizePageElements} from './lib/page-element-evidence.mjs';
import {observeLinks,summarizeLinkEvidence} from './lib/link-evidence.mjs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {load} from 'cheerio';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import http from 'node:http';
const [mode,variant]=process.argv.slice(2),base=process.env.BASE??'',origin=process.env.ORIGIN??'https://seo-playbook.k41x0.is-a.si';
const rows=JSON.parse(fs.readFileSync('inventory.json')), urls=new Map(rows.map(r=>[base+'/'+r.route,r]));
const {metadata}=loadMetadata(rows);
const issues=[], checks={}, pages=new Map(), linkRecords=[], elementRecords=[], socialRecords=[], add=(type,source,target)=>issues.push({type,source,target});
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]);
const files=walk('dist');
const footerContract=$=>{
 const expected=[...footerPages].sort((a,b)=>a.title.localeCompare(b.title,'en'));
 const actual=$('footer nav a[href]').map((_,e)=>[$(e).attr('href'),$(e).text()]).get();
 if(JSON.stringify(actual)!==JSON.stringify(expected.map(p=>[base+'/'+p.route,p.title]).flat()))return false;
 const extra=$('footer a[href]').not('footer nav a[href]');
 return extra.length===1&&extra.is('.footer-contribute a.footer-pr-button')&&extra.attr('href')==='https://github.com/k41x0/SEO-Playbook/pulls'&&extra.text()==='Submit a pull request'&&$('footer .footer-copyright').text()==='k41 © 2026';
};
const supporting=indexableSupportingPages(origin);
const allowed=new Set(['dist/rss.xml',...rows.map(r=>'dist/'+r.route+'index.html'),'dist/search/index.html',...footerPages.map(p=>'dist/'+p.route+'index.html'),'dist/assets/search.js','dist/assets/search-engine.mjs','dist/assets/presentation.js','dist/assets/search-index.json','dist/assets/search-index.bin',...[...rows,...supporting].map(r=>'dist/'+cardPath(r))]);if((process.env.O4_PRODUCTION==='1'||process.env.O4_CANDIDATE==='1')&&origin==='https://seo-playbook.k41x0.is-a.si'&&base==='')for(const name of ['measurement-config.json','measurement-contract.mjs','measurement-browser.mjs','consent-manager.mjs','measurement-entry.mjs'])allowed.add('dist/assets/'+name);
for(const name of [...referenceAssets,'references.js',...(process.env.SP028_LEGACY==='1'?[]:['search-redirect.js'])])allowed.add('dist/assets/'+name);
if(fs.existsSync('dist/assets/structured-search-manifest.json'))for(const name of ['structured-discovery.json','structured-discovery.bin','structured-resource.json','structured-resource.bin','structured-passage.json','structured-passage.bin','structured-reference.json','structured-reference.bin','structured-search-manifest.json','structured-search-engine.mjs','structured-search.js','structured-search-transport.mjs','structured-search-overlay.js'])allowed.add('dist/assets/'+name);
for(const f of files)if(!allowed.has(f)&&!/^dist\/(?:assets\/(?:site\.css|katex\/(?:katex\.min\.css|fonts\/[\w.-]+\.woff2))|sitemap(?:-[a-z0-9-]+)?\.xml|404\.html|\.nojekyll|robots\.txt|llms\.txt)$/.test(f))add('publication-allowlist',f);
for(const [url,r] of urls){
 const f=path.join('dist',r.route,'index.html');
 if(!fs.existsSync(f)){add('missing-page',url);continue}
 const html=fs.readFileSync(f,'utf8'),$=load(html);
 const verification=$('meta[name=google-site-verification]');
 const expected=!r.route&&origin==='https://k41x0.github.io'&&base==='/SEO-Playbook';
 if(expected?(verification.length!==1||$('head meta[name=google-site-verification]').attr('content')!=='Er9ANId3K6sXEe1Z2nbrJC1qiZBqE7Qknp1RS0HwSyk'):verification.length!==0)add('google-verification',url);
 const contract=documentContract($,r,rows,origin,base);for(const issue of contract.issues)add(issue,url);
 const elements=observePageElements($,r,metadata[r.id]);elementRecords.push(elements);for(const issue of elements.failures)add(issue,url);
 const model=socialModel(r,metadata[r.id],origin,base),head=inspectHead($,model);for(const issue of head.failures)add(issue,url);
 let asset=null;try{asset=inspectCard(fs.readFileSync('dist/'+model.cardPath))}catch(e){add('social-card-asset',url,String(e))}
 socialRecords.push({id:r.id,canonical:origin+url,metadata:head.observed,assetPath:model.cardPath,asset,failures:head.failures});
 const links=$('a[href]').map((i,e)=>$(e).attr('href')).get();
 if(!footerContract($))add('footer-navigation-contract',url);
 if(r.type==='root'){
  const items=$('.domain-discovery .arc-explorer-item'),arcs=rows.filter(t=>t.type==='domain');
  if(items.length!==arcs.length)add('arc-explorer-count',url);
  items.each((i,el)=>{
   const item=$(el),arc=arcs[i],a=item.children('a.arc-explorer-link'),number=arc?.id.split(':')[1],panel=item.children('.arc-explorer-panel'),summary=panel.children('.arc-explorer-description'),toggle=item.children('.arc-explorer-toggle');
   if(!arc||a.length!==1||a.attr('href')!==base+'/'+arc.route||a.find('.arc-number').text()!=='Arc '+number||a.find('.arc-title').text()!==arc.title.replace(/^(?:Domain\s+|Arc\s+)?\d{2}\s*[—–:-]\s*/i,'')||summary.length!==1||summary.text()!==metadata[arc.id].description||a.attr('aria-describedby')!==summary.attr('id')||panel.length!==1||panel.is('[hidden]')||toggle.length!==0||panel.attr('id')!=='arc-explorer-panel-'+number||a.attr('role')||a.attr('aria-expanded')||panel.find('a.arc-explorer-open').attr('href')!==base+'/'+arc.route)add('arc-explorer-contract',url,arc?.id);
   if(arc){const chapters=rows.filter(t=>t.type==='topic'&&t.parent===arc.route).sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));const actual=panel.find('.arc-explorer-chapters a').map((_,e)=>[$(e).attr('href'),$(e).text()]).get(),expected=chapters.flatMap(t=>[base+'/'+t.route,'Chapter '+t.title.replace(/^Chapter\s+/i,'')]);if(JSON.stringify(actual)!==JSON.stringify(expected))add('arc-explorer-chapter-coverage',url,arc.id)}
  });
 }
 const observed=observeLinks($,r,urls,origin,base);linkRecords.push(...observed.observations);for(const href of observed.privateReferences)add('private-link-reference',url,href);
 pages.set(url,{contract,links,ids:new Set($('[id]').map((i,e)=>$(e).attr('id')).get()),title:$('title').text(),main:$('main').text().trim(),canonical:$('link[rel=canonical]').attr('href')});
 if($('html').attr('lang')!=='en')add('language',url);
 if(r.route&&!$('nav[aria-label=Breadcrumb] [aria-current=page]').length)add('breadcrumb',url);
 if($('[id]').length!==new Set($('[id]').map((i,e)=>$(e).attr('id')).get()).size)add('duplicate-id',url);
 if($('meta[name=robots]').attr('content')?.includes('noindex'))add('knowledge-noindex',url);
 if($('h1').length!==1)add('h1',url,$('h1').length);
 if(!$('main').text().trim())add('main',url);
 if(!$('title').text().trim()||$('title').text()!==r.documentTitle)add('title',url);
 if(r.descriptionRequired&&!$('meta[name=description]').attr('content')?.trim())add('description-missing',url);
 if($('link[rel=canonical]').length!==1||$('link[rel=canonical]').attr('href')!==origin+url)add('canonical',url,$('link[rel=canonical]').attr('href'));
 if(/(?:K41-Origin|k41x0)\/k41-core|concept-registry\.md/i.test(html))add('private-reference',url);
 if($('img:not([alt])').length)add('image-alt',url);
 if($('.katex-error').length)add('math-error',url);
 const math=!!$('.katex').length,mathCss=$('link[rel=stylesheet]').toArray().some(e=>$(e).attr('href')===base+'/assets/katex/katex.min.css');
 if(math!==mathCss)add('math-stylesheet',url);
 checks.mathPages=(checks.mathPages||0)+Number(math);
 checks.mathStylesheetPages=(checks.mathStylesheetPages||0)+Number(mathCss);
}
const searchHtml=load(fs.readFileSync('dist/search/index.html','utf8'));if(searchHtml('meta[name=robots]').attr('content')!=='noindex')add('search-indexability','search');
if(process.env.SP028_LEGACY==='1'){if(!footerContract(searchHtml))add('footer-navigation-contract','search');if(!utilityContract(searchHtml))add('utility-contract','search');for(const issue of inspectHead(searchHtml).failures)add(issue,'search')}else if(searchHtml('form,#search,#results').length||searchHtml('script[src="'+base+'/assets/search-redirect.js"]').length!==1)add('retired-search-route-contract','search');
 if(fs.existsSync('dist/404.html')){const errorHtml=load(fs.readFileSync('dist/404.html','utf8'));if(!footerContract(errorHtml))add('footer-navigation-contract','404');if(!utilityContract(errorHtml))add('utility-contract','404');for(const issue of inspectHead(errorHtml).failures)add(issue,'404')}
for(const p of footerPages){
 const file='dist/'+p.route+'index.html';
 if(!fs.existsSync(file)){add('missing-supporting-page',file);continue}
 const $=load(fs.readFileSync(file,'utf8'));
 const indexed=supporting.find(r=>r.route===p.route);
 const model=indexed?socialModel(indexed,supportingMetadata(indexed),origin,base):null;
 const policyOk=indexed?(!$('meta[name=robots]').length&&$('head link[rel=canonical]').length===1&&$('head link[rel=canonical]').attr('href')===indexed.canonical&&$('script[type="application/ld+json"]').length===1&&$('head script[type="application/ld+json"]').text()===JSON.stringify(supportingGraph(indexed,origin))):utilityContract($);
 if(indexed){try{inspectCard(fs.readFileSync('dist/'+model.cardPath))}catch(e){add('supporting-social-card',file,String(e))}}
 if(!policyOk||$('html').attr('lang')!=='en'||$('main h1').length!==1||$('main h1').text()!==(p.h1??p.title)||$('title').text()!==supportingMetadata(p).title||$('head meta[name=description]').attr('content')!==p.description||!$('main .knowledge-content').text().trim())add('supporting-page-contract',file);
 if(!footerContract($)||!$('header a[href="'+base+'/"]').length)add('supporting-page-navigation',file);
 if(p.route==='editorial-policy/'&&$('main h2').map((_,e)=>$(e).text()).get().join('|')!=='The Rules: Evidence Before Ego|Research Methodology & Source Standards|Evidence, Claims & Uncertainty|How Knowledge Gets Documented|Editorial Review & Fact-Checking|AI-Assisted Research & Content Development|Editorial Independence & Integrity|Corrections, Updates & Content Maintenance|Publication Scope & Content Maturity')add('editorial-policy-contract',file);
 for(const issue of inspectHead($,model).failures)add(issue,file);
}
try{
 const p=prepareReferencePublication(sourceRows,...['reference-source-registry.json','reference-marker-review.json','reference-corpus.schema.json'].map(name=>fs.readFileSync(name,'utf8')));
 checks.references=verifyReferencePublication(p,fs.readFileSync('dist/references/index.html','utf8'),name=>fs.readFileSync('dist/assets/'+name,'utf8'),base);
}catch(e){add('reference-publication-contract','references',String(e));}
const rawIndex=fs.readFileSync('dist/assets/search-index.json'),compressedIndex=fs.readFileSync('dist/assets/search-index.bin');
try{if(!gunzipSync(compressedIndex).equals(rawIndex)||compressedIndex.length>=rawIndex.length)add('search-compressed-index','search')}catch(e){add('search-compressed-index','search',String(e))}
checks.searchTransport={rawBytes:rawIndex.length,compressedBytes:compressedIndex.length};
if(fs.existsSync('dist/assets/structured-search-manifest.json')){
 try{const sm=JSON.parse(fs.readFileSync('dist/assets/structured-search-manifest.json','utf8'));
 for(const [name,meta] of Object.entries(sm.artifacts)){if(!/^structured-[a-z-]+\.(?:json|bin|mjs|js)$/.test(name))throw Error('Invalid artifact name');const bytes=fs.readFileSync('dist/assets/'+name);if(bytes.length!==meta.bytes||crypto.createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Artifact hash mismatch '+name)}
 for(const scope of ['resource','passage','reference','discovery'])if(!gunzipSync(fs.readFileSync('dist/assets/structured-'+scope+'.bin')).equals(fs.readFileSync('dist/assets/structured-'+scope+'.json')))throw Error('Search transport mismatch '+scope);
 if(!fs.existsSync('dist/assets/structured-search-overlay.js')||!fs.existsSync('dist/assets/structured-search-transport.mjs'))throw Error('Overlay UI missing');
 checks.structuredSearch=sm.counts;
 }catch(e){add('structured-search-contract','search',String(e))}
}else if(process.env.SP028_LEGACY!=='1')add('structured-search-missing','search');
const records=JSON.parse(rawIndex.toString('utf8'));if(records.length!==rows.length||new Set(records.map(r=>r.url)).size!==rows.length||records.some(r=>!urls.has(r.url)||!r.text))add('search-inventory','search');
const normalize=(href,src)=>{try{const u=new URL(href,origin+src);return u.origin===origin?u:null}catch{return null}};
const edges=new Map();let knowledgeOccurrences=0;
for(const [src,p] of pages){
 const dests=new Set();edges.set(src,dests);
 for(const href of p.links){
 const u=normalize(href,src);if(!u)continue;
 if(pages.has(u.pathname)){knowledgeOccurrences++;if(u.search)add('knowledge-link-query',src,href);dests.add(u.pathname);if(u.hash){let id;try{id=decodeURIComponent(u.hash.slice(1))}catch{id=u.hash.slice(1)}if(!pages.get(u.pathname).ids.has(id))add('fragment',src,href)}}
 else {const rel=u.pathname.startsWith(base+'/')?u.pathname.slice(base.length+1):null;if(rel===null||!fs.existsSync(path.join('dist',rel))|| (fs.statSync(path.join('dist',rel)).isDirectory()&&!fs.existsSync(path.join('dist',rel,'index.html'))))add('broken-link',src,href)}
 }
 const r=urls.get(src);if(r.route&&!dests.has(base+'/'))add('missing-root-link',src);
 if(r.parent&&r.parent!==r.route&&!dests.has(base+'/'+r.parent))add('missing-parent-link',src);
 if(!r.route||r.f.endsWith('/README.md'))for(const [target,t] of urls)if(target!==src&&(!r.route?t.f.endsWith('/README.md'):t.parent===r.route)&&!dests.has(target))add('missing-child-link',src,target);
}
const depth=new Map([[base+'/',0]]),queue=[base+'/'];for(const src of queue)for(const dest of edges.get(src)||[])if(!depth.has(dest)){depth.set(dest,depth.get(src)+1);queue.push(dest)}
for(const url of urls.keys())if(!depth.has(url)||depth.get(url)>2)add('reachability-depth',url,depth.get(url));
checks.graph=graphEvidence(rows,urls,edges,depth,knowledgeOccurrences);
checks.linkEvidence=summarizeLinkEvidence(linkRecords,urls,pages,pathname=>{if(!pathname.startsWith(base+'/'))return false;const rel=pathname.slice(base.length+1),f=path.join('dist',rel);return fs.existsSync(f)&&(!fs.statSync(f).isDirectory()||fs.existsSync(path.join(f,'index.html')))});
if(checks.linkEvidence.summary.knowledgeOccurrences!==knowledgeOccurrences)add('link-evidence-reconciliation',mode);
checks.pageElements=summarizePageElements(elementRecords);
checks.socialHead={version:1,scope:'generated knowledge page metadata and local PNG artifacts, not provider preview verification',summary:{resources:socialRecords.length,validAssets:socialRecords.filter(r=>r.asset).length,metadataFailures:socialRecords.reduce((n,r)=>n+r.failures.length,0),assetBytes:socialRecords.reduce((n,r)=>n+(r.asset?.bytes||0),0),assetDigest:crypto.createHash('sha256').update(JSON.stringify(socialRecords.map(r=>[r.id,r.asset?.sha256??null]))).digest('hex')},records:socialRecords};
for(const duplicate of checks.pageElements.summary.duplicateTitles)add('normalized-duplicate-title',duplicate.ids.join(','),duplicate.value);
for(const duplicate of checks.pageElements.summary.duplicateDescriptions)add('normalized-duplicate-description',duplicate.ids.join(','),duplicate.value);
const titles=new Map();for(const [url,p] of pages){if(titles.has(p.title))add('duplicate-title',url,titles.get(p.title));titles.set(p.title,url)}
try{
 const site=origin+base+'/';
 if(!base&&fs.readFileSync('dist/robots.txt','utf8')!==robotsText(site))throw Error('Robots policy mismatch');
 if(base&&fs.existsSync('dist/robots.txt'))throw Error('Robots published outside origin root');
 const text=fs.readFileSync('dist/llms.txt','utf8');
 if(text!==llmsText([...rows.map(r=>({...r,description:metadata[r.id]?.description})),...supporting],site))throw Error('LLMS content or ordering mismatch');
 for(const r of [...rows,...supporting].filter(r=>r.indexable===true&&r.sitemap===true)){
  if(r.canonical!==site+r.route)throw Error('Canonical route mismatch '+r.canonical);
  const $=load(fs.readFileSync('dist/'+r.route+'index.html','utf8'));
  if($('head link[rel=canonical]').length!==1||$('head link[rel=canonical]').attr('href')!==r.canonical||$('meta[name=robots],meta[name=googlebot]').toArray().some(e=>/(?:^|[\s,])(?:noindex|none)(?:$|[\s,])/i.test($(e).attr('content')??'')))throw Error('Discovery eligibility mismatch '+r.canonical);
 }
 const expected=[...rows,...supporting].filter(r=>r.indexable===true&&r.sitemap===true).map(r=>r.canonical).sort();
 const actual=[...text.matchAll(/^[-] .*?\]\((https:\/\/[^)]+)\)/gm)].map(m=>m[1]).sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('LLMS inventory mismatch');
}catch(e){add('discovery-artifacts','llms.txt',String(e));}
try{
 const provenance=new Map(JSON.parse(fs.readFileSync('sitemap-provenance-evidence.json','utf8')).map(r=>[r.id,r]));
 const feedRows=rows.map(r=>({...r,indexable:true,sitemap:true,canonical:origin+base+'/'+r.route,description:metadata[r.id]?.description,activityDate:provenance.get(r.id).lastmod??provenance.get(r.id).history.at(-1)?.date}));
 if(fs.readFileSync('dist/rss.xml','utf8')!==rssText(feedRows,origin+base+'/'))throw Error('RSS inventory mismatch');
}catch(e){add('discovery-artifacts','rss.xml',String(e));}
const sitemap=files.filter(f=>/^dist\/sitemap(?:-[a-z0-9-]+)?\.xml$/.test(f));
try{checks.sitemapDocument=verify(new Map(sitemap.map(f=>[path.basename(f),fs.readFileSync(f,'utf8')])),[...rows,...supporting],origin+base+'/');}catch(e){add('sitemap-document','sitemap.xml',String(e));}
if(!fs.existsSync('dist/404.html'))add('missing-404',mode);
if(urls.size!==rows.length||pages.size!==rows.length)add('inventory-count',mode,rows.length);
checks.inventory=pages.size;checks.reachable=depth.size;checks.maxDepth=Math.max(...depth.values());checks.sitemap=checks.sitemapDocument?.count??0;checks.has404=fs.existsSync('dist/404.html');
checks.semanticDigest=crypto.createHash('sha256').update(JSON.stringify([...pages].map(([u,p])=>[u,p.title,p.main,p.canonical,[...p.ids].sort(),p.links,p.contract.graph,p.contract.directives,p.contract.description]))).digest('hex');
checks.assets=Object.fromEntries(['.js','.css','.woff2','.json'].map(ext=>[ext,files.filter(f=>f.endsWith(ext)).reduce((n,f)=>n+gzipSync(fs.readFileSync(f)).length,0)]));
const shardCount=Number(process.env.BROWSER_SHARD_COUNT||1),shardIndex=Number(process.env.BROWSER_SHARD_INDEX||0);
if(!Number.isInteger(shardCount)||shardCount<1||shardCount>16||!Number.isInteger(shardIndex)||shardIndex<0||shardIndex>=shardCount||shardCount>1&&process.env.FULL_BROWSER!=='1')throw Error('Invalid browser shard contract');
checks.browserShard={index:shardIndex,count:shardCount};
const browserUrls=[...urls.keys()].filter(u=>process.env.FULL_BROWSER==='1'||u===base+'/'||u.includes('semantic-information-architecture')||u.includes('evaluation-metrics')||u.includes('seo-metrics-kpis')||u.endsWith('/semantic-seo/')).filter((_,i)=>i%shardCount===shardIndex);
const server=http.createServer((req,res)=>{let u=new URL(req.url,'http://localhost');let rel=u.pathname.slice(base.length).replace(/^\/+/,'');let f=path.join('dist',rel);if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)){res.statusCode=404;res.end();return}res.setHeader('Content-Type',f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':(f.endsWith('.js')||f.endsWith('.mjs'))?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(f))});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await chromium.launch({headless:true});checks.browser=[];for(const url of browserUrls){
 const context=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:true});const page=await context.newPage();await page.goto('http://127.0.0.1:'+server.address().port+url);const axe=await new AxeBuilder({page}).analyze();const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,resources:performance.getEntriesByType('resource').map(x=>({name:x.name,bytes:x.encodedBodySize})),main:!!document.querySelector('main')?.textContent.trim()}));const nojs=await browser.newContext({javaScriptEnabled:false});const np=await nojs.newPage();await np.goto('http://127.0.0.1:'+server.address().port+url);const nojsMain=await np.locator('main').textContent();checks.browser.push({url,violations:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length})),metrics,nojsMain:!!nojsMain?.trim()});await nojs.close();await context.close();
 } const sp=await browser.newPage();if(process.env.SP028_LEGACY==='1'){await sp.goto('http://127.0.0.1:'+server.address().port+base+'/search/');await sp.locator('#query').fill('semantic');await sp.locator('#search button').click();await sp.locator('#results a').first().waitFor({timeout:10000})}else{await sp.goto('http://127.0.0.1:'+server.address().port+base+'/?search-overlay-open=true');await sp.locator('#global-search-overlay input').fill('semantic');await sp.locator('.search-overlay-option[href]').first().waitFor({timeout:15000})}checks.search=true;await sp.close();}catch(e){add('browser-test-error',mode,String(e))}finally{await browser?.close();server.close()}
for(const b of checks.browser||[]){if(!b.nojsMain)add('nojs-main',b.url);if(b.metrics.overflow)add('mobile-overflow',b.url);for(const v of b.violations)if(['critical','serious'].includes(v.impact))add('accessibility-'+v.id,b.url,v.nodes);}
if(!checks.browser?.length||JSON.stringify(checks.browser.map(b=>b.url))!==JSON.stringify(browserUrls)||checks.search!==true)add('browser-coverage',mode);
const counts={};for(const i of issues)counts[i.type]=(counts[i.type]||0)+1;
fs.writeFileSync('validation.json',JSON.stringify({mode,variant,checks,counts,issues},null,2));console.log(JSON.stringify({mode,variant,checks:{...checks,linkEvidence:checks.linkEvidence.summary,pageElements:checks.pageElements.summary,socialHead:checks.socialHead.summary,browser:checks.browser?.map(b=>({url:b.url,violations:b.violations,nojsMain:b.nojsMain,overflow:b.metrics.overflow}))},counts,issues:issues.filter(i=>i.type!=='description-missing')},null,2));
