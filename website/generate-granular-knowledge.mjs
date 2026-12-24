import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {rows,origin,base} from './lib/inventory.mjs';
import {renderContent,parseKnowledgeSource} from './lib/content.mjs';
import {prepareReferencePublication} from './lib/reference-publication.mjs';
import {representResource} from './lib/granular-core.mjs';

const hash=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const blob=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s,'utf8').digest('hex');
const json=x=>JSON.stringify(x,null,2)+'\n';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const restricted=/(?:K41-Origin|k41x0)\/k41-core|concept-registry\.md|\bGC-\d{3}\b/i;
const restrictedReview=JSON.parse(fs.readFileSync('granular-restricted-review.json','utf8'));
const inputNames=['reference-source-registry.json','reference-marker-review.json','reference-corpus.schema.json'];
const schemaName='granular-knowledge.schema.json';
const implementationNames=['granular-restricted-review.json','lib/granular-core.mjs','lib/content.mjs','lib/inventory.mjs','lib/identity.mjs','lib/reference-corpus.mjs','lib/reference-publication.mjs','generate-granular-knowledge.mjs','package-lock.json','identity.json',schemaName];
const args=process.argv.slice(2);
if(args.length>1||args.some(x=>x!=='--check'))throw Error('Usage: node generate-granular-knowledge.mjs [--check]');
const inputs=inputNames.map(n=>fs.readFileSync(n,'utf8'));
const impl=Object.fromEntries(implementationNames.map(n=>[n,hash(fs.readFileSync(n,'utf8'))]));
const reference=prepareReferencePublication(rows,...inputs);
const corpus=reference.corpus;
const byResource=new Map(corpus.resources.map(r=>[r.resource_id,r]));
if(byResource.size!==rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Resource inventory mismatch');
const group=records=>{
 const out=new Map(rows.map(r=>[r.id,[]]));
 for(const x of records){if(!out.has(x.resource_id))throw Error('Unknown resource in reference corpus');out.get(x.resource_id).push(x)}
 return out;
};
if(!Array.isArray(restrictedReview.blocks)||restrictedReview.blocks.some(x=>!byResource.has(x.resource_id)))throw Error('Invalid restricted block review');
const markers=group(corpus.citation_marker_audit),mappings=group(corpus.reference_mappings),excluded=group(corpus.excluded_non_citation_markers);
const artifacts=new Map(),resources={},sectionRoutes={},passageRoutes={},sourceRoutes={},counts={resources:0,sections:0,passages:0,source_blocks:0,omitted_blocks:0,citation_markers:0,citation_occurrences:0,reference_links:0,oversize_atomic_passages:0};
for(const row of [...rows].sort((a,b)=>cmp(a.id,b.id))){
 const r=byResource.get(row.id);
 if(!r||r.source_path!==row.f||r.route!==row.route||r.resource_revision!==blob(row.body))throw Error('Reference/source revision mismatch: '+row.id);
 const {source,tree}=parseKnowledgeSource(row.body);
 let observed;
 const $=await renderContent(row,{onStructure:x=>{observed=x}});
 if(!observed||observed.source!==source)throw Error('Renderer/parser mismatch: '+row.id);
 const anchors=new Map();
 for(const e of $('[id]').toArray()){const id=$(e).attr('id');anchors.set(id,(anchors.get(id)??0)+1)}
 const record=representResource({resource:r,body:row.body,normalized:source,tree,headings:observed.headings,anchorExists:a=>anchors.get(a)===1,markers:markers.get(row.id),mappings:mappings.get(row.id),excluded:excluded.get(row.id),hash,origin,base,restrictedReview:restrictedReview.blocks.filter(x=>x.resource_id===row.id)});
 const file='resources/'+row.id.replace(':','-')+'.json';
 const body=json(record);
 if(restricted.test(body))throw Error('Restricted data in '+file);
 artifacts.set(file,body);
 resources[row.id]={path:file,revision:r.resource_revision,sha256:hash(body),counts:record.counts};
 for(const s of record.sections){if(Object.hasOwn(sectionRoutes,s.section_id))throw Error('Duplicate section');sectionRoutes[s.section_id]=row.id}
 for(const p of record.passages){if(Object.hasOwn(passageRoutes,p.passage_id))throw Error('Duplicate passage');passageRoutes[p.passage_id]=row.id}
 for(const c of [...record.citation_occurrences,...record.reference_links]){
  if(!c.source_id)continue;
  const a=sourceRoutes[c.source_id]??(sourceRoutes[c.source_id]={citation_passage_ids:[],link_passage_ids:[]});
  const dest=Object.hasOwn(c,'occurrence_id')?a.citation_passage_ids:a.link_passage_ids;
  if(!dest.includes(c.passage_id))dest.push(c.passage_id);
 }
 counts.resources++;
 for(const [k,v] of Object.entries(record.counts))counts[k]+=v;
}
if(counts.resources!==corpus.counts.resources||counts.citation_markers!==corpus.counts.citation_markers||counts.reference_links!==corpus.counts.reference_mappings||counts.citation_occurrences!==corpus.citation_marker_audit.reduce((n,m)=>n+m.reference_ids.length,0))throw Error('Global representation coverage mismatch');
const knownSources=new Set(corpus.sources.map(s=>s.source_id));
for(const id of Object.keys(sourceRoutes))if(!knownSources.has(id))throw Error('Unknown source route');
artifacts.set('routing.json',json({schema_version:'1.0.0',by_section:sectionRoutes,by_passage:passageRoutes,by_source:sourceRoutes}));
artifacts.set('schema.json',json(JSON.parse(fs.readFileSync(schemaName,'utf8'))));
const source_commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/.test(source_commit))throw Error('Missing commit provenance');
const manifest={schema_version:'1.0.0',status:'derived-candidate',repository:'k41x0/SEO-Playbook',source_commit,derivation:'markdown-ast-block-v1',locator_unit:'UTF-16 code units; 1-based lines; half-open offsets',origin,base,reference_snapshot_sha256:reference.manifest.snapshot_sha256,implementation_sha256:impl,counts,resources,artifacts:Object.fromEntries([...artifacts].map(([n,s])=>[n,{sha256:hash(s),bytes:Buffer.byteLength(s)}])),limitations:['No passage-to-concept inference or claim-support assessment.','No ranked retrieval, deployment, or independent private evaluation.','Sections use renderer heading anchors; the opening section has no synthetic public fragment.','Nested AST blocks remain intact; oversized atomic blocks are retained.']};
manifest.snapshot_sha256=hash(JSON.stringify([manifest.derivation,origin,base,manifest.reference_snapshot_sha256,impl,manifest.artifacts]));
artifacts.set('manifest.json',json(manifest));
const out=path.resolve('evidence/granular-knowledge');
const walk=(dir,prefix='')=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const name=prefix+e.name;if(e.isSymbolicLink())throw Error('Unexpected symlink');return e.isDirectory()?walk(path.join(dir,e.name),name+'/'):[name]});
if(args.includes('--check')){
 if(JSON.stringify(walk(out).sort())!==JSON.stringify([...artifacts.keys()].sort()))throw Error('Artifact inventory mismatch');
 for(const [n,s] of artifacts)if(fs.readFileSync(path.join(out,n),'utf8')!==s)throw Error('Artifact mismatch: '+n);
}else{
 fs.mkdirSync(path.dirname(out),{recursive:true});
 const stage=fs.mkdtempSync(path.join(path.dirname(out),'.granular-stage-')),backup=out+'.previous';
 if(fs.existsSync(backup)){fs.rmSync(stage,{recursive:true,force:true});throw Error('Previous generation backup exists; inspect before retry')}
 let moved=false;
 try{
  for(const [n,s] of artifacts){const target=path.join(stage,n);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,s)}
  if(fs.existsSync(out)){fs.renameSync(out,backup);moved=true}
  fs.renameSync(stage,out);
 }catch(e){if(moved&&!fs.existsSync(out))fs.renameSync(backup,out);throw e}
 finally{fs.rmSync(stage,{recursive:true,force:true})}
 if(moved)fs.rmSync(backup,{recursive:true,force:true});
}
console.log('[granular-knowledge]',manifest.snapshot_sha256,JSON.stringify(counts));
