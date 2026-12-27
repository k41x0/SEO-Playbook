export function createConsentManager({document,storage,onChoice,productionBase='/'}){
 const key='k41:seo-playbook:privacy:v1', lifetime=180*86400000;
 let choice=null;
 try{const v=JSON.parse(storage.getItem(key));if(v&&['accepted','rejected'].includes(v.choice)&&Number.isFinite(v.expires)&&v.expires>Date.now())choice=v.choice}catch{}
 const panel=document.createElement('section');
 panel.className='privacy-consent';panel.setAttribute('aria-labelledby','privacy-consent-title');
 const policyUrl=productionBase+'privacy-policy/';
 panel.innerHTML='<h2 id="privacy-consent-title">Privacy preferences</h2><p>We use optional Google Analytics through Google Tag Manager to understand how our knowledge resources are used. Analytics may use cookies and is disabled unless you accept.</p><div class="privacy-actions"><button type="button" data-choice="rejected">Reject analytics</button><button type="button" data-choice="accepted">Accept analytics</button></div><p class="privacy-links"><a href="'+policyUrl+'#privacy-settings">Manage preferences</a> · <a href="https://policies.google.com/privacy">Google Privacy Policy</a> · <a href="https://policies.google.com/technologies/partner-sites">Google data usage</a></p>';
 panel.hidden=choice!==null;document.body.append(panel);
 let settings=null,toggle=null,status=null;
 const main=document.querySelector('main');
 if(document.location.pathname===policyUrl&&main){
  settings=document.createElement('section');settings.id='privacy-settings';settings.className='privacy-settings';settings.setAttribute('aria-labelledby','privacy-settings-title');
  settings.innerHTML='<h2 id="privacy-settings-title">Privacy preferences</h2><p>Manage your analytics preferences. You can change or withdraw your consent at any time.</p><div class="privacy-settings-card"><div class="privacy-settings-row"><div><strong>Essential storage</strong><p>Remembers your privacy preferences.</p></div><span class="privacy-essential">Always active</span></div><div class="privacy-settings-row"><label for="privacy-analytics"><strong>Optional analytics</strong><span>Google Analytics usage measurement.</span></label><input id="privacy-analytics" type="checkbox" role="switch"></div><div class="privacy-settings-row privacy-settings-actions"><span role="status" aria-live="polite"></span><button type="button" data-save>Save preferences</button></div></div>';
  const anchor=document.getElementById('consent--privacy-preferences');
  if(anchor&&main.contains(anchor))anchor.after(settings);else main.append(settings);
  toggle=settings.querySelector('input');status=settings.querySelector('[role=status]');
  if(document.location.hash==='#privacy-settings')settings.scrollIntoView?.();
 }
 function sync(message){if(toggle)toggle.checked=choice==='accepted';if(status)status.textContent=message||(choice==='accepted'?'Analytics enabled':choice==='rejected'?'Analytics disabled':'Analytics disabled — no preference saved');}
 sync();
 function choose(next,source){
  choice=next;let saved=false;try{storage.setItem(key,JSON.stringify({choice,expires:Date.now()+lifetime}));saved=true}catch{}
  panel.hidden=true;sync(saved?'Preferences saved — '+(choice==='accepted'?'analytics enabled':'analytics disabled'):'Preference applied for this page only');
  if(source===panel){const target=settings?.querySelector('button')||main;target?.focus();}
  onChoice(next,saved);
 }
 panel.addEventListener('click',e=>{const next=e.target.closest('button[data-choice]')?.dataset.choice;if(next)choose(next,panel);});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;main?.focus();}});
 settings?.querySelector('[data-save]').addEventListener('click',()=>choose(toggle.checked?'accepted':'rejected',settings));
 return {get choice(){return choice},notice(message){if(status){status.textContent=message;}else{panel.hidden=false;panel.querySelector('p').textContent=message;}}};
}
