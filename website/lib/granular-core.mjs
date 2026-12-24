// SP-028: pure structure and citation resolution. SHA-256 is injected by the
// Node adapter; the core is independent of the AST implementation.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const assert=(condition,message)=>{if(!condition)throw Error(message)};
const key=(line,column)=>line+':'+column;
const words=s=>(s.match(/[\p{L}\p{N}]+(?:[._/-][\p{L}\p{N}]+)*/gu)??[]).length;
const plain=n=>{
 if(['html','definition','thematicBreak'].includes(n.type))return '';
 if(n.type==='image'||n.type==='imageReference')return n.alt??'';
 if(n.type==='footnoteReference')return '[^'+n.identifier+']';
 if(typeof n.value==='string')return n.value;
 return (n.children??[]).map(plain).filter(Boolean).join(['paragraph','heading','emphasis','strong','delete','link','linkReference','tableCell'].includes(n.type)?'':'\n');
};
const blockText=n=>n.type==='table'?n.children.map(row=>row.children.map(plain).join(' | ')).join('\n'):plain(n);
const sectionRole=(heading,parent)=>{
 const h=heading.replace(/^\d+(?:\.\d+)*[.)]?\s+/,'').trim();
 if(/^(references|bibliography|sources|further reading|additional reading|recommended reading)$/i.test(h))return 'reference';
 if(/^(related (?:chapters|topics|domains|arcs)|knowledge architecture|domain structure|repository navigation|content navigation)$/i.test(h))return 'navigation';
 return parent==='reference'||parent==='navigation'?parent:'content';
};
const restricted=/(?:K41-Origin|k41x0)\/k41-core|concept-registry\.md|\bGC-\d{3}\b/i;
const omittedKinds=new Set(['html','definition','thematicBreak']);
function offsets(body,normalized){
 const original=body.split('\n'),parsed=normalized.split('\n');
 assert(original.length===parsed.length,'Normalization changed line count');
 const starts=[],parsedStarts=[];let cursor=0,parsedCursor=0;
 for(let i=0;i<original.length;i++){starts.push(cursor);parsedStarts.push(parsedCursor);cursor+=original[i].length+1;parsedCursor+=parsed[i].length+1}
 const at=p=>{
  assert(p&&Number.isInteger(p.line)&&Number.isInteger(p.column)&&p.line>=1&&p.line<=original.length,'Invalid AST position');
  const old=original[p.line-1],next=parsed[p.line-1];
  let col=Number.isInteger(p.offset)?p.offset-parsedStarts[p.line-1]:p.column-1;
  assert(col>=0&&col<=next.length,'Invalid AST column');
  if(old!==next){
   assert(next==='$$'&&/^\s*\\[\[\]]\s*$/.test(old),'Unsupported normalization');
   // Delimiter-only lines map their boundaries back to the full authored line.
   assert(col===0||col===next.length,'Interior normalized delimiter location');
   col=col===0?0:old.length;
  }
  return starts[p.line-1]+col;
 };
 return position=>{
  const start_offset=at(position.start),end_offset=at(position.end);
  assert(end_offset>start_offset&&end_offset<=body.length,'Invalid source span');
  return {start_line:position.start.line,end_line:position.end.line,start_offset,end_offset};
 };
}
const contains=(outer,inner)=>outer.start_offset<=inner.start_offset&&inner.end_offset<=outer.end_offset;
const span=(a,b)=>({start_line:a.start_line,end_line:b.end_line,start_offset:a.start_offset,end_offset:b.end_offset});
export function representResource({resource,body,normalized,tree,headings,anchorExists,markers,mappings,excluded,hash,origin,base,restrictedReview=[]}){
 const r=resource,sections=[],passages=[],omitted_blocks=[],citation_occurrences=[],reference_links=[];
 const rid=r.resource_id,revision=r.resource_revision;
 assert(hash(body)===r.content_sha256,'Reference snapshot mismatch: '+rid);
 const makeId=(prefix,...parts)=>prefix+hash(JSON.stringify(parts));
 const loc=offsets(body,normalized);
 const anchorMap=new Map(headings.map(h=>[key(h.line,h.column),h]));
 assert(anchorMap.size===headings.length,'Duplicate heading positions');
 const ids=new Set(),counts=new Map(),stack=[];
 let current=null,pending=[];
 function addSection(node,anchor,level,heading,parent,locator,role){
  const section_id=makeId('SEC-',rid,anchor===null?['opening']:['anchor',anchor]);
  assert(!ids.has(section_id),'Duplicate section identity '+rid);ids.add(section_id);
  const s={section_id,resource_id:rid,parent_section_id:parent?.section_id??null,heading,heading_level:level,anchor,ordinal:sections.length,heading_locator:locator,role,passage_ids:[]};
  sections.push(s);return s;
 }
 current=addSection(null,null,0,r.title,null,null,'content');stack.push(current);
 function flush(){
  if(!pending.length)return;
  const locator=span(pending[0].locator,pending.at(-1).locator);
  const text=body.slice(locator.start_offset,locator.end_offset),content_hash=hash(text);
  const groupKey=JSON.stringify([current.section_id,content_hash]);
  const occurrence=counts.get(groupKey)??0;counts.set(groupKey,occurrence+1);
  const passage_id=makeId('PAS-',current.section_id,content_hash,occurrence);
  assert(!ids.has(passage_id),'Duplicate passage identity');ids.add(passage_id);
  const search_text=pending.map(b=>b.search_text).filter(Boolean).join('\n');
  const block_types=[...new Set(pending.map(b=>b.type))];
  const word_count=words(search_text);
  const p={passage_id,resource_id:rid,section_id:current.section_id,ordinal:current.passage_ids.length,content_hash,occurrence,locator,text,search_text,block_types,blocks:pending.map(({type,locator})=>({type,locator})),word_count,oversize_atomic:word_count>350,role:pending.every(b=>b.type==='footnoteDefinition')?'reference':current.role};
  assert(!p.oversize_atomic||pending.length===1,'Oversize passage merged across blocks');
  current.passage_ids.push(passage_id);passages.push(p);pending=[];
 }
 const usedRestricted=new Set();
 const sourceH1=tree.children.find(n=>n.type==='heading'&&n.depth===1);
 for(const n of tree.children){
  const locator=loc(n.position);
  const raw=body.slice(locator.start_offset,locator.end_offset);
  if(restricted.test(raw)){
   const reviewed=restrictedReview.find(x=>x.resource_id===rid&&x.resource_revision===revision&&x.start_line===locator.start_line&&x.end_line===locator.end_line&&x.rationale);
   assert(reviewed&&n.type!=='heading'&&n!==sourceH1,'Unreviewed restricted source block: '+rid+' lines '+locator.start_line+'-'+locator.end_line);
   flush();usedRestricted.add(reviewed);omitted_blocks.push({type:n.type,locator,reason:'reviewed_public_governance_exclusion'});continue;
  }
  if(n===sourceH1){flush();omitted_blocks.push({type:n.type,locator,reason:'resource_title'});continue}
  if(n.type==='heading'){
   flush();
   const h=anchorMap.get(key(n.position.start.line,n.position.start.column));
   assert(h&&h.level===n.depth&&h.anchor&&anchorExists(h.anchor),'Missing published heading anchor: '+rid+' '+locator.start_line);
   while(stack.length>1&&stack.at(-1).heading_level>=n.depth)stack.pop();
   const parent=stack.at(-1),heading=plain(n);
   current=addSection(n,h.anchor,n.depth,heading,parent,locator,sectionRole(heading,parent.role));stack.push(current);continue;
  }
  if(omittedKinds.has(n.type)){flush();omitted_blocks.push({type:n.type,locator,reason:n.type==='html'?'raw_html_not_rendered':n.type==='definition'?'link_definition':'structural_separator'});continue}
  const search_text=blockText(n),size=words(search_text);
  // Keep references, tables, code, math, and all other top-level AST blocks
  // intact. Footnote definitions are isolated even inside a content section.
  if(n.type==='footnoteDefinition'){flush();pending.push({type:n.type,locator,search_text});flush();continue}
  const currentWords=pending.reduce((sum,b)=>sum+words(b.search_text),0);
  if(pending.length&&(currentWords>=120&&currentWords+size>250||currentWords+size>350))flush();
  pending.push({type:n.type,locator,search_text});
  if(size>350||pending.reduce((sum,b)=>sum+words(b.search_text),0)>=250)flush();
 }
 flush();
 assert(usedRestricted.size===restrictedReview.length,'Stale restricted block review: '+rid);
 // All top-level nodes must be accounted for exactly once: title, heading,
 // structural omission, or block. No overlapping or dropped authored spans.
 const expected=tree.children.map(n=>loc(n.position));
 const actual=[...omitted_blocks.map(x=>x.locator),...sections.filter(s=>s.heading_locator).map(s=>s.heading_locator),...passages.flatMap(p=>p.blocks.map(b=>b.locator))].sort((a,b)=>a.start_offset-b.start_offset);
 assert(JSON.stringify(actual)===JSON.stringify(expected),'AST coverage mismatch: '+rid);
 for(let i=1;i<actual.length;i++)assert(actual[i-1].end_offset<=actual[i].start_offset,'Overlapping blocks: '+rid);
 const byRef=new Map(mappings.map(m=>[m.reference_id,m]));
 assert(byRef.size===mappings.length,'Duplicate reference mapping');
 const targetFor=locator=>{
  assert(locator&&locator.end_offset>locator.start_offset,'Missing citation locator');
  const p=passages.find(p=>p.blocks.some(b=>contains(b.locator,locator)));
  assert(p,'Citation outside represented blocks: '+rid+' line '+locator.start_line);return p;
 };
 for(const marker of markers){
  assert(marker.resource_id===rid&&marker.resource_revision===revision&&marker.status==='resolved_entry'&&marker.reference_ids.length,'Unresolved or stale citation');
  assert(body.slice(marker.locator.start_offset,marker.locator.end_offset)===marker.marker,'Marker source mismatch');
  const p=targetFor(marker.locator);
  for(const ref of marker.reference_ids){
   const m=byRef.get(ref);assert(m&&m.entry_id===marker.entry_id,'Citation entry mismatch');
   const occurrence_id=makeId('CIT-',p.passage_id,ref,marker.marker,marker.locator.start_offset-p.locator.start_offset);
   assert(!ids.has(occurrence_id),'Duplicate citation occurrence');ids.add(occurrence_id);
   citation_occurrences.push({occurrence_id,reference_id:ref,entry_id:marker.entry_id,passage_id:p.passage_id,resource_id:rid,marker:marker.marker,namespace:marker.namespace,local_number:marker.local_number,locator:marker.locator,source_id:m.source_id??null,target_resource_id:m.target_resource_id??null});
  }
 }
 for(const m of mappings){
  assert(m.resource_id===rid&&m.resource_revision===revision,'Stale reference mapping');
  assert(body.slice(m.locator.start_offset,m.locator.end_offset)===m.original_link,'Reference link source mismatch');
  const p=targetFor(m.locator);
  reference_links.push({reference_id:m.reference_id,entry_id:m.entry_id,passage_id:p.passage_id,locator:m.locator,reference_kind:m.reference_kind,role:m.reference_kind==='contextual_external_unreviewed'?'contextual_link':'reference_entry_link',source_id:m.source_id??null,target_resource_id:m.target_resource_id??null,context_disposition:m.context_disposition??null});
 }
 for(const x of excluded){assert(x.resource_id===rid&&x.resource_revision===revision&&body.slice(x.locator.start_offset,x.locator.end_offset)===x.marker,'Stale non-citation disposition');targetFor(x.locator)}
 citation_occurrences.sort((a,b)=>a.locator.start_offset-b.locator.start_offset||cmp(a.reference_id,b.reference_id));
 reference_links.sort((a,b)=>a.locator.start_offset-b.locator.start_offset||cmp(a.reference_id,b.reference_id));
 return {schema_version:'1.0.0',resource:{resource_id:rid,resource_type:r.resource_type,title:r.title,canonical_url:origin+base+'/'+r.route,source_path:r.source_path,revision,content_sha256:r.content_sha256,language:'en'},sections,passages,citation_occurrences,reference_links,excluded_non_citation_markers:excluded,omitted_blocks,counts:{sections:sections.length,passages:passages.length,source_blocks:expected.length,omitted_blocks:omitted_blocks.length,citation_markers:markers.length,citation_occurrences:citation_occurrences.length,reference_links:reference_links.length,oversize_atomic_passages:passages.filter(p=>p.oversize_atomic).length}};
}
