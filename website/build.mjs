import {rssText} from './lib/rss.mjs';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {robotsText,llmsText} from './lib/discovery.mjs';
import {plan,verify} from './lib/sitemap.mjs';
import {assess,history,metadataHistory,fingerprint as semanticFingerprint} from './lib/provenance.mjs';
import {loadMetadata} from './lib/metadata.mjs';
import {rows,root,base,origin,esc,url,link,put,sourceDigest} from './lib/inventory.mjs';
import {renderContent} from './lib/content.mjs';
import {page} from './lib/template.mjs';
import {groupTopics,topics,utilityBody,footerPages,indexableSupportingPages,supportingMetadata,supportingGraph} from './lib/presentation.mjs';
import {search} from './lib/features.mjs';
import {prepareReferencePublication,renderReferences} from './lib/reference-publication.mjs';
import {socialModel,renderSocialHead} from './lib/social-head.mjs';
import {renderSocialCards} from './lib/social-card-renderer.mjs';
const referenceDomains=new Set();
const production=process.env.O4_PRODUCTION==='1';
if(production&&process.env.SP028_LEGACY==='1')throw Error('Legacy search is a non-production evaluation control');
if(production&&(process.env.O4_PROVIDER_TEST==='1'||origin!=='https://seo-playbook.k41x0.is-a.si'||base!==''))throw Error('Invalid production measurement build');
const testId=process.env.O4_TEST_CONTAINER_ID||'';
if(process.env.O4_PROVIDER_TEST==='1'&&(!/^GTM-[A-Z0-9]+$/.test(testId)||testId==='GTM-WGLH96J6'||process.env.O4_CANDIDATE!=='1'))throw Error('Provider test requires an isolated authorized GTM test container and reviewed test destination');
const records=[], provenance=JSON.parse(fs.readFileSync('sitemap-lastmod.json','utf8')), fingerprints=new Map();
const before=sourceDigest(), {metadata}=loadMetadata(rows);
const referenceInputNames=['reference-source-registry.json','reference-marker-review.json','reference-corpus.schema.json'];
const referenceInputs=referenceInputNames.map(name=>fs.readFileSync(name,'utf8'));
const referencePublication=prepareReferencePublication(rows,...referenceInputs);
fs.rmSync('dist',{recursive:true,force:true});
const groups=new Map();
for(const r of rows.filter(r=>r.type==='domain'))groups.set(r.id,groupTopics(await renderContent(r),topics(r)));
for(const r of rows){
 const $=await renderContent(r);
 for(const a of $('a[href]').toArray()){try{const u=new URL($(a).attr('href'),origin+url(r));if(['http:','https:'].includes(u.protocol)&&u.origin!==origin)referenceDomains.add(u.hostname)}catch{}}
 const description=metadata[r.id].description;
 const searchable=$.root().clone();searchable.find('nav,script,style').remove();
 records.push({id:r.id,type:r.type,arc:r.id.match(/^(?:domain|topic):(\d{2})/)?.[1]??'',label:r.title,title:metadata[r.id]?.title??r.h1??r.title,description,headings:searchable.find('h2,h3').map((_,e)=>$(e).text()).get().join(' '),url:url(r),text:searchable.text()});
 const html=page(r,$,description,metadata[r.id]?.title,groups);
 const fingerprint=semanticFingerprint(r.body,metadata[r.id]?.title||r.title,description);
 fingerprints.set(r.id,fingerprint);
 put(r.route+'index.html',html);
}
const supportingSources=new Map(),supporting=indexableSupportingPages(origin);
for(const p of footerPages){
 const body=fs.readFileSync(root+'/'+p.source,'utf8');supportingSources.set(p.source,body);
 if(!body.startsWith('# '+(p.h1??p.title)+'\n'))throw Error('Supporting page source identity mismatch: '+p.source);
 const content=await renderContent({f:p.source,body,type:'utility',route:p.route});
 const indexed=supporting.find(r=>r.route===p.route);
 const extra=p.route==='references/'?renderReferences(referencePublication,base):'';
 const enhancement=p.route==='references/'?'<script src="'+esc(base+'/assets/references.js')+'" defer></script>':'';
 const head=indexed?'<link rel="canonical" href="'+esc(indexed.canonical)+'">'+renderSocialHead(socialModel(indexed,supportingMetadata(indexed),origin,base))+'<script type="application/ld+json">'+JSON.stringify(supportingGraph(indexed,origin)).replace(/</g,'\\u003c')+'</script>':'<meta name="robots" content="noindex">';
 put(p.route+'index.html','<!doctype html><html lang="en"'+(indexed?' prefix="og: https://ogp.me/ns#"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+head+'<title>'+esc(p.documentTitle??(p.title+' | SEO-Playbook'))+'</title><meta name="description" content="'+esc(p.description)+'"><link rel="stylesheet" href="'+base+'/assets/site.css"></head><body class="page-utility">'+utilityBody('<h1>'+esc(p.h1??p.title)+'</h1><div class="knowledge-content">'+content.html()+'</div>'+extra)+enhancement+'</body></html>');
}
await renderSocialCards([...rows,...supporting],{...metadata,...Object.fromEntries(supporting.map(p=>[p.id,supportingMetadata(p)]))},origin,base,put);
search(records);
for(const [name,content] of referencePublication.artifacts)put('assets/'+name,content);
put('assets/references.js',fs.readFileSync('assets/references.js'));
if((production||process.env.O4_CANDIDATE==='1')&&origin==='https://seo-playbook.k41x0.is-a.si'&&base===''){
 put('assets/measurement-config.json',JSON.stringify({inventory:rows.map(({route,type,id})=>({route,type,id})),referenceDomains:[...referenceDomains].sort()}));
 for(const name of ['measurement-contract','measurement-browser','consent-manager'])put('assets/'+name+'.mjs',fs.readFileSync('lib/'+name+'.mjs'));
 put('assets/measurement-entry.mjs',fs.readFileSync('assets/measurement-entry.mjs'));
 for(const route of [...rows.map(r=>r.route),...(process.env.SP028_LEGACY==='1'?['search/']:[]),...(production?footerPages.map(p=>p.route):[])]){const file='dist/'+route+'index.html';fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</body>','<script type="module" '+(production?'data-measurement-production="1" data-measurement-provider="GTM-WGLH96J6" ':process.env.O4_PROVIDER_TEST==='1'?'data-measurement-provider="'+testId+'" ':'')+'src="'+base+'/assets/measurement-entry.mjs"></script></body>'))}
}
put('assets/search-engine.mjs',fs.readFileSync('assets/search-engine.mjs'));
put('assets/search.js',fs.readFileSync('assets/search.js'));
put('assets/presentation.js',fs.readFileSync('assets/presentation.js'));
if(process.env.SP028_LEGACY!=='1')put('assets/search-redirect.js',fs.readFileSync('assets/search-redirect.js'));
put('assets/site.css',fs.readFileSync('assets/site.css'));
fs.cpSync('node_modules/katex/dist/fonts','dist/assets/katex/fonts',{recursive:true,filter:p=>!p.endsWith('.ttf')&&!p.endsWith('.woff')});
put('assets/katex/katex.min.css',fs.readFileSync('node_modules/katex/dist/katex.min.css'));

put('404.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found</title><link rel="stylesheet" href="'+base+'/assets/site.css"></head><body class="page-utility">'+utilityBody('<h1>Page not found</h1>'+link(rows[0]))+'</body></html>');
put('.nojekyll','');
if(!base)put('robots.txt',robotsText(origin+'/'));
const metadataChanges=metadataHistory(rows);
const assessments=assess(rows.map(r=>({...r,fingerprint:fingerprints.get(r.id)})),provenance,history,metadataChanges).map(a=>({...a,metadataHistory:metadataChanges.get(a.id)}));
const byId=new Map(assessments.map(a=>[a.id,a]));
fs.writeFileSync('sitemap-provenance-evidence.json',JSON.stringify(assessments,null,2));
const inventory=rows.map(({f,route,parent,title,h1,type,id})=>({f,route,parent,title,...(h1?{h1}:{}),type,id,descriptionRequired:true,documentTitle:metadata[id]?.title||title+' | SEO-Playbook',canonical:origin+base+'/'+route,language:'en',indexable:true,sitemap:true,output:route+'index.html',fingerprint:fingerprints.get(id),...(byId.get(id).status==='certified'?{lastmod:byId.get(id).lastmod}:{})}));
const sitemapInventory=[...inventory,...supporting].filter(r=>r.indexable===true&&r.sitemap===true).map(({canonical,type,parent,lastmod})=>({canonical,type,parent,indexable:true,sitemap:true,...(lastmod?{lastmod}:{})}));
fs.writeFileSync('sitemap-inventory.json',JSON.stringify(sitemapInventory,null,2));
put('llms.txt',llmsText([...inventory.map(r=>({...r,description:metadata[r.id]?.description})),...supporting],origin+base+'/'));
const feedRows=inventory.map(r=>({...r,description:metadata[r.id]?.description,activityDate:byId.get(r.id).lastmod??byId.get(r.id).history.at(-1)?.date}));
put('rss.xml',rssText(feedRows,origin+base+'/'));
for(const r of [...inventory,...supporting]){const file='dist/'+r.route+'index.html';fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</head>','<link rel="alternate" type="application/rss+xml" title="SEO-Playbook RSS" href="'+esc(origin+base+'/rss.xml')+'"></head>'));}
const docs=plan(sitemapInventory,origin+base+'/');for(const [name,xml] of docs)put(name,xml);
fs.writeFileSync('sitemap-evidence.json',JSON.stringify(verify(docs,sitemapInventory,origin+base+'/'),null,2));
fs.writeFileSync('inventory.json',JSON.stringify(inventory,null,2));
const after=sourceDigest();if(before!==after||[...supportingSources].some(([f,body])=>fs.readFileSync(root+'/'+f,'utf8')!==body))throw Error('Source mutation');
fs.writeFileSync('source-evidence.json',JSON.stringify({before,after,resources:rows.length,metadataPending:[]},null,2));

if(referenceInputNames.some((name,i)=>fs.readFileSync(name,'utf8')!==referenceInputs[i]))throw Error('Reference input mutation');
if(process.env.SP028_LEGACY!=='1'){
 execFileSync(process.execPath,['generate-granular-knowledge.mjs'],{stdio:'inherit'});
 execFileSync(process.execPath,['generate-structured-search.mjs'],{stdio:'inherit'});
}
console.log('Generated',rows.length,'knowledge pages and',referencePublication.sources.length,'reference source records');
