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
   const origin='http://127.0.0.1:'+server.address().port+base;
   await page.goto(origin+'/');
   assert.equal(await page.locator('#global-search-overlay[open]').count(),0);
   const hero=page.locator('#home-search');assert.ok(await hero.evaluate(e=>Math.abs(e.getBoundingClientRect().width-e.parentElement.getBoundingClientRect().width)<2));
   // Catch label-in-name violations on the closed homepage, not only inside the modal.
   const heroTrigger=hero.getByRole('button',{name:'Search for anything...',exact:true});
   await heroTrigger.waitFor({state:'visible'});assert.equal(await hero.locator('svg').count(),0);
   if(width===1280)await page.locator('.top-search').getByRole('button',{name:'Search or ask k41 Atlas',exact:true}).waitFor({state:'visible'});
   const homeAxe=await new AxeBuilder({page}).analyze();
   assert.deepEqual(homeAxe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);
   await heroTrigger.click();await page.locator('#global-search-overlay[open] input').waitFor();assert.equal(new URL(page.url()).pathname,base+'/');
   await page.locator('#global-search-overlay input').press('Escape');await page.waitForFunction(()=>!new URL(location.href).searchParams.has('search-overlay-open'));
   await page.keyboard.press('/');await page.locator('#global-search-overlay[open] input').waitFor();assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('#global-search-overlay input')),true);
   await page.locator('#global-search-overlay input').press('Escape');await page.waitForFunction(()=>!new URL(location.href).searchParams.has('search-overlay-open'));
   const launcher=page.locator(width<768?'.mobile-search-control summary':'.top-search [data-global-search-trigger]');
   const beforeOverflow=await page.evaluate(()=>document.body.style.overflow);
   await launcher.click();
   const dialog=page.locator('#global-search-overlay');await dialog.waitFor({state:'visible'});
   const input=dialog.locator('input'),status=dialog.locator('.search-overlay-status');
   const result=dialog.locator('.search-overlay-option[href]');
   assert.equal(await dialog.locator('.search-overlay-controls,select').count(),0);
   assert.equal(await dialog.locator('.search-overlay-atlas-title').textContent(),'Ask k41 Atlas');
   await page.waitForFunction(()=>document.querySelector('.search-overlay-status').textContent==='Explore the knowledge corpus.');
   assert.equal(await result.count(),5);
   const defaults=await result.evaluateAll(els=>els.map(e=>e.href));assert.equal(new Set(defaults).size,5);
   assert.equal(await dialog.getByRole('button',{name:'Clear search',exact:true}).count(),0);
   const submit=async(kind,q)=>{await input.fill(kind==='resource'?q:kind+': '+q);await page.waitForFunction(()=>/^\d+ results$|^No matching results/.test(document.querySelector('.search-overlay-status').textContent),null,{timeout:20000})};
   await submit('resource','04.7');
   const clear=dialog.getByRole('button',{name:'Clear search',exact:true}),close=dialog.getByRole('button',{name:'Close search',exact:true});
   assert.notEqual(await clear.locator('path').getAttribute('d'),await close.locator('path').getAttribute('d'));
   await clear.click();await page.waitForFunction(()=>document.querySelector('.search-overlay-status').textContent==='Explore the knowledge corpus.');
   assert.equal(await input.inputValue(),'');assert.deepEqual(await result.evaluateAll(els=>els.map(e=>e.href)),defaults);
   await submit('resource','04.7');assert.match(await result.first().textContent(),/BM25/i);
   const chapter=await result.first().getAttribute('href');
   await submit('passage','"information retrieval"');assert.ok(await result.count()>0);
   assert.ok((await result.evaluateAll(a=>a.map(x=>x.getAttribute('href')))).some(x=>x.includes('#')));
   await submit('reference','SRC-000001');assert.match(await result.first().getAttribute('href'),/#src-000001$/);
   await submit('resource','SRC-000001');assert.match(await result.first().getAttribute('href'),/#src-000001$/);
   await submit('resource','arc:04 04.7');assert.match(await result.first().textContent(),/BM25/i);
   await submit('resource','zzzxnomatchzzzx');assert.equal(await result.count(),0);
   await submit('resource','retreival');await dialog.locator('.search-overlay-option:not([href])').filter({hasText:/^retrieval$/}).first().waitFor();
   await submit('resource','semantic');
   const more=dialog.locator('#search-overlay-view-all');
   if(await more.isVisible()){const count=await result.count();await more.click();assert.ok(await result.count()>count);assert.ok(await result.locator('mark').count()>0);}
   await input.fill('retr');await dialog.locator('.search-overlay-option:not([href])').first().waitFor();
   await input.press('ArrowDown');assert.ok(await input.getAttribute('aria-activedescendant'));
   const axe=await new AxeBuilder({page}).analyze();assert.deepEqual(axe.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>v.id),[]);
   assert.equal(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth),false);
   // Regression: a single Escape must close even with a populated search input.
   assert.equal(await input.inputValue(),'retr');
   await input.press('Escape');await dialog.waitFor({state:'hidden'});await page.waitForFunction(()=>!new URL(location.href).searchParams.has('search-overlay-open'));
   assert.equal(await page.evaluate(()=>document.body.style.overflow),beforeOverflow);
   assert.equal(await launcher.evaluate(e=>document.activeElement===e),true);
   await page.goto(new URL(chapter,origin+'/').href);
   await page.keyboard.press('Control+k');await dialog.waitFor({state:'visible'});await submit('resource','04.7');assert.match(await result.first().textContent(),/BM25/i);
   await page.goto(origin+'/search/#q=BM25');await dialog.waitFor({state:'visible'});await result.first().waitFor({timeout:20000});assert.equal(new URL(page.url()).pathname,base+'/');
   assert.deepEqual(errors,[]);
   samples.push({width,resource:true,passage:true,reference:true,no_result:true,autocomplete:true,overlay:true,legacy_redirect:true,overflow:false,axe:axe.violations.map(v=>({id:v.id,impact:v.impact}))});
  }finally{await ctx.close()}
 }
 fs.writeFileSync('evidence/structured-search/browser.json',JSON.stringify(samples,null,2)+'\n');console.log('SEARCH_BROWSER '+JSON.stringify(samples));
}finally{await browser?.close();server.close()}
