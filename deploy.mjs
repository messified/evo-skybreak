// Publish only the tested static page. The AWS CLI supplies authentication,
// and the temporary upload URL stays in this process.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import tls from 'node:tls';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
// Trust the same OS certificate authorities as the local browser while
// keeping normal chain and hostname verification enabled.
if(tls.setDefaultCACertificates && tls.getCACertificates){
 tls.setDefaultCACertificates([...tls.getCACertificates('default'),...tls.getCACertificates('system')]);
}
const check=process.argv[2]==='--verify-only';
if(process.argv.length>2&&(!check||process.argv.length>3))throw Error('Expected no arguments or --verify-only');
const appId=process.env.AMPLIFY_APP_ID;
if(!appId||!/^d[a-z0-9]+$/.test(appId))throw Error('Set AMPLIFY_APP_ID to your Amplify app ID.');
const branch='main';
function aws(...args){
 const command=['amplify',...args,'--app-id',appId,'--no-cli-pager','--output','json'];
 try{return JSON.parse(execFileSync('aws',command,{encoding:'utf8',stdio:['ignore','pipe','inherit']}))}
 catch{throw Error('AWS command failed: amplify '+args[0])}
}
const app=aws('get-app','--query','app.{name:name,platform:platform,defaultDomain:defaultDomain}');
if(app.name!=='evo-skybreak'||app.platform!=='WEB')throw Error('Expected the evo-skybreak static app.');
const page=readFileSync('dist/index.html');
if(!check){
 const archive=execFileSync('zip',['-q','-X','-','index.html'],{cwd:'dist',maxBuffer:16*1024*1024});
 const target=['--branch-name',branch];
 const {jobId,zipUploadUrl}=aws('create-deployment',...target);
 console.log('Uploading index.html for deployment',jobId);
 const upload=await fetch(zipUploadUrl,{method:'PUT',body:archive,headers:{'Content-Type':'application/zip'},redirect:'error'})
  .catch(()=>{throw Error('Upload failed before receiving an HTTP response')});
 if(!upload.ok)throw Error('Artifact upload failed, HTTP '+upload.status);
 await upload.arrayBuffer();
 const id=[...target,'--job-id',jobId];
 aws('start-deployment',...id);
 let status;
 for(let i=0;i<90;i++){
  const next=aws('get-job',...id,'--query','job.summary.status');
  if(next!==status)console.log(next);
  status=next;
  if(['SUCCEED','FAILED','CANCELLED'].includes(status))break;
  await wait(4000)
 }
 if(status!=='SUCCEED')throw Error('Check Amplify deployment '+jobId+' ('+status+')');
}
const url='https://'+branch+'.'+app.defaultDomain+'/';
for(let attempt=0;attempt<30;attempt++){
 const body=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store'})
  .then(async r=>r.ok?Buffer.from(await r.arrayBuffer()):null).catch(error=>{
   if(!attempt)console.error('HTTPS check:',error.cause?.message||error.message);
   return null;
  });
 if(body?.equals(page)){console.log('Verified public game at '+url);process.exit(0)}
 await wait(4000)
}
throw Error('Could not verify a matching public page at '+url);
