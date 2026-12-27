import {attachMeasurement} from './measurement-browser.mjs';
import {productionOrigin,productionBase,safeReferrer} from './measurement-contract.mjs';
// Google transport requires explicit opt-in in production and test builds.
if(location.origin===productionOrigin&&location.pathname.startsWith(productionBase)){
 const automatic=document.querySelector('script[data-measurement-production="1"]')?.dataset.measurementProvider==='GTM-WGLH96J6';
 if(automatic){
  const key='k41:seo-playbook:privacy:v1', lifetime=180*86400000;
  let allowed=false,loaded=false,choice=null;
  try{const v=JSON.parse(localStorage.getItem(key));if(v&&['accepted','rejected'].includes(v.choice)&&Number.isFinite(v.expires)&&v.expires>Date.now())choice=v.choice}catch{}
  const panel=document.createElement('section');
  panel.className='privacy-consent';panel.setAttribute('aria-label','Privacy and cookie preferences');
  panel.innerHTML='<h2 id="privacy-preferences-title">Privacy preferences</h2><p>We use optional Google Analytics through Google Tag Manager to understand how our knowledge resources are used. Analytics may use cookies and is disabled unless you accept.</p><div class="privacy-actions"><button type="button" data-choice="rejected">Reject analytics</button><button type="button" data-choice="accepted">Accept analytics</button></div><details><summary>Manage preferences</summary><p>Essential storage remembers your choice. Advertising consent remains denied.</p><label class="privacy-option"><input type="checkbox" name="analytics"> Enable optional analytics</label><button type="button" data-save>Save preferences</button></details><p class="privacy-links"><a href="'+productionBase+'privacy-policy/">Privacy policy</a> · <a href="https://policies.google.com/privacy">Google Privacy Policy</a> · <a href="https://policies.google.com/technologies/partner-sites">Google data usage</a></p>';
  panel.setAttribute('aria-labelledby','privacy-preferences-title');
  panel.hidden=choice!==null;document.body.append(panel);
  const settings=document.createElement('button');settings.type='button';settings.className='privacy-settings';settings.textContent='Privacy preferences';settings.setAttribute('aria-controls','privacy-preferences-panel');panel.id='privacy-preferences-panel';
  (document.querySelector('footer')||document.body).append(settings);
  const toggle=panel.querySelector('input[name=analytics]');
  settings.addEventListener('click',()=>{toggle.checked=choice==='accepted';panel.hidden=false;panel.querySelector('details').open=true;panel.querySelector('summary').focus()});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){panel.hidden=true;settings.focus()}});
  window.dataLayer=window.dataLayer||[];
  function tag(){window.dataLayer.push(arguments)}
  const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  tag('consent','default',denied);
  function enable(){
   allowed=true;if(loaded){tag('consent','update',{...denied,analytics_storage:'granted'});document.dispatchEvent(new Event('measurement-consent-change'));return;}loaded=true;
   tag('consent','update',{...denied,analytics_storage:'granted'});
   tag('set','send_page_view',false);tag('set','ads_data_redaction',true);tag('set','allow_google_signals',false);tag('set','allow_ad_personalization_signals',false);
   window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
   const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';script.src='https://www.googletagmanager.com/gtm.js?id=GTM-WGLH96J6';document.head.append(script);
   fetch(productionBase+'assets/measurement-config.json',{credentials:'omit',referrerPolicy:'no-referrer'}).then(response=>{if(!response.ok)throw Error('configuration unavailable');return response.json()}).then(config=>{if(allowed)attachMeasurement({document,location,...config,consent:()=>allowed,send:payload=>{if(allowed)window.dataLayer.push({page_type:null,domain_id:null,resource_id:null,arc_id:null,chapter_id:null,navigation_type:null,destination_path:null,result_count:null,reference_domain:null,...payload,page_location:location.origin+location.pathname,page_referrer:safeReferrer(document.referrer)})}})}).catch(()=>{});
  }
  panel.addEventListener('click',e=>{
   const next=e.target.closest('button[data-save]')?(toggle.checked?'accepted':'rejected'):e.target.closest('button[data-choice]')?.dataset.choice;if(!next)return;
   choice=next;let saved=false;try{localStorage.setItem(key,JSON.stringify({choice,expires:Date.now()+lifetime}));saved=true}catch{}
   panel.hidden=true;(settings||document.querySelector('main')).focus();
   if(next==='accepted')enable();
   else{allowed=false;if(loaded){tag('consent','update',denied);for(const name of ['_ga','_ga_WQZDC3Y7QN'])document.cookie=name+'=; Max-Age=0; Path='+productionBase+'; Secure; SameSite=Lax';if(saved)location.reload();else{panel.hidden=false;panel.querySelector('p').textContent='Analytics disabled for this page. Storage is unavailable; reload or leave this page to unload Google tags.'}}}
  });
  if(choice==='accepted')enable();
 }else{
 const panel=document.createElement('section'),button=document.createElement('button'),notice=document.createElement('p');
 panel.setAttribute('aria-label','Optional measurement preview');
 notice.textContent='Measurement preview: optional local event testing. No analytics data is sent to Google.';
 button.type='button';button.textContent='Enable local measurement preview';button.disabled=true;
 panel.append(notice,button);document.body.append(panel);
 let allowed=false,loaded=false;
 const testId=document.querySelector('script[data-measurement-provider]')?.dataset.measurementProvider;
 const production=document.querySelector('script[data-measurement-production="1"]')?.dataset.measurementProvider==='GTM-WGLH96J6';
 const provider=production||/^GTM-[A-Z0-9]+$/.test(testId||'')&&testId!=='GTM-WGLH96J6';
 function google(payload){
  if(!allowed)return;
  window.dataLayer=window.dataLayer||[];
  function tag(){window.dataLayer.push(arguments)}
  if(!loaded){loaded=true;tag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});tag('consent','update',{analytics_storage:'granted'});window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});const script=document.createElement('script');script.async=true;script.referrerPolicy='no-referrer';script.src='https://www.googletagmanager.com/gtm.js?id='+testId;document.head.append(script);}
  window.dataLayer.push({...payload,page_location:location.origin+location.pathname,page_referrer:safeReferrer(document.referrer)});
 }
 try{
  const response=await fetch(productionBase+'assets/measurement-config.json',{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('configuration unavailable');
  const config=await response.json();
  attachMeasurement({document,location,...config,consent:()=>allowed,send:payload=>{document.dispatchEvent(new CustomEvent('measurement-preview',{detail:payload}));if(provider)google(payload)}});
  if(provider)button.textContent=production?'Enable optional analytics':'Enable Google Analytics test';
  if(production)notice.textContent='Optional analytics sends measurement data to Google. Enable only if you agree; you can disable it again on this page.';
  else if(provider)notice.textContent='Google Analytics test: enabling sends measurement data to Google. Use only in an authorized test environment.';
  button.disabled=false;
  button.addEventListener('click',()=>{allowed=!allowed;if(provider&&loaded)(function(){window.dataLayer.push(arguments)})('consent','update',{analytics_storage:allowed?'granted':'denied'});button.textContent=allowed?(production?'Disable optional analytics':provider?'Disable Google Analytics test':'Disable local measurement preview'):(production?'Enable optional analytics':provider?'Enable Google Analytics test':'Enable local measurement preview');document.dispatchEvent(new Event('measurement-consent-change'))});
 }catch{notice.textContent='Measurement preview unavailable.'}
 }
}
