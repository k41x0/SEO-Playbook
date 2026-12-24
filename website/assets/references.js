const workspace=document.querySelector('[data-reference-workspace]');
if(workspace){
 const form=workspace.querySelector('[data-reference-filter]'),input=form.querySelector('input'),status=form.querySelector('[data-reference-status]');
 const rows=[...workspace.querySelectorAll('[data-reference-source]')].map(el=>({el,text:el.textContent.normalize('NFKC').toLowerCase()}));
 const groups=[...workspace.querySelectorAll('[data-reference-group]')];
 const letters=new Map([...workspace.querySelectorAll('[data-reference-letter]')].map(a=>[a.dataset.referenceLetter,a.parentElement]));
 function apply(){
  const words=input.value.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);let visible=0;
  for(const {el,text} of rows){const match=words.every(w=>text.includes(w));el.hidden=!match;if(match)visible++;}
  for(const g of groups){const show=!!g.querySelector('[data-reference-source]:not([hidden])');g.hidden=!show;letters.get(g.dataset.referenceGroup).hidden=!show;}
  status.textContent=visible?visible+' of '+rows.length+' sources':'No matching sources. Try a different filter.';
 }
 form.addEventListener('submit',e=>e.preventDefault());input.addEventListener('input',apply);
 form.addEventListener('reset',()=>{input.value='';apply();});form.hidden=false;apply();
}
