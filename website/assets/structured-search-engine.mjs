// SP-028 model-free, precomputed inverted retrieval. Existing document
// tokenizer and BM25 weights are retained for baseline parity.
import {tokenize} from './search-engine.mjs';
export const WEIGHTS=Object.freeze({title:4,label:3,description:2,headings:2,text:1});
const fields=Object.keys(WEIGHTS),cmp=(a,b)=>a<b?-1:a>b?1:0;
const norm=s=>String(s??'').normalize('NFKC').toLowerCase();
const own=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
const technical=s=>[...new Set(norm(s).match(/[\p{L}\p{N}]+(?:[._/=\-–][\p{L}\p{N}]+)+/gu)??[])];
const exactKeys=r=>[r.id,...(/^(?:topic|domain):/.test(r.id)?[r.id.split(':')[1]]:[])].map(norm);
export function buildIndex(records,kind){
 if(!['resource','passage','reference'].includes(kind)||!Array.isArray(records)||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid search inventory');
 const postings=Object.create(null),exact=Object.create(null),compoundPostings=Object.create(null);
 const lengths=[],avg=Object.fromEntries(fields.map(f=>[f,0]));
 for(let i=0;i<records.length;i++){
  const r=records[i];if(typeof r.id!=='string'||!r.title||!r.url)throw Error('Invalid search record');
  const row=[];
  for(let fi=0;fi<fields.length;fi++){
   const f=fields[fi],tokens=tokenize(r[f]),counts=new Map();
   row.push(tokens.length);avg[f]+=tokens.length;
   for(const token of tokens)counts.set(token,(counts.get(token)??0)+1);
   for(const [token,tf] of counts){
    const p=postings[token]??(postings[token]=fields.map(()=>[]));
    p[fi].push(i,tf);
   }
  }
  lengths.push(row);
  for(const key of exactKeys(r))(exact[key]??(exact[key]=[])).push(i);
  for(const t of technical(fields.map(f=>r[f]??'').join(' ')))(compoundPostings[t]??(compoundPostings[t]=[])).push(i);
 }
 for(const f of fields)avg[f]=avg[f]/Math.max(1,records.length)||1;
 return {schema_version:'1.0.0',kind,records,lengths,avg,postings,exact,compoundPostings,vocabulary:Object.keys(postings).sort(cmp)};
}
// Wire format is selected by actual gzip size; no scoring information is lost.
// Each nonempty field stores [field index, posting count, delta document IDs, tf].
function encodePosting(fields){
 let bytes='';
 const put=x=>{if(!Number.isSafeInteger(x)||x<0)throw Error('Invalid posting integer');while(x>=128){bytes+=String.fromCharCode((x%128)|128);x=Math.floor(x/128)}bytes+=String.fromCharCode(x)};
 for(let f=0;f<fields.length;f++){const p=fields[f];if(!p.length)continue;put(f);put(p.length/2);let prev=0;for(let j=0;j<p.length;j+=2){put(p[j]-prev);put(p[j+1]);prev=p[j]}}
 return btoa(bytes);
}
export function decodePosting(value){
 const bytes=atob(value),out=fields.map(()=>[]);let i=0;
 const get=()=>{let n=0,m=1;while(i<bytes.length){const x=bytes.charCodeAt(i++);n+=(x&127)*m;if(x<128)return n;m*=128;if(m>2**49)throw Error('Posting integer overflow')}throw Error('Truncated posting')};
 while(i<bytes.length){const f=get(),len=get();if(f>=fields.length||out[f].length||len<1)throw Error('Invalid posting field');let id=0;for(let j=0;j<len;j++){id+=get();const tf=get();if(!tf)throw Error('Invalid frequency');out[f].push(id,tf)}}
 return out;
}
export function compactIndex(index){
 const {vocabulary,exact,...rest}=index;
 return {...rest,wire_format:'delta-varint-v1',postings:Object.fromEntries(Object.entries(index.postings).map(([token,p])=>[token,encodePosting(p)]))};
}
export function hydrateIndex(index){
 if(index.schema_version!=='1.0.0'||!['resource','passage','reference'].includes(index.kind))throw Error('Search contract mismatch');
 if(index.wire_format===undefined)return index;
 if(index.wire_format!=='delta-varint-v1')throw Error('Unknown search wire format');
 const exact=Object.create(null);
 for(const [i,r] of index.records.entries())for(const k of exactKeys(r))(exact[k]??(exact[k]=[])).push(i);
 return {...index,exact,vocabulary:Object.keys(index.postings).sort(cmp),decoded:new Map()};
}
function termPosting(index,t){
 const value=own(index.postings,t);
 if(typeof value!=='string')return value;
 if(!index.decoded.has(t))index.decoded.set(t,decodePosting(value));
 return index.decoded.get(t);
}
const inArc=(r,arc)=>!arc||r.arc===arc||r.arcs?.includes(arc);
const exactQuery=q=>norm(q).trim().match(/^(?:(?:chapter|arc)\s+|(?:topic|domain):)?(\d{2}(?:\.\d+)?)$/)?.[1]??norm(q).trim().match(/^src-\d{6,}$/)?.[0]??null;
const phraseIn=(tokens,phrase)=>{
 if(!phrase.length)return false;
 for(let i=0;i+phrase.length<=tokens.length;i++)if(phrase.every((t,j)=>tokens[i+j]===t))return true;
 return false;
};
export function rankIndexed(index,query,arc='',options={}){
 const terms=[...new Set(tokenize(query))],phrase=terms.join(' '),n=index.records.length;
 if(!terms.length)return [];
 const quoted=options.legacy?[]:[...String(query).matchAll(/"([^"]+)"/g)].map(m=>tokenize(m[1])).filter(x=>x.length);
 const number=options.legacy?String(query).trim().match(/^(?:(?:chapter|arc)\s+)?(\d{2}(?:\.\d+)?)$/i)?.[1]:exactQuery(query);
 const exact=new Set(number?own(index.exact,number)??[]:[]);
 const score=new Map(),bodyMatches=new Set();
 const add=(i,v)=>{if(inArc(index.records[i],arc))score.set(i,(score.get(i)??0)+v)};
 // Field/term accumulation order matches the legacy implementation exactly.
 for(let fi=0;fi<fields.length;fi++){
  const f=fields[fi],w=WEIGHTS[f];
  for(const t of terms){
   const list=termPosting(index,t)?.[fi];if(!list?.length)continue;
   const df=list.length/2,idf=Math.log(1+(n-df+.5)/(df+.5));
   for(let j=0;j<list.length;j+=2){
    const i=list[j],tf=list[j+1],length=index.lengths[i][fi];
    add(i,w*idf*tf*2.2/(tf+1.2*(.25+.75*length/index.avg[f])));
    if(f==='text')bodyMatches.add(i);
   }
  }
 }
 // Deliberately preserve the legacy title boost, including its substring
 // behavior; explicit quoted phrases below use contiguous token matching.
 if(terms.length>1)for(let i=0;i<n;i++)if(tokenize(index.records[i].title).join(' ').includes(phrase))add(i,5);
 for(const i of exact)if(inArc(index.records[i],arc)&&!score.has(i))score.set(i,0);
 const compounds=new Map();
 if(!options.legacy)for(const t of technical(query))for(const i of own(index.compoundPostings,t)??[])compounds.set(i,(compounds.get(i)??0)+1);
 return [...score].filter(([i,s])=>(s>0||exact.has(i))&&quoted.every(p=>fields.some(f=>phraseIn(tokenize(index.records[i][f]),p))))
  .map(([i,s])=>({r:index.records[i],score:s,exact:exact.has(i),compoundMatches:compounds.get(i)??0,textMatch:bodyMatches.has(i),index:i}))
  .sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score||b.compoundMatches-a.compoundMatches||a.r.title.localeCompare(b.r.title)||a.index-b.index);
}
export function groupPassages(matches){
 const seen=new Set(),out=[];
 for(const m of matches){if(seen.has(m.r.resource_id))continue;seen.add(m.r.resource_id);out.push(m)}
 return out;
}
export function prefixSuggestions(index,prefix,limit=6){
 const q=norm(prefix).trim();if(!/^[\p{L}\p{N}]{2,32}$/u.test(q))return [];
 const a=index.vocabulary;let lo=0,hi=a.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<q)lo=mid+1;else hi=mid}
 const out=[];for(let i=lo;i<a.length&&a[i].startsWith(q)&&out.length<limit;i++)if(a[i]!==q)out.push(a[i]);return out;
}
// Optimal-string-alignment distance: insertion, deletion, substitution,
// adjacent transposition; bounded by a conservative length policy.
export function editDistance(a,b){
 const x=Array.from(a),y=Array.from(b),d=Array.from({length:x.length+1},(_,i)=>Array(y.length+1).fill(i));
 for(let j=0;j<=y.length;j++)d[0][j]=j;
 for(let i=1;i<=x.length;i++)for(let j=1;j<=y.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(x[i-1]!==y[j-1]));
  if(i>1&&j>1&&x[i-1]===y[j-2]&&x[i-2]===y[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
 }
 return d[x.length][y.length];
}
export function typoSuggestions(index,query,limit=6){
 const q=norm(query).trim();if(!/^\p{L}{4,32}$/u.test(q)||own(index.postings,q))return [];
 const len=Array.from(q).length,max=len<8?1:2,found=[];
 for(const t of index.vocabulary){
  if(!/^\p{L}{4,34}$/u.test(t)||Math.abs(Array.from(t).length-len)>max)continue;
  const distance=editDistance(q,t);if(distance<=max)found.push({t,distance});
 }
 return found.sort((a,b)=>a.distance-b.distance||cmp(a.t,b.t)).slice(0,limit).map(x=>x.t);
}
export function snippetParts(record,query,textMatch=true){
 const body=String(record.text||record.description||'').replace(/\s+/g,' ').trim();
 const terms=new Set(tokenize(query)),matches=[];
 // Original UTF-16 offsets are retained. Once the first matched token
 // determines the visible window, do not tokenize the rest of the document.
 // A postings-backed negative text match safely skips the scan for body text.
 let start=0,end=Math.min(body.length,240),found=false;
 if(textMatch||!record.text)for(const m of body.matchAll(/[\p{L}\p{N}]+(?:\.[0-9]+)*/gu)){
  if(found&&m.index>=end)break;
  const raw=m[0],simple=raw.toLowerCase();
  if(!terms.has(simple)&&!tokenize(raw).some(t=>terms.has(t)))continue;
  if(!found){start=Math.max(0,m.index-65);end=Math.min(body.length,start+240);found=true}
  const b=m.index+raw.length;if(b<=end)matches.push([m.index,b]);
 }
 const out=[];let cursor=start;if(start)out.push({text:'…',match:false});
 for(const [a,b] of matches){
  if(a<start||b>end)continue;
  if(a>cursor)out.push({text:body.slice(cursor,a),match:false});
  out.push({text:body.slice(a,b),match:true});cursor=b;
 }
 if(cursor<end)out.push({text:body.slice(cursor,end),match:false});
 if(end<body.length)out.push({text:'…',match:false});return out;
}

export function autocomplete(index,query,limit=6){
 const q=String(query).normalize('NFKC'),m=q.match(/(^|\s)([\p{L}\p{N}]{2,32})$/u);
 if(!m||q.includes('"'))return [];
 const before=q.slice(0,q.length-m[2].length);
 return prefixSuggestions(index,m[2],limit).map(t=>before+t);
}
