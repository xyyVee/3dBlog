import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetrics,textReaderMetrics,controlMetric,createContentLikes,bindMetrics} from '../src/metrics.mjs';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const dictionary=JSON.parse(read('events.json'));
function page(){
 const host=new EventTarget(),doc=host.document=new EventTarget(),requests=[],timers=new Set();
 host.location={protocol:'https:',href:'https://example.test/?q=private'};
 host.fetch=async (url,options)=>requests.push({url,options});
 host.setInterval=(callback,ms)=>{assert.equal(ms,45000);timers.add(callback);return callback};
 host.clearInterval=callback=>timers.delete(callback);
 doc.querySelector=selector=>selector==='meta[name="yy-preview"]'?{content:'42'}:null;
 const visible=on=>{doc.hidden=!on;doc.dispatchEvent(new Event('visibilitychange'))};
 return {host,requests,visible,timers,events:()=>requests.map(r=>JSON.parse(r.options.body))}
}

test('scene transitions and article views are distinct, repeated frames and reader returns are not views',()=>{
 const {host,requests,events}=page(),metrics=createMetrics(true,host);
 metrics.view('bay');metrics.view('bay');
 metrics.click('scene.desk');metrics.view('desk');
 metrics.click('desk.book');metrics.view('post','first-light');metrics.view('post','rainy-day');
 metrics.click('reader.close');metrics.view('desk','',false);
 assert.deepEqual(events().filter(e=>e.type==='view').map(e=>[e.scene,e.target]),[
  ['bay',''],['desk',''],['post','first-light'],['post','rainy-day']
 ]);
 assert.deepEqual(events().filter(e=>e.type==='click').map(e=>e.target),['scene.desk','desk.book','reader.close']);
 for(const {url,options} of requests){
  assert.equal(url,'/api/events');assert.equal(options.method,'POST');
  assert.equal(options.headers['X-YY-Preview'],'42');assert.equal(options.credentials,'same-origin');
  assert.deepEqual(Object.keys(JSON.parse(options.body)).sort(),['scene','target','type']);
  assert.ok(!options.body.includes('private'))
 }
});

test('hidden and suspended tabs send no pulses, foreground tabs resume once, standalone pages are inert',()=>{
 const {host,events,timers,visible}=page();
 const metrics=createMetrics(true,host);
 visible(false);metrics.view('villa');assert.equal(events().length,0);
 visible(true);host.dispatchEvent(new Event('pageshow'));
 assert.equal(timers.size,1);[...timers][0]();
 visible(false);assert.equal(timers.size,0);
 visible(true);host.dispatchEvent(new Event('pagehide'));
 assert.equal(timers.size,0);host.dispatchEvent(new Event('pageshow'));
 assert.equal(timers.size,1);metrics.dispose();
 assert.deepEqual(events().map(e=>e.type),['view','pulse','pulse','pulse']);
 createMetrics(false,host).view('desk');host.location.protocol='file:';createMetrics(true,host).view('desk');
 assert.equal(timers.size,0);assert.equal(events().length,4)
});

test('the text reader shares the visitor session and counts a slug without a URL',()=>{
 const {host,events}=page();
 textReaderMetrics('first-light',host);
 assert.deepEqual(events(),[{scene:'read',type:'view',target:'first-light'}]);
});

test('sensitive form fields stay out of interaction events',()=>{
 const el={value:'private message',dataset:{},getAttribute:()=>null,closest:()=>null,
  classList:{contains:()=>false}};
 assert.equal(controlMetric({...el,id:'query'},true),'directory.search');
 assert.equal(controlMetric({...el,id:'suggestion'},true),undefined);
 assert.equal(controlMetric({...el,id:'postReply'}),'mail.send');
 assert.equal(controlMetric({...el,id:'postReply',disabled:true}),undefined);
 assert.equal(controlMetric({...el,dataset:{vote:'down'}}),'mail.dislike');
 assert.equal(controlMetric({...el,dataset:{thing:'snack'}}),'desk.snack');
 assert.equal(controlMetric({...el,dataset:{thing:'snack'},classList:{contains:key=>key==='tipJar'}}),'desk.star')
});

test('project link counts include the project slug without transmitting destinations',()=>{
 const {host,events}=page(),metrics=createMetrics(true,host);
 metrics.view('post','pocket-map');
 for(const target of ['project.open','project.website','project.source']){
  metrics.click(target,'pocket-map');
  assert.deepEqual(events().at(-1),{scene:'post',type:'click',target:target+':pocket-map'});
  assert.ok(dictionary[target])
 }
});

test('every fixed client action has a server label, with no dangling labels',()=>{
 const src=read('metrics.mjs')+read('app.mjs')+read('reader.mjs');
 for(const [name,description] of Object.entries(dictionary)){
  assert.match(name,/^[a-z]+\.[a-z-]+$/);
  assert.ok(description&&src.includes("'"+name+"'"),name)
 }
 for(const [,name] of src.matchAll(/'((?:animation|bay|camera|cat|comic|crane|desk|directory|gallery|harbor|language|lens|mail|network|pet|project|read|reader|scene|site|sky|ticket|villa|worker)\.[a-z-]+)'/g)){
  if(!name.endsWith('.mjs'))assert.ok(Object.hasOwn(dictionary,name),name)
 }
});

