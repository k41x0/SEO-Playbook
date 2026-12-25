import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const base=process.env.BASE??'/SEO-Playbook',root=path.resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith(base+'/')){res.writeHead(404);res.end();return}
 let f=path.resolve(root,pathname.slice(base.length+1));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[path.extname(f)]??'application/octet-stream');res.end(fs.readFileSync(f));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;const samples=[];
try{
 browser=await chromium.launch();
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844}});
  try{
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+base+'/search/?qa-profile=1');
   const submit=async(scope,q)=>{await page.locator('#query').fill('');await page.locator('#search-kind').selectOption(scope);await page.locator('#query').fill(q);await page.locator('#search button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('results; showing')||document.querySelector('#status').textContent.startsWith('No matching'));};
   await submit('resource','04.7');
   assert.ok((await page.locator('#results > li > a').first().getAttribute('href')).includes('/information-retrieval/'));
   const first=await page.locator('#results > li > a').first().textContent();assert.match(first,/BM25/i);
   await submit('passage','"information retrieval"');assert.ok(await page.locator('#results > li').count()>0);
   const urls=await page.locator('#results > li > a').evaluateAll(a=>a.map(x=>x.getAttribute('href')));assert.ok(urls.some(x=>x.includes('#')));assert.equal(new Set(urls.map(x=>x.split('#')[0])).size,urls.length);
   await submit('reference','SRC-000001');assert.match(await page.locator('#results > li > a').first().getAttribute('href'),/#src-000001$/);
   await submit('resource','zzzxnomatchzzzx');assert.equal(await page.locator('#results > li').count(),0);
   await submit('resource','retreival');assert.equal(await page.locator('#results > li').count(),0);
   assert.ok(await page.locator('#search-suggestions button').filter({hasText:/^retrieval$/}).count()>0);
   await submit('resource','semantic');assert.ok(await page.locator('#results mark').count()>0);
   await page.locator('#query').fill('retr');await page.locator('#search-completions button').first().waitFor({state:'visible'});
   assert.ok(await page.locator('#search-completions button').count()>0);
   await page.locator('#search-completions button').first().focus();assert.equal(await page.locator('#search-completions button').first().evaluate(e=>document.activeElement===e),true);
   await page.locator('#query').focus();
   const completionAxe=await new AxeBuilder({page}).analyze();assert.deepEqual(completionAxe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
   await page.locator('#query').press('Escape');assert.equal(await page.locator('#search-completions').isVisible(),false);
   await submit('resource','04.7');await page.locator('#results > li').first().locator('details summary').waitFor({state:'visible'});
   await page.locator('#results > li').first().locator('details summary').click();assert.ok(await page.locator('#results > li').first().locator('details a').count()>0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const axe=await new AxeBuilder({page}).analyze();assert.deepEqual(axe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[]);
   assert.deepEqual(errors,[]);
   const origin='http://127.0.0.1:'+server.address().port+base;
   // Exercise module-relative transport from a nested Chapter, not just /search/.
   const chapter=await page.locator('#results > li > a').first().getAttribute('href');
   await page.goto(new URL(chapter,origin+'/').href);
   if(width<768)await page.locator('.mobile-search-control summary').click();else await page.locator('.top-search [data-global-search-trigger]').click();
   const dialog=page.locator('#global-search-overlay');await dialog.waitFor({state:'visible'});
   const overlayInput=dialog.locator('input');await overlayInput.fill('04.7');
   const hit=dialog.locator('.search-overlay-option[href]').first();await hit.waitFor({state:'visible',timeout:15000});assert.match(await hit.textContent(),/BM25/i);
   assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('#global-search-overlay input')),true);
   await overlayInput.press('ArrowDown');assert.ok(await overlayInput.getAttribute('aria-activedescendant'));
   assert.equal(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth),false);
   const overlayAxe=await new AxeBuilder({page}).analyze();assert.deepEqual(overlayAxe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id),[]);
   await overlayInput.press('Escape');await dialog.waitFor({state:'hidden'});await page.waitForFunction(()=>!new URL(location.href).searchParams.has('search-overlay-open'));
   await page.goto(origin+'/?search-overlay-open=true&search-overlay-input=BM25');await page.locator('#global-search-overlay[open] .search-overlay-option[href]').first().waitFor({timeout:15000});
   assert.equal(await page.evaluate(()=>new URL(location.href).searchParams.has('search-overlay-input')),false);
   await page.locator('#search-overlay-view-all').click();await page.waitForURL(u=>u.pathname.endsWith('/search/'));await page.locator('#results > li > a').first().waitFor({timeout:15000});
   assert.deepEqual(errors,[]);
   samples.push({width,resource:true,passage:true,reference:true,no_result:true,highlight:true,autocomplete:true,related:true,overflow:false,axe:axe.violations.map(v=>({id:v.id,impact:v.impact}))});
  }finally{await ctx.close()}
 }
 fs.writeFileSync('evidence/structured-search/browser.json',JSON.stringify(samples,null,2)+'\n');console.log('SEARCH_BROWSER '+JSON.stringify(samples));
}finally{await browser?.close();server.close()}
