import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {assignIdentity} from './identity.mjs';
const root=path.resolve('..'),base=process.env.BASE??'',origin=process.env.ORIGIN??'https://seo-playbook.k41x0.is-a.si';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>s.toLowerCase().replace(/\.md$/,'').replace(/^\d+(?:\.\d+)?-/,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const files=['README.md',...fs.readdirSync(root).filter(x=>/^(0[1-9]|1[0-6])-/.test(x)&&fs.statSync(path.join(root,x)).isDirectory()).flatMap(d=>fs.readdirSync(path.join(root,d)).filter(x=>x.endsWith('.md')).map(x=>d+'/'+x))];
const rows=files.map(f=>{const [d,n]=f.split('/'),body=fs.readFileSync(path.join(root,f),'utf8');return {f,body,title:body.match(/^# (.+)$/m)?.[1],route:n?slug(d)+'/'+(n==='README.md'?'':slug(n)+'/'):'',parent:n?slug(d)+'/':'',type:!n?'root':n==='README.md'?'domain':'topic'}});
assignIdentity(rows,JSON.parse(fs.readFileSync('identity.json','utf8')));
const map=new Map(rows.map(r=>[r.f,r]));if(new Set(rows.map(r=>r.route)).size!==rows.length||rows.some(r=>!r.title))throw Error('Inventory mismatch');
const url=r=>base+'/'+r.route,link=r=>'<a href="'+esc(url(r))+'">'+esc(r.title)+'</a>';
const put=(f,c)=>{const p=path.join('dist',f);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,c)};

export {root,base,origin,esc,rows,map,url,link,put};
export const sourceDigest=()=>crypto.createHash('sha256').update(JSON.stringify(rows.map(r=>[r.f,fs.readFileSync(path.join(root,r.f),'utf8')]))).digest('hex');
if(new URL(origin).origin!==origin||!origin.startsWith('https://')||!/^((\/[A-Za-z0-9-]+)*)$/.test(base))throw Error('Invalid origin/base');
