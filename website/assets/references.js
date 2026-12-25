const workspace=document.querySelector('[data-reference-workspace]');
if(workspace){
 const form=workspace.querySelector('[data-reference-filter]'),panel=form.querySelector('details');
 const arc=form.querySelector('#reference-arc'),resource=form.querySelector('#reference-resource'),type=form.querySelector('#reference-type'),website=form.querySelector('#reference-website'),sort=form.querySelector('#reference-sort');
 const status=workspace.querySelector('[data-reference-status]'),empty=workspace.querySelector('[data-reference-empty]'),alphabet=workspace.querySelector('.reference-alphabet'),ranked=workspace.querySelector('[data-reference-ranked]'),results=workspace.querySelector('#reference-results');
 const groups=[...results.querySelectorAll('[data-reference-group]')];
 const letters=new Map([...alphabet.querySelectorAll('[data-reference-letter]')].map(a=>[a.dataset.referenceLetter,a.parentElement]));
 const split=value=>value.split(' ').filter(Boolean);
 const rows=groups.flatMap(group=>[...group.querySelectorAll('[data-reference-source]')].map(el=>({el,group,list:group.querySelector('.reference-list'),arcs:split(el.dataset.referenceArcs),resources:split(el.dataset.referenceResources),websites:split(el.dataset.referenceWebsites),type:el.dataset.referenceType,formal:Number(el.dataset.referenceFormal)})));
 const originalOrder=new Map(rows.map((r,i)=>[r.el,i]));
 let appliedSort='az';
 function resourceOptions(){
  if(arc.value&&resource.value&&resource.selectedOptions[0]?.dataset.arc!==arc.value)resource.value='';
  for(const opt of resource.options){const available=!opt.value||!arc.value||opt.dataset.arc===arc.value;opt.hidden=!available;opt.disabled=!available;}
  if(resource.selectedOptions[0]?.disabled)resource.value='';
 }
 function apply(){
  resourceOptions();
  const byCitation=sort.value==='cited',descending=sort.value==='za';
  if(sort.value!==appliedSort){
  if(byCitation){
   const ordered=[...rows].sort((a,b)=>b.formal-a.formal||originalOrder.get(a.el)-originalOrder.get(b.el));
   for(const row of ordered)ranked.append(row.el);
   ranked.hidden=false;
  }else{
   const ordered=descending?[...rows].reverse():rows;
   for(const row of ordered)row.list.append(row.el);
   const orderedGroups=descending?[...groups.filter(g=>g.dataset.referenceGroup!=='Other')].reverse().concat(groups.filter(g=>g.dataset.referenceGroup==='Other')):groups;
   for(const group of orderedGroups){results.insertBefore(group,ranked);alphabet.querySelector('ul').append(letters.get(group.dataset.referenceGroup));}
   ranked.hidden=true;
  }
  appliedSort=sort.value;
  }
  let visible=0;const groupCounts=new Map();
  for(const row of rows){
   const match=(!arc.value||row.arcs.includes(arc.value))&&(!resource.value||row.resources.includes(resource.value))&&(!type.value||row.type===type.value)&&(!website.value||row.websites.includes(website.value));
   row.el.hidden=!match;if(match){visible++;groupCounts.set(row.group,(groupCounts.get(row.group)??0)+1);}
  }
  for(const group of groups){const show=(groupCounts.get(group)??0)>0;group.hidden=byCitation||!show;letters.get(group.dataset.referenceGroup).hidden=!show;}
  alphabet.hidden=byCitation||visible===0;
  status.textContent=visible+' of '+rows.length+' sources';empty.hidden=visible!==0;
 }
 function reset(){for(const field of [arc,resource,type,website])field.value='';sort.value='az';apply();}
 function revealFragment(){
  const id=location.hash.slice(1),target=document.getElementById(id);
  if(!target||!workspace.contains(target))return;
  if(target.matches('[data-reference-source]')&&(target.hidden||target.closest('[hidden]'))||target.closest('[data-reference-group]')?.hidden){reset();requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));}
 }
 form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('change',apply);
 form.addEventListener('reset',e=>{e.preventDefault();reset();});
 if(matchMedia('(max-width:959px)').matches)panel.open=false;
 form.hidden=false;workspace.dataset.referenceEnhanced='1';apply();
 window.addEventListener('hashchange',revealFragment);revealFragment();
 if(navigator.clipboard?.writeText){
  const copyStatus=workspace.querySelector('[data-reference-copy-status]');
  for(const button of workspace.querySelectorAll('[data-reference-copy]'))button.hidden=false;
  workspace.addEventListener('click',async e=>{
   const button=e.target.closest('[data-reference-copy]');if(!button)return;
   const id=button.closest('[data-reference-source]').id;
   const url=new URL(location.href);url.search='';url.hash=id;
   try{await navigator.clipboard.writeText(url.href);button.textContent='Copied';copyStatus.textContent='Link copied to '+id.toUpperCase()+'.';setTimeout(()=>{button.textContent='Copy link';},1800);}
   catch{copyStatus.textContent='Unable to copy. Use the source permalink instead.';}
  });
 }
}
