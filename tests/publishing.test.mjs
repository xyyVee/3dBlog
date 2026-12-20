import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash,randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {webServer} from '../src/server.mjs';

const editor='/stats/editor',host='editor.example.org',origin='https://'+host;
const digest=value=>createHash('sha256').update(value).digest('hex');
const note={id:'',revision:0,action:'draft',title:'林间来信',short:'来信',summary:'一封来自林间的信。',
 body:'## 清晨\n\n远处的溪水刚刚醒来。',date:'2026-03-03',scene:'library',type:'idea',image:''};
// Two valid single-pixel WebP files, one lossless and one lossy.
const pixels=['UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==','UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'];
const asImage=s=>'data:image/webp;base64,'+s;

async function setup(t){
 const base=mkdtempSync(join(tmpdir(),'isles-publish-')),dataDir=join(base,'private');
 let app,root,release=0;
 const close=()=>new Promise(resolve=>app.close(resolve));
 t.after(async()=>{if(app?.listening)await close();rmSync(base,{recursive:true,force:true})});
 mkdirSync(dataDir,{mode:0o700});
 const password=randomBytes(24).toString('base64url');
 writeFileSync(join(dataDir,'stats.key'),digest(password),{mode:0o600});
 async function start(){
  if(app)await close();
  // Simulate deployment into a clean release directory with only private storage carried over.
  const out=join(base,'release-'+(++release));
  const result=spawnSync(process.execPath,['scripts/build.mjs','--site','examples/starter','--out',out],
   {cwd:join(import.meta.dirname,'..'),encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  root=join(out,'web');
  writeFileSync(join(root,'site-flags.json'),'{"feedback":true}');
  app=webServer({root,dataDir,production:true,publicOrigin:origin});
  app.listen(0,'127.0.0.1');await once(app,'listening')
 }
 await start();
 const send=(path,cookie='',body,source=origin)=>new Promise((resolve,reject)=>{
  const post=body!==undefined,form=typeof body==='string',headers={host,cookie};
  if(source&&(post||source!==origin))headers.origin=source;
  if(post)headers['content-type']=form?'application/x-www-form-urlencoded':'application/json';
  const req=request({hostname:'127.0.0.1',port:app.address().port,path,headers,method:post?'POST':'GET',agent:false},res=>{
   const chunks=[];res.on('data',chunk=>chunks.push(chunk));
   res.on('end',()=>{
    const bytes=Buffer.concat(chunks);
    resolve({status:res.statusCode,headers:res.headers,bytes,text:bytes.toString(),cookie:res.headers['set-cookie']?.[0]?.split(';')[0]})
   })
  });
  req.on('error',reject);req.end(form?body:JSON.stringify(body))
 });
 const login=async()=>{
  const result=await send('/stats/login','','password='+password);
  assert.equal(result.status,303);assert.ok(result.cookie);return result.cookie
 };
 const save=async(cookie,action,previous=note,fields={})=>{
  const {id,revision,title,short,summary,body,date,scene,type,image,projectUrl,websiteUrl,repoUrl}=previous;
  const input={id,revision,title,short,summary,body,date,scene,type,image,projectUrl,websiteUrl,repoUrl,action,...fields};
  const result=await send(editor,cookie,input);
  assert.equal(result.status,200,result.text.slice(0,160));
  assert.equal(result.headers['cache-control'],'no-store');
  const {ok,post}=JSON.parse(result.text);
  assert.equal(ok,true);
  if(action==='discard'&&!previous.live){assert.equal(post,null);return null}
  if(id)assert.equal(post.id,id);
  else assert.match(post.id,/^note-[a-f0-9]{16}$/);
  assert.ok(Number.isInteger(post.revision)&&post.revision>revision);
  assert.equal(post.live,action!=='unpublish'&&(action==='publish'||!!previous.live));
  assert.equal(post.draft,action==='draft'||action==='unpublish');
  if(action==='unpublish')assert.equal(post.withdrawn,true);
  if(action==='publish')assert.ok(!post.withdrawn);
  if(action==='publish'||action==='draft')for(const key of ['title','short','summary','body','date','scene','type'])assert.equal(post[key],input[key],key);
  return post
 };
 return {send,login,save,restart:start,index:()=>readFileSync(join(root,'index.html'),'utf8')}
}

test('Editing requires an owner session and same origin. Unpublished drafts are private and disposable.',async t=>{
 const {send,login,save}=await setup(t);
 const signIn=await send('/stats/login');
 assert.equal(signIn.status,200);assert.match(signIn.text,/name="password"/);
 for(const path of [editor,'/stats','/stats?range=all']){
  const guest=await send(path);
  assert.equal(guest.status,403,path);
  assert.equal(guest.headers['cache-control'],'no-store');
  assert.doesNotMatch(guest.text,/name="password"|天亮前的第一班船|导入文档|互动明细/)
 }
 assert.equal((await send(editor,'',note)).status,403);
 for(const path of ['/articles.json','/stats.key','/feedback.sqlite'])assert.equal((await send(path)).status,404,path);
 const owner=await login();
 for(const source of ['','null','https://other.example'])assert.equal((await send(editor,owner,note,source)).status,403);
 assert.equal((await send(editor,owner,undefined,'https://other.example')).status,403);
 const page=await send(editor,owner);
 assert.equal(page.status,200);assert.equal(page.headers['cache-control'],'no-store');
 const ids=[...page.text.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,'Editor form and image controls must have unique IDs');
 for(const edge of ['top','right','bottom','left'])assert.match(page.text,new RegExp('<input type="range"[^>]+id="'+edge+'"'));
 for(const [,id] of page.text.matchAll(/\bel\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
 const draft=await save(owner,'draft');
 const home=await send('/');
 assert.ok(!home.text.includes(draft.title)&&!home.text.includes(draft.id));
 for(const path of ['/posts/'+draft.id,'/read/'+draft.id+'.html'])assert.equal((await send(path)).status,404);
 assert.equal((await send('/api/likes?id='+draft.id,home.cookie)).status,404);
 assert.equal((await send('/api/likes',home.cookie,{id:draft.id,liked:true})).status,404);
 assert.equal((await send('/api/events',home.cookie,{type:'view',scene:'post',target:draft.id})).status,400);
 await save(owner,'discard',draft);
 assert.ok(!(await send(editor,owner)).text.includes(draft.id));
 assert.equal((await send('/stats/logout',owner,'')).status,303);
 for(const path of [editor,'/stats'])assert.equal((await send(path,owner)).status,403);
 assert.equal((await send(editor,owner,note)).status,403)
});

test('Published notes reach both readers and statistics. Revisions and drafts survive release replacement.',async t=>{
 const {send,login,save,restart,index}=await setup(t);
 let owner=await login();
 const draft=await save(owner,'draft'),id=draft.id;
 const report=async()=>(await send('/stats?live=0',owner)).text;
 assert.ok(!(await report()).includes(draft.title));
 const live=await save(owner,'publish',draft);
 const checkPublic=async post=>{
  for(const path of ['/','/desk','/posts/'+id,'/read/'+id+'.html']){
   const page=await send(path);
   assert.equal(page.status,200,path);
   assert.ok(page.text.includes(post.title)&&page.text.includes(post.body.split('\n').at(-1)),path);
   assert.ok(!page.text.includes('仅在草稿中的山谷')&&!page.text.includes('未发布的正文'),path)
  }
  assert.ok((await report()).includes(post.title));
  assert.ok(!index().includes(id),'runtime content must not rewrite the built website')
 };
 await checkPublic(live);
 const visitor=(await send('/posts/'+id)).cookie;
 for(const scene of ['post','read'])assert.equal((await send('/api/events',visitor,{type:'view',scene,target:id})).status,204);
 const pending=await save(owner,'draft',live,{title:'仅在草稿中的山谷',body:'未发布的正文'});
 assert.equal((await send(editor,owner,{...note,id,revision:live.revision,action:'publish'})).status,409);
 await checkPublic(live);
 await restart();
 assert.equal((await send(editor,owner,note)).status,403);
 owner=await login();
 await checkPublic(live);
 assert.ok((await report()).includes(live.title+'</th><td>1</td><td>2</td>'),'both routes count for one visitor');
 const restored=await save(owner,'discard',pending);
 assert.equal(restored.title,live.title);assert.equal(restored.body,live.body);
 const revised=await save(owner,'publish',restored,{title:'林间来信下篇',body:'## 入夜\n\n溪边亮起一盏灯。'});
 await checkPublic(revised);
 assert.ok((await report()).includes(revised.title+'</th><td>1</td><td>2</td>'),'edits retain reading statistics');
 assert.ok(!(await report()).includes('仅在草稿中的山谷'))
});

test('Only static WebP images can be published. Private images and draft replacements stay out of public routes.',async t=>{
 const {send,login,save,restart}=await setup(t);
 const owner=await login();
 const raw=Buffer.from(pixels[0],'base64');
 const marker=Buffer.alloc(18);marker.write('VP8X');marker.writeUInt32LE(10,4);
 marker[8]=2; // WebP extended header animation flag
 const animated=Buffer.concat([raw.subarray(0,12),marker,raw.subarray(12)]);
 animated.writeUInt32LE(animated.length-8,4);
 for(const image of [asImage(animated.toString('base64')),asImage('bm90LXdlYnA='),'data:image/png;base64,'+pixels[0],'https://other.example/picture.webp']){
  const rejected=await send(editor,owner,{...note,image});
  assert.ok(rejected.status>=400&&rejected.status<500,'invalid image accepted')
 }
 const body='代码里的结束标签 </script><em id="untrusted-note">原文</em>';
 const draft=await save(owner,'draft',note,{image:asImage(pixels[0]),body});
 const editorPage=await send(editor,owner);
 assert.equal(editorPage.status,200);
 assert.ok(!editorPage.text.includes('</script><em id="untrusted-note">'));
 assert.ok(editorPage.text.includes(draft.id));
 async function privateImage(post,base64){
  const bytes=Buffer.from(base64,'base64'),hash=digest(bytes),url='/assets/'+hash.slice(0,20)+'.webp';
  assert.equal(post.image,'/stats/image/'+hash+'.webp');
  const image=await send(post.image,owner);
  assert.equal(image.status,200);assert.equal(image.headers['cache-control'],'no-store');
  assert.match(image.headers['content-type'],/^image\/webp/);assert.deepEqual(image.bytes,bytes);
  assert.equal((await send(post.image)).status,404);
  assert.equal((await send(post.image,owner,undefined,'https://other.example')).status,403);
  assert.equal((await send(url)).status,404);
  return url
 }
 const url=await privateImage(draft,pixels[0]);
 const live=await save(owner,'publish',draft);
 assert.equal(live.image,url);
 const replacement=await save(owner,'draft',live,{image:asImage(pixels[1])});
 const nextURL=await privateImage(replacement,pixels[1]);
 async function checkImage(path,base64){
  const file=await send(path);
  assert.equal(file.status,200);assert.deepEqual(file.bytes,Buffer.from(base64,'base64'));
  for(const route of ['/','/posts/'+live.id,'/read/'+live.id+'.html']){
   const page=await send(route);
   assert.equal(page.status,200);
   assert.ok(page.text.includes(path),route);
   assert.ok(!page.text.includes('/stats/image/'),route);
   assert.ok(!page.text.includes('</script><em id="untrusted-note">'),route);
   if(route.startsWith('/read/'))assert.ok(page.text.includes('&lt;/script&gt;&lt;em'));
   else assert.equal(JSON.parse(page.text.match(/^const documents=(.*);$/m)[1])[live.id].body,body)
  }
 }
 await checkImage(url,pixels[0]);
 await save(owner,'publish',replacement);
 await restart();
 await checkImage(nextURL,pixels[1])
});

test('Editing a built-in article keeps its location and discarding a draft restores the published text',async t=>{
 const {send,login,save}=await setup(t);
 const owner=await login(),path='/read/first-light.html';
 const original=await send(path);
 assert.equal(original.status,200);
 const existing={...note,id:'first-light',type:'tech',live:true};
 const draft=await save(owner,'draft',existing);
 assert.ok((await send(path)).text===original.text);
 const restored=await save(owner,'discard',draft);
 assert.ok(original.text.includes(restored.title));
 assert.equal(restored.slot,draft.slot);assert.equal(restored.no,draft.no);
 const published=await save(owner,'publish',restored,{title:'清晨的渡口',body:'船已靠岸。'});
 const updated=await send(path);
 assert.ok(updated.text.includes(published.title)&&updated.text.includes(published.body));
 const catalog=JSON.parse((await send('/')).text.match(/^const CONTENT_ROWS=(.*);$/m)[1]);
 const rows=catalog.filter(row=>row[0]===existing.id);
 assert.equal(rows.length,1);assert.equal(rows[0][2],draft.slot);assert.equal(rows[0][4],draft.no)
});

test('Harbor destinations stay private until published, and both readers follow edits',async t=>{
 const {send,login,save}=await setup(t);
 const owner=await login();
 const project={...note,type:'product',scene:'harbor'};
 const links={projectUrl:'https://demo.example.org/app?x=1&y=2',websiteUrl:'https://www.example.org/start',repoUrl:'https://code.example.org/map'};
 for(const [key,value] of Object.entries(links)){
  for(const bad of ['javascript:alert(1)','http://demo.example.org/','https://user:pass@demo.example.org/']){
   const res=await send(editor,owner,{...project,[key]:bad,action:'publish'});
   assert.equal(res.status,400,'invalid '+key+' was accepted')
  }
  for(const other of [note,{...note,type:'comic',scene:'villa'}]){
   const res=await send(editor,owner,{...other,[key]:value});
   assert.equal(res.status,400,key+' only belongs to projects')
  }
 }
 const draft=await save(owner,'draft',project,links);
 for(const [key,url] of Object.entries(links))assert.equal(draft[key],url);
 const home=await send('/');
 for(const url of Object.values(links))assert.ok(!home.text.includes(url));
 async function checkLinks(p){
  for(const path of ['/','/posts/'+p.id]){
   const response=await send(path);
   assert.equal(response.status,200);
   const item=JSON.parse(response.text.match(/^const PROJECTS=(.*);$/m)[1])[p.id];
   for(const key of Object.keys(links))assert.equal(item[key],p[key],key)
  }
  const plain=await send('/read/'+p.id+'.html');
  assert.equal(plain.status,200);
  for(const key of Object.keys(links))assert.ok(plain.text.includes('href="'+p[key].replaceAll('&','&amp;')+'"'),key)
 }
 const live=await save(owner,'publish',draft);
 await checkLinks(live);
 const directLike=await send('/api/likes',home.cookie,{id:live.id,liked:true,scene:'harbor'});
 assert.deepEqual(JSON.parse(directLike.text),{id:live.id,liked:true,count:1});
 const dashboard=(await send('/stats?range=7',owner)).text;
 assert.ok(dashboard.includes('data-kind="项目" data-item="'+live.id+'"'));
 assert.match(dashboard,/value="项目"><span>项目<b>1<\/b>/);
 assert.match(dashboard,/data-group="hearts" data-action="content.like"/);
 const changed=await save(owner,'draft',live,{projectUrl:'https://demo.example.org/next'});
 await checkLinks(live);
 const updated=await save(owner,'publish',changed);
 await checkLinks(updated);
 const cleared=await save(owner,'publish',updated,{projectUrl:'',websiteUrl:'',repoUrl:''});
 assert.equal((await send('/api/likes?id='+cleared.id,home.cookie)).text,directLike.text);
 for(const path of ['/','/posts/'+cleared.id,'/read/'+cleared.id+'.html']){
  const page=await send(path);
  assert.equal(page.status,200);
  assert.ok(page.text.includes(cleared.title));
  for(const field of Object.keys(links))assert.ok(!page.text.includes(updated[field]),'old '+field+' remains on '+path)
 }
});

test('Withdrawing a villa picture protects the draft and keeps the same links on republication',async t=>{
 const {send,login,save,restart}=await setup(t);
 let owner=await login();
 const live=await save(owner,'publish',note,{scene:'villa',type:'comic',image:asImage(pixels[0])});
 const paths=['/posts/'+live.id,'/read/'+live.id+'.html'];
 const visitor=(await send('/')).cookie,likeURL='/api/likes?id='+live.id;
 const liked={id:live.id,liked:true,count:1};
 assert.deepEqual(JSON.parse((await send('/api/likes',visitor,{id:live.id,liked:true,scene:'villa'})).text),liked);
 for(const path of paths)assert.ok((await send(path)).text.includes(live.image),path);
 const stats=async()=>(await send('/stats?range=all',owner)).text;
 const visible='data-kind="漫画" data-item="'+live.id+'"';
 assert.ok((await stats()).includes(visible));
 assert.match(await stats(),/value="漫画"><span>漫画<b>1<\/b>/);
 const pending=await save(owner,'draft',live,{title:'待校对的新画题'});
 assert.ok(!(await stats()).includes('待校对的新画题'));
 assert.deepEqual(JSON.parse((await send(likeURL,visitor)).text),liked);
 const offline=await save(owner,'unpublish',pending);
 assert.equal(offline.title,pending.title);
 assert.ok(offline.image.startsWith('/stats/image/'));
 assert.equal(offline.body,live.body);
 await restart();
 owner=await login();
 for(const path of [...paths,live.image,offline.image])assert.equal((await send(path)).status,404,path);
 assert.equal((await send(likeURL,visitor)).status,404);
 assert.ok(!(await stats()).includes(visible));
 assert.equal((await send('/api/likes',visitor,{id:live.id,liked:false})).status,404);
 const home=await send('/');
 for(const text of [live.id,live.image,live.title,offline.image])assert.ok(!home.text.includes(text));
 assert.ok((await send(editor,owner)).text.includes(offline.title));
 assert.deepEqual((await send(offline.image,owner)).bytes,Buffer.from(pixels[0],'base64'));
 assert.equal((await send('/api/events',home.cookie,{type:'view',scene:'post',target:live.id})).status,400);
 const removal=await send(editor,owner,{id:offline.id,revision:offline.revision,action:'discard'});
 assert.equal(removal.status,409);
 const restored=await save(owner,'publish',offline);
 assert.ok((await stats()).includes(visible));
 assert.match(await stats(),/value="漫画"><span>漫画<b>1<\/b>/);
 assert.deepEqual(JSON.parse((await send(likeURL,visitor)).text),liked);
 assert.equal(restored.image,live.image);
 for(const path of paths)assert.ok((await send(path)).text.includes(restored.image),path);
 assert.equal((await send(live.image)).status,200)
});

test('A withdrawn built-in article cannot fall back to the static file after a restart',async t=>{
 const {send,login,save,restart}=await setup(t);
 const existing={...note,id:'first-light',type:'tech',live:true};
 const owner=await login();
 const offline=await save(owner,'unpublish',existing);
 const paths=['/posts/first-light','/read/first-light.html'];
 assert.equal(offline.title,'天亮前的第一班船');
 await restart();
 for(const path of paths)assert.equal((await send(path)).status,404,path);
 const page=await send('/');
 assert.equal(page.status,200);
 assert.equal((await send('/api/likes?id=first-light',page.cookie)).status,404);
 assert.equal((await send('/api/likes',page.cookie,{id:'first-light',liked:true})).status,404);
 assert.ok(!page.text.includes(offline.title)&&!page.text.includes('我没追上船'));
 assert.ok(!page.text.includes('/read/first-light.html'));
 assert.equal((await send('/read/rainy-day.html')).status,200);
 const cookie=await login();
 const saved=await save(cookie,'draft',offline,{title:'天亮后的第二班船'});
 assert.equal(saved.withdrawn,true);
 assert.equal((await send(paths[1])).status,404);
 await save(cookie,'publish',saved);
 for(const path of paths){
  const republished=await send(path);
  assert.equal(republished.status,200);
  assert.ok(republished.text.includes(saved.title)&&republished.text.includes('我没追上船'))
 }
});

test('The embedded Markdown editor keeps raw source, rendering, undo and view modes in sync',async()=>{
 const {editorPage}=await import('../src/editor.mjs');
 const {runInNewContext}=await import('node:vm');
 const {renderPost}=await import('../src/edition.mjs');
 const html=editorPage({posts:[note],siteName:'小岛',preview:true,nonce:'local-test'});
 const script=html.match(/<script nonce="local-test">([\s\S]*?)<\/script>/)[1];
 const core=script.slice(0,script.indexOf(';(function editorClient'));
 assert.match(core,/function mountMarkdown/);
 const elements=new Map();
 function el(id){
  assert.ok(html.includes('id="'+id+'"'),id);
  if(!elements.has(id))elements.set(id,{
   dataset:{},value:'',maxLength:100000,selectionStart:0,selectionEnd:0,style:{},
   setAttribute(key,v){this[key]=v},addEventListener(){},focus(){},
   setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end},
   setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end)},
   append(child){this.child=child},showModal(){this.open=true},close(){this.open=false;this.onclose()}
  });
  return elements.get(id)
 }
 const mount=runInNewContext(core+'\nmountMarkdown',{URL,matchMedia:()=>({matches:false})});
 const field=el('body'),live=el('mdLive'),writing=el('writing');
 let warning='';
 const editor=mount(el,()=>editor.draw(),s=>{warning=s});
 function load(text){
  field.value=text;editor.reset();field.setSelectionRange(0,text.length)
 }
 for(const [command,result] of [
  ['heading2','## 浪'],['heading3','### 浪'],['bold','**浪**'],['italic','*浪*'],['strike','~~浪~~'],
  ['quotation','> 浪'],['bullets','- 浪'],['ordered','1. 浪'],['inlineCode','`浪`'],['fence','```\n浪\n```\n'],
  ['mdLink','[浪](https://)']
 ]){
  load('浪');el(command).onclick();
  assert.equal(field.value,result);assert.equal(live.innerHTML,renderPost(result));
  el('undo').onclick();assert.equal(field.value,'浪');
  el('redo').onclick();assert.equal(field.value,result)
 }
 load('风\n海');el('ordered').onclick();assert.equal(field.value,'1. 风\n2. 海');
 field.setSelectionRange(field.value.length,field.value.length);
 const enter=()=>field.onkeydown({key:'Enter',preventDefault(){}});
 enter();assert.ok(field.value.endsWith('\n3. '));enter();assert.ok(field.value.endsWith('海\n'));
 load('## 浪\n<svg onload="bad()">\n\n[安全链接](https://example.org/)');
 assert.equal(live.innerHTML,renderPost(field.value));assert.ok(!el('mdPaint').innerHTML.includes('<svg'));
 assert.equal(writing.dataset.mode,'split');
 for(const mode of ['preview','source','split']){
  el('md-'+mode).onclick();assert.equal(writing.dataset.mode,mode);
  assert.equal(el('md-'+mode)['aria-pressed'],'true')
 }
 el('mdExpand').onclick();assert.ok(el('writingRoom').open);
 el('mdExpand').onclick();assert.equal(el('mdSlot').child,writing);
 load('字'.repeat(100000));el('bold').onclick();assert.ok(warning);assert.equal(field.value.length,100000);
 load('新文');assert.ok(el('undo').disabled);
 field.onkeydown({key:'b',metaKey:true,preventDefault(){}});
 assert.equal(field.value,'**新文**');assert.equal(live.innerHTML,'<p><b>新文</b></p>')
});
