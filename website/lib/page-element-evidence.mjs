// Generated document evidence; not a semantic relevance score or editorial approval.
const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
const normalized=s=>clean(s).normalize('NFKC').toLowerCase();
export function observePageElements($,r,metadata){
 const expectedTitle=metadata.title||r.title+' | SEO-Playbook',expectedDescription=metadata.description;
 const titles=$('title').filter((_,e)=>!$(e).parents('svg').length),descriptions=$('meta').filter((_,e)=>clean($(e).attr('name')).toLowerCase()==='description');
 const title=titles.first().text(),description=descriptions.first().attr('content')??null;
 const failures=[],observations=[];
 if(titles.length!==1||titles.first().parent().is('head')===false||!clean(title)||title!==expectedTitle)failures.push('document-title-contract');
 if(descriptions.length!==1||!descriptions.first().parent().is('head')||!clean(description)||description!==expectedDescription)failures.push('document-description-contract');
 const main=$('main').first(),headings=main.find('h1,h2,h3,h4,h5,h6').toArray().map(e=>({level:Number(e.tagName.slice(1)),text:clean($(e).text()),id:$(e).attr('id')??null,region:$(e).closest('nav').length?'navigation':'content'}));
 let prior=0;
 for(const h of headings){
  if(!h.text)observations.push({type:'empty-heading',heading:h});
  if(prior&&h.level>prior+1)observations.push({type:'heading-level-skip',from:prior,heading:h});
  if(h.level>1&&h.region==='content'&&!h.id)observations.push({type:'heading-id-missing',heading:h});
  prior=h.level;
 }
 const idCounts=new Map();$('[id]').each((_,e)=>{const id=$(e).attr('id');idCounts.set(id,(idCounts.get(id)||0)+1)});
 const duplicateIds=[...idCounts].filter(([id,n])=>n>1).map(([id])=>id);
 const toc=main.find('nav.toc a[href]').toArray().map(e=>({href:$(e).attr('href'),label:clean($(e).text())}));
 const expectedToc=headings.filter(h=>h.region==='content'&&[2,3].includes(h.level)&&h.id).map(h=>({href:'#'+h.id,label:h.text}));
 // In-page TOC is generated from existing content headings, independently of
 // authored Chapter discovery. Both navigation surfaces have distinct purposes.
 const minimumTocHeadings=r.type==='domain'?2:4;
 if(expectedToc.length<minimumTocHeadings?main.find('nav.toc').length!==0:JSON.stringify(toc)!==JSON.stringify(expectedToc))failures.push('toc-outline-contract');
 const images=main.find('img').toArray().map(e=>({src:$(e).attr('src')??null,alt:$(e).attr('alt')??null,linked:$(e).closest('a[href]').length>0,caption:clean($(e).closest('figure').find('figcaption').first().text())||null}));
 for(const image of images){if(image.alt===null)observations.push({type:'image-alt-missing',image});else if(!clean(image.alt)&&image.linked)observations.push({type:'linked-image-empty-alt-review',image});}
 const elements=Object.fromEntries(['header','nav','main','footer','article','section','aside','figure','figcaption','table','thead','tbody','th','ul','ol','dl','pre','code','blockquote','img'].map(tag=>[tag,$(tag).length]));
 const tables=main.find('table').toArray().map(e=>{const t=$(e);return {headerCells:t.find('th').length,columnHeaders:t.find('th[scope=col]').length,rowHeaders:t.find('th[scope=row]').length,emptyHeaders:t.find('th').toArray().filter(h=>!clean($(h).text())&&!$(h).attr('aria-label')&&!$(h).attr('aria-labelledby')).length,caption:clean(t.children('caption').text())||null}});
 if(tables.some(t=>t.emptyHeaders))observations.push({type:'empty-table-header',count:tables.reduce((n,t)=>n+t.emptyHeaders,0)});
 return {id:r.id,type:r.type,source:r.f,canonical:$('head link[rel=canonical]').attr('href')??null,language:$('html').attr('lang')??null,expected:{title:expectedTitle,description:expectedDescription,h1:r.h1??r.title},observed:{title,description,h1:headings.filter(h=>h.level===1).map(h=>h.text),mainPresent:!!clean(main.text()),headings,toc,duplicateIds,elements,images,tables},failures,observations};
}
export function summarizePageElements(records){
 const duplicates=key=>{const groups=new Map();for(const r of records){const value=normalized(r.observed[key]);if(!value)continue;if(!groups.has(value))groups.set(value,[]);groups.get(value).push(r.id)}return [...groups].filter(([,ids])=>ids.length>1).map(([value,ids])=>({value,ids}));};
 const duplicateTitles=duplicates('title'),duplicateDescriptions=duplicates('description'),byObservation={};
 for(const r of records)for(const o of r.observations)byObservation[o.type]=(byObservation[o.type]||0)+1;
 return {version:1,scope:'generated knowledge document elements; observations require contextual review, not editorial or live acceptance',summary:{resources:records.length,contractFailures:records.reduce((n,r)=>n+r.failures.length,0),duplicateTitles,duplicateDescriptions,headings:records.reduce((n,r)=>n+r.observed.headings.length,0),images:records.reduce((n,r)=>n+r.observed.images.length,0),tables:records.reduce((n,r)=>n+r.observed.tables.length,0),byObservation},records};
}
