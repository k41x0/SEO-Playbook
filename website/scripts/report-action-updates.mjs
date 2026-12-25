// Read-only release discovery for pinned actions in the public workflows.
// A newer release is a review finding, not authorization to mutate a pin.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const dir='../.github/workflows';
const pins=new Map();
for(const file of fs.readdirSync(dir).filter(f=>/\.ya?ml$/.test(f)).sort()){
  const yaml=fs.readFileSync(dir+'/'+file,'utf8');
  for(const match of yaml.matchAll(/^\s*(?:-\s*)?uses:\s+([\w.-]+\/[\w.-]+)@([a-f0-9]{40})(?:\s|$)/gm)){
    const [,repo,sha]=match;
    const key=repo+'@'+sha;
    const entry=pins.get(key)??{repo,sha,workflows:[]};
    entry.workflows.push(file);
    pins.set(key,entry);
  }
}
if(!pins.size)throw Error('No pinned actions discovered');
const api=(path)=>JSON.parse(execFileSync('gh',['api',path],{encoding:'utf8',timeout:30000}));
const releases=new Map(),findings=[];
for(const entry of pins.values()){
  try{
    if(!releases.has(entry.repo)){
      const release=api('repos/'+entry.repo+'/releases/latest');
      const tag=release.tag_name;
      if(!tag)throw Error('No stable release tag');
      const commit=api('repos/'+entry.repo+'/commits/'+encodeURIComponent(tag));
      if(!/^[a-f0-9]{40}$/.test(commit.sha))throw Error('Unresolved release commit');
      releases.set(entry.repo,{latest_tag:tag,latest_sha:commit.sha,release_url:release.html_url});
    }
    const latest=releases.get(entry.repo);
    findings.push({...entry,workflows:[...new Set(entry.workflows)],...latest,status:entry.sha===latest.latest_sha?'matches_latest':'review_version_difference'});
  }catch(error){
    findings.push({...entry,status:'unavailable',error:String(error.message)});
  }
}
fs.mkdirSync('evidence/dependencies',{recursive:true});
fs.writeFileSync('evidence/dependencies/github-actions-updates.json',JSON.stringify({scope:'Latest stable release comparison; not compatibility certification or vulnerability scanning',findings},null,2)+'\n');
console.log(JSON.stringify(findings,null,2));
if(findings.some(f=>f.status==='unavailable'))process.exitCode=1;
