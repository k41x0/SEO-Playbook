import fs from 'node:fs';
const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const ids=new Set(['GHSA-42h4-gpjh-8xhf','GHSA-qx47-vpjg-465w','GHSA-f3vc-4w2g-4762','GHSA-5pwf-qwq7-cwxj','GHSA-pvqx-4ghw-x6gp','GHSA-67qx-9g9r-35qr','GHSA-wp8c-jm64-5g84']);
const buildOnly=new Set(['cheerio','cheerio-select','css-select','domutils','htmlparser2','parse5','parse5-htmlparser2-tree-adapter','parse5-parser-stream']);
const findings=report.vulnerabilities;
if(report.error || !findings || !report.metadata?.vulnerabilities || !Object.keys(findings).length) throw Error('Invalid audit evidence');
function verify(name,stack=new Set()){
 if(!buildOnly.has(name)||!Object.hasOwn(findings,name)||stack.has(name)) throw Error('Unclassified vulnerability: '+name);
 const next=new Set([...stack,name]), v=findings[name];
 if(!Array.isArray(v.via)||!v.via.length) throw Error('Missing advisory evidence: '+name);
 for(const via of v.via){
  if(typeof via==='string') verify(via,next);
  else if(!['domutils','parse5'].includes(name)||via.name!==name||!ids.has(String(via.url).split('/').pop())) throw Error('Unclassified advisory: '+JSON.stringify(via));
 }
}
for(const name of Object.keys(findings)) verify(name);
console.log('::warning::Known build-only parser advisories remain unresolved; production release gate permits these findings only.');
