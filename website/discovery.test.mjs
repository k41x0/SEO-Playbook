import test from 'node:test';
import assert from 'node:assert/strict';
import {robotsText,llmsText} from './lib/discovery.mjs';
const site='https://example.org/';
const row=(type,route,extra={})=>({type,route,title:type,canonical:site+route,indexable:true,sitemap:true,...extra});
test('public discovery follows eligibility and domain hierarchy',()=>{
 const rows=[row('root',''),row('domain','a/'),row('topic','a/b/',{parent:'a/'}),row('support','about/'),row('support','search/',{indexable:false})];
 const out=llmsText(rows,site);
 assert.match(out,/## domain/);assert.ok(out.includes(site+'a/b/'));assert.ok(!out.includes(site+'search/'));
 assert.throws(()=>llmsText([...rows,rows[0]],site));
 assert.equal(robotsText(site),'User-agent: *\nAllow: /\n\nSitemap: https://example.org/sitemap.xml\n');
});
