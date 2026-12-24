import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {rows,origin,base} from './lib/inventory.mjs';
const dir='evidence/granular-knowledge';
const read=n=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const m=read('manifest.json'),routing=read('routing.json');
const counts={resources:0,sections:0,passages:0,source_blocks:0,omitted_blocks:0,citation_markers:0,citation_occurrences:0,reference_links:0,oversize_atomic_passages:0};
const sections=new Set(),passages=new Set(),citations=new Set(),sourceRoutes=new Map();
assert.equal(Object.keys(m.resources).length,rows.length);
for(const [name,meta] of Object.entries(m.artifacts)){
 const bytes=fs.readFileSync(path.join(dir,name));assert.equal(sha(bytes),meta.sha256);assert.equal(bytes.length,meta.bytes);
}
for(const r of rows){
 const meta=m.resources[r.id];assert.ok(meta,r.id);
 const shard=read(meta.path);assert.equal(shard.resource.resource_id,r.id);assert.equal(shard.resource.canonical_url,origin+base+'/'+r.route);
 assert.equal(shard.resource.content_sha256,sha(r.body));assert.equal(shard.resource.revision,meta.revision);
 const $=load(fs.readFileSync('dist/'+r.route+'index.html','utf8'));
 const anchors=new Map();for(const e of $('[id]').toArray()){const id=$(e).attr('id');anchors.set(id,(anchors.get(id)??0)+1)}
 const sectionMap=new Map(shard.sections.map(s=>[s.section_id,s])),passageMap=new Map(shard.passages.map(p=>[p.passage_id,p]));
 for(const s of shard.sections){
  assert.ok(!sections.has(s.section_id));sections.add(s.section_id);assert.equal(routing.by_section[s.section_id],r.id);
  if(s.anchor!==null)assert.equal(anchors.get(s.anchor),1,r.id+'#'+s.anchor);
  if(s.parent_section_id)assert.ok(sectionMap.has(s.parent_section_id));
  for(const id of s.passage_ids)assert.equal(passageMap.get(id)?.section_id,s.section_id);
 }
 for(const p of shard.passages){
  assert.ok(!passages.has(p.passage_id));passages.add(p.passage_id);assert.equal(routing.by_passage[p.passage_id],r.id);
  assert.ok(sectionMap.get(p.section_id)?.passage_ids.includes(p.passage_id));
  assert.equal(r.body.slice(p.locator.start_offset,p.locator.end_offset),p.text);assert.equal(sha(p.text),p.content_hash);
 }
 for(const c of [...shard.citation_occurrences,...shard.reference_links]){
  const p=passageMap.get(c.passage_id);assert.ok(p);assert.ok(p.blocks.some(b=>b.locator.start_offset<=c.locator.start_offset&&c.locator.end_offset<=b.locator.end_offset));
  if(c.occurrence_id){assert.ok(!citations.has(c.occurrence_id));citations.add(c.occurrence_id);assert.equal(r.body.slice(c.locator.start_offset,c.locator.end_offset),c.marker)}
  if(c.source_id){const x=sourceRoutes.get(c.source_id)??{citation_passage_ids:new Set(),link_passage_ids:new Set()};sourceRoutes.set(c.source_id,x);x[c.occurrence_id?'citation_passage_ids':'link_passage_ids'].add(c.passage_id)}
 }
 counts.resources++;for(const [k,v] of Object.entries(shard.counts))counts[k]+=v;
}
assert.deepEqual(counts,m.counts);assert.equal(Object.keys(routing.by_section).length,sections.size);assert.equal(Object.keys(routing.by_passage).length,passages.size);
assert.equal(Object.keys(routing.by_source).length,sourceRoutes.size);
for(const [id,x] of sourceRoutes)for(const k of Object.keys(x))assert.deepEqual([...x[k]].sort(),[...routing.by_source[id][k]].sort());
console.log('GRANULAR_VALIDATED '+JSON.stringify({snapshot:m.snapshot_sha256,...counts,source_routes:sourceRoutes.size}));
