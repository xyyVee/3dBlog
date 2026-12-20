import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {once} from 'node:events';
import {request} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {webServer} from '../src/server.mjs';

async function setup(t,trustProxy=false){
 const base=mkdtempSync(join(tmpdir(),'isles-insights-'));
 const root=join(base,'web'),dataDir=join(base,'private'),host='stats.example.org',origin='https://'+host;
 mkdirSync(join(root,'read'),{recursive:true});mkdirSync(dataDir,{mode:0o700});
 const password=randomBytes(24).toString('base64url');
 writeFileSync(join(dataDir,'stats.key'),createHash('sha256').update(password).digest('hex'),{mode:0o600});
 writeFileSync(join(root,'site-flags.json'),'{"feedback":true}');
 writeFileSync(join(root,'index.html'),'<title>海湾</title>');
 writeFileSync(join(root,'articles.json'),JSON.stringify([{id:'north',title:'灯塔 & 礁石',type:'idea',scene:'library',body:'文字'}]));
 writeFileSync(join(root,'read','north.html'),'<title>灯塔 &amp; 礁石 · 海湾</title>');
 let now=Date.parse('2026-03-03T15:40:00Z'),app;
 const start=async()=>{
  app=webServer({root,dataDir,production:true,trustProxy,publicOrigin:origin,nowDate:()=>new Date(now)});
  app.listen(0,'127.0.0.1');await once(app,'listening')
 };
 const close=()=>new Promise(resolve=>app.close(resolve));
 await start();
 t.after(async()=>{if(app.listening)await close();rmSync(base,{recursive:true,force:true})});
 const send=(path,cookie='',data,overrides={})=>new Promise((yes,no)=>{
  const post=data!==undefined,form=typeof data==='string';
  const headers={host,cookie,...post&&{origin,'content-type':form?'application/x-www-form-urlencoded':'application/json'},...overrides};
  const req=request({hostname:'127.0.0.1',port:app.address().port,path,method:post?'POST':'GET',headers,agent:false},res=>{
   let text='';res.setEncoding('utf8');res.on('data',s=>text+=s);
   res.on('end',()=>yes({status:res.statusCode,text,headers:res.headers,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]}))
  });
  req.on('error',no);req.end(form?data:JSON.stringify(data))
 });
 const auth=()=>send('/stats/login','','password='+password);
 return {auth,send,origin,dataDir,password,advance:ms=>now+=ms,restart:async()=>{await close();await start()}}
}
function metrics(page){
 return Object.fromEntries([...page.matchAll(/<span>([^<>]+)<\/span><strong>([0-9,]+)<\/strong>/g)].map(([,k,v])=>[k,Number(v.replaceAll(',',''))]))
}
test('Both private platforms deny direct links. Login accepts only the two local destinations.',async t=>{
 const {send,password}=await setup(t);
 for(const path of ['/stats','/stats/editor']){
  const denied=await send(path+'?range=all');
  assert.equal(denied.status,403);
  assert.equal(denied.headers['cache-control'],'no-store');
  assert.match(denied.text,/拒绝访问/);
  assert.doesNotMatch(denied.text,/password|访问概览|我的文稿|灯塔|<form/);
  assert.equal((await send(path,'',{action:'draft'})).status,403);
 }
 const login=await send('/stats/login?next=editor');
 assert.equal(login.status,200);
 assert.match(login.text,/value="editor" checked/);
 assert.doesNotMatch(login.text,/灯塔|我的文稿|访问概览/);
 const owner=await send('/stats/login','','password='+password+'&next=editor');
 assert.equal(owner.headers.location,'/stats/editor');
 for(const path of ['/stats','/stats/editor']){
  const page=await send(path,owner.cookie);
  assert.equal(page.status,200);assert.equal(page.headers['cache-control'],'no-store');
  assert.match(page.text,/退出登录/);assert.match(page.text,/正式数据/);assert.doesNotMatch(page.text,/本地数据/);
 }
 const invalid=await send('/stats/login',owner.cookie,'password='+password+'&next=https://other.example');
 assert.equal(invalid.headers.location,'/stats');
 assert.equal((await send('/stats/editor',owner.cookie)).status,403);
 await send('/stats/logout',invalid.cookie,'');
 assert.equal((await send('/stats/editor',invalid.cookie)).status,403);
});
test('Only a signed-in owner can see stored feedback. Sessions expire and logout revokes the cookie.',async t=>{
 const h=await setup(t),{auth,send}=h;
 const a=(await send('/')).cookie;
 const vote=await send('/api/feedback',a,{vote:'down'});
 const day=JSON.parse(vote.text).day;
 assert.equal((await send('/api/feedback',a,{suggestion:'<script>private-message</script>',language:'zh',day})).status,200);
 await h.restart();
 const login=await send('/stats?all=1',a);
 assert.equal(login.status,403);assert.match(login.text,/\/stats\/login/);assert.doesNotMatch(login.text,/private-message/);
 assert.equal(login.headers['cache-control'],'no-store');
 assert.equal((await send('/stats/login','','password='+h.password,{origin:'https://other.example'})).status,403);
 assert.equal((await send('/stats/login','','password=incorrect')).status,401);
 const owner=await auth();
 assert.equal(owner.status,303);assert.equal(owner.headers.location,'/stats');
 assert.match(owner.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Strict/);
 assert.match((await send('/stats',owner.cookie)).text,/&lt;script&gt;private-message&lt;\/script&gt;/);
 assert.equal((await send('/stats/logout',owner.cookie,'')).status,303);
 assert.doesNotMatch((await send('/stats',owner.cookie)).text,/private-message/);
 const second=await auth();h.advance(12*3600*1000);
 assert.doesNotMatch((await send('/stats',second.cookie)).text,/private-message/);
 for(let i=0;i<8;i++)assert.equal((await send('/stats/login','','password=wrong')).status,401);
 assert.equal((await auth()).status,429);
 h.advance(301000);assert.equal((await auth()).status,303);
});
test('Active browsers, counted clicks, article reads and Shanghai date ranges are independent',async t=>{
 const h=await setup(t),{auth,send}=h;
 const a=(await send('/villa')).cookie,b=(await send('/read/north.html')).cookie;
 assert.notEqual(a,b);
 const event=async(cookie,type,scene,target='')=>assert.equal((await send('/api/events',cookie,{type,scene,target})).status,204);
 await event(a,'view','villa');
 await event(a,'click','villa','pet.maine');await event(a,'click','villa','pet.maine');
 await event(a,'click','villa','villa.card:north');
 await event(a,'view','post','north');await event(b,'view','read','north');
 h.advance(240000);await event(b,'pulse','read','north');
 const owner=(await auth()).cookie;
 const report=async(range='all')=>(await send('/stats?live=0&range='+range,owner)).text;
 const page=await report();
 assert.deepEqual(metrics(page),{'当前在线':2,'访客数':2,'浏览量':3,'互动次数':3});
 assert.match(page,/抚摸缅因猫/);assert.match(page,/选择别墅挂画 · 灯塔 &amp; 礁石/);assert.doesNotMatch(page,/http-equiv="refresh"/);
 h.advance(61000);assert.equal(metrics(await report())['当前在线'],1);
 h.advance(15*60000);await event(a,'view','desk');
 assert.deepEqual(metrics(await report('1')),{'当前在线':1,'访客数':1,'浏览量':1,'互动次数':0});
 assert.deepEqual(metrics(await report('7')),{'当前在线':1,'访客数':2,'浏览量':4,'互动次数':3});
 h.advance(301000);assert.equal(metrics(await report())['当前在线'],0);
 const db=new DatabaseSync(join(h.dataDir,'feedback.sqlite'),{readOnly:true});
 const counters=db.prepare('SELECT visitor, n FROM audience WHERE target=?').all('pet.maine');
 assert.equal(counters.length,1);assert.equal(counters[0].n,2);assert.ok(!a.includes(counters[0].visitor));
 assert.equal(db.prepare("SELECT count(*) n FROM audience WHERE kind='pulse'").get().n,0);
 db.close();
});
test('Only allowed event names, scenes and published URLs are counted',async t=>{
 const {send}=await setup(t),cookie=(await send('/')).cookie,view={scene:'bay',type:'view'};
 const path='/api/events';
 assert.equal((await send(path)).status,405);
 assert.equal((await send(path,'',view)).status,403);
 assert.equal((await send(path,cookie,view,{origin:'null'})).status,403);
 for(const data of [{...view,text:'do not store'},{...view,scene:'__proto__'},{...view,scene:'read',target:'missing'},
   {...view,target:'https://example.org'},{...view,type:'click',target:'private'},{...view,type:'click',target:'toString'},{...view,type:'click',target:'villa.card:hidden'}]){
  assert.equal((await send(path,cookie,data)).status,400)
 }
 assert.equal((await send(path,cookie,{...view,text:'x'.repeat(5000)})).status,413);
});