function likeControl(){
 return {
  children:[],attributes:{},dataset:{},className:'',
  append(...items){this.children.push(...items)},
  replaceChildren(...items){this.children=items},
  setAttribute(name,value){this.attributes[name]=value},
  getAttribute(name){return this.attributes[name]}
 }
}

test('likes use same-origin requests, one pending change per item and independent dispatch controls',async()=>{
 const {host,requests}=page();
 const response=value=>({ok:true,json:async()=>value});
 const {promise,resolve}=Promise.withResolvers();
 host.document.createElement=likeControl;
 host.fetch=async (url,options)=>{
  requests.push({url,options});
  if(options.method==='POST')return promise;
  return response({id:'pocket-map',count:3,liked:false})
 };
 const row=likeControl(),story=likeControl(),bind=createContentLikes('zh',host);
 await bind(row,'pocket-map','口袋地图',()=>'harbor');
 await bind(story,'pocket-map','口袋地图','post');
 const button=row.children[0],other=story.children[0];
 button.classList={contains:cls=>cls===button.className};
 button.closest=s=>s==='#roll';
 assert.equal(controlMetric(button,false),undefined);
 assert.equal(button.children[1].textContent,'3');
 const save=button.onclick();other.onclick();button.onclick();
 assert.equal(requests.length,3);
 assert.equal(requests[0].url,'/api/likes?id=pocket-map');
 assert.equal(requests[2].url,'/api/likes');
 assert.deepEqual(JSON.parse(requests[2].options.body),{id:'pocket-map',liked:true,scene:'harbor'});
 for(const {options} of requests){
  assert.equal(options.credentials,'same-origin');assert.equal(options.mode,'same-origin');
  assert.equal(options.headers['X-YY-Preview'],'42');assert.equal(options.cache,'no-store')
 }
 resolve(response({id:'pocket-map',count:4,liked:true}));await save;
 for(const control of [button,other]){
  assert.equal(control.getAttribute('aria-pressed'),'true');
  assert.equal(control.children[1].textContent,'4')
 }
});

test('late results never paint a different article, and a lost response retries the same intent',async()=>{
 const {host}=page(),calls=[];
 host.document.createElement=likeControl;
 const {promise,resolve}=Promise.withResolvers();
 let fail=true;
 const bind=createContentLikes('en',host,async(id,next,scene)=>{
  calls.push([id,next,scene]);
  if(id==='old')return promise;
  if(next===false&&fail){fail=false;throw Error('interrupted')}
  return {id,count:next===false?9:10,liked:next!==false}
 });
 const slot=likeControl();
 const old=bind(slot,'old','Old');
 await bind(slot,'new','New');
 resolve({id:'old',count:5,liked:false});await old;
 const button=slot.children[0];
 assert.equal(button.title,'Unlike · New · 10');
 await button.onclick();
 assert.equal(button.children[0].textContent,'Retry');
 assert.equal(button.getAttribute('aria-pressed'),'true');
 await button.onclick();
 assert.deepEqual(calls.slice(-2),[['new',false,'post'],['new',false,'post']]);
 assert.equal(button.getAttribute('aria-pressed'),'false');
 assert.equal(button.children[1].textContent,'9');
 bind(slot,null);assert.ok(slot.hidden);assert.equal(slot.children.length,0);
 host.location.protocol='file:';
 createContentLikes('ko',host)(slot,'offline');
 assert.ok(slot.children[0].disabled);assert.match(slot.children[0].title,/오프라인/)
});

test('text reader likes bind to the current post, never to the template slug',async()=>{
 const {host,requests}=page();
 let slot;
 const heading={textContent:'书屋',after:node=>{slot=node}};
 const query=host.document.querySelector;
 host.document.querySelector=s=>s==='article'?{querySelector:key=>key==='h1'?heading:null}:query(s);
 host.document.createElement=likeControl;
 host.document.documentElement={lang:'zh-CN'};
 host.fetch=async (url,options)=>{
  requests.push({url,options});
  return {ok:true,json:async()=>({id:'new-post',count:options.body?1:0,liked:!!options.body})}
 };
 textReaderMetrics('new-post',host);await new Promise(setImmediate);
 assert.equal(requests[1].url,'/api/likes?id=new-post');
 await slot.children[0].onclick();
 assert.deepEqual(JSON.parse(requests[2].options.body),{id:'new-post',liked:true,scene:'read'})
});


test('Crew results count once for mouse, backdrop, keyboard and completed choices',()=>{
 const handlers={},hits=[];
 bindMetrics({click:k=>k&&hits.push(k)},{addEventListener:(type,fn)=>handlers[type]=fn});
 const crew={id:'crewDialog',classList:{contains:()=>false}};
 for(const action of ['button','escape','backdrop','raise','fire']){
  const value=['raise','fire'].includes(action)?action:'';
  const button={dataset:{},getAttribute:()=>null,classList:crew.classList,value,
   closest:s=>s.includes('button')?button:s==='#crewDialog'?crew:null};
  if(action==='escape')handlers.cancel({target:crew});
  else if(action!=='backdrop')handlers.click({target:button});
  handlers.close({target:{...crew,returnValue:value}});
 }
 handlers.close({target:{id:'story'}});
 assert.deepEqual(hits,['worker.close','worker.close','worker.close','worker.raise','worker.fire'])
});
