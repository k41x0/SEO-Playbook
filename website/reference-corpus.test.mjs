import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReferenceCorpus,assertCorpusIntegrity,assertCorpusReady,renderReferencePreview} from './lib/reference-corpus.mjs';
const empty={schema_version:'1.0.0',sources:[]};
const make=(body,id='topic:01.1',f='01-Test/01.1-Test.md')=>({id,f,body,type:'topic',title:'Test',route:'test/test/'});
test('numbered entries retain multi-source and internal targets, exact URL and dates',()=>{
  const first=make('# Test\n\nClaim [1][2]. [Other](https://example.org/context?q=1#part).\n\n## References\n\n1. Org. [A](https://example.org/a#one) and [B](https://example.org/b). Accessed 2026-12-01.\n2. [Other chapter](01.2-Other.md).\n');
  const second=make('# Other\n\n## References\n\n1. [Another A title](https://example.org/a#one). Accessed 2026-12-02.\n','topic:01.2','01-Test/01.2-Other.md');
  const result=assertCorpusIntegrity(buildReferenceCorpus([first,second],empty));
  assert.equal(result.counts.reference_entries,3);
  assert.equal(result.counts.external_url_candidates,3);
  assert.equal(result.counts.unresolved_markers,0);
  assert.equal(result.reference_entries[0].reference_ids.length,2);
  assert.equal(result.reference_entries[0].accessed_at,'2026-12-01');
  assert.equal(result.reference_entries[2].accessed_at,'2026-12-02');
  const a=result.candidate_sources.find(x=>x.cited_url==='https://example.org/a#one');
  assert.equal(a.source_id,null);assert.equal(a.resource_ids.length,2);assert.equal(a.title_variants,true);
  assert.ok(result.reference_mappings.some(x=>x.kind==='internal_resource'&&x.target_resource_id==='topic:01.2'));
  assert.equal(result.contextual_entries.length,1);
  assert.deepEqual(result,buildReferenceCorpus([second,first],empty));
});
test('footnotes and unresolved markers are distinguishable from code',()=>{
  const r=make('# Test\n\nClaim[^1] and missing [9]. '+String.fromCharCode(96)+'[99]'+String.fromCharCode(96)+'\n\n## References\n\n[^1]: [Evidence](https://example.org/doc).\n');
  const corpus=assertCorpusIntegrity(buildReferenceCorpus([r],empty));
  assert.equal(corpus.reference_entries[0].namespace,'footnote');
  assert.equal(corpus.citation_marker_audit.length,2);
  assert.equal(corpus.counts.unresolved_markers,1);
  assert.ok(corpus.review.resource_issues.some(x=>x.kind==='unresolved_citation_marker'&&x.marker==='[9]'));
});
test('source IDs are explicit, exact fragments are preserved, preview escapes titles',()=>{
  const registry={schema_version:'1.0.0',sources:[{source_id:'SRC-000001',title:'A & B <sample>',url:'https://example.org/doc#one',match_urls:['https://example.org/doc#one']}]};
  const r=make('# Test\n\n[1] [2]\n\n## References\n\n1. [One](https://example.org/doc#one).\n2. [Two](https://example.org/doc#two).\n');
  const c=assertCorpusIntegrity(buildReferenceCorpus([r],registry));
  assert.equal(c.counts.external_url_candidates,2);assert.equal(c.counts.used_reviewed_source_ids,1);
  assert.ok(c.candidate_sources.find(x=>x.cited_url.endsWith('#two')).source_id===null);
  const html=renderReferencePreview(c);
  assert.match(html,/A &amp; B &lt;sample&gt;/);assert.match(html,/noindex/);assert.doesNotMatch(html,/doc#two/);
  assert.throws(()=>buildReferenceCorpus([r],{schema_version:'1.0.0',sources:[registry.sources[0],{...registry.sources[0],source_id:'SRC-000002'}]}),/Ambiguous/);
});
test('plain reference notes and internal references do not mint external source IDs',()=>{
  const root={id:'root',f:'README.md',body:'# Root\n',title:'Root',type:'root',route:''};
  const hub={id:'domain:01',f:'01-Test/README.md',body:'# Hub\n\n## References\n\nEditorial note.\n\n- [Root](../README.md)\n',title:'Hub',type:'domain',route:'test/'};
  const c=assertCorpusIntegrity(buildReferenceCorpus([root,hub],empty));
  assert.equal(c.counts.external_url_candidates,0);assert.equal(c.reference_section_notes.length,1);
  assert.equal(c.reference_mappings[0].target_resource_id,'root');
});

test('duplicate local numbers remain auditable and unresolved targets cannot pass',()=>{
  const duplicate=make('# Test\n\nClaim [1].\n\n## References\n\n1. [A](https://example.org/a).\n1. [B](https://example.org/b).\n');
  const c=assertCorpusIntegrity(buildReferenceCorpus([duplicate],empty));
  assert.equal(c.reference_entries.length,2);
  assert.equal(c.citation_marker_audit[0].status,'ambiguous_entry');
  const missing=make('# Test\n\nClaim [1].\n\n## References\n\n1. [Unresolved](missing.md).\n');
  const d=assertCorpusIntegrity(buildReferenceCorpus([missing],empty));
  assert.equal(d.counts.unresolved_markers,1);
  assert.equal(d.citation_marker_audit[0].status,'entry_without_resolved_target');
});

test('GFM bare URL receives a source-backed locator',()=>{
  const r=make('# Test\n\nSee https://example.org/context and https://example.org/context. Claim [1].\n\n## References\n\n1. Org. [A](https://example.org/a). See https://example.org/other.\n');
  const c=assertCorpusIntegrity(buildReferenceCorpus([r],empty));
  assert.equal(c.counts.contextual_entries,2);
  assert.equal(c.reference_entries[0].reference_ids.length,2);
  assert.equal(c.counts.unresolved_markers,0);
  for(const m of c.reference_mappings)assert.equal(r.body.slice(m.locator.start_offset,m.locator.end_offset),m.original_link);
  assert.notEqual(c.contextual_entries[0].locator.start_offset,c.contextual_entries[1].locator.start_offset);
});

test('reviewed non-citation exclusions are exact and revision-bound',()=>{
  const r=make('# Test\n\nGrades [3,0,2,1,0]. Claim [1].\n\n## References\n\n1. [A](https://example.org/a).\n');
  const c=buildReferenceCorpus([r],empty);
  const marker=c.citation_marker_audit.find(x=>x.marker==='[3,0,2,1,0]');
  const review={non_citation_markers:[{resource_id:r.id,resource_revision:c.resources[0].resource_revision,marker:marker.marker,start_offset:marker.locator.start_offset,rationale:'Illustrative grades'}]};
  const d=assertCorpusIntegrity(buildReferenceCorpus([r],empty,review));
  assert.equal(d.counts.excluded_non_citation_markers,1);assert.equal(d.counts.unresolved_markers,0);
  assert.throws(()=>buildReferenceCorpus([{...r,body:r.body+'Changed\n'}],empty,review),/Stale or unused/);
});

test('reviewed identity gate rejects new titles or formal reuse of excluded context',()=>{
  const registry={schema_version:'1.0.0',status:'reviewed-citation-inventory',sources:[{source_id:'SRC-000001',title:'A',url:'https://example.org/a',match_urls:['https://example.org/a'],observed_titles_by_url:{'https://example.org/a':['A']}}],excluded_contextual_urls:[{url:'https://example.org/example',titles:[],disposition:'illustrative_example_url',reason:'Illustration'}]};
  const r=make('# Test\n\nClaim [1]. See https://example.org/example.\n\n## References\n\n1. [A](https://example.org/a).\n');
  const c=assertCorpusReady(buildReferenceCorpus([r],registry));
  assert.equal(c.counts.reviewed_non_source_context_urls,1);
  assert.equal(c.counts.source_review_items,0);
  assert.throws(()=>assertCorpusReady(buildReferenceCorpus([{...r,body:r.body.replace('[A]','[New title]')}],registry)),error=>error.message.includes('Reference Corpus review is incomplete')&&error.message.includes('review_title_evidence')&&error.message.includes('https://example.org/a')&&error.message.includes('New title'));
  assert.throws(()=>assertCorpusReady(buildReferenceCorpus([{...r,body:r.body.replace('https://example.org/a','https://example.org/new')}],registry)),/unreviewed_url_candidate/);
  assert.throws(()=>assertCorpusReady(buildReferenceCorpus([{...r,body:r.body.replace('Claim [1]','Claim [9]')}],registry)),/unresolved_citation_marker/);
  assert.throws(()=>assertCorpusReady(buildReferenceCorpus([{...r,body:r.body+'2. https://example.org/example\n'}],registry)),/review is incomplete/);
});
test('numbered reference mapping identity survives preceding prose changes',()=>{
  const r=make('# Test\n\nClaim [1].\n\n## References\n\n1. [A](https://example.org/a).\n');
  const before=buildReferenceCorpus([r],empty);
  const after=buildReferenceCorpus([{...r,body:r.body.replace('Claim','Longer preceding prose. Claim')}],empty);
  assert.equal(before.reference_mappings[0].reference_id,after.reference_mappings[0].reference_id);
  assert.notEqual(before.resources[0].resource_revision,after.resources[0].resource_revision);
});
