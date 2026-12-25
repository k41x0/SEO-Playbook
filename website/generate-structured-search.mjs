import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {load} from 'cheerio';
import {observeLinks} from './lib/link-evidence.mjs';
import {rows,origin as siteOrigin,base as siteBase} from './lib/inventory.mjs';
import {buildIndex,rankIndexed,groupPassages,compactIndex,hydrateIndex,decodePosting} from './assets/structured-search-engine.mjs';
import {prepare,rank,tokenize} from './assets/search-engine.mjs';

const check=process.argv.includes('--check');
if(process.argv.slice(2).some(a=>a!=='--check'))throw Error('Usage: node generate-structured-search.mjs [--check]');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const root='evidence/granular-knowledge';
const readJSON=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const manifest=readJSON(path.join(root,'manifest.json'));
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(manifest.source_commit,commit,'Regenerate granular corpus at current commit');
execFileSync(process.execPath,['validate-granular-knowledge.mjs'],{stdio:'inherit'});
const records=readJSON('dist/assets/search-index.json');
const references=readJSON('dist/assets/reference-sources.json');
const referenceManifest=readJSON('dist/assets/reference-manifest.json');
assert.equal(referenceManifest.snapshot_sha256,manifest.reference_snapshot_sha256);
assert.equal(records.length,manifest.counts.resources);
const resourceMap=new Map(records.map(r=>[r.id,r]));
const route=readJSON(path.join(root,'routing.json'));
const passageRecords=[],sourceRecords=[],roleCounts={};
const sourcesByPassage=new Map();
for(const [id,ids] of Object.entries(route.by_source)){
 for(const pid of ids.citation_passage_ids){const x=sourcesByPassage.get(pid)??[];x.push(id);sourcesByPassage.set(pid,x)}
}
const base=new URL(manifest.origin+manifest.base+'/').pathname.replace(/\/$/,'');
for(const [id,meta] of Object.entries(manifest.resources)){
 const shard=readJSON(path.join(root,meta.path)),r=resourceMap.get(id);assert.ok(r,id);
 const sections=new Map(shard.sections.map(s=>[s.section_id,s]));
 for(const p of shard.passages){
  roleCounts[p.role]=(roleCounts[p.role]??0)+1;
  if(p.role!=='content'||!p.search_text.trim())continue;
  const s=sections.get(p.section_id);assert.ok(s);
  const headings=[];let cursor=s;
  while(cursor&&cursor.anchor!==null){headings.unshift(cursor.heading);cursor=sections.get(cursor.parent_section_id)}
  const u=new URL(shard.resource.canonical_url);
  assert.equal(u.pathname,r.url);
  const url=u.pathname+(s.anchor?'#'+encodeURIComponent(s.anchor):'');
  passageRecords.push({id:p.passage_id,resource_id:id,arc:r.arc,title:s.anchor?s.heading:shard.resource.title,label:r.title,headings:headings.join(' '),description:r.description??'',text:p.search_text,url,section_id:s.section_id,source_ids:[...(sourcesByPassage.get(p.passage_id)??[])].sort(),locator:p.locator});
 }
}
assert.equal(Object.values(roleCounts).reduce((a,b)=>a+b,0),manifest.counts.passages);
for(const s of references.sources){
 const routing=route.by_source[s.source_id];assert.ok(routing,s.source_id);
 const cited=new Set([...routing.citation_passage_ids,...routing.link_passage_ids].map(id=>route.by_passage[id]));
 const related=[...cited].map(id=>{const r=resourceMap.get(id);assert.ok(r,id);return r});
 const sourceHost=new URL(s.url).hostname;
 sourceRecords.push({id:s.source_id,title:s.title,label:s.publisher??sourceHost,description:'Cited or linked in '+related.length+' knowledge resources.',headings:Object.values(s.observed_titles_by_url).flat().join(' '),text:[s.title,s.publisher,s.url,...(s.match_urls??[]),...(s.attribution_as_cited??[]),...related.map(r=>r.title)].filter(Boolean).join('\n'),url:base+'/references/#'+s.source_id.toLowerCase(),source_url:s.url,arcs:[...new Set(related.map(r=>r.arc).filter(Boolean))].sort(),resource_ids:[...cited].sort()});
}
assert.equal(sourceRecords.length,manifest.counts.source_routes??Object.keys(route.by_source).length);
// Related-resource discovery is restricted to authored contextual/related
// hyperlinks observed in final HTML, never inferred private graph edges.
const sourceByPath=new Map(rows.map(r=>[siteBase+'/'+r.route,r]));
const relatedById=new Map();
for(const r of rows.filter(r=>r.type==='topic')){
 const $=load(fs.readFileSync('dist/'+r.route+'index.html','utf8'));
 const observed=observeLinks($,r,sourceByPath,siteOrigin,siteBase);
 assert.equal(observed.privateReferences.length,0);
 const targets=new Map();
 for(const x of observed.observations){
  if(!['body-link','related'].includes(x.kind)||!x.anchor||x.targetId===r.id||resourceMap.get(x.targetId)?.type!=='topic')continue;
  const target=resourceMap.get(x.targetId),old=targets.get(x.targetId);
  const candidate={id:x.targetId,title:target.label,url:target.url,anchor:x.anchor,relationship:x.kind,source_section:x.section};
  if(!old||old.relationship!=='related'&&x.kind==='related')targets.set(x.targetId,candidate);
 }
 relatedById.set(r.id,[...targets.values()].sort((a,b)=>Number(b.relationship==='related')-Number(a.relationship==='related')||a.id.localeCompare(b.id)).slice(0,5));
}
const indices={resource:buildIndex(records,'resource'),passage:buildIndex(passageRecords,'passage'),reference:buildIndex(sourceRecords,'reference')};
const restricted=/(?:K41-Origin|k41x0)\/k41-core|concept-registry\.md|\bGC-\d{3}\b/i;
const outputs=new Map(),wireStats={};
for(const [kind,index] of Object.entries(indices)){
 const original=Buffer.from(JSON.stringify(index));
 assert.ok(!restricted.test(original.toString()),'Restricted data in search '+kind);
 const compact=Buffer.from(JSON.stringify(compactIndex(index)));
 const rawZip=gzipSync(original,{level:9}),compactZip=gzipSync(compact,{level:9});
 const useCompact=compactZip.length<rawZip.length;
 const payload=useCompact?compact:original,zipped=useCompact?compactZip:rawZip;
 const restored=hydrateIndex(JSON.parse(payload));
 assert.deepEqual(restored.records,index.records);
 assert.deepEqual(restored.vocabulary,index.vocabulary);
 // Complete lossless posting reconciliation, not just sampled queries.
 if(useCompact){
  for(const term of index.vocabulary){
   assert.deepEqual(decodePosting(restored.postings[term]),index.postings[term],kind+': '+term);
  }
 }
 wireStats[kind]={original_gzip:rawZip.length,optimized_gzip:zipped.length,original_json:original.length,optimized_json:payload.length,format:useCompact?'delta-varint-v1':'json-v1'};
 outputs.set('structured-'+kind+'.json',payload);
 outputs.set('structured-'+kind+'.bin',zipped);
}
// Small, independent autocomplete and editorial adjacency payload, loaded
// on typing or result display; never require a full passage index to suggest.
const suggest=Buffer.from(JSON.stringify({schema_version:'1.0.0',vocabularies:Object.fromEntries(Object.entries(indices).map(([k,i])=>[k,i.vocabulary.filter(t=>/^[\p{L}\p{N}]{2,32}$/u.test(t))])),related:Object.fromEntries(relatedById)}));
assert.ok(!restricted.test(suggest.toString()));
outputs.set('structured-discovery.json',suggest);
outputs.set('structured-discovery.bin',gzipSync(suggest,{level:9}));
for(const name of ['structured-search-engine.mjs','structured-search.js','structured-search-transport.mjs','structured-search-overlay.js'])outputs.set(name,fs.readFileSync('assets/'+name));
const indexManifest={schema_version:'1.0.0',status:'candidate',granular_snapshot_sha256:manifest.snapshot_sha256,reference_snapshot_sha256:manifest.reference_snapshot_sha256,counts:{resources:records.length,passages:passageRecords.length,references:sourceRecords.length,all_passage_roles:roleCounts,related_resources:relatedById.size,related_edges:[...relatedById.values()].reduce((n,x)=>n+x.length,0)},wire:wireStats,artifacts:Object.fromEntries([...outputs].map(([n,b])=>[n,{sha256:sha(b),bytes:b.length}]))};
outputs.set('structured-search-manifest.json',Buffer.from(JSON.stringify(indexManifest,null,2)+'\n'));
// The baseline is evaluated on exactly the same (corrected) public records.
// This is parity and coverage evidence, not a relevance-judgment benchmark.
const old=prepare(records);
const querySet=[...new Set(['BM25','semantic search','robots.txt','HTTP/2','TF-IDF','heading hierarchy','search intent','ranking','canonicalization','retrieval','notarealqueryzz',...records.filter(r=>r.id.includes(':')).map(r=>r.id.split(':')[1]),...records.flatMap(r=>{const tokens=tokenize(r.title);return [tokens.slice(0,2).join(' '),tokens.at(-1)]}).filter(Boolean)])];
let parity=0;
const select=x=>x.map(v=>[v.r.id,v.score,v.exact]);
for(const q of querySet)for(const arc of ['', '04','07']){
 assert.deepEqual(select(rankIndexed(indices.resource,q,arc,{legacy:true})),select(rank(old,q,arc)),q+' / '+arc);parity++;
}
let exact=0;for(const r of records.filter(r=>r.id.includes(':'))){
 assert.equal(rankIndexed(indices.resource,r.id)[0]?.r.id,r.id);assert.equal(rankIndexed(indices.resource,r.id.split(':')[1],r.arc)[0]?.r.id,r.id);exact++;
}
for(const s of sourceRecords)assert.equal(rankIndexed(indices.reference,s.id)[0]?.r.id,s.id);
assert.ok(groupPassages(rankIndexed(indices.passage,'BM25')).length);
const timingQueries=['BM25','semantic search','robots.txt','HTTP/2','TF-IDF','heading hierarchy','search intent','ranking','canonicalization','retrieval'];
const measure=fn=>{const samples=[];for(let i=0;i<5;i++){const t=performance.now();for(let j=0;j<10;j++)for(const q of timingQueries)fn(q);samples.push((performance.now()-t)/(10*timingQueries.length))}return samples.sort((a,b)=>a-b)[2]};
const report={wire:wireStats,scope:'deterministic parity/coverage and local Node microbenchmark, not judged relevance or browser latency',parity_cases:parity,exact_resources:exact,exact_references:sourceRecords.length,index:indexManifest,legacy_gzip_bytes:fs.statSync('dist/assets/search-index.bin').size,node_median_ms_per_query:{legacy:measure(q=>rank(old,q)),inverted:measure(q=>rankIndexed(indices.resource,q,'',{legacy:true}))}};
const file='evidence/structured-search/standalone-control.html';
const evidenceDir='evidence/structured-search';
if(!check)fs.mkdirSync(evidenceDir,{recursive:true});
let html=fs.readFileSync(evidenceDir+'/legacy-search.html','utf8').replace(' data-search-overlay','');
const selectMarkup='<div id="search-completions" role="group" aria-label="Autocomplete suggestions" hidden></div><p id="search-completion-status" role="status"></p><label for="search-kind">Search scope</label><select id="search-kind"><option value="resource">Chapters and Arcs</option><option value="passage">Sections and passages</option><option value="reference">Reference sources</option></select>';
if(!html.includes('id="search-kind"')){
 // Standalone controls are local benchmark fixtures only; never published.
 assert.ok(html.includes('<label for="arc-filter">'));assert.ok(html.includes('<p id="status" role="status"></p>'));
 html=html.replace('id="query" type="search"','id="query" type="search" autocomplete="off" aria-controls="search-completions"').replace('<label for="arc-filter">',selectMarkup+'<label for="arc-filter">').replace('<p id="status" role="status"></p>','<p id="status" role="status"></p><div id="search-suggestions" role="group" aria-label="Suggested search terms"></div>').replace('src="'+base+'/assets/search.js"','src="'+base+'/assets/structured-search.js"');
}
assert.ok(html.includes('src="'+base+'/assets/structured-search.js"'));
if(check){
 for(const [n,b] of outputs)assert.ok(fs.readFileSync('dist/assets/'+n).equals(b),'Search artifact mismatch '+n);
 assert.equal(fs.readFileSync(file,'utf8'),html);
}else{
 for(const [n,b] of outputs)fs.writeFileSync('dist/assets/'+n,b);
 fs.writeFileSync(file,html);
 fs.mkdirSync('evidence/structured-search',{recursive:true});
 fs.writeFileSync('evidence/structured-search/report.json',JSON.stringify(report,null,2)+'\n');
}
console.log('STRUCTURED_SEARCH '+JSON.stringify({counts:indexManifest.counts,parity_cases:parity,exact_resources:exact,exact_references:sourceRecords.length,legacy_gzip_bytes:report.legacy_gzip_bytes,wire:wireStats,bytes:Object.fromEntries([...outputs].filter(([n])=>n.endsWith('.bin')).map(([n,b])=>[n,b.length])),node_median_ms_per_query:report.node_median_ms_per_query}));
