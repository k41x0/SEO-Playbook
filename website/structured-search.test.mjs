import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare,rank} from './assets/search-engine.mjs';
import {buildIndex,rankIndexed,groupPassages,prefixSuggestions,typoSuggestions,editDistance,snippetParts,compactIndex,hydrateIndex,autocomplete} from './assets/structured-search-engine.mjs';
const records=[
{id:'topic:04.7',arc:'04',title:'BM25 retrieval',label:'BM25',headings:'Ranking model',description:'Field weights',text:'probabilistic retrieval BM25. robots.txt HTTP/2'},
{id:'topic:03.1',arc:'03',title:'Ranking',label:'Ranking',headings:'Ranking systems',text:'retrieval and ranking'},
{id:'topic:04.8',arc:'04',title:'Search rank',text:'robots and txt. exact phrase'},
{id:'root',arc:'',title:'Root',text:'SEO'},
].map(r=>({...r,url:'/x/'+r.id}));
test('inverted rank preserves full legacy scores and ordering',()=>{
 const old=prepare(records),next=buildIndex(records,'resource');
 for(const q of ['04.7','Chapter 04.7','BM25','retrieval','ranking','retrieval ranking','earch rank','robots.txt','HTTP/2','unknown'])for(const arc of ['', '04','03']){
  assert.deepEqual(rankIndexed(next,q,arc,{legacy:true}).map(x=>[x.r.id,x.score,x.exact]),rank(old,q,arc).map(x=>[x.r.id,x.score,x.exact]));
 }
 assert.deepEqual(rankIndexed(next,'topic:04.7').map(x=>x.r.id)[0],'topic:04.7');
});
test('quoted phrases, compounds, exact references and Arc filters',()=>{
 const next=buildIndex(records,'resource');
 assert.deepEqual(rankIndexed(next,'"exact phrase"').map(x=>x.r.id),['topic:04.8']);
 assert.equal(rankIndexed(next,'"phrase exact"').length,0);
 assert.equal(rankIndexed(next,'robots.txt').find(x=>x.r.id==='topic:04.7').compoundMatches,1);
 assert.equal(rankIndexed(next,'04.7','03').some(x=>x.exact),false);
 const ref=buildIndex([{id:'SRC-000001',title:'SEO Starter Guide',url:'/references/#src-000001',arcs:['01','07'],text:'Google documentation'}],'reference');
 assert.equal(rankIndexed(ref,'src-000001','07')[0].exact,true);assert.equal(rankIndexed(ref,'src-000001','04').length,0);
});
test('passage grouping, conservative recovery and safe highlighting data',()=>{
 const p=buildIndex([{id:'p1',resource_id:'r1',title:'Retrieval',url:'/r1#one',text:'retrieval'},{id:'p2',resource_id:'r1',title:'Retrieval',url:'/r1#two',text:'retrieval model'},{id:'p3',resource_id:'r2',title:'Retrieval',url:'/r2',text:'retrieval'}],'passage');
 assert.equal(groupPassages(rankIndexed(p,'retrieval')).length,2);
 assert.ok(prefixSuggestions(p,'retr').includes('retrieval'));
 assert.ok(typoSuggestions(p,'retreival').includes('retrieval'));
 assert.equal(typoSuggestions(p,'BM2').length,0);
 assert.equal(editDistance('abcd','acbd'),1);
 const s=snippetParts({text:'<script> ＢＭ２５ and retrieval'},'BM25 retrieval');
 assert.ok(s.some(x=>x.match&&x.text==='ＢＭ２５'));assert.ok(s.some(x=>x.match&&x.text==='retrieval'));
 assert.equal(s.map(x=>x.text).join(''),'<script> ＢＭ２５ and retrieval');
});

test('lossless compact wire and live completion preserve exact scores',()=>{
 const original=buildIndex(records,'resource'),packed=hydrateIndex(JSON.parse(JSON.stringify(compactIndex(original))));
 for(const q of ['04.7','retrieval','robots.txt','"exact phrase"','ranking'])assert.deepEqual(rankIndexed(packed,q),rankIndexed(original,q));
 assert.deepEqual(packed.vocabulary,original.vocabulary);
 assert.ok(autocomplete(packed,'find retr').includes('find retrieval'));
 assert.deepEqual(autocomplete(packed,'"retr'),[]);
});

test('snippet window stops after the visible match and postings can skip unmatched body',()=>{
 const r={text:'a '.repeat(500)+'BM25 '+('retrieval '.repeat(4000)),description:'Fallback'};
 const a=snippetParts(r,'BM25 retrieval');
 assert.equal(a[0].text,'…');assert.equal(a.at(-1).text,'…');
 assert.ok(a.some(x=>x.match&&x.text==='BM25'));
 assert.ok(a.map(x=>x.text).join('').length<=242);
 const no=snippetParts({text:'other '.repeat(500)},'retrieval',false);
 assert.ok(no.every(x=>!x.match));assert.equal(no.map(x=>x.text).join('').length,241);
 const index=buildIndex([{id:'a',title:'BM25',url:'/a',text:'Other'},{id:'b',title:'Other',url:'/b',text:'BM25'}],'resource');
 assert.equal(rankIndexed(index,'BM25').find(x=>x.r.id==='a').textMatch,false);
 assert.equal(rankIndexed(index,'BM25').find(x=>x.r.id==='b').textMatch,true);
});
