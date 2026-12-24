import {rankIndexed,groupPassages,prefixSuggestions,typoSuggestions,snippetParts} from './structured-search-engine.mjs';
const form=document.querySelector('#search'),input=document.querySelector('#query'),status=document.querySelector('#status'),results=document.querySelector('#results'),kind=document.querySelector('#search-kind'),filter=document.querySelector('#arc-filter'),more=document.querySelector('#search-more'),suggestions=document.querySelector('#search-suggestions');
const loaded=new Map(),pending=new Map();
const profile=new URLSearchParams(location.search).has('qa-profile');
let matches=[],shown=0,activeQuery='',request=0;
const mark=(name,start)=>{if(profile)performance.measure('search:'+name,{start,end:performance.now()})};
async function loadIndex(scope){
 if(loaded.has(scope))return loaded.get(scope);
 if(!pending.has(scope))pending.set(scope,(async()=>{
  const start=performance.now();let raw;
  if(typeof DecompressionStream==='function')try{
   const r=await fetch(new URL('../assets/structured-'+scope+'.bin',location.href));
   if(!r.ok||!r.body)throw Error('Compressed index unavailable');
   raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  }catch{}
  if(raw===undefined){const r=await fetch(new URL('../assets/structured-'+scope+'.json',location.href));if(!r.ok)throw Error('Search unavailable');raw=await r.text()}
  mark('fetch-body',start);const t=performance.now(),index=JSON.parse(raw);
  if(index.kind!==scope||index.schema_version!=='1.0.0')throw Error('Search contract mismatch');
  loaded.set(scope,index);mark('parse',t);return index;
 })().finally(()=>pending.delete(scope)));
 return pending.get(scope);
}
function renderMore(){
 for(const {r} of matches.slice(shown,shown+20)){
  const li=document.createElement('li'),a=document.createElement('a'),context=document.createElement('small'),p=document.createElement('p');
  context.textContent=r.label??'';a.href=r.url;a.textContent=r.title;
  for(const part of snippetParts(r,activeQuery)){if(part.match){const m=document.createElement('mark');m.textContent=part.text;p.append(m)}else p.append(document.createTextNode(part.text))}
  li.append(context,a,p);
  if(r.source_ids?.length){const note=document.createElement('p');note.textContent='Referenced sources: ';for(const [i,id] of r.source_ids.entries()){if(i)note.append(document.createTextNode(', '));const source=document.createElement('a');source.href=new URL('../references/#'+id.toLowerCase(),location.href);source.textContent=id;note.append(source)}li.append(note)}
  results.append(li);
 }
 shown=Math.min(shown+20,matches.length);more.hidden=shown>=matches.length;
 status.textContent=matches.length?matches.length+' results; showing '+shown+'.':'No matching results. Try a broader term or another Arc.';
}
function showSuggestions(index,query){
 suggestions.replaceChildren();
 const terms=[...new Set([...prefixSuggestions(index,query),...typoSuggestions(index,query)])].slice(0,6);
 if(!terms.length)return;
 const label=document.createElement('p');label.textContent='Suggested terms: ';suggestions.append(label);
 for(const term of terms){const b=document.createElement('button');b.type='button';b.textContent=term;b.addEventListener('click',()=>{input.value=term;form.requestSubmit()});suggestions.append(b,document.createTextNode(' '))}
}
async function run(){
 const seq=++request,query=input.value.trim(),scope=kind.value,arc=filter.value;
 results.replaceChildren();suggestions.replaceChildren();more.hidden=true;shown=0;matches=[];
 if(!query){status.textContent='Enter a concept, Chapter number, or source.';return}
 if(profile)for(const m of performance.getEntriesByType('measure'))if(m.name.startsWith('search:'))performance.clearMeasures(m.name);
 const total=performance.now();status.textContent='Searching…';
 try{
  const index=await loadIndex(scope);if(seq!==request)return;
  let t=performance.now();const ranked=rankIndexed(index,query,arc);matches=scope==='passage'?groupPassages(ranked):ranked;mark('score-filter',t);mark('sort',performance.now());
  activeQuery=query;t=performance.now();renderMore();if(!matches.length)showSuggestions(index,query);mark('dom-render',t);mark('submit-to-dom',total);
  document.dispatchEvent(new CustomEvent('knowledge-search-complete',{detail:{result_count:matches.length,scope}}));
 }catch{if(seq===request)status.textContent='Search unavailable. Browse the homepage instead.'}
}
form.addEventListener('submit',e=>{e.preventDefault();run()});
for(const e of [filter,kind])e.addEventListener('change',()=>{if(input.value.trim())run()});
more.addEventListener('click',renderMore);
function readQueryHash(){if(location.hash.startsWith('#q=')){try{input.value=decodeURIComponent(location.hash.slice(3)).slice(0,300);history.replaceState(null,'',location.pathname+location.search);if(input.value.trim())form.requestSubmit()}catch{}}}
window.addEventListener('hashchange',readQueryHash);readQueryHash();
