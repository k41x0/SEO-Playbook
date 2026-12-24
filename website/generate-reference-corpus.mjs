import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {rows,base,origin} from './lib/inventory.mjs';
import {buildReferenceCorpus,assertCorpusIntegrity,assertCorpusReady,renderReferencePreview} from './lib/reference-corpus.mjs';
const output='evidence/reference-corpus';
const args=process.argv.slice(2);
if(args.some(x=>!['--check','--require-ready'].includes(x))||new Set(args).size!==args.length)throw Error('Usage: node generate-reference-corpus.mjs [--check] [--require-ready]');
const registry=JSON.parse(fs.readFileSync('reference-source-registry.json','utf8'));
const reviewPolicy=JSON.parse(fs.readFileSync('reference-marker-review.json','utf8'));
const corpus=assertCorpusIntegrity(buildReferenceCorpus(rows,registry,reviewPolicy));
const source_commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(corpus.review.resource_issues.some(x=>x.kind==='prohibited_link'))throw Error('Restricted URL detected; do not generate artifacts');
if(args.includes('--require-ready'))assertCorpusReady(corpus);
const snapshot={...corpus,source_commit};
const outputs={
  'corpus.json':JSON.stringify(snapshot,null,2)+'\n',
  'review.json':JSON.stringify({schema_version:corpus.schema_version,source_commit,counts:corpus.counts,...corpus.review},null,2)+'\n',
  'index.html':renderReferencePreview(corpus,{base,origin}),
};
if(args.includes('--check')){
  for(const [name,content] of Object.entries(outputs)){
    if(fs.readFileSync(path.join(output,name),'utf8')!==content)throw Error('Reference corpus mismatch: '+name);
  }
}else{
  fs.mkdirSync(output,{recursive:true});
  for(const [name,content] of Object.entries(outputs))fs.writeFileSync(path.join(output,name),content);
}
console.log('[reference-corpus] review candidate',JSON.stringify(corpus.counts));
