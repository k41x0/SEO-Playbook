import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {verify as verifySitemap} from './sitemap.mjs';
import {indexableSupportingPages} from './presentation.mjs';
export function verifySitemapInventory(root,knowledge,rows,evidence,site,supporting){
 const expected=[...knowledge,...supporting].filter(r=>r.indexable===true&&r.sitemap===true).map(({canonical,type,parent,lastmod})=>({canonical,type,...(parent!==undefined?{parent}:{}),indexable:true,sitemap:true,...(lastmod?{lastmod}:{})}));
 assert.deepEqual(rows,expected);
 const docs=new Map(['sitemap.xml',...Object.keys(evidence.partitions)].map(n=>[n,fs.readFileSync(path.join(root,n),'utf8')]));
 assert.deepEqual(verifySitemap(docs,rows,site),evidence);
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function walk(root,dir=''){
 return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
  const p=dir?dir+'/'+e.name:e.name;if(e.isSymbolicLink())throw Error('Symlink in release: '+p);
  if(e.isDirectory())return walk(root,p);if(!e.isFile())throw Error('Nonregular release file '+p);const bytes=fs.readFileSync(path.join(root,p));return [{path:p,bytes:bytes.length,sha256:hash(bytes)}];
 });
}
export function manifest(root,revision,lock,inventory,environment={}){
 if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Release revision required');
 const files=walk(root);return {version:1,revision,lockSha256:hash(lock),inventorySha256:hash(inventory),environment,files,artifactDigest:hash(JSON.stringify(files))};
}
export function verifyManifest(root,m,revision,lock,inventory){
 const actual=manifest(root,revision,lock,inventory,m.environment);assert.deepEqual(actual,m);return actual;
}
export function validateShards(reports,inventory,base,count,digest){
 assert.equal(reports.length,count);const seen=new Set(),indices=new Set(),expected=new Set(inventory.map(r=>base+'/'+r.route));let semantic;
 for(const report of reports){
  assert.deepEqual(report.counts,{});assert.equal(report.artifactDigest,digest);
  const c=report.checks;assert.equal(c.browserShard.count,count);assert.ok(Number.isInteger(c.browserShard.index)&&c.browserShard.index>=0&&c.browserShard.index<count&&!indices.has(c.browserShard.index));indices.add(c.browserShard.index);
  assert.equal(c.inventory,inventory.length);assert.equal(c.search,true);
  if(semantic===undefined)semantic=c.semanticDigest;else assert.equal(c.semanticDigest,semantic);
  for(const row of c.browser){assert.ok(expected.has(row.url)&&!seen.has(row.url));assert.ok(row.nojsMain&&!row.metrics.overflow&&!row.violations.some(v=>['critical','serious'].includes(v.impact)));seen.add(row.url);}
 }
 assert.deepEqual([...seen].sort(),[...expected].sort());return {shards:count,resources:seen.size,artifactDigest:digest,semanticDigest:semantic};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [cmd,...args]=process.argv.slice(2),revision=process.env.GITHUB_SHA,lock=fs.readFileSync('package-lock.json'),inventory=fs.readFileSync('inventory.json');
 const sitemapBytes=fs.readFileSync('sitemap-inventory.json'),evidenceBytes=fs.readFileSync('sitemap-evidence.json');
 const origin=process.env.ORIGIN,site=origin+(process.env.BASE||'')+'/';
 verifySitemapInventory('dist',JSON.parse(inventory),JSON.parse(sitemapBytes),JSON.parse(evidenceBytes),site,indexableSupportingPages(origin));
 const bound={sitemapInventorySha256:hash(sitemapBytes),sitemapEvidenceSha256:hash(evidenceBytes),lighthouseLockSha256:hash(fs.readFileSync('tools/lighthouse/package-lock.json')),sourceEvidenceSha256:hash(fs.readFileSync('source-evidence.json')),provenanceEvidenceSha256:hash(fs.readFileSync('sitemap-provenance-evidence.json')),toolchainEvidenceSha256:hash(fs.readFileSync('toolchain-evidence.json')),base:process.env.BASE||'',origin,production:process.env.O4_PRODUCTION==='1'};
 const verifyBound=m=>{for(const [key,value] of Object.entries(bound))assert.equal(m.environment[key],value,'Release environment mismatch: '+key)};
 if(cmd==='create'){const m=manifest('dist',revision,lock,inventory,{...bound,node:process.version,platform:process.platform,arch:process.arch,browser:process.env.RELEASE_BROWSER||null,runnerImage:process.env.ImageVersion||null,...(fs.existsSync('toolchain-evidence.json')?{toolchain:JSON.parse(fs.readFileSync('toolchain-evidence.json','utf8'))}:{})});fs.writeFileSync('release-manifest.json',JSON.stringify(m,null,2));console.log(m.artifactDigest)}
 else if(cmd==='verify'){const m=JSON.parse(fs.readFileSync('release-manifest.json'));verifyBound(m);verifyManifest('dist',m,revision,lock,inventory);console.log(m.artifactDigest)}
 else if(cmd==='bind-report'){const m=JSON.parse(fs.readFileSync('release-manifest.json'));verifyBound(m);verifyManifest('dist',m,revision,lock,inventory);const r=JSON.parse(fs.readFileSync('validation.json'));assert.deepEqual(r.counts,{});r.artifactDigest=m.artifactDigest;fs.writeFileSync('validation.json',JSON.stringify(r,null,2))}
 else if(cmd==='aggregate'){const m=JSON.parse(fs.readFileSync('release-manifest.json'));verifyBound(m);verifyManifest('dist',m,revision,lock,inventory);const reports=args.map(p=>JSON.parse(fs.readFileSync(p)));const r=validateShards(reports,JSON.parse(inventory),process.env.BASE||'',4,m.artifactDigest);fs.writeFileSync('release-validation.json',JSON.stringify(r,null,2));const combined=structuredClone(reports[0]);combined.checks.browser=reports.flatMap(x=>x.checks.browser).sort((a,b)=>a.url.localeCompare(b.url));delete combined.checks.browserShard;combined.checks.browserShards=r.shards;fs.writeFileSync('validation.json',JSON.stringify(combined,null,2));console.log(JSON.stringify(r))}
 else throw Error('Unknown release contract command');
}
