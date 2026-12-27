const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function rssText(rows,site,limit=30){
 const u=new URL(site);if(u.protocol!=='https:'||u.href!==site||u.search||u.hash||u.username||u.password||!site.endsWith('/'))throw Error('Invalid feed scope');
 const seen=new Set();
 const items=rows.filter(r=>r.indexable===true&&r.sitemap===true&&['domain','topic'].includes(r.type)).map(r=>{
  if(!r.id||!r.title||!r.description||r.canonical!==site+r.route||seen.has(r.canonical))throw Error('Invalid feed resource');seen.add(r.canonical);return r;
 }).sort((a,b)=>(b.activityDate||'').localeCompare(a.activityDate||'')||a.id.localeCompare(b.id,'en',{numeric:true})).slice(0,limit);
 return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>\n<title>SEO-Playbook</title><link>'+esc(site)+'</link><description>Recent SEO-Playbook knowledge resources</description><language>en</language><atom:link href="'+esc(site+'rss.xml')+'" rel="self" type="application/rss+xml"/>\n'+items.map(r=>'<item><title>'+esc(r.title)+'</title><link>'+esc(r.canonical)+'</link><guid isPermaLink="false">'+esc('urn:k41:seo-playbook:'+r.id)+'</guid><description>'+esc(r.description)+'</description></item>').join('\n')+'\n</channel></rss>\n';
}
