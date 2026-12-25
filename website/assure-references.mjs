import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const base=process.env.BASE??'/SEO-Playbook',root=path.resolve('dist');
const manifest=JSON.parse(fs.readFileSync('dist/assets/reference-manifest.json','utf8')),count=manifest.counts.used_reviewed_source_ids;
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(base+'/')){res.writeHead(404);res.end();return;}
 let f=path.resolve(root,pathname.slice(base.length+1));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}
 res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(fs.readFileSync(f));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const report={sources:count,samples:[]};
try{
 browser=await chromium.launch({headless:true});const target='http://127.0.0.1:'+server.address().port+base+'/references/';
 for(const width of [320,390,768,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844}});
  try{
   const p=await ctx.newPage();await p.goto(target);await p.locator('[data-reference-filter]').waitFor({state:'visible'});
   assert.equal(await p.locator('main [data-reference-source]').count(),count);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const axe=await new AxeBuilder({page:p}).analyze();assert.deepEqual(axe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,impact:v.impact})),[]);
   assert.equal(await p.locator('[data-reference-workspace] input[type=search]').count(),0);
   assert.equal(await p.locator('.reference-result-count').count(),0);
   const layout=await p.locator('.reference-toolbar').evaluate(e=>{const f=e.querySelector('.reference-filter').getBoundingClientRect(),n=e.querySelector('.reference-alphabet'),r=n.getBoundingClientRect(),links=[...n.querySelectorAll('a')];return {sameRow:Math.abs(f.top-r.top)<2,right:r.left>=f.right,oneLine:new Set(links.map(a=>Math.round(a.getBoundingClientRect().top))).size===1,noScroll:n.scrollWidth<=n.clientWidth+1,allFit:links.every(a=>{const b=a.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&a.scrollWidth<=a.clientWidth+1})}});
   assert.ok(layout.sameRow&&layout.right&&layout.oneLine&&layout.noScroll&&layout.allFit,JSON.stringify(layout));
   const filter=p.locator('[data-reference-filter]'),panel=filter.locator('details');
   if((await panel.getAttribute('open'))===null)await panel.locator('summary').click();
   const primary=p.locator('#src-000001'),host=await primary.getAttribute('data-reference-websites'),type=await primary.getAttribute('data-reference-type');
   await p.locator('#reference-website').selectOption(host.split(' ')[0]);
   const found=await p.locator('[data-reference-source]:not([hidden])').count();assert.ok(found>0&&found<count);assert.equal(await primary.isVisible(),true);
   await p.locator('#reference-type').selectOption(type);assert.equal(await primary.isVisible(),true);
   const arcs=(await primary.getAttribute('data-reference-arcs')).split(' ').filter(Boolean);
   if(arcs.length){await p.locator('#reference-arc').selectOption(arcs[0]);assert.equal(await primary.isVisible(),true);const resource=(await primary.getAttribute('data-reference-resources')).split(' ').find(id=>id.startsWith('domain:'+arcs[0])||id.startsWith('topic:'+arcs[0]+'.'));if(resource){await p.locator('#reference-resource').selectOption(resource);assert.equal(await primary.isVisible(),true);}}
   await p.locator('#reference-sort').selectOption('cited');
   const ranked=await p.locator('[data-reference-ranked] [data-reference-source]:not([hidden])').evaluateAll(els=>els.map(e=>Number(e.dataset.referenceFormal)));assert.ok(ranked.length>0);assert.deepEqual(ranked,[...ranked].sort((a,b)=>b-a));
   await filter.locator('button[type=reset]').click();assert.equal(await p.locator('[data-reference-source]:not([hidden])').count(),count);
   await p.locator('#reference-sort').selectOption('za');assert.equal(await p.locator('[data-reference-group]:not([hidden])').first().getAttribute('data-reference-group'),await p.locator('[data-reference-letter]:visible').first().getAttribute('data-reference-letter'));
   await filter.locator('button[type=reset]').click();
   const alternate=await p.locator('#reference-website option').evaluateAll((opts,h)=>opts.find(o=>o.value&&!h.split(' ').includes(o.value))?.value,host);
   if(alternate){await p.locator('#reference-website').selectOption(alternate);assert.equal(await primary.isVisible(),false);await p.evaluate(()=>{location.hash='src-000001'});await primary.waitFor({state:'visible'});}
   await primary.locator('.reference-citing-details summary').click();assert.ok(await primary.locator('[data-reference-resource]:visible').count()>0);
   report.samples.push({width,sourceEntries:count,filtered:found,overflow:false,violations:axe.violations.map(v=>({id:v.id,impact:v.impact}))});
  }finally{await ctx.close();}
  const n=await browser.newContext({viewport:{width,height:844},javaScriptEnabled:false});
  try{const p=await n.newPage();await p.goto(target);assert.equal(await p.locator('main [data-reference-source]:not([hidden]) a[data-reference-primary]').count(),count);assert.equal(await p.locator('[data-reference-filter]').isVisible(),false);const source=p.locator('#src-000001');await source.locator('.reference-citing-details summary').click();assert.ok(await source.locator('[data-reference-resource]:visible').count()>0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.samples.at(-1).nojs=true;}finally{await n.close();}
 }
 fs.mkdirSync('evidence/reference-presentation',{recursive:true});fs.writeFileSync('evidence/reference-presentation/report.json',JSON.stringify(report,null,2)+'\n');console.log('REFERENCE_PRESENTATION '+JSON.stringify(report));
}finally{await browser?.close();server.close();}
