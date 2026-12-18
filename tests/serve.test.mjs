import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,existsSync,rmSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {webServer} from '../src/server.mjs';

const publicOrigin='https://islands.example',host='islands.example';
const raw=gzipSync('model');
const index='<html><head><meta charset="utf-8"></head><body>Islands</body></html>';

function fixture(t,feedback=true){
 const top=mkdtempSync(join(tmpdir(),'isles-test-'));
 const root=join(top,'web'),dataDir=join(top,'private');
 for(const dir of ['assets','read'])mkdirSync(join(root,dir),{recursive:true});
 writeFileSync(join(root,'site-flags.json'),JSON.stringify({feedback}));
 writeFileSync(join(root,'index.html'),index);
 writeFileSync(join(root,'read','first-light.html'),'<h1>Read</h1>');
 writeFileSync(join(root,'assets','27842f1514c213bd.bin.gz'),raw);
 writeFileSync(join(root,'assets','aaff1234567.svg'),'<svg/>');
 writeFileSync(join(root,'assets','notes.txt'),'private');
 symlinkSync(join(root,'site-flags.json'),join(root,'assets','deadbeef.webp'));
 t.after(()=>rmSync(top,{recursive:true,force:true}));
 return {root,dataDir,production:true,publicOrigin}
}
async function start(t,options){
 const app=webServer(options);
 app.listen(0,'127.0.0.1');
 await once(app,'listening');
 const port=app.address().port;
 const close=()=>app.listening?new Promise(r=>app.close(r)):Promise.resolve();
 t.after(close);
 const send=(path,{headers={},body,method=body?'POST':'GET'}={})=>new Promise((resolve,reject)=>{
  const req=request({
   hostname:'127.0.0.1',port,path,method,agent:false,
   headers:{host:options.production?host:'127.0.0.1:'+port,...headers}
  },res=>{
   const chunks=[];
   res.on('data',chunk=>chunks.push(chunk));
   res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes:Buffer.concat(chunks),text:Buffer.concat(chunks).toString()}));
  });
  req.on('error',reject);req.end(body);
 });
 return {send,port,close}
}

test('Explicit public origin and independent private storage are mandatory for production feedback',t=>{
 const options=fixture(t);
 for(const origin of [undefined,'http://islands.example','https://*','https://user@islands.example','https://islands.example/path','https://islands.example/']){
  assert.throws(()=>webServer({...options,publicOrigin:origin}),/PUBLIC_ORIGIN/);
 }
 for(const dataDir of [undefined,'relative',options.root,join(options.root,'sub')]){
  assert.throws(()=>webServer({...options,dataDir}),/DATA_DIR/);
 }
 mkdirSync(options.dataDir);
 chmodSync(options.dataDir,0o755);
 assert.throws(()=>webServer(options),/private/);
});

test('Web routes serve only known pages, published posts and content-addressed assets',async t=>{
 const options=fixture(t);
 const {send}=await start(t,options);
 for(const path of ['/','/villa','/desk?lang=en','/posts/first-light']){
  const page=await send(path);
  assert.equal(page.status,200);assert.equal(page.text,index);
  assert.equal(page.headers['cache-control'],'no-store');
 }
 assert.equal((await send('/read/first-light.html')).text,'<h1>Read</h1>');
 for(const path of ['/stats','/stats?all=1','/site-flags.json','/.feedback/feedback.sqlite','/posts/missing','/read/missing.html','/assets/notes.txt','/assets/deadbeef.webp','/assets/../index.html','/assets/%2e%2e/site-flags.json','/50','/246','/glow','/index.template.html']){
  assert.equal((await send(path)).status,404,path);
 }
 assert.equal((await send('/assets/aaff1234567.svg')).headers['content-type'],'image/svg+xml');
 const asset=await send('/assets/27842f1514c213bd.bin.gz');
 assert.equal(asset.headers['content-type'],'application/octet-stream');
 assert.equal(asset.headers['content-encoding'],undefined);
 assert.equal(asset.headers['set-cookie'],undefined);
 assert.match(asset.headers['cache-control'],/immutable/);
 assert.deepEqual(asset.bytes,raw);
 const head=await send('/assets/27842f1514c213bd.bin.gz',{method:'HEAD'});
 assert.equal(+head.headers['content-length'],raw.length);
 assert.equal(head.bytes.length,0);
});

