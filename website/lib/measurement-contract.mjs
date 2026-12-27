// Pure measurement contract. No browser globals, storage or network access.
export const measurementId='G-WQZDC3Y7QN';
export const containerId='GTM-WGLH96J6';
export const productionOrigin='https://seo-playbook.k41x0.is-a.si';
export const productionBase='/';
export function createMeasurementContract(inventory, referenceDomains=[]){
 const references=new Set(referenceDomains.filter(v=>typeof v==='string'&&/^[a-z0-9.-]+$/i.test(v)));
 const routes=new Map(inventory.map(r=>[productionBase+r.route,{page_type:r.type,domain_id:r.route.split('/')[0]||undefined,resource_id:r.id,arc_id:r.id?.match(/^(?:domain|topic):(\d{2})/)?.[1],chapter_id:r.id?.match(/^topic:(\d{2}\.\d+)$/)?.[1]}]));
 routes.set(productionBase+'search/',{page_type:'utility'});
 function path(value){
  if(typeof value!=='string')return null;
  try{const u=new URL(value,productionOrigin);return !u.username&&!u.password&&u.origin===productionOrigin&&routes.has(u.pathname)?u.pathname:null}catch{return null}
 }
 return function event(name,source,input={},allowed=false){
  if(allowed!==true)return null;
  const current=path(source);if(!current)return null;
  const context=routes.get(current),out={event:name,page_type:context.page_type};
  for(const key of ['domain_id','resource_id','arc_id','chapter_id'])if(context[key])out[key]=context[key];
  if(name==='page_view'||name==='rss_click')return out;
  if(name==='chapter_engaged'||name==='toc_select')return context.page_type==='topic'?out:null;
  if(name==='knowledge_navigation'||name==='knowledge_search_select'){
   const dest=path(input.destination_path);if(!dest||dest===current||routes.get(dest).page_type==='utility')return null;
   if(name==='knowledge_search_select'&&context.page_type!=='utility'&&input.search_surface!=='overlay')return null;
   if(name==='knowledge_navigation'){
    if(!['structural','contextual'].includes(input.navigation_type))return null;
    out.navigation_type=input.navigation_type;
   }
   if(name==='knowledge_search_select')out.search_surface=input.search_surface==='overlay'?'overlay':'legacy';
   out.destination_path=dest;return out;
  }
  if(name==='knowledge_search'){
   if((context.page_type!=='utility'&&input.search_surface!=='overlay')||!Number.isSafeInteger(input.result_count)||input.result_count<0||input.result_count>(input.search_surface==='overlay'?100000:inventory.length))return null;
   out.result_count=input.result_count;out.search_surface=input.search_surface==='overlay'?'overlay':'legacy';return out;
  }
  if(name==='reference_click'&&references.has(input.reference_domain)){out.reference_domain=input.reference_domain;return out;}
  return null;
 };
}

export function safeReferrer(value){try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return '';return u.origin+'/';}catch{return '';}}

export const measurementEvents=Object.freeze(['page_view','knowledge_navigation','knowledge_search','knowledge_search_select','reference_click','chapter_engaged','toc_select','rss_click']);
