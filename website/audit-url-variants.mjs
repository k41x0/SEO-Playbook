import fs from 'node:fs';
import {observe} from './lib/live-observation.mjs';
import {rows,origin,base,url} from './lib/inventory.mjs';
const selected=[rows[0],rows.find(r=>r.type==='domain'),rows.find(r=>r.type==='topic')];
const probes=[];
for(const r of selected){const canonical=origin+url(r);probes.push({kind:'canonical',expected:canonical,url:canonical},{kind:'slashless',expected:canonical,url:r.route?canonical.slice(0,-1):canonical},{kind:'index-html',expected:canonical,url:canonical+'index.html'},{kind:'query',expected:canonical,url:canonical+'?qa-probe=1'},{kind:'http',expected:canonical,url:canonical.replace('https:','http:')},{kind:'previous-host',expected:canonical,url:'https://k41x0.github.io/SEO-Playbook/'+r.route},{kind:'old-host',expected:canonical,url:'https://k41-origin.github.io/SEO-Playbook/'+r.route});}
const results=[];
for(const p of probes){const {body,...r}=await observe(p.url,{allowedRedirectOrigins:[origin]});results.push({...p,...r});}
fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/url-variants.json',JSON.stringify({scope:'observations only; no redirect policy change or provider acceptance',observedAt:new Date().toISOString(),results},null,2));console.log(JSON.stringify(results.map(({kind,url,status,finalUrl,error,hops})=>({kind,url,status,finalUrl,error,hops:hops?.map(h=>({status:h.status,url:h.url,location:h.location}))}))));
