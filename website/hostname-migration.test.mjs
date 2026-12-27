import test from 'node:test';
import assert from 'node:assert/strict';
import {rows,origin,base} from './lib/inventory.mjs';
import {plan,verify} from './lib/sitemap.mjs';
test('production hostname and stable route mapping',()=>{
 assert.equal(origin,'https://seo-playbook.k41x0.is-a.si');
 assert.equal(base,'');
 const old='https://k41x0.github.io/SEO-Playbook/',former='https://k41-origin.github.io/SEO-Playbook/',site=origin+base+'/';
 assert.ok(rows.length>0);
 const inventory=rows.map(r=>({...r,canonical:site+r.route,indexable:true,sitemap:true}));
 assert.equal(new Set(inventory.map(r=>r.id)).size,rows.length);
 for(const r of inventory){assert.equal(new URL(r.canonical).pathname,'/'+r.route);assert.equal(new URL(old+r.route).pathname.replace(/^\/SEO-Playbook(?=\/)/,''),new URL(r.canonical).pathname);assert.equal(new URL(former+r.route).pathname,new URL(old+r.route).pathname);}
 const docs=plan(inventory,site);
 assert.equal(verify(docs,inventory,site).count,rows.length);
 for(const xml of docs.values()){assert.ok(!xml.includes(old));assert.ok(!xml.includes(former));}
});
