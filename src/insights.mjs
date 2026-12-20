import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {lstatSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {lookupCity,clientAddress} from './cities.mjs';
import {deniedPage,loginPage,statsPage} from './dashboard.mjs';

const actions=JSON.parse(readFileSync(new URL('./events.json',import.meta.url),'utf8'));
const scenes={bay:'双岛全景',harbor:'作品码头',desk:'灯塔书屋',villa:'海边别墅',post:'互动阅读',read:'纯文字阅读',about:'关于我'};
const clock=ms=>new Date(ms+8*3600000).toISOString().slice(0,16).replace('T',' ');
const digest=s=>createHash('sha256').update(s).digest();
const ttl=12*3600;
const lifetime=5*60000;

function keyFor(dir,preview){
 const path=join(dir,preview?'preview-password.txt':'stats.key');
 if(preview){
  try{
   writeFileSync(path,randomBytes(24).toString('base64url')+'\n',{mode:0o600,flag:'wx'})
  }catch(err){
   if(err.code!=='EEXIST')throw err
  }
 }
 const stat=lstatSync(path,{throwIfNoEntry:false});
 if(!stat)return null;
 if(!stat.isFile()||stat.nlink!==1||(stat.mode&0o077))throw Error('The owner key must be a private regular file');
 const key=readFileSync(path,'utf8').trim();
 if(preview){
  if(!/^[a-zA-Z0-9_-]{32}$/.test(key))throw Error('Invalid preview-password.txt');
  return digest(key)
 }
 if(!/^[a-f0-9]{64}$/.test(key))throw Error('Invalid stats.key');
 return Buffer.from(key,'hex')
}

function catalog(root){
 const title=file=>{
  const text=readFileSync(file,'utf8').match(/<title>([^<]*)<\/title>/i)?.[1]||'';
  return text.replace(/&(lt|gt|amp|quot|#39);/g,(_,k)=>({lt:'<',gt:'>',amp:'&',quot:'"', '#39':"'"}[k]))
 };
 const siteName=title(join(root,'index.html'))||'双岛';
 const posts=new Map();
 const folder=join(root,'read');
 if(lstatSync(folder,{throwIfNoEntry:false})?.isDirectory()){
  for(const entry of readdirSync(folder,{withFileTypes:true})){
   if(!entry.isFile()||!/^[a-z0-9-]+\.html$/.test(entry.name))continue;
   const name=title(join(folder,entry.name)),slug=entry.name.slice(0,-5);
   posts.set(slug,name.endsWith(' · '+siteName)?name.slice(0,-3-siteName.length):name||slug);
  }
 }
 return {siteName,posts}
}

// One counter per anonymous browser, hour and action. Pulses only update presence.
function counters(db,trustProxy){
 db.exec(`CREATE TABLE IF NOT EXISTS audience(
  edition INTEGER NOT NULL, day TEXT NOT NULL, hour TEXT NOT NULL,
  visitor TEXT NOT NULL, scene TEXT NOT NULL, kind TEXT NOT NULL, target TEXT NOT NULL,
  n INTEGER NOT NULL, PRIMARY KEY(edition,day,hour,visitor,scene,kind,target)) WITHOUT ROWID;
 CREATE TABLE IF NOT EXISTS city_views(
  edition INTEGER NOT NULL,day TEXT NOT NULL,city TEXT NOT NULL,n INTEGER NOT NULL,
  PRIMARY KEY(edition,day,city)) WITHOUT ROWID;
 CREATE TABLE IF NOT EXISTS presence(
  edition INTEGER NOT NULL,visitor TEXT NOT NULL,seen INTEGER NOT NULL,
  PRIMARY KEY(edition,visitor)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS last_seen ON presence(seen)`);
 const touch=db.prepare('INSERT INTO presence VALUES(?,?,?) ON CONFLICT(edition,visitor) DO UPDATE SET seen=excluded.seen WHERE seen<=excluded.seen-10000');
 const remove=db.prepare('DELETE FROM presence WHERE seen<=?');
 const record=db.prepare(`INSERT INTO audience VALUES(?,?,?,?,?,?,?,1)
  ON CONFLICT(edition,day,hour,visitor,scene,kind,target) DO UPDATE SET n=n+1`);
 // City counts have no browser, hour, page or action identifier.
 const locate=db.prepare(`INSERT INTO city_views VALUES(?,?,?,1)
  ON CONFLICT(edition,day,city) DO UPDATE SET n=n+1`);
 let sweep=0;
 const rate=new Map();
 function contentAction(edition,visitor,now,id,liked,scene='post'){
  const when=clock(now);
  touch.run(edition,visitor,now);
  record.run(edition,when.slice(0,10),when.slice(11,13),visitor,scene,'click',(liked?'content.like:':'content.unlike:')+id)
 }
 function event(data,edition,visitor,now,posts,req){
  const {type,scene,target=''}=data;
  if(Object.keys(data).some(k=>!['type','scene','target'].includes(k))||
     !['click','view','pulse'].includes(type)||typeof scene!=='string'||!Object.hasOwn(scenes,scene)||
     typeof target!=='string')return 400;
  if(type==='click'){
   const parts=target.split(':');
   if(!Object.hasOwn(actions,parts[0])||parts.length>2||(parts.length===2&&!posts.has(parts[1])))return 400
  }else if(scene==='read'||scene==='post'?!posts.has(target):target!=='')return 400;
  const minute=Math.floor(now/60000);
  if(minute!==sweep){remove.run(now-lifetime);rate.clear();sweep=minute}
  const count=rate.get(visitor)||0;
  if(count>=360||(!count&&rate.size>=20000))return 429;
  rate.set(visitor,count+1);
  touch.run(edition,visitor,now);
  if(type==='pulse')return 204;
  const when=clock(now),day=when.slice(0,10);
  const city=type==='view'&&lookupCity(clientAddress(req,trustProxy))?.[2];
  const args=[edition,day,when.slice(11,13),visitor,scene,type,target];
  if(!city)record.run(...args);
  else{
   db.exec('BEGIN IMMEDIATE');
   try{
    record.run(...args);
    locate.run(edition,day,city);
    db.exec('COMMIT')
   }catch(error){db.exec('ROLLBACK');throw error}
  }
  return 204
 }
 return {event,contentAction}
}

// These transitions are recorded by the anonymous visitor's like transaction,
// never by the generic click endpoint.
const reactions={'content.like':'点赞','content.unlike':'取消点赞'};
const featured=['worker.greet','worker.raise','worker.fire','worker.close','harbor.truck','pet.maine','pet.silver','pet.collie'];
export function describeEvents(rows,titles){
 const seen=new Set();
 const result=rows.map(r=>{
  const [action,slug]=r.target.split(':');
  seen.add(action);
  const label=(reactions[action]||actions[action]||action)+(slug?' · '+(titles.get(slug)||slug):'');
  return {...r,action,scene:scenes[r.scene]||r.scene,label}
 });
 for(const action of featured)if(!seen.has(action)){
  result.push({action,target:action,label:actions[action],scene:'—',clicks:0,visitors:0})
 }
 return result
}

function report(db,meta,edition,preview,params,now){
 const range=['1','7','30','all'].includes(params.get('range'))?params.get('range'):'all';
 const history=preview&&params.get('all')==='1';
 const updated=clock(now),today=updated.slice(0,10);
 const daysAgo=i=>clock(now-i*86400000).slice(0,10);
 const from=range==='all'?'0000-01-01':daysAgo(Number(range)-1);
 const where=' WHERE '+(history?'':'edition=? AND ')+'day BETWEEN ? AND ?';
 const args=history?[from,today]:[edition,from,today];
 const fetch=(table,columns,suffix='',values=args)=>db.prepare('SELECT '+columns+' FROM '+table+where+suffix).all(...values);
 const totals=`count(DISTINCT visitor) visitors,coalesce(sum(n) FILTER(WHERE kind='view'),0) views,
  coalesce(sum(n) FILTER(WHERE kind='click'),0) clicks`;
 const votes=`count(DISTINCT visitor) FILTER(WHERE vote='up') people,count(DISTINCT visitor) voters,
  count(*) FILTER(WHERE vote='up') likes,count(*) FILTER(WHERE vote='down') dislikes,count(suggestion) notes`;
 const summary={...fetch('audience',totals)[0],...fetch('feedback',votes)[0]};
 // Historical views have no location. Never reconstruct them from a visitor's later activity.
 const regions=fetch('city_views','city,sum(n) views',' GROUP BY city ORDER BY views DESC,city');
 const unknown=summary.views-regions.reduce((sum,row)=>sum+row.views,0);
 if(unknown>0)regions.push({city:'',views:unknown});
 const pages=Math.max(1,Math.ceil(summary.notes/30));
 const page=Math.min(pages,Math.max(1,parseInt(params.get('page'),10)||1));
 const messages=fetch('feedback','suggestion AS text,sent,language',
  ' AND suggestion IS NOT NULL ORDER BY sent DESC,visitor LIMIT 30 OFFSET ?',[...args,(page-1)*30])
  .map(row=>({...row,sent:clock(Date.parse(row.sent))}));
 const hourly=range==='1',period=hourly?'hour':'day';
 const length=hourly?Number(updated.slice(11,13))+1:range==='7'?7:30;
 const buckets=fetch('audience',period+' bucket,'+totals,' GROUP BY '+period,
  [...args.slice(0,-2),hourly?today:daysAgo(length-1),today]);
 const trend=Array.from({length},(_,i)=>{
  const key=hourly?String(i).padStart(2,'0'):daysAgo(length-1-i);
  return {day:hourly?key+':00':key,visitors:0,views:0,clicks:0,...buckets.find(b=>b.bucket===key)}
 });
 const places=fetch('audience','scene,'+totals,' GROUP BY scene');
 const reading=fetch('audience','target,'+totals," AND kind='view' AND scene IN ('post','read') GROUP BY target");
 const events=describeEvents(fetch('audience','scene,target,sum(n) clicks,count(DISTINCT visitor) visitors',
  " AND kind='click' GROUP BY scene,target ORDER BY clicks DESC,scene,target"),meta.posts);
 // Current hearts and historical clicks have separate semantics. Undoing a like
 // removes that visitor's heart, but leaves both interactions in the timeline.
 const counts=new Map(db.prepare(`SELECT target,count(*) totalLikes,
  count(*) FILTER(WHERE day BETWEEN ? AND ?) likes
  FROM content_likes ${history?'':'WHERE edition=?'} GROUP BY target`)
  .all(from,today,...(history?[]:[edition])).map(({target,...n})=>[target,n]));
 const reads=new Map(reading.map(r=>[r.target,r]));
 const posts=Array.from(meta.posts,([id,title])=>{
  const {scene,type}=meta.records?.get(id)||{};
  const category=scene==='harbor'?'项目':type==='comic'?'漫画':type==='album'?'相册':'文章';
  return {id,title,category,visitors:0,views:0,likes:0,totalLikes:0,...reads.get(id),...counts.get(id)}
 }).sort((a,b)=>b.likes-a.likes||b.totalLikes-a.totalLikes||b.views-a.views);
 const online=db.prepare('SELECT count(DISTINCT visitor) n FROM presence WHERE seen>? AND (edition=? OR ?)').get(now-lifetime,edition,Number(history)).n;
 return {siteName:meta.siteName,preview,history,range,updated,online,summary,trend,regions,events,messages,page,pages,live:params.get('live')!=='0',
  scenes:Object.entries(scenes).map(([id,label])=>({label,views:0,visitors:0,clicks:0,...places.find(r=>r.scene===id)})).sort((a,b)=>b.views-a.views||b.clicks-a.clicks),
  posts}
}

export function insights({db,dataDir,root,preview,content,trustProxy}){
 const key=keyFor(dataDir,preview);
 if(!key)return null;
 const sessions=new Map(),failures=new Map();
 const sessionName=req=>preview?'yy_owner_'+req.socket.localPort:'__Host-yy_stats';
 function sessionToken(req){
  const prefix=sessionName(req)+'=';
  return req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(prefix))?.slice(prefix.length)
 }
 function authorized(req,now){
  const expires=sessions.get(sessionToken(req));
  return expires!==undefined&&now<expires
 }
 const count=counters(db,trustProxy);
 let lastEdition,meta;
 function metadata(edition){
  if(lastEdition!==edition){meta=catalog(root);lastEdition=edition}
  if(content){
   const snapshot=content.snapshot();
   meta.posts=snapshot.titles;meta.records=snapshot.posts
  }
  return meta
 }
 return {
  authorized,
  contentAction:count.contentAction,
  event:(data,edition,visitor,now,req)=>count.event(data,edition,visitor,now,metadata(edition).posts,req),
  async dashboard({req,res,path,allowedOrigin,view,send,edition,now}){
   res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
   res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
   res.setHeader('Referrer-Policy','same-origin');
   const params=new URL(req.url,allowedOrigin).searchParams;
   const token=sessionToken(req);
   for(const [id,expires] of sessions)if(now>=expires)sessions.delete(id);
   const login=(code,error='',next=params.get('next'))=>send(code,loginPage({
    siteName:metadata(edition).siteName,preview,error,editor:!!content&&next==='editor',hasEditor:!!content
   }),'text/html');
   if(view&&path==='/stats/login')return login(200);
   if(path!=='/stats/login'&&path!=='/stats/logout'&&!authorized(req,now)){
    if(path.startsWith('/stats/image/'))return send(404);
    if(!view)return send(403,JSON.stringify({error:'请重新登录站长后台，再返回这里保存。'}),'application/json');
    return send(403,deniedPage({editor:path==='/stats/editor'}),'text/html')
   }
   if(content&&(path==='/stats/editor'||path.startsWith('/stats/image/'))){
    return content.editor({req,res,path,send,view,now,allowedOrigin,siteName:metadata(edition).siteName})
   }
   if(view&&path==='/stats'){
    return send(200,statsPage(report(db,metadata(edition),edition,preview,params,now)),'text/html')
   }
   if(req.method!=='POST'||!['/stats/login','/stats/logout'].includes(path))return send(404);
   if(req.headers.origin!==allowedOrigin)return send(403);
   function redirect(value,path){
    const attrs=preview?'; Path=/':'; Path=/; Secure';
    res.setHeader('Set-Cookie',sessionName(req)+'='+value+attrs+'; HttpOnly; SameSite=Strict; Max-Age='+(value?ttl:0));
    res.writeHead(303,{Location:path}).end()
   }
   if(path==='/stats/logout'){sessions.delete(token);return redirect('','/stats/login')}
   if(req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')return send(415);
   for(const [id,attempt] of failures)if(attempt.until<=now)failures.delete(id);
   const peer=digest(clientAddress(req,trustProxy)||'unknown').toString('hex');
   const attempt=failures.get(peer)||{count:0,until:now+5*60000};
   if(attempt.count>=8||failures.size>=5000)return login(429,'尝试过于频繁，请稍后再试。');
   let size=0,body=[];
   for await(const part of req){size+=part.length;if(size>1024)return send(413);body.push(part)}
   const form=new URLSearchParams(Buffer.concat(body).toString());
   const password=form.get('password'),next=form.get('next')??params.get('next');
   if(!password||!timingSafeEqual(digest(password),key)){
    attempt.count++;failures.set(peer,attempt);
    return login(401,'口令有误，请重试。',next)
   }
   failures.delete(peer);sessions.delete(token);
   if(sessions.size>=64)sessions.delete(sessions.keys().next().value);
   const id=randomBytes(32).toString('hex');
   sessions.set(id,now+ttl*1000);
   return redirect(id,content&&next==='editor'?'/stats/editor':'/stats')
  }
 }
}
