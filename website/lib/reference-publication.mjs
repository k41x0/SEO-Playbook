import crypto from 'node:crypto';
import {load} from 'cheerio';
import {buildReferenceCorpus,assertCorpusReady} from './reference-corpus.mjs';
import {referenceSourceTypes,referenceSourceType} from './reference-source-types.mjs';
const hash=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const json=x=>JSON.stringify(x)+'\n';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const norm=s=>s.normalize('NFKC').toLowerCase().trim();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const restricted=/(?:K41-Origin|k41x0)\/k41-core|concept-registry\.md|\bGC-\d{3}\b/i;
export const referenceAssets=['reference-manifest.json','reference-sources.json','reference-mappings.json','reference-corpus-schema.json'];
export function prepareReferencePublication(rows,registryText,reviewText,schemaText){
 const registry=JSON.parse(registryText),review=JSON.parse(reviewText),schema=JSON.parse(schemaText);
 const corpus=assertCorpusReady(buildReferenceCorpus(rows,registry,review));
 const used=new Set(corpus.candidate_sources.filter(c=>c.source_id).map(c=>c.source_id));
 const sources=corpus.sources.filter(s=>used.has(s.source_id));
 const snapshot_sha256=hash(JSON.stringify([corpus.resources.map(r=>[r.resource_id,r.resource_revision,r.content_sha256]),hash(registryText),hash(reviewText),hash(schemaText)]));
 const common={schema_version:'1.0.0',snapshot_sha256};
 const artifacts=new Map([
 ['reference-sources.json',json({...common,artifact_type:'source_registry',sources,identity_scope:registry.review.identity_policy,identity_review:{scope:registry.review.scope,alias_decisions:registry.review.alias_decisions,retained_title_matches:registry.review.retained_title_matches}})],
 ['reference-mappings.json',json({...common,artifact_type:'reference_mappings',resources:corpus.resources,reference_entries:corpus.reference_entries,contextual_entries:corpus.contextual_entries,reference_mappings:corpus.reference_mappings,citation_marker_audit:corpus.citation_marker_audit,excluded_non_citation_markers:corpus.excluded_non_citation_markers})],
 ['reference-corpus-schema.json',json(schema)]]);
 const manifest={...common,artifact_type:'reference_manifest',status:corpus.status,counts:corpus.counts,source_registry_sha256:hash(registryText),marker_review_sha256:hash(reviewText),artifacts:Object.fromEntries([...artifacts].map(([name,content])=>[name,{sha256:hash(content),bytes:Buffer.byteLength(content)}])),limitations:corpus.limitations};
 artifacts.set('reference-manifest.json',json(manifest));
 for(const [name,content] of artifacts)if(restricted.test(content))throw Error('Restricted data in '+name);
 return {corpus,sources,manifest,artifacts};
}
export function referenceRows(p){
 const resources=new Map(p.corpus.resources.map(r=>[r.resource_id,r]));
 const uses=new Map(p.sources.map(s=>[s.source_id,new Map()]));
 for(const m of p.corpus.reference_mappings){
  if(!m.source_id)continue;
  const byResource=uses.get(m.source_id);
  if(!byResource||!resources.has(m.resource_id))throw Error('Missing source or resource');
  const current=byResource.get(m.resource_id)??{resource:resources.get(m.resource_id),formal:false};
  if(m.reference_kind!=='contextual_external_unreviewed')current.formal=true;
  byResource.set(m.resource_id,current);
 }
 return p.sources.map(s=>({...s,uses:[...uses.get(s.source_id).values()].sort((a,b)=>cmp(a.resource.resource_id,b.resource.resource_id))})).sort((a,b)=>cmp(norm(a.title),norm(b.title))||cmp(a.source_id,b.source_id));
}
const letter=s=>{const a=norm(s).match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase();return /^[A-Z]$/.test(a??'')?a:'Other';};
const groupId=s=>'references-'+s.toLowerCase();
function groups(p){
 const out=new Map();
 for(const s of referenceRows(p)){const key=letter(s.title);if(!out.has(key))out.set(key,[]);out.get(key).push(s);}
 return [...out].sort(([a],[b])=>a==='Other'?1:b==='Other'?-1:cmp(a,b));
}
const arcId=id=>id==='root'?'':(id.match(/^(?:domain|topic):(\d{2})/)?.[1]??'');
const websites=s=>[...new Set([s.url,...s.match_urls].map(u=>new URL(u).hostname))].sort(cmp);
const option=(value,label,attrs='')=>'<option value="'+esc(value)+'"'+attrs+'>'+esc(label)+'</option>';
const resourceLabel=r=>r.resource_id==='root'?'Homepage':(r.resource_type==='domain'?'Arc ':'Chapter ')+r.resource_id.split(':')[1]+' — '+r.title;
export function renderReferences(p,base){
 const sections=groups(p),sources=sections.flatMap(([,items])=>items),count=sources.length;
 const usedResources=new Set(sources.flatMap(s=>s.uses.map(u=>u.resource.resource_id)));
 const resources=p.corpus.resources.filter(r=>usedResources.has(r.resource_id)).sort((a,b)=>a.resource_id.localeCompare(b.resource_id,'en',{numeric:true}));
 const arcs=p.corpus.resources.filter(r=>r.resource_type==='domain'&&resources.some(u=>arcId(u.resource_id)===arcId(r.resource_id))).sort((a,b)=>cmp(a.resource_id,b.resource_id));
 const hosts=[...new Set(sources.flatMap(websites))].sort(cmp),types=new Set(sources.map(referenceSourceType));
 const nav='<nav class="reference-alphabet" aria-label="Browse reference titles"><ul>'+sections.map(([key])=>'<li><a data-reference-letter="'+esc(key)+'" href="#'+groupId(key)+'" aria-label="'+esc(key==='Other'?'Other source titles':'Source titles beginning with '+key)+'">'+esc(key)+'</a></li>').join('')+'</ul></nav>';
 const list=sections.map(([key,items])=>'<section data-reference-group="'+esc(key)+'" aria-labelledby="'+groupId(key)+'"><h3 id="'+groupId(key)+'">'+esc(key)+'</h3><ul class="reference-list">'+items.map(s=>{
 const host=new URL(s.url).hostname,type=referenceSourceType(s);
 const attrs=(s.attribution_as_cited??[]).filter(x=>x.length<200&&!/[\[\]<>]/.test(x));
 const attribution=attrs.length===1?' · Attribution as cited: '+esc(attrs[0]):'';
 const aliases=s.match_urls.filter(u=>u!==s.url);
 const alternate=aliases.length?'<details class="reference-alternates"><summary>Alternate source links ('+aliases.length+')</summary><ul>'+aliases.map(u=>'<li><a data-reference-alternate href="'+esc(u)+'">'+esc(s.observed_titles_by_url[u]?.find(t=>t!==u&&!/^open author-hosted copy$/i.test(t))??s.title)+' — '+esc(new URL(u).hostname)+'</a></li>').join('')+'</ul></details>':'';
 const citing=s.uses.map(u=>'<li><a data-reference-resource="'+esc(u.resource.resource_id)+'" href="'+esc(base+'/'+u.resource.route)+'">'+esc(u.resource.title)+'</a>'+(!u.formal?' <span class="reference-context-label">(contextual link)</span>':'')+'</li>').join('');
 const formal=s.uses.filter(u=>u.formal).length,context=s.uses.length-formal;
 const id=s.source_id.toLowerCase(),ids=s.uses.map(u=>u.resource.resource_id),arcIds=[...new Set(ids.map(arcId).filter(Boolean))].sort(cmp);
 return '<li class="reference-entry" id="'+id+'" data-reference-source="'+esc(s.source_id)+'" data-reference-type="'+esc(type)+'" data-reference-websites="'+esc(websites(s).join(' '))+'" data-reference-arcs="'+esc(arcIds.join(' '))+'" data-reference-resources="'+esc(ids.join(' '))+'" data-reference-formal="'+formal+'"><div class="reference-card-top"><span class="reference-type">'+esc(type)+'</span><span class="reference-id">'+esc(s.source_id)+'</span></div><p class="reference-source-title"><a data-reference-primary href="'+esc(s.url)+'">'+esc(s.title)+'</a></p><p class="reference-meta">'+esc(s.publisher??host)+(s.publisher&&s.publisher!==host?' · '+esc(host):'')+attribution+'</p><details class="reference-citing-details"><summary>Cited or linked in '+s.uses.length+' '+(s.uses.length===1?'resource':'resources')+'</summary><p class="reference-context-label">'+formal+' formally citing · '+context+' contextual-only</p><ul class="reference-citing">'+citing+'</ul></details>'+alternate+'<div class="reference-card-actions"><a class="reference-permalink" href="#'+id+'" aria-label="Permalink to '+esc(s.source_id)+'">Permalink</a><button type="button" data-reference-copy hidden aria-label="Copy link to '+esc(s.source_id)+'">Copy link</button></div></li>';
 }).join('')+'</ul></section>').join('');
 const filters='<form class="reference-filter" data-reference-filter hidden aria-label="Filter reference directory"><details class="reference-filter-panel"><summary>Filters</summary><div class="reference-filter-fields"><label for="reference-arc">Arc</label><select id="reference-arc" aria-controls="reference-results">'+option('','All Arcs')+arcs.map(r=>option(arcId(r.resource_id),resourceLabel(r))).join('')+'</select><label for="reference-resource">Citing resource</label><select id="reference-resource" aria-controls="reference-results">'+option('','All resources')+resources.map(r=>option(r.resource_id,resourceLabel(r),' data-arc="'+esc(arcId(r.resource_id))+'"')).join('')+'</select><label for="reference-type">Source type</label><select id="reference-type" aria-controls="reference-results">'+option('','All source types')+referenceSourceTypes.filter(t=>types.has(t)).map(t=>option(t,t)).join('')+'</select><label for="reference-website">Website</label><select id="reference-website" aria-controls="reference-results">'+option('','All websites')+hosts.map(h=>option(h,h)).join('')+'</select><label for="reference-sort">Sort by</label><select id="reference-sort" aria-controls="reference-results">'+option('az','Title (A–Z)')+option('za','Title (Z–A)')+option('cited','Most formally citing resources')+'</select><button type="reset">Clear filters</button></div></details></form>';
 return '<section class="reference-workspace" data-reference-workspace aria-labelledby="reference-directory"><h2 id="reference-directory">Reference Directory</h2><p class="reference-summary"><strong>'+count+' source records</strong> · '+p.manifest.counts.reference_entries+' reference entries across '+p.manifest.counts.chapters+' Chapters and their Arc resources. Alternate locators are consolidated only when supported by citation evidence.</p><div class="reference-explorer"><div class="reference-toolbar">'+filters+nav+'</div><p class="reference-filter-status" role="status" data-reference-status aria-live="polite"></p><div class="reference-results-pane"><div id="reference-results">'+list+'<ul class="reference-list reference-ranked" data-reference-ranked hidden></ul></div><p class="reference-empty" data-reference-empty hidden>No matching references. Clear or change a filter.</p><p class="reference-copy-status" role="status" data-reference-copy-status></p></div></div><p class="reference-downloads"><strong>Machine-readable corpus:</strong> '+referenceAssets.map((name,i)=>'<a href="'+esc(base+'/assets/'+name)+'">'+['Manifest','Source registry','Reference mappings','Schema'][i]+'</a>').join(' · ')+'</p></section>';
}
export function verifyReferencePublication(p,html,readArtifact,base){
 for(const name of referenceAssets)if(readArtifact(name)!==p.artifacts.get(name))throw Error('Reference artifact mismatch: '+name);
 if(restricted.test(html))throw Error('Restricted reference on public page');
 const $=load(html),expected=groups(p).flatMap(([,items])=>items),actual=$('main [data-reference-source]').toArray();
 if(actual.length!==expected.length||new Set(actual.map(e=>$(e).attr('data-reference-source'))).size!==expected.length)throw Error('Reference page coverage mismatch');
 if($('main [data-reference-workspace] h2#reference-directory').length!==1||$('main [data-reference-workspace] input[type=search],main [data-reference-workspace] [role=search]').length)throw Error('Reference explorer heading or local search contract mismatch');
 if($('main .reference-result-count').length||$('main .reference-toolbar > .reference-filter').length!==1||$('main .reference-toolbar > .reference-alphabet').length!==1)throw Error('Reference toolbar contract mismatch');
 if($('main [data-reference-filter][hidden]').length!==1||$('main [data-reference-filter] select').length!==5)throw Error('Reference filter baseline mismatch');
 const ids=$('[id]').map((_,e)=>$(e).attr('id')).get();
 if(ids.length!==new Set(ids).size)throw Error('Duplicate reference page ID');
 for(let i=0;i<expected.length;i++){
  const s=expected[i],el=$(actual[i]),a=el.find('a[data-reference-primary]');
  if(el.attr('id')!==s.source_id.toLowerCase()||el.attr('data-reference-source')!==s.source_id||a.length!==1||a.attr('href')!==s.url||a.text()!==s.title)throw Error('Reference title or locator mismatch: '+s.source_id);
  if(el.attr('data-reference-type')!==referenceSourceType(s)||el.attr('data-reference-formal')!==String(s.uses.filter(u=>u.formal).length)||el.attr('data-reference-websites')!==websites(s).join(' ')||el.attr('data-reference-resources')!==s.uses.map(u=>u.resource.resource_id).join(' ')||el.find('a.reference-permalink').attr('href')!=='#'+s.source_id.toLowerCase()||el.find('details.reference-citing-details').length!==1)throw Error('Reference presentation metadata mismatch: '+s.source_id);
  if(JSON.stringify(el.find('a[data-reference-alternate]').map((_,e)=>$(e).attr('href')).get())!==JSON.stringify(s.match_urls.filter(u=>u!==s.url)))throw Error('Alternate locator mismatch: '+s.source_id);
  const links=el.find('a[data-reference-resource]').map((_,e)=>[$(e).attr('data-reference-resource'),$(e).attr('href')]).get();
  if(JSON.stringify(links)!==JSON.stringify(s.uses.flatMap(u=>[u.resource.resource_id,base+'/'+u.resource.route])))throw Error('Citing resource coverage mismatch: '+s.source_id);
 }
 for(const e of $('main .reference-alphabet a').toArray())if(!ids.includes($(e).attr('href')?.slice(1)))throw Error('Broken alphabet anchor');
 for(const name of referenceAssets)if($('main a[href="'+base+'/assets/'+name+'"]').length!==1)throw Error('Missing reference data link: '+name);
 return {sourceRecords:expected.length,resourceRecords:p.corpus.resources.length,referenceEntries:p.corpus.reference_entries.length,referenceMappings:p.corpus.reference_mappings.length,sourceResourceLinks:expected.reduce((n,s)=>n+s.uses.length,0),snapshot:p.manifest.snapshot_sha256,artifactBytes:Object.fromEntries([...p.artifacts].map(([name,content])=>[name,Buffer.byteLength(content)]))};
}
