import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {parseKnowledgeSource,renderContent} from './lib/content.mjs';
import {representResource} from './lib/granular-core.mjs';
import {buildReferenceCorpus,assertCorpusIntegrity} from './lib/reference-corpus.mjs';
const hash=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const empty={schema_version:'1.0.0',sources:[]};
async function fixture(body){
 const row={id:'topic:99.1',type:'topic',f:'99-Test/99.1-Test.md',title:'Title',route:'test/test/',body};
 const corpus=assertCorpusIntegrity(buildReferenceCorpus([row],empty));
 const {source,tree}=parseKnowledgeSource(body);
 let observed;const $=await renderContent(row,{onStructure:x=>observed=x});
 const input={resource:corpus.resources[0],body,normalized:source,tree,headings:observed.headings,anchorExists:a=>$('[id]').toArray().filter(e=>$(e).attr('id')===a).length===1,markers:corpus.citation_marker_audit,mappings:corpus.reference_mappings,excluded:corpus.excluded_non_citation_markers,hash,origin:'https://example.org',base:''};
 return {input,result:representResource(input)};
}
test('actual renderer anchors, hierarchy, repeated headings and source locators',async()=>{
 const body='# Title\n\nIntro.\n\n## Same\n\nFirst.\n\n### Nested\n\nNested text.\n\n## Same\n\nLast.\n\n## References\n\n1. [A](https://example.org/a)\n';
 const {input,result:r}=await fixture(body);
 assert.deepEqual(r.sections.map(s=>s.anchor),[null,'same','nested','same-1','references']);
 assert.equal(r.sections[2].parent_section_id,r.sections[1].section_id);
 assert.equal(r.sections[3].parent_section_id,r.sections[0].section_id);
 assert.equal(r.sections.at(-1).role,'reference');
 for(const p of r.passages)assert.equal(body.slice(p.locator.start_offset,p.locator.end_offset),p.text);
 assert.throws(()=>representResource({...input,anchorExists:()=>false}),/Missing published heading/);
});
test('multi-target citation and contextual link are distinct; stable IDs across preceding edits',async()=>{
 const body='# Title\n\nIntro.\n\n## Evidence\n\nClaim [1]. See [context](https://example.org/c).\n\n## References\n\n1. [A](https://example.org/a) and [B](https://example.org/b).\n';
 const {result:r}=await fixture(body),{result:s}=await fixture(body.replace('Intro.','Longer introduction.'));
 assert.equal(r.citation_occurrences.length,2);
 assert.equal(r.reference_links.length,3);
 assert.equal(r.citation_occurrences[0].passage_id,r.citation_occurrences[1].passage_id);
 assert.deepEqual(r.citation_occurrences.map(x=>x.occurrence_id),s.citation_occurrences.map(x=>x.occurrence_id));
 assert.equal(r.reference_links.filter(x=>x.role==='contextual_link').length,1);
 assert.notEqual(r.resource.revision,s.resource.revision);
});
test('atomic oversized code, table and normalized math retain raw source spans',async()=>{
 const body='# Title\n\n## Example\n\n'+['word '.repeat(360),''].join('\n')+'\n| A | B |\n|---|---|\n| x | y |\n\n  \\[\n x=1\n  \\]\n\n~~~js\n'+('const a = 1;\n'.repeat(180))+'~~~\n\n## References\n\n1. [A](https://example.org/a)\n';
 const {result:r}=await fixture(body);
 assert.ok(r.passages.some(p=>p.oversize_atomic&&p.blocks.length===1&&p.block_types.includes('code')));
 assert.ok(r.passages.some(p=>p.block_types.includes('table')));
 assert.ok(r.passages.some(p=>p.block_types.includes('math')&&p.text.includes('\\[')));
});
