import http from 'node:http';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {resolve,isAbsolute,sep} from 'node:path';
import {pipeline} from 'node:stream/promises';

import {publishing} from './publishing.mjs';
import {insights} from './insights.mjs';

const shanghaiDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
// Preview-only isolation. A content change starts a fresh test session even
// on rollback. Reopening or restarting the same build keeps its daily limit.
function buildTracker(db,root){
 db.exec("CREATE TABLE IF NOT EXISTS preview_build(id INTEGER PRIMARY KEY, digest TEXT NOT NULL)");
 const latest=db.prepare('SELECT * FROM preview_build ORDER BY id DESC LIMIT 1');
 const remember=db.prepare('INSERT INTO preview_build(digest) VALUES(?)');
 const path=resolve(root,'index.html');
 let signature=null,current;
 return ()=>{
  const stat=fs.lstatSync(path);
  if(!stat.isFile())throw new Error('Expected index.html');
  const next=[stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs].join(':');
  if(signature!==next){
   const digest=createHash('sha256').update(fs.readFileSync(path)).digest('hex'),last=latest.get();
   current=last?.digest===digest?last.id:remember.run(digest).lastInsertRowid;
   signature=next
  }
  return current
 }
}
function openDatabase(dir,preview){
 const path=resolve(dir,preview?'managed-preview.sqlite':'feedback.sqlite');
 const stat=fs.lstatSync(path,{throwIfNoEntry:false});
 if(stat&&!stat.isFile())throw new Error('Feedback database must be a regular file');
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS feedback(
   edition INTEGER NOT NULL,visitor TEXT NOT NULL,day TEXT NOT NULL,vote TEXT NOT NULL CHECK(vote IN ('up','down')),
   updated TEXT NOT NULL,suggestion TEXT,sent TEXT,language TEXT,PRIMARY KEY(edition,visitor,day));
  CREATE TABLE IF NOT EXISTS content_likes(
   edition INTEGER NOT NULL,target TEXT NOT NULL,visitor TEXT NOT NULL,day TEXT NOT NULL,
   PRIMARY KEY(edition,target,visitor)) WITHOUT ROWID`);
 return db
}
function ballots(db){
 const record=db.prepare("INSERT INTO feedback(edition,visitor,day,vote,updated) VALUES(?,?,?,?,?) ON CONFLICT(edition,visitor,day) DO NOTHING");
 const reply=db.prepare("UPDATE feedback SET suggestion=?,sent=?,language=? WHERE edition=? AND visitor=? AND day=? AND vote='down' AND suggestion IS NULL");
 const submitted=db.prepare("SELECT 1 FROM feedback WHERE edition=? AND visitor=? AND day=?");
 return {record,reply,submitted}
}

// Unlike the captain's daily ballot, a reader's like stays until explicitly removed.
function contentLikes({db,root,content,stats,buildNumber}){
 const add=db.prepare('INSERT INTO content_likes(edition,target,visitor,day) VALUES(?,?,?,?) ON CONFLICT(edition,target,visitor) DO NOTHING');
 const remove=db.prepare('DELETE FROM content_likes WHERE edition=? AND target=? AND visitor=?');
 const total=db.prepare('SELECT count(*) n,count(*) FILTER(WHERE visitor=?) mine FROM content_likes WHERE edition=? AND target=?');
 function read(edition,id,visitor){
  const row=total.get(visitor,edition,id);
  return {id,liked:!!row.mine,count:row.n}
 }
 const limits=new Map();
 let minute=-1;
 return async ({id,liked,scene='post'},edition,visitor,stamp,json,send)=>{
  if(typeof id!=='string'||id.length>80||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))return send(400);
  if(id==='about'||id==='constructor')return send(404);
  const bucket=Math.floor(stamp.getTime()/60000);
  if(bucket!==minute){minute=bucket;limits.clear()}
  const rate=limits.get(visitor)??{reads:0,writes:0};
  if(!limits.has(visitor)&&limits.size>=20000)return send(429);
  limits.set(visitor,rate);
  if(liked===undefined?++rate.reads>360:++rate.writes>60)return send(429);
  // Legacy builds only have a read/ directory. Require the same file as the reader.
  if(!content)await publicFile(root,'read/'+id+'.html');
  if(edition&&buildNumber()!==edition)return send(412);
  const published=()=>!content||content.snapshot().titles.has(id);
  if(liked===undefined)return published()?json(read(edition,id,visitor)):send(404);
  let state;
  db.exec('BEGIN IMMEDIATE');
  try{
   // Check publication under the same lock as the like and click. A simultaneous
   // withdrawal must never race a new like, even during a rolling restart.
   if(published()){
    const result=liked?add.run(edition,id,visitor,shanghaiDay.format(stamp)):remove.run(edition,id,visitor);
    if(result.changes)stats?.contentAction(edition,visitor,stamp.getTime(),id,liked,scene);
    state=read(edition,id,visitor)
   }
   db.exec('COMMIT')
  }catch(error){db.exec('ROLLBACK');throw error}
  return state?json(state):send(404)
 }
}

const sitePages=new Set(['/','/index.html','/desk','/villa']);
const assetTypes={
 'bin.gz':'application/octet-stream',webp:'image/webp',avif:'image/avif',jpg:'image/jpeg',
 jpeg:'image/jpeg',png:'image/png',svg:'image/svg+xml',js:'text/javascript',
 mjs:'text/javascript',css:'text/css',woff2:'font/woff2',mp3:'audio/mpeg'
};
const assetPath=/^\/assets\/[a-f0-9]{8,64}\.([a-z0-9.]+)$/i;
const postPath=/^\/posts\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const readPath=/^\/read\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/;

function publicURL(value){
 let url;
 try{url=new URL(value)}catch{}
 if(!url||url.protocol!=='https:'||value!==url.origin||url.hostname.includes('*')){
  throw new Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a trailing slash');
 }
 return url
}
function checkStorage(root,dir){
 if(!dir||!isAbsolute(dir))throw new Error('Set DATA_DIR to an absolute path outside the web root');
 const check=path=>{
  if(path===root||path.startsWith(root+sep)||root.startsWith(path+sep)){
   throw new Error('DATA_DIR and the web root must be separate');
  }
 };
 check(resolve(dir));
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 check(fs.realpathSync(dir));
 if(fs.statSync(dir).mode&0o077)throw new Error('DATA_DIR must be private (mode 0700)');
}

export function webServer({root,dataDir,production=false,publicOrigin,trustProxy=false,nowDate=()=>new Date()}){
 const origin=production?publicURL(publicOrigin):null;
 root=fs.realpathSync(root);
 for(const name of ['site-flags.json','index.html']){
  if(!fs.lstatSync(resolve(root,name)).isFile())throw new Error('Expected file '+name);
 }
 const flags=JSON.parse(fs.readFileSync(resolve(root,'site-flags.json'),'utf8'));
 if(typeof flags.feedback!=='boolean')throw new Error('site-flags.json requires a boolean feedback flag');
 if(flags.feedback)checkStorage(root,dataDir);
 return serve({root,nowDate,origin,dataDir,feedback:flags.feedback,trustProxy:production&&trustProxy===true})
}
async function publicFile(root,name){
 const path=resolve(root,name);
 const stat=await fs.promises.lstat(path);
 if(!stat.isFile()||await fs.promises.realpath(path)!==path){
  throw Object.assign(new Error('Unavailable file'),{code:'ENOENT'});
 }
 return {file:path,size:stat.size}
}
function serve({root,nowDate,origin,dataDir,feedback,trustProxy}){
 const preview=!origin;
 const db=feedback?openDatabase(dataDir,preview):null;
 const queries=db?ballots(db):null;
 const content=db?publishing({db,root,preview}):null;
 const stats=db?insights({db,root,dataDir,preview,content,trustProxy}):null;
 const buildNumber=preview&&db?buildTracker(db,root):()=>0;
 const likes=db?contentLikes({db,root,content,stats,buildNumber}):null;
 const server=http.createServer(async (req,res)=>{
  const port=server.address().port,host=req.headers.host;
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Cache-Control','no-store');
  const send=(code,data='',type='text/plain')=>res.writeHead(code,{'Content-Type':type+';charset=utf-8'}).end(data);
  const json=data=>send(200,JSON.stringify(data),'application/json');
  if(req.headersDistinct.host?.length!==1)return send(403);
  if(origin?host!==origin.host:!['127.0.0.1:'+port,'localhost:'+port].includes(host))return send(403);
  const allowedOrigin=origin?.origin??'http://'+host;
  if(req.headers.origin!==undefined&&req.headers.origin!==allowedOrigin)return send(403);
  const path=req.url.split('?',1)[0],view=['HEAD','GET'].includes(req.method);
  if(!path.startsWith('/')||path.startsWith('//'))return send(403);
  try{
   if(view){
    const asset=assetPath.exec(path);
    if(asset&&Object.hasOwn(assetTypes,asset[1])){
     const retired=content?.snapshot().hiddenAssets.has(path);
     if(retired&&!stats?.authorized(req,nowDate().getTime()))return send(404);
     const image=content?.asset(path);
     if(image){
      res.writeHead(200,{'Content-Type':'image/webp','Content-Length':image.length,'Cache-Control':'no-store'});
      return res.end(req.method==='HEAD'?undefined:image)
     }
     const {file,size}=await publicFile(root,path.slice(1));
     res.writeHead(200,{'Content-Type':assetTypes[asset[1]],'Content-Length':size,
      'Cache-Control':retired||content?.snapshot().sourceImages.has(path)?'no-store':'public, max-age=31536000, immutable'});
     if(req.method==='HEAD')return res.end();
     // .bin.gz is a payload that the model loader decompresses, not HTTP gzip.
     return await pipeline(fs.createReadStream(file),res);
    }
   }
   const post=view&&postPath.exec(path);
   const plain=view&&readPath.test(path);
   const entry=view&&(plain||post||sitePages.has(path));
   const site=entry&&content?.snapshot();
   if(site&&(post||plain)&&!site.titles.has(post?post[1]:path.slice(6,-5)))return send(404);
   if(post&&!site?.plain.has(post[1]))await publicFile(root,'read/'+post[1]+'.html');
   if(stats&&(['/stats','/stats/login','/stats/logout','/stats/editor'].includes(path)||/^\/stats\/image\/[a-f0-9]{64}\.webp$/.test(path))){
    return await stats.dashboard({req,res,path,allowedOrigin,view,send,edition:buildNumber(),now:nowDate().getTime()})
   }
   const event=stats&&path==='/api/events';
   const like=likes&&path==='/api/likes';
   if(!entry&&!event&&!like&&!(db&&path==='/api/feedback'))return send(404);
   if(event&&req.method!=='POST'){res.setHeader('Allow','POST');return send(405)}
   if(like&&!view&&req.method!=='POST'){res.setHeader('Allow','GET, HEAD, POST');return send(405)}
   const edition=buildNumber();
   const cookie=origin?'__Host-yy_visitor':'yy_visitor_'+port;
   let id=req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
   if(db&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)){
    if(!view)return send(403);
    id=randomUUID();
    res.setHeader('Set-Cookie',cookie+'='+id+'; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict'+(origin?'; Secure':''))
   }
   if(entry){
    if(site)res.setHeader('X-Isles-Base',site.baseHash);
    const fresh=plain?site?.plain.get(path.slice(6,-5)):site?.html;
    const html=fresh??await fs.promises.readFile((await publicFile(root,plain?path.slice(1):'index.html')).file,'utf8');
    const version=preview&&!db?createHash('sha256').update(html).digest('hex').slice(0,16):edition;
    return send(200,version?html.replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="yy-preview" content="'+version+'">'):html,'text/html')
   }
   if(edition&&req.headers['x-yy-preview']!==String(edition))return send(412);
   const visitor=createHash('sha256').update(event||like?'audience:'+id:id).digest('hex');
   if(like&&view){
    const params=new URL(req.url,allowedOrigin).searchParams;
    if(params.size!==1||!params.has('id'))return send(400);
    return await likes({id:params.get('id')},edition,visitor,nowDate(),json,send)
   }
   const {submitted,record,reply}=queries;
   if(view){
    const now=nowDate(),day=shanghaiDay.format(now);
    const resetMs=Date.parse(day+'T00:00:00+08:00')+86400000-now.getTime();
    return json({submitted:!!submitted.get(edition,visitor,day),resetMs})
   }
   if(req.method!=='POST'||req.headers.origin!==allowedOrigin||req.headers['content-type']?.split(';')[0]!=='application/json')return send(403);
   let chunks=[],size=0;
   for await(const part of req){size+=part.length;if(size>4096)return send(413);chunks.push(part)}
   let data;
   try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{return send(400)}
   if(!data||typeof data!=='object')return send(400);
   const stamp=nowDate();
   if(event)return send(stats.event(data,edition,visitor,stamp.getTime(),req));
   if(like){
    if(req.url!==path||typeof data.liked!=='boolean'||Object.keys(data).some(k=>!['id','liked','scene'].includes(k))||
       ('scene' in data&&!['post','read','harbor','desk','villa','bay'].includes(data.scene)))return send(400);
    return await likes(data,edition,visitor,stamp,json,send)
   }
   const now=stamp.toISOString(),day=shanghaiDay.format(stamp);
   if('suggestion' in data){
    const {suggestion,language}=data;
    if('vote' in data||typeof suggestion!=='string'||!suggestion.trim()||suggestion.length>500||suggestion.includes('\0')||!['zh','ja','ko','en'].includes(language))return send(400);
    // A late draft can never attach to a different day's ballot.
    if(data.day!==day||!reply.run(suggestion.trim(),now,language,edition,visitor,day).changes)return send(409);
    return json({sent:true})
   }
   if(!['up','down'].includes(data.vote))return send(400);
   if(!record.run(edition,visitor,day,data.vote,now).changes)return send(409);
   return json({accepted:true,day})
  }catch(err){
   if(res.headersSent||res.destroyed)return res.destroy();
   if(err.code==='ENOENT'||err.code==='ENOTDIR')return send(404);
   // Never log arbitrary error fields, request URLs, headers, bodies or peer addresses.
   console.error('Request failed');send(500)
  }
 });
 server.on('close',()=>db?.close());
 return server
}
