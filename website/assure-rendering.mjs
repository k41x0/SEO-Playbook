import fs from 'node:fs';
import path from 'node:path';
import {chromium,firefox,webkit} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {semanticSnapshot,compareSnapshots,emptyHeaders,QA05_VIEWPORTS} from './lib/rendering-assurance.mjs';

const base=process.env.BASE??'/SEO-Playbook';
const rows=JSON.parse(fs.readFileSync('inventory.json','utf8'));
const issues=[];
const crossBrowser=[];
const add=(type,route,detail)=>issues.push({type,route,...(detail?{detail}: {})});
const report={scope:'generated-artifact-browser',browser:'chromium',viewports:QA05_VIEWPORTS,resources:rows.length,checks:0,issues,crossBrowser};
const root=path.resolve('dist');
const server=(await import('node:http')).createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost');
  if(!url.pathname.startsWith(base+'/')){response.writeHead(404).end();return;}
  let rel=url.pathname.slice(base.length+1);
  let f=path.resolve(root,rel);
  if(!f.startsWith(root+path.sep)&&f!==root){response.writeHead(404).end();return;}
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  if(!fs.existsSync(f)||!fs.statSync(f).isFile()){response.writeHead(404).end();return;}
  const ext=path.extname(f);response.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.woff2':'font/woff2'})[ext]??'application/octet-stream');response.end(fs.readFileSync(f));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
 browser=await chromium.launch({headless:true});
 const port=server.address().port;
 // All published knowledge pages: compare DOM content and signals in JS enabled and disabled modes.
 // Wide viewport coverage and keyboard interaction use a representative root/domain/topic/Math/search matrix.
 const samples=[rows[0],rows.find(r=>r.type==='domain'),rows.find(r=>r.type==='topic'),...rows.filter(r=>r.route.includes('evaluation-metrics')).slice(0,1)].filter(Boolean);
 const sampleRoutes=new Set(samples.map(r=>r.route));
 for (const r of rows){
   const html=fs.readFileSync(path.join(root,r.route,'index.html'),'utf8');
   const source=semanticSnapshot(html);
   const count=emptyHeaders(html);
   if(count)add('empty-table-header',r.route,String(count));
   for(const enabled of [false,true]){
    const context=await browser.newContext({javaScriptEnabled:enabled,viewport:{width:390,height:844}});
    const page=await context.newPage();
    const failures=[];
    page.on('pageerror',e=>failures.push('pageerror:'+e.message));
    page.on('requestfailed',req=>failures.push('request:'+req.url()));
    page.on('response',res=>{if(res.status()>=400)failures.push('http-'+res.status()+':'+res.url())});
    const response=await page.goto('http://127.0.0.1:'+port+base+'/'+r.route,{waitUntil:'networkidle'});
    if(response?.status()!==200)add('navigation-status',r.route,String(response?.status()));
    const current=semanticSnapshot(await page.content());
    const drift=compareSnapshots(source,current);
    if(drift.length)add(enabled?'js-on-parity':'no-js-parity',r.route,drift.join(','));
    if(failures.length)add(enabled?'js-on-resource':'no-js-resource',r.route,failures.join(';').slice(0,500));
    // Exercise every published Chapter's native tables at 390px in both delivery modes.
    if(r.type==='topic'){
     const tableIssues=await page.evaluate(()=>[...document.querySelectorAll('main .knowledge-content table')].flatMap((table,i)=>{
      const wrap=table.parentElement,style=getComputedStyle(wrap),rect=wrap.getBoundingClientRect(),multi=!!table.querySelector(':scope>thead>tr>th:nth-child(2)');
      const cells=[...table.querySelectorAll('th,td')],bad=cells.some(c=>{const s=getComputedStyle(c);return s.whiteSpace!=='normal'||s.overflowWrap!=='anywhere'||c.getBoundingClientRect().height<=0||(multi&&c.getBoundingClientRect().width<parseFloat(getComputedStyle(document.documentElement).fontSize)*9-1)});
      const scrollable=wrap.scrollWidth>wrap.clientWidth+1;let canReach=true;
      if(scrollable){const before=wrap.scrollLeft;wrap.scrollLeft=wrap.scrollWidth;canReach=wrap.scrollLeft>=wrap.scrollWidth-wrap.clientWidth-2;wrap.scrollLeft=before}
      return !wrap.classList.contains('scroll')||!['auto','scroll'].includes(style.overflowX)||rect.right>innerWidth+1||rect.left< -1||bad||!canReach?[{table:i+1,scrollable,canReach,bad,width:rect.width}]:[];
     }));
     if(tableIssues.length)add(enabled?'mobile-table-layout':'nojs-mobile-table-layout',r.route,JSON.stringify(tableIssues));
    }
    report.checks++;
    if(enabled&&sampleRoutes.has(r.route)){
      for(const viewport of QA05_VIEWPORTS){
        await page.setViewportSize({width:viewport.width,height:viewport.height});
        const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,mainVisible:!!document.querySelector('main')&&getComputedStyle(document.querySelector('main')).display!=='none'}));
        if(geometry.overflow)add('viewport-overflow',r.route,viewport.name);
        if(!geometry.mainVisible)add('main-hidden',r.route,viewport.name);
        const axe=await new AxeBuilder({page}).analyze();
        for(const violation of axe.violations)if(['critical','serious'].includes(violation.impact))add('axe-'+violation.id,r.route,viewport.name+':'+violation.nodes.length);
        report.checks++;
      }
      await page.setViewportSize({width:390,height:844});
      await page.keyboard.press('Tab');
      const skip=await page.evaluate(()=>({element:document.activeElement?.classList.contains('skip'),visible:!!document.activeElement&&getComputedStyle(document.activeElement).visibility!=='hidden'&&document.activeElement.getBoundingClientRect().left>=0}));
      if(!skip.element||!skip.visible)add('skip-link-focus',r.route);
      if(skip.element){await page.keyboard.press('Enter');const focus=await page.evaluate(()=>location.hash==='#main'||document.activeElement?.id==='main');if(!focus)add('skip-link-activation',r.route);}
      report.checks++;
    }
    await context.close();
   }
 }
 // Representative cross-engine accessibility and interaction evidence.
 const matrices={'topic:04.12':['retrieval-confusion'],'topic:05.8':['impact-effort','opportunity-confidence'],'topic:16.8':['discovery-scenarios']};
 const matrixRows=rows.filter(r=>Object.hasOwn(matrices,r.id));
 if(matrixRows.length!==Object.keys(matrices).length)add('matrix-coverage','all',String(matrixRows.length));
 const selected=[...new Map([...samples,...matrixRows,...rows.filter(r=>fs.readFileSync(path.join(root,r.route,'index.html'),'utf8').includes('katex.min.css')).slice(0,1)].map(r=>[r.route,r])).values()];
 for(const [engine,driver] of Object.entries({chromium,firefox,webkit})){
   const instance=await driver.launch();
   try{
     for(const r of selected){
       const context=await instance.newContext({viewport:{width:390,height:844}});
       try{
         const page=await context.newPage();
         const failures=[];
         page.on('pageerror',e=>failures.push(e.message));
         page.on('requestfailed',q=>failures.push(q.url()));
         page.on('response',q=>{if(q.status()>=400)failures.push(q.status()+':'+q.url())});
         await page.goto('http://127.0.0.1:'+port+base+'/'+r.route);
         const entry={engine,version:instance.version(),route:r.route,viewports:[],focus:[],tables:[]};
         crossBrowser.push(entry);
         const drift=compareSnapshots(semanticSnapshot(fs.readFileSync(path.join(root,r.route,'index.html'),'utf8')),semanticSnapshot(await page.content()));
         if(drift.length)add('cross-engine-parity',r.route,engine+':'+drift.join(','));
         for(const v of QA05_VIEWPORTS){
           await page.setViewportSize({width:v.width,height:v.height});
           const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,main:document.querySelector('main')?.getBoundingClientRect().width>0}));
           entry.viewports.push({name:v.name,...geometry});
           if(geometry.overflow||!geometry.main)add('cross-engine-layout',r.route,engine+':'+v.name);
         }
         await page.setViewportSize({width:390,height:844});
         await page.keyboard.press('Tab');
         if(!await page.locator('.skip').evaluate(el=>el===document.activeElement))add('cross-engine-skip',r.route,engine);
         await page.keyboard.press('Enter');
         if(!await page.locator('main').evaluate(el=>el===document.activeElement))add('cross-engine-main-focus',r.route,engine);
         for(let i=0;i<5;i++){
           await page.keyboard.press('Tab');
           const focus=await page.evaluate(()=>{const e=document.activeElement,b=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,visible:b.width>0&&b.height>0&&b.bottom>0&&b.top<innerHeight&&b.right>0&&b.left<innerWidth&&s.visibility==='visible',outline:s.outlineStyle!=='none'}});
           entry.focus.push(focus);
           if(!focus.visible||!focus.outline)add('cross-engine-focus',r.route,engine+':'+i);
         }
         for(const label of matrices[r.id]??[]){
           const table=page.locator('table[data-qa-matrix="'+label+'"]');
           if(await table.count()!==1){add('matrix-accessibility-missing',r.route,engine+':'+label);continue;}
           const snapshot=await table.ariaSnapshot();
           entry.tables.push({label,snapshot});
           if(await table.getByRole('rowheader').count()!==2||await table.getByRole('columnheader').count()!==3||!snapshot.includes('rowheader')||!snapshot.includes('columnheader'))add('matrix-accessibility-tree',r.route,engine+':'+label);
         }
         if(await page.locator('table[data-qa-matrix]').count()!==(matrices[r.id]?.length??0))add('matrix-coverage',r.route,engine);
         if(failures.length)add('cross-engine-resource',r.route,engine+':'+failures.join(';'));
       }finally{await context.close()}
     }
   }finally{await instance.close()}
 }
 // Utility interaction and no-JS fallback are separate from knowledge-page parity.
 for(const enabled of [false,true]){
   const context=await browser.newContext({javaScriptEnabled:enabled});
   const page=await context.newPage();
   const failures=[];
   page.on('pageerror',e=>failures.push(e.message));
   page.on('console',m=>{if(m.type()==='error')failures.push(m.text())});
   page.on('requestfailed',r=>failures.push(r.url()+':'+r.failure()?.errorText));
   page.on('response',r=>{if(r.status()>=400)failures.push(r.status()+':'+r.url())});
   await page.goto('http://127.0.0.1:'+port+base+'/');
   if(enabled){
     if(process.env.SP028_LEGACY==='1'){await page.goto('http://127.0.0.1:'+port+base+'/search/');await page.locator('#query').fill('semantic');await page.locator('#search button').click();await page.locator('#results a').first().waitFor({timeout:12000})}
     else{await page.goto('http://127.0.0.1:'+port+base+'/?search-overlay-open=true');await page.locator('#global-search-overlay input').fill('semantic');await page.locator('.search-overlay-option[href]').first().waitFor({timeout:20000})}
   } else if(!await page.locator('main a[href]').count())add('search-nojs-navigation','home');
   report.checks++;await context.close();
 }
} catch(e){add('browser-harness','all',e.stack?.slice(0,800)??String(e))}
finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
fs.writeFileSync('rendering-assurance.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({scope:report.scope,resources:report.resources,checks:report.checks,issueCount:issues.length,issues:issues.slice(0,15)},null,2));
if(issues.length)process.exitCode=1;
