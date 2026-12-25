import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {prepare,rank,tokenize} from './assets/search-engine.mjs';
import {hydrateIndex,rankIndexed,groupPassages,autocomplete,prefixSuggestions,typoSuggestions} from './assets/structured-search-engine.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const fixturePath='evaluation/search-judgments.json',fixture=read(fixturePath);
const records=read('dist/assets/search-index.json'),legacy=prepare(records);
const scopes=Object.fromEntries(['resource','passage','reference'].map(k=>[k,hydrateIndex(read('dist/assets/structured-'+k+'.json'))]));
const discovery=read('dist/assets/structured-discovery.json'),manifest=read('dist/assets/structured-search-manifest.json');
const expected={exact:20,technical:20,natural:20,section_phrase:15,typo_prefix:15,reference:10};
assert.equal(fixture.queries.length,100);assert.equal(new Set(fixture.queries.map(q=>q.id)).size,100);
for(const [k,n] of Object.entries(expected))assert.equal(fixture.queries.filter(q=>q.category===k).length,n);
const score=(ids,judgments)=>{
 const rel=Object.entries(judgments).filter(([,v])=>v>0),gain=v=>2**v-1,discount=i=>Math.log2(i+2);
 const first=ids.slice(0,10).findIndex(id=>(judgments[id]??0)>0);
 const dcg=ids.slice(0,10).reduce((n,id,i)=>n+gain(judgments[id]??0)/discount(i),0);
 const ideal=rel.map(([,v])=>v).sort((a,b)=>b-a).slice(0,10).reduce((n,v,i)=>n+gain(v)/discount(i),0);
 return {mrr10:first<0?0:1/(first+1),ndcg10:ideal?dcg/ideal:0,recall20:rel.length?ids.slice(0,20).filter(id=>(judgments[id]??0)>0).length/rel.length:0};
};
const resultIds=(r,scope)=>r.map(x=>scope==='passage'?x.r.resource_id:x.r.id);
const idsByScope={resource:new Set(records.map(r=>r.id)),reference:new Set(scopes.reference.records.map(r=>r.id))};
const samples=[];
for(const q of fixture.queries){
 const targets=Object.keys(q.judgments),target=targets.find(id=>q.judgments[id]===3);
 assert.ok(target&&targets.every(id=>idsByScope[q.scope==='reference'?'reference':'resource'].has(id)),q.id);
 const old=q.scope==='reference'?null:rank(legacy,q.query);
 const candidateCommon=q.scope==='reference'?null:rankIndexed(scopes.resource,q.query,'',{legacy:true});
 // Comparable resource-mode scores are the legacy-preserving mode. The
 // actual default mode is measured separately, including phrase behavior.
 const actualResource=q.scope==='reference'?null:rankIndexed(scopes.resource,q.query);
 const raw=rankIndexed(scopes[q.scope],q.query);
 const actual=q.scope==='passage'?groupPassages(raw):raw;
 const baseIds=old?resultIds(old,'resource'):null,commonIds=candidateCommon?resultIds(candidateCommon,'resource'):null,actualIds=resultIds(actual,q.scope);
 const result={id:q.id,category:q.category,query:q.query,scope:q.scope,judgments:q.judgments,baseline:baseIds?score(baseIds,q.judgments):null,parity_control:commonIds?score(commonIds,q.judgments):null,actual_resource:actualResource?score(resultIds(actualResource,'resource'),q.judgments):null,candidate:score(actualIds,q.judgments),baseline_top20:baseIds?.slice(0,20)??null,candidate_top20:actualIds.slice(0,20)};
 if(q.category==='exact'){result.exact=actualIds[0]===target;assert.ok(result.exact,q.id)}
 if(q.expected_heading){
  const needle=tokenize(q.expected_heading).join(' ');
  const eligible=scopes.passage.records.filter(r=>r.resource_id===target&&tokenize(r.title).join(' ').includes(needle));
  assert.ok(eligible.length,q.id+' expected authored heading missing');
  const eligibleIds=new Set(eligible.map(r=>r.id));
  result.section_hit_top20=actual.slice(0,20).some(x=>eligibleIds.has(x.r.id));
  result.section_target_exists=true;
 }
 if(q.expected_recovery){
  const completions=autocomplete({vocabulary:discovery.vocabularies[q.scope]},q.query);
  const recovery=actual.length?[]:[...new Set([...prefixSuggestions(scopes[q.scope],q.query),...typoSuggestions(scopes[q.scope],q.query)])].slice(0,6);
  result.suggestions=[...new Set([...completions,...recovery])];
  result.suggestion_hit=result.suggestions.includes(q.expected_recovery);
  // User chooses the intended suggestion; no oracle substitution if absent.
  result.assisted=result.suggestion_hit?score(resultIds(rankIndexed(scopes[q.scope],q.expected_recovery),q.scope),q.judgments):result.candidate;
 }
 samples.push(result);
}
const average=(rs,key)=>{const x=rs.map(r=>r[key]).filter(Boolean);return x.length?Object.fromEntries(['mrr10','ndcg10','recall20'].map(k=>[k,x.reduce((n,r)=>n+r[k],0)/x.length])):null};
const aggregate=rs=>({n:rs.length,baseline:average(rs,'baseline'),parity_control:average(rs,'parity_control'),actual_resource:average(rs,'actual_resource'),candidate:average(rs,'candidate'),assisted:average(rs,'assisted'),exact:rs.filter(r=>r.exact).length,section_hits:rs.filter(r=>r.section_hit_top20).length,suggestion_hits:rs.filter(r=>r.suggestion_hit).length});
const comparable=samples.filter(r=>r.baseline),overall=aggregate(comparable),categories=Object.fromEntries(Object.keys(expected).map(k=>[k,aggregate(samples.filter(r=>r.category===k))]));
for(const k of ['mrr10','ndcg10','recall20'])assert.ok(Math.abs(overall.baseline[k]-overall.parity_control[k])<1e-12,'Legacy parity control '+k);
for(const key of ['mrr10','ndcg10','recall20'])assert.ok(overall.candidate[key]+1e-12>=overall.baseline[key],'Comparable relevance regression '+key);
assert.equal(categories.exact.exact,20);assert.equal(categories.section_phrase.section_hits,15);assert.equal(categories.typo_prefix.suggestion_hits,15);
const report={scope:fixture.method,judgment_sha256:crypto.createHash('sha256').update(fs.readFileSync(fixturePath)).digest('hex'),granular_snapshot_sha256:manifest.granular_snapshot_sha256,judged_queries:samples.length,comparable_resource_queries:90,comparable:overall,categories,all_candidate:average(samples,'candidate'),samples};
fs.writeFileSync('evidence/structured-search/relevance.json',JSON.stringify(report,null,2)+'\n');
console.log('RELEVANCE '+JSON.stringify({...report,samples:undefined}));
