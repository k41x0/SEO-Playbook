// Public discovery artifacts only; no private knowledge inputs.
const scope=site=>{const u=new URL(site);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.href!==site||!site.endsWith('/'))throw Error('Invalid discovery scope');return u;};
export const robotsText=site=>{if(scope(site).pathname!=='/')throw Error('Robots must be origin-root scoped');return 'User-agent: *\nAllow: /\n\nSitemap: '+site+'sitemap.xml\n';};
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const label=s=>clean(s).replace(/[\\\[\]]/g,c=>'\\'+c);
export function llmsText(rows,site){
 scope(site);
 const order=(a,b)=>String(a.id??a.title).localeCompare(String(b.id??b.title),'en',{numeric:true})||a.canonical.localeCompare(b.canonical,'en');
 const eligible=rows.filter(r=>r.indexable===true&&r.sitemap===true).sort(order);
 const seen=new Set();
 for(const r of eligible){
  const u=new URL(r.canonical);
  if(r.canonical!==site+r.route||!['root','domain','topic','support'].includes(r.type)||!r.canonical.startsWith(site)||u.protocol!=='https:'||u.href!==r.canonical||u.username||u.password||u.search||u.hash||seen.has(r.canonical)||!clean(r.title))throw Error('Invalid discovery resource');
  seen.add(r.canonical);
 }
 const link=r=>'- ['+label(r.title)+']('+r.canonical+')'+(clean(r.description)?': '+clean(r.description):'');
 const lines=['# SEO-Playbook','','> An English-language SEO knowledge playbook organized into domains and chapters.','','Use the canonical pages below for the full content. Domain overviews establish scope; chapters provide detailed explanations and references. Discovery does not imply indexing or endorsement.',''];
 const root=eligible.find(r=>r.type==='root');
 if(!root||root.route!==''||eligible.filter(r=>r.type==='root').length!==1)throw Error('Invalid discovery root');
 lines.push('## Overview','',link(root),'');
 for(const domain of eligible.filter(r=>r.type==='domain')){
  lines.push('## '+clean(domain.title),'',link(domain),...eligible.filter(r=>r.type==='topic'&&r.parent===domain.route).map(link),'');
 }
 const support=eligible.filter(r=>r.type==='support');
 if(support.length)lines.push('## Optional','',...support.map(link),'');
 const output=lines.join('\n');
 if(eligible.some(r=>r.type==='topic'&&!eligible.some(d=>d.type==='domain'&&d.route===r.parent)))throw Error('Orphan discovery chapter');
 if(eligible.some(r=>!output.includes(']('+r.canonical+')')))throw Error('Incomplete discovery coverage');
 return output;
}
