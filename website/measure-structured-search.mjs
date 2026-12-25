import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.BASE??'/SEO-Playbook',root=path.resolve('dist'),legacy=fs.readFileSync('evidence/structured-search/legacy-search.html');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(base+'/')){res.writeHead(404);res.end();return}
 if(u.pathname===base+'/search/'){res.setHeader('Content-Type',mime['.html']);res.end(u.searchParams.has('legacy')?legacy:fs.readFileSync('evidence/structured-search/standalone-control.html'));return}
 let f=path.resolve(root,u.pathname.slice(base.length+1));
 if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[path.extname(f)]??'application/octet-stream');res.end(fs.readFileSync(f));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const profile={width:390,height:844,cpuRate:4,latencyMs:150,downloadBytesPerSecond:200000,uploadBytesPerSecond:93750,repeats:3};
const target='http://127.0.0.1:'+server.address().port+base+'/search/?qa-profile=1',samples=[];
let browser;
try{
 browser=await chromium.launch();
 for(let repeat=0;repeat<3;repeat++){
  for(const variant of repeat%2?['optimized','legacy']:['legacy','optimized']){
   const ctx=await browser.newContext({viewport:{width:profile.width,height:profile.height}});
   try{
    const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);
    await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latencyMs,downloadThroughput:profile.downloadBytesPerSecond,uploadThroughput:profile.uploadBytesPerSecond});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpuRate});
    await p.goto(target+(variant==='legacy'?'&legacy=1':''));
    for(const [i,q] of ['BM25','semantic search','robots.txt'].entries()){
     await p.evaluate(()=>performance.clearResourceTimings());
     await p.locator('#query').fill(q);
     await p.locator('#search button[type=submit]').click();
     await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('results; showing'),null,{timeout:45000});
     const metrics=await p.evaluate(()=>({ms:performance.getEntriesByName('search:submit-to-dom').at(-1)?.duration,resources:performance.getEntriesByType('resource').filter(e=>/\/(?:structured-[a-z]+|search-index)\.(?:bin|json)$/.test(e.name)).map(e=>({name:e.name.split('/').at(-1),encoded:e.encodedBodySize,transfer:e.transferSize}))}));
     assert.ok(Number.isFinite(metrics.ms)&&metrics.ms>0);
     samples.push({variant,repeat,query:q,cache:i===0?'cold':'warm-memory',...metrics});
     await p.waitForLoadState('networkidle');
    }
   }finally{await ctx.close()}
  }
 }
 // Additional scopes have no legacy equivalent; measure cold then warm.
 for(const scope of ['passage','reference']){
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  try{const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await p.goto(target);await p.locator('#search-kind').selectOption(scope);
   for(let i=0;i<2;i++){const q=scope==='passage'?'BM25':'Google Search Essentials';await p.locator('#query').fill(q);await p.locator('#search button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('results; showing'),null,{timeout:45000});const ms=await p.evaluate(()=>performance.getEntriesByName('search:submit-to-dom').at(-1)?.duration);assert.ok(Number.isFinite(ms)&&ms>0);samples.push({variant:scope,repeat:0,query:q,cache:i?'warm-memory':'cold',ms});await p.waitForLoadState('networkidle')}
  }finally{await ctx.close()}
 }
 const ctx=await browser.newContext();try{await ctx.addInitScript(()=>{Object.defineProperty(globalThis,'DecompressionStream',{value:undefined,configurable:true})});const p=await ctx.newPage();await p.goto(target);await p.locator('#query').fill('04.7');await p.locator('#search button[type=submit]').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('results; showing'));assert.match(await p.locator('#results li a').first().textContent(),/BM25/i)}finally{await ctx.close()}
 const median=a=>{const v=[...a].sort((a,b)=>a-b),i=Math.floor(v.length/2);return v.length%2?v[i]:(v[i-1]+v[i])/2};
 const summary=Object.fromEntries(['legacy','optimized','passage','reference'].map(v=>[v,Object.fromEntries(['cold','warm-memory'].map(c=>{const rows=samples.filter(r=>r.variant===v&&r.cache===c);return [c,{n:rows.length,median_ms:median(rows.map(r=>r.ms)),max_ms:Math.max(...rows.map(r=>r.ms))}]}))]));
 const report={scope:'same-runner Chromium synthetic local throttled lab, no field latency claim',profile,summary,json_fallback:true,samples};
 fs.writeFileSync('evidence/structured-search/latency.json',JSON.stringify(report,null,2)+'\n');console.log('SEARCH_LATENCY '+JSON.stringify({...report,samples:undefined}));
 // Provisional lab limits for this release; compare only identical resource
 // queries and profiles. Extra scopes have explicit absolute first-load limits.
 const old=summary.legacy,newer=summary.optimized;
 const limits={resource_cold_ratio:1.35,resource_warm_ratio:1.5,warm_tolerance_ms:100,passage_cold_ms:20000,reference_cold_ms:3000};
 const index=JSON.parse(fs.readFileSync('evidence/structured-search/report.json','utf8'));
 assert.ok(index.wire.resource.optimized_gzip<=index.legacy_gzip_bytes*1.30,'Resource compressed budget');
 for(const scope of ['resource','passage','reference'])assert.ok(index.wire[scope].optimized_gzip<=index.wire[scope].original_gzip,'Compression regression '+scope);
 assert.ok(newer.cold.median_ms<=old.cold.median_ms*limits.resource_cold_ratio,'Cold resource latency budget');
 assert.ok(newer['warm-memory'].median_ms<=Math.max(old['warm-memory'].median_ms*limits.resource_warm_ratio,old['warm-memory'].median_ms+limits.warm_tolerance_ms),'Warm resource latency budget');
 assert.ok(summary.passage.cold.median_ms<=limits.passage_cold_ms,'Passage latency budget');
 assert.ok(summary.reference.cold.median_ms<=limits.reference_cold_ms,'Reference latency budget');
 console.log('SEARCH_LAB_BUDGETS '+JSON.stringify(limits));
}finally{await browser?.close();server.close()}
