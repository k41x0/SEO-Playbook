import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='https://k41x0.github.io',base='/SEO-Playbook/',root=path.resolve('dist');
const browser=await chromium.launch(),context=await browser.newContext(),page=await context.newPage();
const requests=[],external=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
await context.route('**/*',async route=>{
 const u=new URL(route.request().url());requests.push(u.origin+u.pathname);
 if(u.origin!==origin||!u.pathname.startsWith(base)){external.push(u.origin);return route.abort()}
 let f=path.resolve(root,u.pathname.slice(base.length));if(f!==root&&!f.startsWith(root+path.sep))return route.abort();
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f))return route.fulfill({status:404,body:''});
 return route.fulfill({path:f,contentType:({'.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css'})[path.extname(f)]});
});
await page.addInitScript(()=>{window.events=[];document.addEventListener('measurement-preview',e=>window.events.push(e.detail))});
try{
 await page.goto(origin+base+'?private=secret');
 const button=page.getByRole('button',{name:'Enable local measurement preview'});await button.waitFor();await page.waitForFunction(()=>!document.querySelector('[aria-label="Optional measurement preview"] button').disabled);
 assert.deepEqual(await page.evaluate(()=>window.events),[]);
 await button.click();await page.keyboard.press('Control+k');await page.locator('#global-search-overlay input').fill('semantic');await page.locator('.search-overlay-option[href]').first().waitFor();
 const events=await page.evaluate(()=>window.events);
 assert.equal(events[0].event,'page_view');assert.equal(events.length,1);assert.ok(!JSON.stringify(events).includes('secret'));assert.ok(!JSON.stringify(events).includes('semantic'));
 await page.locator('#global-search-overlay input').press('Escape');await page.getByRole('button',{name:'Disable local measurement preview'}).click();await page.keyboard.press('Control+k');await page.locator('#global-search-overlay input').fill('ranking');await page.locator('.search-overlay-option[href]').first().waitFor();assert.equal(await page.evaluate(()=>window.events.length),1);
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 fs.writeFileSync('measurement-assurance.json',JSON.stringify({scope:'intercepted local candidate, not Google network payloads',events,requests,external,errors},null,2));
}finally{await browser.close()}
