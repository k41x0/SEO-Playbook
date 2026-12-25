import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {rows,base} from './lib/inventory.mjs';
import {prepareReferencePublication,renderReferences,verifyReferencePublication} from './lib/reference-publication.mjs';
test('reference publication is deterministic and complete without JS',()=>{
 const input=['reference-source-registry.json','reference-marker-review.json','reference-corpus.schema.json'].map(n=>fs.readFileSync(n,'utf8'));
 const p=prepareReferencePublication(rows,...input),q=prepareReferencePublication([...rows].reverse(),...input);
 assert.deepEqual([...p.artifacts],[...q.artifacts]);
 const html='<main>'+renderReferences(p,base)+'</main>';
 const r=verifyReferencePublication(p,html,n=>p.artifacts.get(n),base);
 assert.equal(r.sourceRecords,p.manifest.counts.used_reviewed_source_ids);
 assert.equal(renderReferences(p,base),renderReferences(q,base));
 assert.match(html,/id="reference-directory"/);assert.match(html,/id="reference-arc"/);assert.match(html,/id="reference-resource"/);assert.match(html,/id="reference-type"/);assert.match(html,/id="reference-website"/);assert.match(html,/id="reference-sort"/);assert.doesNotMatch(html,/<input[^>]+type="search"/);assert.match(html,/data-reference-source="SRC-000001" data-reference-type="Official Documentation"/);
 assert.throws(()=>verifyReferencePublication(p,html.replace('data-reference-type="Official Documentation"','data-reference-type="Unclassified"'),n=>p.artifacts.get(n),base),/presentation metadata mismatch/);
 assert.equal(r.resourceRecords,rows.length);assert.ok(r.sourceResourceLinks>=r.sourceRecords);
 assert.throws(()=>verifyReferencePublication(p,html.replace('data-reference-primary','data-reference-removed'),n=>p.artifacts.get(n),base),/title or locator mismatch/);
 assert.throws(()=>verifyReferencePublication(p,html,n=>n==='reference-sources.json'?'{}':p.artifacts.get(n),base),/artifact mismatch/);
});
