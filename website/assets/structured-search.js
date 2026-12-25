import {rankIndexed,groupPassages,prefixSuggestions,typoSuggestions,snippetParts,autocomplete} from './structured-search-engine.mjs';
const form=document.querySelector('#search'),input=document.querySelector('#query'),status=document.querySelector('#status'),results=document.querySelector('#results'),kind=document.querySelector('#search-kind'),filter=document.querySelector('#arc-filter'),more=document.querySelector('#search-more'),suggestions=document.querySelector('#search-suggestions');
import {loadIndex,loadDiscovery} from './structured-search-transport.mjs';
const completions=document.querySelector('#search-completions'),completionStatus=document.querySelector('#search-completion-status');let completionSequence=0,timer;
const profile=new URLSearchParams(location.search).has('qa-profile');
let matches=[],shown=0,activeQuery='',request=0;
const mark=(name,start)=>{if(profile)performance.measure('search:'+name,{start,end:performance.now()})};
function closeCompletions(){completionSequence++;clearTimeout(timer);completions.replaceChildren();completions.hidden=true;completionStatus.textContent=''}
function suggestLive(){
 closeCompletions();const seq=completionSequence,query=input.value,scope=kind.value;
 if(!/(^|\s)[\p{L}\p{N}]{2,32}$/u.test(query)||query.includes('"'))return;
 timer=setTimeout(async()=>{try{
  const data=await loadDiscovery();if(seq!==completionSequence||query!==input.value||scope!==kind.value)return;
  const values=autocomplete({vocabulary:data.vocabularies[scope]},query);if(!values.length)return;
  const label=document.createElement('p');label.textContent='Complete your query:';completions.append(label);
  for(const value of values){const button=document.createElement('button');button.type='button';button.textContent=value;button.addEventListener('click',()=>{input.value=value;closeCompletions();form.requestSubmit()});completions.append(button,document.createTextNode(' '))}
  completions.hidden=false;completionStatus.textContent=values.length+' completions available. Tab to choose.';
 }catch{}},120);
}
input.addEventListener('input',suggestLive);
input.addEventListener('keydown',e=>{if(e.key==='Escape')closeCompletions()});
completions.addEventListener('keydown',e=>{if(e.key==='Escape'){closeCompletions();input.focus()}});
async function addRelated(li,r,seq){
 const id=r.resource_id??r.id;if(!id.startsWith('topic:'))return;
 try{const data=await loadDiscovery();if(seq!==request||!li.isConnected)return;const edges=data.related[id]??[];if(!edges.length)return;
 const details=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ul');summary.textContent='Related Chapters (editorial links)';
 for(const edge of edges){const item=document.createElement('li'),link=document.createElement('a');link.href=edge.url;link.textContent=edge.title;item.append(link);list.append(item)}
 details.append(summary,list);li.append(details);
 }catch{}
}
function renderMore(){
 for(const {r,textMatch} of matches.slice(shown,shown+20)){
  const li=document.createElement('li'),a=document.createElement('a'),context=document.createElement('small'),p=document.createElement('p');
  context.textContent=r.label??'';a.href=r.url;a.textContent=r.title;
  for(const part of snippetParts(r,activeQuery,textMatch)){if(part.match){const m=document.createElement('mark');m.textContent=part.text;p.append(m)}else p.append(document.createTextNode(part.text))}
  li.append(context,a,p);
  if(r.source_ids?.length){const note=document.createElement('p');note.textContent='Referenced sources: ';for(const [i,id] of r.source_ids.entries()){if(i)note.append(document.createTextNode(', '));const source=document.createElement('a');source.href=new URL('../references/#'+id.toLowerCase(),import.meta.url);source.textContent=id;note.append(source)}li.append(note)}
  results.append(li);void addRelated(li,r,request);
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
 closeCompletions();const seq=++request,query=input.value.trim(),scope=kind.value,arc=filter.value;
 results.replaceChildren();suggestions.replaceChildren();more.hidden=true;shown=0;matches=[];
 if(!query){status.textContent='Enter a concept, Chapter number, or source.';return}
 if(profile)for(const m of performance.getEntriesByType('measure'))if(m.name.startsWith('search:'))performance.clearMeasures(m.name);
 const total=performance.now();status.textContent='Searching…';
 try{
  const index=await loadIndex(scope,mark);if(seq!==request)return;
  let t=performance.now();const ranked=rankIndexed(index,query,arc);matches=scope==='passage'?groupPassages(ranked):ranked;mark('score-filter',t);mark('sort',performance.now());
  activeQuery=query;t=performance.now();renderMore();if(!matches.length)showSuggestions(index,query);mark('dom-render',t);mark('submit-to-dom',total);
  document.dispatchEvent(new CustomEvent('knowledge-search-complete',{detail:{result_count:matches.length,scope}}));
 }catch{if(seq===request)status.textContent='Search unavailable. Browse the homepage instead.'}
}
form.addEventListener('submit',e=>{e.preventDefault();run()});
for(const e of [filter,kind])e.addEventListener('change',()=>{if(input.value.trim())run()});
more.addEventListener('click',renderMore);
function readQueryHash(){if(location.hash.startsWith('#q=')){try{input.value=decodeURIComponent(location.hash.slice(3)).slice(0,300);history.replaceState(null,'',location.pathname+location.search);if(input.value.trim())form.requestSubmit()}catch{}}}
window.addEventListener('hashchange',readQueryHash);
const fallbackQuery=new URLSearchParams(location.search).get('q');
if(fallbackQuery&&!location.hash.startsWith('#q=')){input.value=fallbackQuery.slice(0,300);const u=new URL(location.href);u.searchParams.delete('q');history.replaceState(null,'',u);form.requestSubmit()}else readQueryHash();
