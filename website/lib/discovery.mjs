// Public discovery artifacts only; no private knowledge inputs.
export const robotsText=site=>'User-agent: *\nAllow: /\n\nSitemap: '+site+'sitemap.xml\n';
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const label=s=>clean(s).replace(/[\\\[\]]/g,c=>'\\'+c);
export function llmsText(rows,site){
 const eligible=rows.filter(r=>r.indexable===true&&r.sitemap===true);
 const seen=new Set();
 for(const r of eligible){
  const u=new URL(r.canonical);
  if(!r.canonical.startsWith(site)||u.protocol!=='https:'||u.href!==r.canonical||u.search||u.hash||seen.has(r.canonical)||!clean(r.title))throw Error('Invalid discovery resource');
  seen.add(r.canonical);
 }
 const link=r=>'- ['+label(r.title)+']('+r.canonical+')'+(clean(r.description)?': '+clean(r.description):'');
 const lines=['# SEO-Playbook','','> An English-language SEO knowledge playbook organized into domains and chapters.','','Use the canonical pages below for the full content.',''];
 const root=eligible.find(r=>r.type==='root');
 if(!root)throw Error('Missing discovery root');
 lines.push('## Overview','',link(root),'');
 for(const domain of eligible.filter(r=>r.type==='domain')){
  lines.push('## '+clean(domain.title),'',link(domain),...eligible.filter(r=>r.type==='topic'&&r.parent===domain.route).map(link),'');
 }
 const support=eligible.filter(r=>r.type==='support');
 if(support.length)lines.push('## Optional','',...support.map(link),'');
 const output=lines.join('\n');
 if(eligible.some(r=>!output.includes(']('+r.canonical+')')))throw Error('Incomplete discovery coverage');
 return output;
}