test('A direct connection never accepts a claimed city or a forged proxy address',async t=>{
 const h=await setup(t);
 const browser=(await h.send('/')).cookie,view={type:'view',scene:'harbor'};
 const event=data=>h.send('/api/events',browser,data,{'x-forwarded-for':'223.5.5.5'});
 for(const key of ['country','city','ip'])assert.equal((await event({...view,[key]:'test'})).status,400);
 assert.equal((await event(view)).status,204);
 const page=(await h.send('/stats',(await h.auth()).cookie)).text;
 assert.match(page,/访客城市分布/);
 const section=page.split('id="regions">')[1].split('</section>')[0];
 assert.match(section.replace(/<[^>]*>/g,' '),/未知\s+1/);
 assert.doesNotMatch(page,/杭州市|223\.5\.5\.5/);
});

test('Workers, truck and each animal stay visible, with independent clicks and unique visitors',async t=>{
 const h=await setup(t),owner=(await h.auth()).cookie;
 const a=(await h.send('/')).cookie,b=(await h.send('/')).cookie;
 const report=async()=>(await h.send('/stats?range=1',owner)).text;
 const controls=['worker.greet','worker.raise','worker.fire','worker.close','harbor.truck','pet.maine','pet.silver','pet.collie'];
 function counts(page,action){
  const row=page.split('data-target="'+action+'"')[1]?.split('</tr>')[0];
  assert.ok(row,action);
  return [...row.matchAll(/<td>(?:<strong>)?(\d+)(?:<\/strong>)?<\/td>/g)].map(m=>Number(m[1]))
 }
 const before=await report();
 for(const target of controls)assert.deepEqual(counts(before,target),[0,0]);
 assert.equal(metrics(before)['互动次数'],0);
 for(const target of [...controls,'pet.maine','harbor.truck']){
  const scene=target==='pet.collie'?'bay':target.startsWith('pet.')?'villa':'harbor';
  assert.equal((await h.send('/api/events',a,{type:'click',scene,target})).status,204)
 }
 assert.equal((await h.send('/api/events',b,{type:'click',scene:'villa',target:'pet.silver'})).status,204);
 const page=await report();
 assert.equal(metrics(page)['互动次数'],11);
 assert.equal((page.match(/<tr data-group="pets"/g)||[]).length,3);
 assert.equal((page.match(/<tr data-group="dock"/g)||[]).length,5);
 for(const target of controls)assert.deepEqual(counts(page,target),
  target==='pet.silver'?[2,2]:['pet.maine','harbor.truck'].includes(target)?[1,2]:[1,1]);
});