test('Production rejects forged origin or host and keeps one ballot across restarts, ports and updates',async t=>{
 const options=fixture(t);
 const app=await start(t,options);
 assert.equal((await app.send('/',{headers:{host:'other.example','x-forwarded-host':host}})).status,403);
 assert.equal((await app.send('/',{headers:{origin:'https://other.example'}})).status,403);
 const rawCookie=(await app.send('/')).headers['set-cookie'][0];
 for(const part of ['__Host-yy_visitor=','Secure','HttpOnly','SameSite=Strict','Path=/'])assert.ok(rawCookie.includes(part));
 const cookie=rawCookie.split(';')[0];
 const headers={cookie,origin:publicOrigin,'content-type':'application/json'};
 const sendVote=(server,h)=>server.send('/api/feedback',{headers:h,body:JSON.stringify({vote:'up'})});
 for(const origin of ['http://islands.example','https://other.example','']){
  assert.equal((await sendVote(app,{...headers,origin})).status,403);
 }
 assert.equal((await sendVote(app,{'content-type':'application/json',cookie})).status,403);
 assert.equal((await sendVote(app,headers)).status,200);
 await app.close();
 writeFileSync(join(options.root,'index.html'),index+'updated');
 const next=await start(t,options);
 assert.equal((await sendVote(next,headers)).status,409);
 assert.ok(existsSync(join(options.dataDir,'feedback.sqlite')));
 assert.ok(!existsSync(join(options.dataDir,'preview.sqlite')));
});

test('Preview isolation, version changes and rollback keep real data out of statistics',async t=>{
 const options=fixture(t);
 const prod=await start(t,options);
 const cookie=(await prod.send('/')).headers['set-cookie'][0].split(';')[0];
 const headers={cookie,origin:publicOrigin,'content-type':'application/json'};
 assert.equal((await prod.send('/api/feedback',{headers,body:'{"vote":"up"}'})).status,200);
 await prod.close();
 const p=await start(t,{...options,production:false});
 const getVersion=async()=>Number((await p.send('/')).text.match(/name="yy-preview" content="(\d+)"/)[1]);
 const ver=await getVersion();
 assert.equal(await getVersion(),ver);
 assert.match((await p.send('/stats?all=1')).text,/累计 0 票/);
 assert.equal((await p.send('/',{headers:{host}})).status,403);
 const probe=()=>p.send('/api/feedback',{headers:{'X-YY-Preview':ver}});
 assert.equal((await probe()).status,200);
 writeFileSync(join(options.root,'index.html'),index+'updated');
 assert.ok(await getVersion()>ver);
 assert.equal((await probe()).status,412);
 writeFileSync(join(options.root,'index.html'),index);
 assert.ok(await getVersion()>ver+1);
 assert.ok(existsSync(join(options.dataDir,'preview.sqlite')));
});

test('A standalone fork has no ballot database, identity cookie or feedback route when disabled',async t=>{
 const options=fixture(t,false);
 for(const production of [true,false]){
  const p=await start(t,{...options,production,dataDir:undefined});
  const first=await p.send('/');
  assert.equal(first.status,200);
  assert.equal(first.headers['set-cookie'],undefined);
  assert.equal((await p.send('/stats')).status,404);
  assert.equal((await p.send('/api/feedback')).status,404);
  assert.equal((await p.send('/api/feedback',{body:'{}'})).status,404);
  if(!production){
   writeFileSync(join(options.root,'index.html'),index+'new');
   assert.notEqual((await p.send('/')).text.match(/name="yy-preview" content="([^"]+)"/)[1],
    first.text.match(/name="yy-preview" content="([^"]+)"/)[1]);
  }
 }
 assert.ok(!existsSync(options.dataDir));
});
