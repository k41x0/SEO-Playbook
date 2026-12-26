import crypto from 'node:crypto';
import path from 'node:path';
import {unified} from 'unified';
import parse from 'remark-parse';
import gfm from 'remark-gfm';
import math from 'remark-math';

// SP-027 candidate: public inputs only. A matching URL is a review candidate,
// not proof that editions, works, or source identities are equivalent.
const parser=unified().use(parse).use(gfm).use(math);
const sha=(s)=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const ident=(prefix,...parts)=>prefix+sha(JSON.stringify(parts));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const text=(n)=>n.type==='text'||n.type==='inlineCode'?n.value:(n.children??[]).map(text).join('');
const slice=(body,n)=>body.slice(n.position.start.offset,n.position.end.offset);
const loc=(n)=>({start_line:n.position.start.line,end_line:n.position.end.line,start_offset:n.position.start.offset,end_offset:n.position.end.offset});
const blob=(body)=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(body)+'\0').update(body,'utf8').digest('hex');
const titleKey=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const prohibited=s=>/(?:github\.com|raw\.githubusercontent\.com|api\.github\.com)\/(?:repos\/)?(?:k41x0|k41-origin)\/k41-core(?:[\/#?]|$)|(?:^|\/)concept-registry\.md(?:[?#]|$)/i.test(s);
const headingKind=n=>{
  if(n.type!=='heading')return null;
  const h=text(n).replace(/^\d+(?:\.\d+)*[.)]?\s+/,'').trim();
  if(/^(references|bibliography|sources)$/i.test(h))return 'reference';
  if(/^(further reading|additional reading|recommended reading)$/i.test(h))return 'further_reading';
  return null;
};
function walk(n,fn){
  if(fn(n)===false)return;
  for(const c of n.children??[])walk(c,fn);
}
function externalUrl(value){
  if(typeof value!=='string'||prohibited(value))return false;
  try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}
}
function targetOf(raw,r,byPath){
  if(prohibited(raw))return {kind:'prohibited_link'};
  if(externalUrl(raw))return {kind:'external_url',cited_url:raw};
  if(/^[A-Za-z][A-Za-z0-9+.-]*:|^\/\//.test(raw))return {kind:'unsupported_link',cited_url:raw};
  const match=raw.match(/^([^?#]*)(.*)$/);
  if(!match)return {kind:'unresolved_internal',cited_url:raw};
  let target;
  try{
    const name=decodeURIComponent(match[1]);
    target=name?path.posix.normalize(path.posix.join(path.posix.dirname(r.f),name)):r.f;
  }catch{return {kind:'unresolved_internal',cited_url:raw};}
  const record=byPath.get(target);
  return record?{kind:'internal_resource',target_resource_id:record.id,cited_url:raw}:{kind:'unresolved_internal',cited_url:raw};
}
// remark-gfm may synthesize literal autolink/text nodes without positions.
// Recover their exact raw range within the nearest positioned ancestor in
// document order. Never silently attach an invented source locator.
function locatedWalk(root,body,fn){
  let cursor=root.position?.start.offset??0;
  const position=(start,end)=>({start_line:body.slice(0,start).split('\n').length,end_line:body.slice(0,end).split('\n').length,start_offset:start,end_offset:end});
  function visit(n,bound){
    const own=n.position?loc(n):null;
    const scope=own??bound;
    let at=own;
    if(!at&&['text','link','footnoteReference','linkReference'].includes(n.type)){
      const literal=text(n)||n.url||'';
      if(literal&&scope){
        const offset=body.indexOf(literal,Math.max(cursor,scope.start_offset));
        if(offset>=0&&offset+literal.length<=scope.end_offset)at=position(offset,offset+literal.length);
      }
    }
    const descend=fn(n,at,scope);
    if(descend!==false)for(const c of n.children??[])visit(c,scope);
    if(at)cursor=Math.max(cursor,at.end_offset);
  }
  visit(root,root.position?loc(root):null);
}
function links(n,body,definitions){
  const out=[];
  locatedWalk(n,body,(x,at,scope)=>{
    if(['code','inlineCode','math','inlineMath','html','image','imageReference'].includes(x.type))return false;
    if(x.type==='link'||x.type==='linkReference'){
      const target=x.type==='link'?x:definitions.get(x.identifier);
      out.push({url:target?.url??null,title:text(x),original_link:at?body.slice(at.start_offset,at.end_offset):null,locator:at,unlocated_context:at?null:scope});
      return false;
    }
  });
  return out;
}
function citationMarkers(n,body){
  const out=[];
  locatedWalk(n,body,(x,at,scope)=>{
    if(['code','inlineCode','math','inlineMath','html','link','linkReference','image','imageReference','definition','footnoteDefinition'].includes(x.type))return false;
    if(x.type==='footnoteReference'){
      out.push({namespace:'footnote',local_number:String(x.identifier),marker:at?body.slice(at.start_offset,at.end_offset):'[^'+x.identifier+']',locator:at,unlocated_context:at?null:scope});
      return false;
    }
    if(x.type==='text'){
      const raw=at?body.slice(at.start_offset,at.end_offset):x.value;
      for(const m of raw.matchAll(/(?<!\\)\[(\d+(?:\s*[,;–-]\s*\d+)*)\]/g)){
        const offset=at?at.start_offset+m.index:null;
        const line=offset===null?null:body.slice(0,offset).split('\n').length;
        out.push({namespace:'numbered',local_number:/^\d+$/.test(m[1])?m[1]:null,marker:m[0],locator:offset===null?null:{start_line:line,end_line:line,start_offset:offset,end_offset:offset+m[0].length},unlocated_context:at?null:scope});
      }
    }
  });
  return out;
}
function loadRegistry(registry){
  if(registry?.schema_version!=='1.0.0'||!Array.isArray(registry.sources))throw Error('Invalid source registry');
  const ids=new Set(),urls=new Map();
  for(const source of registry.sources){
    if(!/^SRC-\d{6,}$/.test(source.source_id)||ids.has(source.source_id)||typeof source.title!=='string'||!source.title.trim()||!externalUrl(source.url)||!Array.isArray(source.match_urls)||!source.match_urls.includes(source.url))throw Error('Invalid reviewed source identity');
    ids.add(source.source_id);
    for(const url of source.match_urls){
      if(!externalUrl(url)||urls.has(url))throw Error('Ambiguous or invalid registry URL: '+url);
      urls.set(url,source);
    }
  }
  return urls;
}
export function buildReferenceCorpus(resources,registry,reviewPolicy={non_citation_markers:[]}){
  if(!Array.isArray(reviewPolicy.non_citation_markers))throw Error('Invalid marker review policy');
  const exclusionKey=m=>JSON.stringify([m.resource_id,m.resource_revision,m.marker,m.start_offset]);
  const exclusions=new Map(reviewPolicy.non_citation_markers.map(m=>[exclusionKey(m),m]));
  if(exclusions.size!==reviewPolicy.non_citation_markers.length||[...exclusions.values()].some(m=>!m.rationale||!Number.isInteger(m.start_offset)))throw Error('Invalid or duplicate marker exclusion');
  const usedExclusions=new Set(),excluded_markers=[];
  const approved=loadRegistry(registry);
  const exclusionsByUrl=new Map((registry.excluded_contextual_urls??[]).map(e=>[e.url,e]));
  if(exclusionsByUrl.size!==(registry.excluded_contextual_urls??[]).length||[...exclusionsByUrl.values()].some(e=>approved.has(e.url)||!externalUrl(e.url)||!e.reason||!Array.isArray(e.titles)))throw Error('Invalid contextual URL disposition');
  const byPath=new Map(resources.map(r=>[r.f,r])), ids=new Set(resources.map(r=>r.id));
  if(byPath.size!==resources.length||ids.size!==resources.length||resources.some(r=>typeof r.body!=='string'||!r.f||!r.id||!['root','domain','topic'].includes(r.type)))throw Error('Invalid public resource inventory');
  const resourceRecords=[],entries=[],mappings=[],markers=[],contextual=[],notes=[],review=[],candidates=new Map(),entryIds=new Set(),mappingIds=new Set();
  const issue=(r,kind,details)=>review.push({resource_id:r.id,kind,...details});
  function mapLinks(r,entry,items,kind){
    const targets=[],occurrences=new Map();
    for(const item of items){
      if(!item.locator){issue(r,'unlocated_reference_link',{entry_id:entry.entry_id,context:item.unlocated_context,cited_url:item.url});continue;}
      if(!item.url){issue(r,'unresolved_link_definition',{entry_id:entry.entry_id,locator:item.locator});continue;}
      const target=targetOf(item.url,r,byPath);
      if(target.kind==='prohibited_link'){issue(r,'prohibited_link',{entry_id:entry.entry_id,locator:item.locator});continue;}
      const occurrence=occurrences.get(item.url)??0;
      occurrences.set(item.url,occurrence+1);
      const mapping={reference_id:ident('REF-',entry.entry_id,item.url,occurrence),entry_id:entry.entry_id,resource_id:r.id,resource_revision:entry.resource_revision,reference_kind:kind,link_title:item.title,original_link:item.original_link,locator:item.locator,...target};
      if(mappingIds.has(mapping.reference_id))throw Error('Duplicate mapping '+mapping.reference_id);
      mappingIds.add(mapping.reference_id);
      if(target.kind==='external_url'){
        const candidate_id=ident('URL-',target.cited_url);
        const known=approved.get(target.cited_url);
        mapping.candidate_id=candidate_id;
        mapping.source_id=known?.source_id??null;
        if(!candidates.has(candidate_id))candidates.set(candidate_id,{candidate_id,cited_url:target.cited_url,source_id:known?.source_id??null,titles:new Set(),resource_ids:new Set(),reference_ids:[],formal_uses:0,contextual_uses:0});
        const excluded=exclusionsByUrl.get(target.cited_url);
        if(excluded)mapping.context_disposition=excluded.disposition;
        const c=candidates.get(candidate_id);
        if(item.title.trim()&&item.title!==target.cited_url)c.titles.add(item.title.trim());
        c.resource_ids.add(r.id);c.reference_ids.push(mapping.reference_id);
        if(kind==='contextual_external_unreviewed')c.contextual_uses++;else c.formal_uses++;
      }else if(target.kind!=='internal_resource')issue(r,target.kind,{entry_id:entry.entry_id,locator:item.locator,cited_url:item.url});
      mappings.push(mapping);targets.push(mapping.reference_id);
    }
    return targets;
  }
  for(const r of [...resources].sort((a,b)=>compare(a.id,b.id))){
    const tree=parser.parse(r.body), revision=blob(r.body), definitions=new Map(),local=new Map(),bodyNodes=[];
    walk(tree,n=>{if(n.type==='definition'&&!definitions.has(n.identifier))definitions.set(n.identifier,n)});
    resourceRecords.push({resource_id:r.id,resource_type:r.type,source_path:r.f,resource_revision:revision,content_sha256:sha(r.body),title:r.h1??r.title,route:r.route??''});
    let section=null,depth=0,currentHeading=null,hasReferences=false;
    function entry(n,kind,namespace=null,number=null){
      const original=slice(r.body,n);
      let entry_id=ident('ENTRY-',r.id,namespace??kind,number??sha(original),number===null?n.position.start.offset:null);
      if(entryIds.has(entry_id)){
        issue(r,'duplicate_local_number',{namespace,local_number:number,locator:loc(n)});
        entry_id=ident('ENTRY-DUP-',entry_id,n.position.start.offset,sha(original));
      }
      entryIds.add(entry_id);
      const rec={entry_id,resource_id:r.id,resource_revision:revision,reference_kind:kind,namespace,local_number:number,original_text:original,heading:currentHeading,locator:loc(n)};
      const dates=[...new Set([...original.matchAll(/\baccessed\s+(\d{4}-\d{2}-\d{2})\b/gi)].map(m=>m[1]))];
      if(dates.length===1)rec.accessed_at=dates[0];
      if(dates.length>1)issue(r,'ambiguous_access_date',{entry_id,dates});
      const found=links(n,r.body,definitions);
      rec.reference_ids=mapLinks(r,rec,found,kind);
      const ownMappings=mappings.slice(mappings.length-rec.reference_ids.length);
      rec.all_targets_resolved=found.length>0&&found.length===rec.reference_ids.length&&ownMappings.every(x=>x.kind==='external_url'||x.kind==='internal_resource');
      if(!found.length)issue(r,'reference_without_resolved_locator',{entry_id,locator:loc(n)});
      if(namespace&&number!==null){
        const key=namespace+':'+number;
        if(local.has(key)){
          issue(r,'duplicate_local_number',{namespace,local_number:number,entry_id});
          local.get(key).ambiguous=true;rec.ambiguous=true;
        }else local.set(key,rec);
      }
      entries.push(rec);
    }
    for(const n of tree.children){
      if(n.type==='heading'){
        const kind=headingKind(n);
        if(section&&n.depth<=depth)section=null;
        currentHeading=text(n);
        if(kind){section=kind;depth=n.depth;if(kind==='reference')hasReferences=true;}
        continue;
      }
      if(n.type==='footnoteDefinition'){
        entry(n,'footnote','footnote',String(n.identifier));continue;
      }
      if(n.type==='definition')continue;
      if(section){
        if(n.type==='list'){
          for(const item of n.children){
            const raw=slice(r.body,item);
            const literal=raw.match(/^\s*(\d+)[.)]\s+/);
            if(n.ordered&&!literal)issue(r,'unreadable_local_number',{locator:loc(item)});
            entry(item,section==='further_reading'?'further_reading':n.ordered?'numbered_reference':'unnumbered_reference',n.ordered?'numbered':null,literal?.[1]??null);
          }
        }else if(links(n,r.body,definitions).length){
          entry(n,section==='further_reading'?'further_reading':'unnumbered_reference');
        }else{
          notes.push({resource_id:r.id,heading:currentHeading,original_text:slice(r.body,n),locator:loc(n)});
        }
        continue;
      }
      bodyNodes.push(n);
      // Contextual external links are discovered, not asserted evidence support.
      for(const item of links(n,r.body,definitions)){
        if(!item.url)continue;
        if(!item.locator){issue(r,'unlocated_contextual_link',{context:item.unlocated_context,cited_url:item.url});continue;}
        const target=targetOf(item.url,r,byPath);
        if(target.kind==='prohibited_link'){issue(r,'prohibited_link',{locator:item.locator});continue;}
        if(target.kind!=='external_url')continue;
        const entry_id=ident('CONTEXT-',r.id,item.locator.start_offset,item.url);
        const rec={entry_id,resource_id:r.id,resource_revision:revision,reference_kind:'contextual_external_unreviewed',namespace:null,local_number:null,original_text:item.original_link,heading:currentHeading,locator:item.locator};
        const refs=mapLinks(r,rec,[item],rec.reference_kind);
        contextual.push({...rec,reference_ids:refs});
      }
    }
    if(r.type==='topic'&&!hasReferences)issue(r,'chapter_missing_reference_section',{});
    for(const n of bodyNodes){
      for(const m of citationMarkers(n,r.body)){
        const key=exclusionKey({resource_id:r.id,resource_revision:revision,marker:m.marker,start_offset:m.locator?.start_offset});
        if(exclusions.has(key)){
          usedExclusions.add(key);excluded_markers.push({resource_id:r.id,resource_revision:revision,...m,rationale:exclusions.get(key).rationale});continue;
        }
        const target=m.local_number===null?null:local.get(m.namespace+':'+m.local_number);
        const status=!m.locator?'unlocated_marker':!target?'unresolved':target.ambiguous?'ambiguous_entry':target.reference_ids.length&&target.all_targets_resolved?'resolved_entry':'entry_without_resolved_target';
        markers.push({resource_id:r.id,resource_revision:revision,...m,entry_id:target?.entry_id??null,reference_ids:target?.reference_ids??[],status});
        if(status!=='resolved_entry')issue(r,'unresolved_citation_marker',{marker:m.marker,locator:m.locator,status});
      }
    }
  }
  if(usedExclusions.size!==exclusions.size)throw Error('Stale or unused non-citation marker review; reconcile source revision');
  const candidate_sources=[...candidates.values()].sort((a,b)=>compare(a.candidate_id,b.candidate_id)).map(c=>{
    const titles=[...c.titles].sort(compare),distinct=new Set(titles.map(titleKey));
    const known=approved.get(c.cited_url),excluded=exclusionsByUrl.get(c.cited_url);
    const expected=known?.observed_titles_by_url?.[c.cited_url]??excluded?.titles;
    const titlesMatch=Array.isArray(expected)&&JSON.stringify([...expected].sort(compare))===JSON.stringify(titles);
    const disposition=c.source_id?(titlesMatch?'reviewed_identity':'review_title_evidence'):excluded&&c.formal_uses===0&&titlesMatch?'reviewed_non_source_context':'unreviewed_url_candidate';
    return {...c,titles,resource_ids:[...c.resource_ids].sort(compare),identity_status:disposition,title_variants:distinct.size>1,...(excluded?{context_disposition:excluded.disposition}:{})};
  });
  const sources=registry.sources.map(s=>({...s})).sort((a,b)=>compare(a.source_id,b.source_id));
  const usedSources=new Set(candidate_sources.map(c=>c.source_id).filter(Boolean));
  const sourceReview=candidate_sources.filter(c=>!['reviewed_identity','reviewed_non_source_context'].includes(c.identity_status)).map(c=>({candidate_id:c.candidate_id,cited_url:c.cited_url,source_id:c.source_id,kind:c.identity_status,titles:c.titles}));
  const seenUrls=new Set(candidate_sources.map(c=>c.cited_url));
  // Retain persistent registry IDs even when usage is removed, but do not publish unused identities.
  for(const [url,excluded] of exclusionsByUrl)if(!seenUrls.has(url))sourceReview.push({cited_url:url,kind:'stale_contextual_disposition',titles:excluded.titles});
  const counts={resources:resources.length,chapters:resources.filter(r=>r.type==='topic').length,reference_entries:entries.length,contextual_entries:contextual.length,reference_mappings:mappings.length,external_url_candidates:candidate_sources.length,reviewed_source_ids:sources.length,used_reviewed_source_ids:usedSources.size,reviewed_non_source_context_urls:candidate_sources.filter(c=>c.identity_status==='reviewed_non_source_context').length,citation_markers:markers.length,excluded_non_citation_markers:excluded_markers.length,unresolved_markers:markers.filter(m=>m.status!=='resolved_entry').length,resource_review_items:review.length,source_review_items:sourceReview.length};
  // No claim that citation presence demonstrates entailment, source health or freshness.
  return {schema_version:'1.0.0',status:registry.status==='reviewed-citation-inventory'&&!review.length&&!sourceReview.length?'citation-inventory-reviewed':'review-candidate',counts,resources:resourceRecords,sources,candidate_sources,reference_entries:entries,contextual_entries:contextual,reference_mappings:mappings,citation_marker_audit:markers,excluded_non_citation_markers:excluded_markers,reference_section_notes:notes,review:{resource_issues:review,source_identity_queue:sourceReview},limitations:['Source records identify cited documents or locators; only explicitly reviewed aliases are consolidated. Distinct records are not necessarily distinct intellectual works or editions.','Contextual links are not verified evidence roles.','Original metadata is preserved; optional fields require review.','Passage-level citation occurrences belong to the next knowledge representation stage.','No external-source verification or claim-support certification is performed.']};
}

export function assertCorpusIntegrity(corpus){
  const resources=new Set(corpus.resources.map(r=>r.resource_id)),sourceIds=new Set(corpus.sources.map(r=>r.source_id)),candidateIds=new Set(corpus.candidate_sources.map(r=>r.candidate_id));
  const allEntries=[...corpus.reference_entries,...corpus.contextual_entries],entries=new Map(allEntries.map(x=>[x.entry_id,x])),mappings=new Map(corpus.reference_mappings.map(x=>[x.reference_id,x]));
  if(entries.size!==allEntries.length||mappings.size!==corpus.reference_mappings.length||resources.size!==corpus.resources.length)throw Error('Duplicate corpus IDs');
  for(const c of corpus.candidate_sources){
    if(!externalUrl(c.cited_url)||c.source_id&&!sourceIds.has(c.source_id)||c.reference_ids.some(id=>mappings.get(id)?.candidate_id!==c.candidate_id||mappings.get(id)?.source_id!==c.source_id)||c.resource_ids.some(id=>!resources.has(id)))throw Error('Orphan or inconsistent source candidate');
  }
  for(const e of entries.values()){
    if(!resources.has(e.resource_id)||e.reference_ids.some(id=>mappings.get(id)?.entry_id!==e.entry_id))throw Error('Orphan reference entry');
  }
  for(const m of mappings.values()){
    if(!resources.has(m.resource_id)||!entries.has(m.entry_id)||m.source_id&&!sourceIds.has(m.source_id)||m.candidate_id&&!candidateIds.has(m.candidate_id)||m.kind==='internal_resource'&&!resources.has(m.target_resource_id))throw Error('Orphan reference mapping');
  }
  for(const m of corpus.citation_marker_audit){
    if(!resources.has(m.resource_id)||m.entry_id&&!entries.has(m.entry_id)||m.reference_ids.some(id=>!mappings.has(id)))throw Error('Orphan citation marker');
  }
  return corpus;
}

export function assertCorpusReady(corpus){
  assertCorpusIntegrity(corpus);
  if(corpus.status!=='citation-inventory-reviewed'||corpus.counts.unresolved_markers||corpus.review.resource_issues.length||corpus.review.source_identity_queue.length){
    const {resource_issues,source_identity_queue}=corpus.review;
    throw Error('Reference Corpus review is incomplete: '+JSON.stringify({status:corpus.status,unresolved_markers:corpus.counts.unresolved_markers,resource_issues,source_identity_queue}));
  }
  const resourceById=new Map(corpus.resources.map(r=>[r.resource_id,r]));
  const entryById=new Map([...corpus.reference_entries,...corpus.contextual_entries].map(e=>[e.entry_id,e]));
  const candidates=new Map(corpus.candidate_sources.map(c=>[c.candidate_id,c]));
  const sourceById=new Map(corpus.sources.map(s=>[s.source_id,s]));
  const allIds=new Set();
  for(const s of corpus.sources){
    if(allIds.has(s.source_id)||!s.title||!s.match_urls.includes(s.url)||!s.observed_titles_by_url||!s.match_urls.every(u=>Array.isArray(s.observed_titles_by_url[u])))throw Error('Invalid reviewed source contract');
    allIds.add(s.source_id);
  }
  if(corpus.resources.some(r=>!r.title||!r.source_path||!/^[a-f0-9]{40}$/.test(r.resource_revision)||!/^[a-f0-9]{64}$/.test(r.content_sha256)))throw Error('Invalid resource provenance');
  for(const m of corpus.reference_mappings){
    if(m.resource_revision!==resourceById.get(m.resource_id)?.resource_revision||entryById.get(m.entry_id)?.resource_id!==m.resource_id)throw Error('Reference provenance mismatch');
    if(m.kind==='external_url'){
      const c=candidates.get(m.candidate_id);
      if(!c||c.cited_url!==m.cited_url)throw Error('Missing source locator');
      if(m.source_id){
        if(c.identity_status!=='reviewed_identity'||!sourceById.get(m.source_id)?.match_urls.includes(m.cited_url))throw Error('Unreviewed source locator');
      }else if(m.reference_kind!=='contextual_external_unreviewed'||c.identity_status!=='reviewed_non_source_context')throw Error('Unresolved formal source identity');
    }else if(m.kind!=='internal_resource')throw Error('Unresolved reference target');
  }
  for(const m of corpus.citation_marker_audit)if(m.status!=='resolved_entry'||!m.locator||!m.entry_id||!m.reference_ids.length)throw Error('Unresolved citation');
  return corpus;
}

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderReferencePreview(corpus,{base='/SEO-Playbook',origin='https://k41x0.github.io'}={}){
  if(!/^https:\/\/[^/]+$/.test(origin)||!/^((\/[A-Za-z0-9-]+)*)$/.test(base))throw Error('Invalid preview origin or base');
  const resources=new Map(corpus.resources.map(r=>[r.resource_id,r])),used=new Map();
  for(const c of corpus.candidate_sources){
    if(!c.source_id)continue;
    if(!used.has(c.source_id))used.set(c.source_id,new Set());
    for(const id of c.resource_ids)used.get(c.source_id).add(id);
  }
  const sourceList=corpus.sources.filter(s=>used.has(s.source_id)).sort((a,b)=>compare(titleKey(a.title),titleKey(b.title))).map(s=>'<li><h2><a href="'+escape(s.url)+'">'+escape(s.title)+'</a></h2><p>Linked or cited by:</p><ul>'+[...used.get(s.source_id)].sort(compare).map(id=>{const r=resources.get(id);return '<li><a href="'+escape(origin+base+'/'+r.route)+'">'+escape(r.title)+'</a></li>'}).join('')+'</ul></li>').join('');
  const title='SEO References & Research Sources | k41',description='Explore the research papers, technical standards, official documentation, and other sources referenced throughout SEO Playbook by k41.';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>'+escape(title)+'</title><meta name="description" content="'+escape(description)+'"></head><body><main><h1>'+escape(title)+'</h1><p>Follow the evidence. This review preview lists only identities recorded in the reviewed registry, not every source cited in the Playbook. A reference does not certify that every claim is supported or that a source is current.</p><p>'+escape(corpus.counts.external_url_candidates)+' exact URL candidates; '+escape(corpus.counts.used_reviewed_source_ids)+' reviewed source identities in use. Full corpus review is pending.</p><ol>'+sourceList+'</ol><p><a href="'+escape(origin+base+'/')+'">Browse SEO Playbook</a></p></main></body></html>\n';
}
