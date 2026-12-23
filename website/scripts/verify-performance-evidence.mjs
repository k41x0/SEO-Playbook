import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2];
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const lab=read('lab/performance-assurance.json'),lh=read('lighthouse/lighthouse-evidence/summary.json');
const a=read('lab/release-manifest.json'),b=read('lighthouse/release-manifest.json');
assert.deepEqual(a,b);
assert.equal(a.revision,process.env.GITHUB_SHA);
for(const report of [lab,lh]){
 assert.equal(report.commit,a.revision);
 assert.equal(report.artifactDigest,a.artifactDigest);
 assert.deepEqual(report.issues,[]);
}
assert.ok(lab.samples.length>0&&lab.search.length>0);
assert.ok(lh.selection.length>0&&lh.selection.every(x=>typeof x.route==='string'));
const routes=new Set(lh.selection.map(x=>x.route));
assert.equal(lh.runs.length,routes.size*lh.profile.repeats);
for(const route of routes){
 const runs=lh.runs.filter(x=>x.route===route);
 assert.equal(new Set(runs.map(x=>x.repeat)).size,lh.profile.repeats);
 for(const run of runs)assert.ok(fs.statSync(path.join(root,'lighthouse/lighthouse-evidence',path.basename(run.file))).size>0);
}
