import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readFileSync,statSync,writeFileSync,symlinkSync,existsSync,rmSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {DatabaseSync} from 'node:sqlite';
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
 for(const path of ['/stats','/stats?all=1','/stats/login','/stats/editor','/site-flags.json','/.feedback/feedback.sqlite','/posts/missing','/read/missing.html','/assets/notes.txt','/assets/deadbeef.webp','/assets/../index.html','/assets/%2e%2e/site-flags.json','/50','/246','/glow','/index.template.html']){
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
 assert.ok(!existsSync(join(options.dataDir,'managed-preview.sqlite')));
 assert.ok(!existsSync(join(options.dataDir,'preview-password.txt')));
});

function previewLogin(app,options){
 const password=readFileSync(join(options.dataDir,'preview-password.txt'),'utf8').trim();
 return app.send('/stats/login',{headers:{origin:'http://127.0.0.1:'+app.port,
  'content-type':'application/x-www-form-urlencoded'},body:'password='+password});
}

test('A preview requires its own owner key and isolates sessions by server',async t=>{
 const options={...fixture(t),production:false};
 const a=await start(t,options),b=await start(t,options);
 const key=join(options.dataDir,'preview-password.txt');
 assert.equal(statSync(key).mode&0o777,0o600);
 assert.match(readFileSync(key,'utf8').trim(),/^[A-Za-z0-9_-]{32}$/);
 assert.equal((await a.send('/.feedback/preview-password.txt')).status,404);
 for(const path of ['/stats?all=1','/stats/editor']){
  const denied=await a.send(path);
  assert.equal(denied.status,403);
  assert.doesNotMatch(denied.text,/password|当前在线|我的文稿/);
  const head=await a.send(path,{method:'HEAD'});
  assert.equal(head.status,403);assert.equal(head.bytes.length,0);
 }
 const auth=await previewLogin(a,options);
 assert.equal(auth.status,303);
 const header=auth.headers['set-cookie'][0],cookie=header.split(';')[0];
 assert.ok(header.startsWith('yy_owner_'+a.port+'='));
 assert.match(header,/Path=\/; HttpOnly; SameSite=Strict/);
 const stats=await a.send('/stats',{headers:{cookie}});
 assert.equal(stats.status,200);assert.match(stats.text,/退出登录/);
 assert.match(stats.text,/本地数据/);assert.doesNotMatch(stats.text,/正式数据/);
 assert.equal((await b.send('/stats',{headers:{cookie}})).status,403);
 assert.equal((await previewLogin(b,options)).status,303);
 const logout=await a.send('/stats/logout',{method:'POST',headers:{cookie,origin:'http://127.0.0.1:'+a.port}});
 assert.equal(logout.status,303);assert.equal(logout.headers.location,'/stats/login');
 assert.equal((await a.send('/stats',{headers:{cookie}})).status,403);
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
 const login=await previewLogin(p,options);
 const owner=login.headers['set-cookie'][0].split(';')[0];
 assert.match((await p.send('/stats?all=1',{headers:{cookie:owner}})).text,/累计 0 票/);
 assert.equal((await p.send('/',{headers:{host}})).status,403);
 const probe=()=>p.send('/api/feedback',{headers:{'X-YY-Preview':ver}});
 assert.equal((await probe()).status,200);
 writeFileSync(join(options.root,'index.html'),index+'updated');
 assert.ok(await getVersion()>ver);
 assert.equal((await probe()).status,412);
 writeFileSync(join(options.root,'index.html'),index);
 assert.ok(await getVersion()>ver+1);
 assert.ok(existsSync(join(options.dataDir,'managed-preview.sqlite')));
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
  assert.equal((await p.send('/api/likes?id=first-light')).status,404);
  assert.equal((await p.send('/api/likes',{body:'{}'})).status,404);
  if(!production){
   writeFileSync(join(options.root,'index.html'),index+'new');
   assert.notEqual((await p.send('/')).text.match(/name="yy-preview" content="([^"]+)"/)[1],
    first.text.match(/name="yy-preview" content="([^"]+)"/)[1]);
  }
 }
 assert.ok(!existsSync(options.dataDir));
});

test('Content likes are idempotent and independent of ballots, dates, releases and the owner key',async t=>{
 let stamp=Date.parse('2026-03-03T17:00:00Z');
 const options={...fixture(t),nowDate:()=>new Date(stamp)},id='first-light';
 writeFileSync(join(options.root,'read','south.html'),'<h1>South</h1>');
 let app=await start(t,options);
 const api='/api/likes';
 const first=await app.send(api+'?id='+id);
 assert.equal(first.status,200);assert.equal(first.headers['cache-control'],'no-store');
 assert.deepEqual(JSON.parse(first.text),{id,liked:false,count:0});
 const a=first.headers['set-cookie'][0].split(';')[0],b=(await app.send('/')).headers['set-cookie'][0].split(';')[0];
 const check=async(cookie,liked,count,target=id,write=false)=>{
  const headers={cookie,origin:publicOrigin,'content-type':'application/json'};
  const res=write?await app.send(api,{headers,body:JSON.stringify({id:target,liked})}):await app.send(api+'?id='+target,{headers});
  assert.equal(res.status,200);assert.deepEqual(JSON.parse(res.text),{id:target,liked,count})
 };
 // Parallel retries from the same browser result in a single active like.
 await Promise.all(Array.from({length:5},()=>check(a,true,1,id,true)));
 await check(b,false,1);await check(b,true,2,id,true);await check(a,true,2);
 await check(a,true,1,'south',true);await check(b,false,1,'south');
 assert.equal(JSON.parse((await app.send('/api/feedback',{headers:{cookie:a}})).text).submitted,false);
 const headers={cookie:a,origin:publicOrigin,'content-type':'application/json'};
 assert.equal((await app.send('/api/feedback',{headers,body:'{"vote":"up"}'})).status,200);
 await app.close();stamp+=86400000;
 writeFileSync(join(options.root,'index.html'),index+'new');
 app=await start(t,options);
 await check(a,true,2,id,true);
 const db=new DatabaseSync(join(options.dataDir,'feedback.sqlite'),{readOnly:true});
 try{
  const rows=db.prepare('SELECT * FROM content_likes').all();
  assert.equal(rows.length,3);
  for(const row of rows){
   assert.deepEqual(Object.keys(row),['edition','target','visitor','day']);
   assert.match(row.visitor,/^[a-f0-9]{64}$/);assert.equal(row.day,'2026-03-04')
  }
 }finally{db.close()}
 await check(a,false,1,id,true);await check(a,false,1,id,true);await check(b,true,1);
 await check(b,false,0,id,true);await check(a,false,0);await check(a,true,1,'south')
});

