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
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844}});
  try{
   const p=await ctx.newPage();await p.goto(target);await p.locator('[data-reference-filter]').waitFor({state:'visible'});
   assert.equal(await p.locator('main [data-reference-source]').count(),count);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const axe=await new AxeBuilder({page:p}).analyze();assert.deepEqual(axe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,impact:v.impact})),[]);
   const field=p.locator('#reference-query');await field.fill('SEO Starter Guide');
   const found=await p.locator('[data-reference-source]:not([hidden])').count();assert.ok(found>0&&found<count);assert.equal(await p.locator('#src-000001').isVisible(),true);
   await field.fill('zzzx-no-existing-reference-zzzx');assert.equal(await p.locator('[data-reference-source]:not([hidden])').count(),0);assert.match(await p.locator('[data-reference-status]').textContent(),/No matching sources/);
   await p.locator('[data-reference-filter] button').click();assert.equal(await p.locator('[data-reference-source]:not([hidden])').count(),count);
   report.samples.push({width,sourceEntries:count,filtered:found,overflow:false,violations:axe.violations.map(v=>({id:v.id,impact:v.impact}))});
  }finally{await ctx.close();}
  const n=await browser.newContext({viewport:{width,height:844},javaScriptEnabled:false});
  try{const p=await n.newPage();await p.goto(target);assert.equal(await p.locator('main [data-reference-source]:not([hidden]) a[data-reference-primary]').count(),count);assert.equal(await p.locator('[data-reference-filter]').isVisible(),false);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);report.samples.at(-1).nojs=true;}finally{await n.close();}
 }
 fs.mkdirSync('evidence/reference-presentation',{recursive:true});fs.writeFileSync('evidence/reference-presentation/report.json',JSON.stringify(report,null,2)+'\n');console.log('REFERENCE_PRESENTATION '+JSON.stringify(report));
}finally{await browser?.close();server.close();}
