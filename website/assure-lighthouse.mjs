import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
import {rows} from './lib/inventory.mjs';
const version=JSON.parse(fs.readFileSync('tools/lighthouse/package.json','utf8')).devDependencies.lighthouse,root=path.resolve('dist'),base=process.env.BASE??'/SEO-Playbook';
const output=path.resolve('lighthouse-evidence');fs.mkdirSync(output,{recursive:true});
const html=r=>fs.readFileSync(path.join(root,r.route,'index.html'),'utf8');
const longest=[...rows].sort((a,b)=>Buffer.byteLength(html(b))-Buffer.byteLength(html(a)))[0];
const complex=rows.find(r=>/<table[ >]/.test(html(r))&&/<pre[ >]/.test(html(r)));
const math=rows.find(r=>/class="katex/.test(html(r)));
const selection=[['root',rows.find(r=>r.type==='root')],['hub',rows.find(r=>r.type==='domain')],['topic',rows.find(r=>r.type==='topic')],['long',longest],['table-code',complex],['math',math],['search',{route:'search/'}]];
const candidate=fs.existsSync('release-manifest.json')?JSON.parse(fs.readFileSync('release-manifest.json','utf8')):null;
const report={artifactDigest:candidate?.artifactDigest??null,scope:'local cold-navigation Lighthouse lab only',version,commit:process.env.GITHUB_SHA??null,head:process.env.GITHUB_HEAD_SHA??null,environment:{os:os.platform(),release:os.release(),cpu:os.cpus()[0]?.model,node:process.version},profile:{formFactor:'mobile',throttlingMethod:'simulate',repeats:3},selection:selection.map(([role,r])=>({role,route:r?.route??null})),runs:[],issues:[],field:'not_collected',candidateScore:0.95};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(!u.pathname.startsWith(base+'/'))return res.writeHead(404).end();
 let f=path.resolve(root,u.pathname.slice(base.length+1));
 if(f!==root&&!f.startsWith(root+path.sep))return res.writeHead(404).end();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.woff':'font/woff'})[path.extname(f)]??'application/octet-stream');
 res.setHeader('Cache-Control','public, max-age=3600');res.end(fs.readFileSync(f));
});
const run=(cmd,args,env)=>new Promise((resolve,reject)=>{const child=spawn(cmd,args,{env,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error('Lighthouse exit '+code)))});
const summary=values=>{const a=values.filter(Number.isFinite).sort((a,b)=>a-b);return {n:a.length,min:a[0]??null,median:a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null,max:a.at(-1)??null}};
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const routes=[...new Set(selection.filter(([,r])=>r).map(([,r])=>r.route))];
 for(const [role,r] of selection)if(!r)report.issues.push({role,reason:'representative sample missing'});
 for(const [i,route] of routes.entries())for(let repeat=1;repeat<=3;repeat++){
  const file=path.join(output,i+'-'+repeat+'.json');
  try{
   await run(process.execPath,['tools/lighthouse/node_modules/lighthouse/cli/index.js','http://127.0.0.1:'+server.address().port+base+'/'+route,'--only-categories=performance','--form-factor=mobile','--throttling-method=simulate','--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage','--output=json','--output-path='+file,'--quiet'],{...process.env,CHROME_PATH:chromium.executablePath()});
   const l=JSON.parse(fs.readFileSync(file,'utf8')),a=l.audits;
   if(l.lighthouseVersion!==version||l.runtimeError)throw Error(JSON.stringify(l.runtimeError??'version mismatch'));
   const metrics=Object.fromEntries(['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','server-response-time','speed-index'].map(k=>[k,a[k]?.numericValue??null]));
   const diagnostics=Object.fromEntries(Object.entries(a).filter(([k])=>/lcp|largest-contentful-paint/.test(k)).map(([k,v])=>[k,{title:v.title,details:v.details??null,score:v.score}]));
   const score=l.categories.performance.score;
   if(!Number.isFinite(score)||Object.values(metrics).some(v=>!Number.isFinite(v)))throw Error('Required metric missing');
   report.runs.push({route,repeat,file:path.basename(file),score,metrics,diagnostics,config:l.configSettings,environment:l.environment,fetchTime:l.fetchTime,userAgent:l.userAgent,warnings:l.runWarnings??[],candidateScoreMet:score>=report.candidateScore});
  }catch(e){report.issues.push({route,repeat,error:String(e)})}
 }
 report.summary=routes.map(route=>{const runs=report.runs.filter(r=>r.route===route);return {route,score:summary(runs.map(r=>r.score)),metrics:Object.fromEntries(Object.keys(runs[0]?.metrics??{}).map(k=>[k,summary(runs.map(r=>r.metrics[k]))]))}});
}finally{await new Promise(r=>server.close(r));fs.writeFileSync(path.join(output,'summary.json'),JSON.stringify(report,null,2))}
console.log(JSON.stringify({runs:report.runs.length,issues:report.issues},null,2));
if(report.issues.length)process.exitCode=1;
