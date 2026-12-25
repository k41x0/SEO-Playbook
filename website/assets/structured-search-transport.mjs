import {hydrateIndex} from './structured-search-engine.mjs';
const loaded=new Map(),pending=new Map();
let discovery,discoveryPending;
export async function loadIndex(scope,mark=()=>{}){
 if(loaded.has(scope))return loaded.get(scope);
 if(!pending.has(scope))pending.set(scope,(async()=>{
  const start=performance.now();let raw;
  if(typeof DecompressionStream==='function')try{
   const r=await fetch(new URL('./structured-'+scope+'.bin',import.meta.url));
   if(!r.ok||!r.body)throw Error('Compressed index unavailable');
   raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  }catch{}
  if(raw===undefined){const r=await fetch(new URL('./structured-'+scope+'.json',import.meta.url));if(!r.ok)throw Error('Search unavailable');raw=await r.text()}
  mark('fetch-body',start);const t=performance.now(),index=hydrateIndex(JSON.parse(raw));
  if(index.kind!==scope||index.schema_version!=='1.0.0')throw Error('Search contract mismatch');
  loaded.set(scope,index);mark('parse',t);return index;
 })().finally(()=>pending.delete(scope)));
 return pending.get(scope);
}
export async function loadDiscovery(){
 if(discovery)return discovery;
 if(!discoveryPending)discoveryPending=(async()=>{
  let raw;
  if(typeof DecompressionStream==='function')try{const r=await fetch(new URL('./structured-discovery.bin',import.meta.url));if(!r.ok||!r.body)throw Error();raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()}catch{}
  if(raw===undefined){const r=await fetch(new URL('./structured-discovery.json',import.meta.url));if(!r.ok)throw Error('Discovery unavailable');raw=await r.text()}
  const value=JSON.parse(raw);if(value.schema_version!=='1.0.0')throw Error('Discovery contract');discovery=value;return value;
 })().finally(()=>discoveryPending=null);
 return discoveryPending;
}
