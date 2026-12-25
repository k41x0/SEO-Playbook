import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright';
const root=path.resolve('dist'),base=process.env.BASE??'/SEO-Playbook';
import {rows} from './lib/inventory.mjs';
const files=rows.map(r=>{const b=fs.readFileSync(path.join(root,r.route,'index.html'));return {route:r.route,raw:b.length,gzipEstimate:gzipSync(b,{level:9}).length}});
const candidate=fs.existsSync('release-manifest.json')?JSON.parse(fs.readFileSync('release-manifest.json','utf8')):null;
const report={artifactDigest:candidate?.artifactDigest??null,scope:'local synthetic lab, not field CWV',commit:process.env.GITHUB_SHA??null,runner:process.env.RUNNER_OS??null,profile:{width:390,height:844,cpuRate:4,latencyMs:150,downloadBytesPerSecond:200000,uploadBytesPerSecond:93750,repeats:3},files,samples:[],search:[],issues:[]};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(base+'/'))return res.writeHead(404).end();
 let f=path.resolve(root,u.pathname.slice(base.length+1));
 if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(404).end();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff2':'font/woff2'})[path.extname(f)]??'application/octet-stream');
 res.setHeader('Cache-Control','public, max-age=3600');res.end(fs.readFileSync(f));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const local='http://127.0.0.1:'+server.address().port;
const origin=process.env.O4_COMPARE==='1'?'https://k41x0.github.io'+base+'/':local+base+'/';
let browser;
try{
 browser=await chromium.launch();report.browser=browser.version();
 const math=rows.find(r=>fs.readFileSync(path.join(root,r.route,'index.html'),'utf8').includes('katex'));
 const longest=[...files].sort((a,b)=>b.raw-a.raw)[0];
 const routes=[...new Set([rows[0].route,rows.find(r=>r.type==='domain').route,rows.find(r=>r.type==='topic').route,longest.route,math?.route,'search/'].filter(r=>r!==undefined))];
 for(const route of routes)for(let repeat=1;repeat<=3;repeat++){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  try{
   if(process.env.O4_COMPARE==='1')await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!=='https://k41x0.github.io')return route.abort();const response=await route.fetch({url:local+u.pathname+u.search});await route.fulfill({response})});
   const page=await context.newPage(),cdp=await context.newCDPSession(page);
   await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   await page.addInitScript(()=>{
    window.lab={lcp:null,cls:0,longTasks:[]};let session=0,start=0,last=0;
    for(const type of ['largest-contentful-paint','layout-shift','longtask'])if(PerformanceObserver.supportedEntryTypes.includes(type))new PerformanceObserver(list=>{for(const e of list.getEntries()){
     if(type==='largest-contentful-paint')window.lab.lcp={ms:e.startTime,tag:e.element?.tagName??null};
     if(type==='longtask')window.lab.longTasks.push({start:e.startTime,duration:e.duration});
     if(type==='layout-shift'&&!e.hadRecentInput){if(e.startTime-last>1000||e.startTime-start>5000){session=0;start=e.startTime}session+=e.value;last=e.startTime;window.lab.cls=Math.max(window.lab.cls,session)}
    }}).observe({type,buffered:true});
   });
   const failures=[];page.on('requestfailed',q=>failures.push(q.url()));page.on('response',q=>{if(q.status()>=400)failures.push(q.status()+':'+q.url())});page.on('pageerror',e=>failures.push(e.message));
   for(const cache of ['cold','warm']){
    const response=await page.goto(origin+route+(route==='search/'?'?qa-profile':''),{waitUntil:'load'});await page.waitForTimeout(2000);
    const metrics=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0],r=performance.getEntriesByType('resource').map(e=>({name:new URL(e.name).pathname,encoded:e.encodedBodySize,transfer:e.transferSize,duration:e.duration}));return {ttfb:n.responseStart,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,lcp:window.lab.lcp,cls:window.lab.cls,longTaskBlockingEstimate:window.lab.longTasks.reduce((s,t)=>s+Math.max(0,t.duration-50),0),html:{encoded:n.encodedBodySize,transfer:n.transferSize},resources:r}});
    report.samples.push({route,repeat,cache,status:response?.status(),...metrics,failures:[...failures]});
    if(response?.status()!==200||failures.length)report.issues.push({route,repeat,cache,failures});
   }
   if(route==='search/'){
    for(const query of ['semantic','ranking']){
     await page.locator('#query').fill(query);
     const start=await page.evaluate(()=>performance.now());
     await page.locator('#search button').click();
     await page.locator('#results a').first().waitFor({timeout:30000});
     const phases=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType('measure').filter(e=>e.name.startsWith('search:')).map(e=>[e.name,e.duration])));
     if(!Number.isFinite(phases['search:submit-to-dom']))report.issues.push({route,repeat,query,error:'missing search phase evidence'});
     report.search.push({repeat,query,phases,submitToResultMs:await page.evaluate(s=>performance.now()-s,start),resources:await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/(?:search-index|structured-(?:resource|passage|reference|discovery))\.(json|bin)$/.test(e.name)).map(e=>({duration:e.duration,encoded:e.encodedBodySize,transfer:e.transferSize})))});
    }
   }
  }finally{await context.close()}
 }
}catch(e){report.issues.push({error:String(e.stack??e)})}
finally{await browser?.close();await new Promise(r=>server.close(r));}
const summarize=values=>{const a=values.filter(Number.isFinite).sort((x,y)=>x-y);return {n:a.length,min:a[0]??null,median:a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null,max:a.at(-1)??null}};
report.summary=[];
for(const route of new Set(report.samples.map(s=>s.route)))for(const cache of ['cold','warm']){
 const samples=report.samples.filter(s=>s.route===route&&s.cache===cache);
 report.summary.push({route,cache,ttfb:summarize(samples.map(s=>s.ttfb)),fcp:summarize(samples.map(s=>s.fcp)),lcp:summarize(samples.map(s=>s.lcp?.ms)),cls:summarize(samples.map(s=>s.cls)),blockingEstimate:summarize(samples.map(s=>s.longTaskBlockingEstimate))});
}
report.candidateBudgets={status:'observational only',unit:'bytes',js:50000,css:40000,fonts:100000};
report.assetObservations=report.samples.map(s=>{const sum=re=>s.resources.filter(r=>re.test(r.name)).reduce((n,r)=>n+r.encoded,0);return {route:s.route,repeat:s.repeat,cache:s.cache,js:sum(/\.m?js$/),css:sum(/\.css$/),fonts:sum(/\.woff2?$/)}});
report.field={status:'not_collected',reason:'No authorized field acquisition in this lab workflow'};
fs.writeFileSync('performance-assurance.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({resources:files.length,samples:report.samples.length,search:report.search.length,issues:report.issues},null,2));
if(report.issues.length)process.exitCode=1;
