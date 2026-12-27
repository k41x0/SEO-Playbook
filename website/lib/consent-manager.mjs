export function createConsentManager({document,storage,onChoice,productionBase='/'}){
  const key='k41:seo-playbook:privacy:v1', lifetime=180*86400000;
  let choice=null;
  try{const v=JSON.parse(storage.getItem(key));if(v&&['accepted','rejected'].includes(v.choice)&&Number.isFinite(v.expires)&&v.expires>Date.now())choice=v.choice}catch{}
  const panel=document.createElement('section');
  panel.className='privacy-consent';panel.setAttribute('aria-label','Privacy and cookie preferences');
  panel.innerHTML='<h2 id="privacy-preferences-title">Privacy preferences</h2><p>We use optional Google Analytics through Google Tag Manager to understand how our knowledge resources are used. Analytics may use cookies and is disabled unless you accept.</p><div class="privacy-actions"><button type="button" data-choice="rejected">Reject analytics</button><button type="button" data-choice="accepted">Accept analytics</button></div><details><summary>Manage preferences</summary><p>Essential storage remembers your choice. Advertising consent remains denied.</p><label class="privacy-option"><input type="checkbox" name="analytics"> Enable optional analytics</label><button type="button" data-save>Save preferences</button></details><p class="privacy-links"><a href="'+productionBase+'privacy-policy/">Privacy policy</a> · <a href="https://policies.google.com/privacy">Google Privacy Policy</a> · <a href="https://policies.google.com/technologies/partner-sites">Google data usage</a></p>';
  panel.setAttribute('aria-labelledby','privacy-preferences-title');
  panel.hidden=choice!==null;document.body.append(panel);
  const settings=document.createElement('button');settings.type='button';settings.className='privacy-settings';settings.textContent='Privacy preferences';settings.setAttribute('aria-controls','privacy-preferences-panel');panel.id='privacy-preferences-panel';
  (document.querySelector('footer')||document.body).append(settings);
  const toggle=panel.querySelector('input[name=analytics]');toggle.checked=choice==='accepted';
  settings.addEventListener('click',()=>{toggle.checked=choice==='accepted';panel.hidden=false;panel.querySelector('details').open=true;panel.querySelector('summary').focus()});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;settings.focus()}});

 panel.addEventListener('click',e=>{const next=e.target.closest('button[data-save]')?(toggle.checked?'accepted':'rejected'):e.target.closest('button[data-choice]')?.dataset.choice;if(!next)return;choice=next;toggle.checked=next==='accepted';let saved=false;try{storage.setItem(key,JSON.stringify({choice,expires:Date.now()+lifetime}));saved=true}catch{}panel.hidden=true;settings.focus();onChoice(next,saved);});
 return {get choice(){return choice},notice(message){panel.hidden=false;panel.querySelector('p').textContent=message;}};
}