test('Range counts include only retained hearts, while click history and captain votes stay independent',async t=>{
 const h=await setup(t),owner=(await h.auth()).cookie;
 const a=(await h.send('/')).cookie,b=(await h.send('/')).cookie;
 const report=async range=>(await h.send('/stats?range='+range,owner)).text;
 const like=async (cookie,liked,scene='read')=>{
  const result=await h.send('/api/likes',cookie,{id:'north',liked,scene});
  assert.equal(result.status,200);return JSON.parse(result.text).count
 };
 const totals=page=>[...page.split('data-item="north"')[1].split('</tr>')[0].matchAll(/data-field="(?:likes|total)">(\d+)/g)].map(m=>+m[1]);
 for(const target of ['content.like:north','content.unlike:north'])
  assert.equal((await h.send('/api/events',b,{type:'click',scene:'post',target})).status,400);
 assert.equal(await like(a,true),1);
 assert.equal(await like(a,true),1);
 assert.equal((await h.send('/api/feedback',a,{vote:'up'})).status,200);
 const date1=await report('1');
 assert.deepEqual(totals(date1),[1,1]);assert.equal(metrics(date1)['互动次数'],1);
 assert.match(date1,/data-kind="文章" data-item="north"/);
 h.advance(25*60000);
 assert.deepEqual(totals(await report('1')),[0,1]);
 assert.equal(await like(a,true),1);
 assert.equal(await like(b,true,'post'),2);
 assert.deepEqual(totals(await report('1')),[1,2]);
 assert.deepEqual(totals(await report('7')),[2,2]);
 assert.equal(await like(a,false),1);
 assert.equal(await like(a,false),1);
 assert.deepEqual(totals(await report('1')),[1,1]);
 assert.deepEqual(totals(await report('7')),[1,1]);
 const all=await report('all');
 assert.deepEqual(totals(all),[1]);
 assert.equal(metrics(all)['互动次数'],3);
 assert.equal(metrics(all)['访客数'],2);
 assert.match(all,/data-target="content\.like:north".*?点赞 · 灯塔 &amp; 礁石/);
 assert.match(all,/data-target="content\.unlike:north".*?取消点赞 · 灯塔 &amp; 礁石/);
 assert.match(all,/class="ballots"><div><b>1<\/b>喜欢/);
});