test('Like routes require a live ID, a same-origin JSON write, a visitor and bounded traffic',async t=>{
 let time=Date.parse('2026-04-04T00:00:00Z');
 const options={...fixture(t),nowDate:()=>new Date(time)};
 symlinkSync(join(options.root,'index.html'),join(options.root,'read','aliased.html'));
 const {send}=await start(t,options);
 const cookie=(await send('/')).headers['set-cookie'][0].split(';')[0],api='/api/likes',id='first-light';
 const headers={cookie,origin:publicOrigin,'content-type':'application/json'};
 const change=(data={id,liked:true},h=headers,path=api)=>send(path,{headers:h,body:JSON.stringify(data)});
 for(const path of ['', '?id=','?id=..%2findex','?id='+id+'&id='+id,'?id='+id+'&extra=read']){
  assert.equal((await send(api+path,{headers})).status,400)
 }
 for(const bad of ['about','constructor','aliased','unknown']){
  assert.equal((await send(api+'?id='+bad,{headers})).status,404);
  assert.equal((await change({id:bad,liked:true})).status,404)
 }
 for(const data of [{id},{id,liked:1},{id,liked:'false'},{id,liked:true,scene:'about'},
   {id,liked:true,ip:'invalid'},{id:[],liked:true},{id:'../index',liked:false}]){
  assert.equal((await change(data)).status,400)
 }
 assert.equal((await change(undefined,headers,api+'?id='+id)).status,400);
 assert.equal((await send(api,{headers,method:'DELETE'})).status,405);
 for(const bad of [{cookie:''},{origin:'https://other.example'},{origin:''},{'content-type':'text/plain'}]){
  assert.equal((await change(undefined,{...headers,...bad})).status,403)
 }
 time+=60000;
 for(let i=0;i<60;i++)assert.equal((await change()).status,200);
 assert.equal((await change()).status,429);
 assert.equal((await send(api+'?id='+id,{headers})).status,200);
 time+=60000;assert.equal((await change()).status,200)
});

test('Preview content likes require a matching build and cannot spill into a replacement',async t=>{
 const options={...fixture(t),production:false},app=await start(t,options);
 const first=await app.send('/'),cookie=first.headers['set-cookie'][0].split(';')[0];
 const version=page=>page.text.match(/name="yy-preview" content="(\d+)"/)[1];
 const headers={cookie,origin:'http://127.0.0.1:'+app.port,'content-type':'application/json'};
 const id='first-light',url='/api/likes?id='+id;
 const toggle=()=>app.send('/api/likes',{headers,body:JSON.stringify({id,liked:true,scene:'read'})});
 assert.equal((await toggle()).status,412);
 headers['x-yy-preview']=version(first);
 assert.equal((await toggle()).status,200);assert.equal((await toggle()).status,200);
 assert.deepEqual(JSON.parse((await app.send(url,{headers})).text),{id,liked:true,count:1});
 writeFileSync(join(options.root,'index.html'),index+'new');
 assert.equal((await toggle()).status,412);assert.equal((await app.send(url,{headers})).status,412);
 headers['x-yy-preview']=version(await app.send('/'));
 assert.deepEqual(JSON.parse((await app.send(url,{headers})).text),{id,liked:false,count:0})
});

test('A like and its one recorded click commit together or both roll back',async t=>{
 const options={...fixture(t),production:false},app=await start(t,options),page=await app.send('/');
 const headers={cookie:page.headers['set-cookie'][0].split(';')[0],origin:'http://127.0.0.1:'+app.port,
  'content-type':'application/json','x-yy-preview':page.text.match(/name="yy-preview" content="(\d+)"/)[1]};
 const db=new DatabaseSync(join(options.dataDir,'managed-preview.sqlite'));
 t.after(()=>db.close());
 const post=liked=>app.send('/api/likes',{headers,body:JSON.stringify({id:'first-light',liked,scene:'read'})});
 db.exec("CREATE TRIGGER reject_click BEFORE INSERT ON audience BEGIN SELECT RAISE(FAIL,'test rollback'); END");
 const failed=t.mock.method(console,'error',()=>{});
 try{assert.equal((await post(true)).status,500)}finally{failed.mock.restore()}
 assert.equal(db.prepare('SELECT count(*) n FROM content_likes').get().n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM presence').get().n,0);
 db.exec('DROP TRIGGER reject_click');
 for(const liked of [true,true,false,false])assert.equal((await post(liked)).status,200);
 assert.equal(db.prepare('SELECT count(*) n FROM content_likes').get().n,0);
 const entries=db.prepare('SELECT scene,target,n FROM audience ORDER BY target').all();
 assert.deepEqual(entries.map(row=>[row.scene,row.target,row.n]),[
  ['read','content.like:first-light',1],['read','content.unlike:first-light',1]
 ])
});
