import {load} from 'cheerio';
import crypto from 'node:crypto';
const ns='http://www.sitemaps.org/schemas/sitemap/0.9';
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
export function document(entries,index=false){
 const root=index?'sitemapindex':'urlset',tag=index?'sitemap':'url';
 if(!entries.length||entries.length>50000||new Set(entries.map(e=>e.loc)).size!==entries.length)throw Error('Invalid sitemap inventory');
 for(const {loc,lastmod} of entries){const u=new URL(loc);if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||u.href!==loc||loc.length>=2048)throw Error('Invalid URL '+loc);if(lastmod&&(!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)||!Number.isFinite(Date.parse(lastmod))||new Date(lastmod).toISOString().slice(0,10)!==lastmod||lastmod>new Date().toISOString().slice(0,10)))throw Error('Invalid lastmod');}
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n<'+root+' xmlns="'+ns+'">\n'+entries.map(e=>'  <'+tag+'>\n    <loc>'+esc(e.loc)+'</loc>\n'+(e.lastmod?'    <lastmod>'+e.lastmod+'</lastmod>\n':'')+'  </'+tag+'>').join('\n')+'\n</'+root+'>\n';
 if(Buffer.byteLength(xml)>52428800)throw Error('Sitemap size limit');return xml;
}
export function plan(rows,site){
 const groups=new Map(),seen=new Set();
 const scope=new URL(site);
 if(scope.protocol!=='https:'||scope.username||scope.password||scope.href!==site||scope.search||scope.hash||!site.endsWith('/'))throw Error('Invalid sitemap scope');
 for(const r of rows){if(r.indexable!==true||r.sitemap!==true)continue;if(!r.canonical.endsWith('/')||!r.canonical.startsWith(site)||!['root','domain','topic','support'].includes(r.type))throw Error('Invalid eligibility');if(r.type==='root'&&r.canonical!==site)throw Error('Invalid root canonical');if(r.type==='topic'&&(!r.parent||!r.canonical.startsWith(site+r.parent)||r.canonical===site+r.parent))throw Error('Invalid chapter canonical');if(seen.has(r.canonical))throw Error('Duplicate canonical URL');seen.add(r.canonical);const name=r.type==='domain'?'sitemap-arcs.xml':r.type==='topic'?'sitemap-chapters.xml':'sitemap-pages.xml';if(!groups.has(name))groups.set(name,[]);groups.get(name).push({loc:r.canonical,...(r.lastmod?{lastmod:r.lastmod}:{})});}
 const docs=new Map([...groups].sort(([a],[b])=>a.localeCompare(b)).map(([name,entries])=>[name,document(entries.sort((a,b)=>a.loc<b.loc?-1:a.loc>b.loc?1:0))]));
 docs.set('sitemap.xml',document([...docs.keys()].map(name=>({loc:site+name})),true));return docs;
}
export function parse(xml,index=false){
 const $=load(xml,{xmlMode:true}),root=index?'sitemapindex':'urlset',tag=index?'sitemap':'url';
 if($.root().children().length!==1||$(root).length!==1||$(root).attr('xmlns')!==ns)throw Error('Invalid XML root');
 const entries=$(root).children().toArray().map(e=>{const n=$(e);if(e.name!==tag||n.children('loc').length!==1||n.children('lastmod').length>1||n.children().length!==1+n.children('lastmod').length)throw Error('Invalid entry');return {loc:n.children('loc').text(),...(n.children('lastmod').length?{lastmod:n.children('lastmod').text()}:{})};});
 if(xml!==document(entries,index))throw Error('Noncanonical or malformed XML');return entries;
}
export function verify(docs,rows,site){
 const expected=plan(rows,site),xml=docs.get('sitemap.xml');
 if(docs.size!==expected.size||xml!==expected.get('sitemap.xml'))throw Error('Sitemap index mismatch');
 const partitions={},seen=new Set();
 for(const {loc} of parse(xml,true)){
  const name=loc.slice(site.length),child=docs.get(name);
  if(!loc.startsWith(site)||!['sitemap-pages.xml','sitemap-arcs.xml','sitemap-chapters.xml'].includes(name)||!child||child!==expected.get(name))throw Error('Sitemap child mismatch');
  const entries=parse(child);
  for(const e of entries){if(seen.has(e.loc))throw Error('Duplicate sitemap URL');seen.add(e.loc);}
  partitions[name]={count:entries.length,sha256:digest(child),lastmodCount:entries.filter(e=>e.lastmod).length};
 }
 if(seen.size!==rows.filter(r=>r.indexable===true&&r.sitemap===true).length)throw Error('Sitemap coverage mismatch');
 return {count:seen.size,format:'sitemapindex',indexSha256:digest(xml),partitions};
}
