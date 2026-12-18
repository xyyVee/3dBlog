import http from 'node:http';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {resolve,isAbsolute,sep} from 'node:path';
import {pipeline} from 'node:stream/promises';

const esc=s=>s.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clock=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'});
function dashboard(db,page,edition,history){
 const all=Number(history),query=history?'all=1&':'';
 const scope=history?'历次预览':'本版测试';
 const toggle=history?'<a href="/stats">返回本版测试 ↗</a>':'<a href="/stats?all=1">查看全部历史记录 ↗</a>';
 const {likes,dislikes,notes,people,visitors}=db.prepare("SELECT count(DISTINCT visitor) FILTER(WHERE vote='up') people,count(DISTINCT visitor) visitors,count(*) FILTER(WHERE vote='up') likes,count(*) FILTER(WHERE vote='down') dislikes,count(suggestion) notes FROM feedback WHERE edition=? OR ?").get(edition,all);
 const total=likes+dislikes;
 const pages=Math.max(1,Math.ceil(notes/30));
 page=Math.min(pages,Math.max(1,page||1));
 const rows=db.prepare("SELECT suggestion,sent,language FROM feedback WHERE (edition=? OR ?) AND suggestion IS NOT NULL ORDER BY sent DESC LIMIT 30 OFFSET ?").all(edition,all,(page-1)*30);
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>双岛邮局 · 访客反馈</title>
 <style>*{box-sizing:border-box}body{margin:0 auto;padding:clamp(20px,5vw,68px) 5vw;max-width:970px;background:#faf4e5;color:#164644;font:16px/1.7 system-ui,sans-serif}
 header,nav{display:flex;justify-content:space-between;align-items:center}header{color:#99462d;letter-spacing:.14em}a{color:inherit;letter-spacing:normal;text-underline-offset:5px}
 h1,h2{font-family:serif}h1{font-size:clamp(30px,5vw,50px);margin:28px 0 16px}
 section{display:grid;grid-template-columns:repeat(3,1fr);background:#164644;color:#fff4d8;text-align:center;border-radius:12px;padding:24px 0}b{display:block;font:44px Georgia}section div+div{border-left:1px solid #fff4}article{padding:16px 0;border-top:1px solid #bcae8b;overflow-wrap:anywhere;white-space:pre-wrap}small,p{color:#616858;font-size:14px}small{display:block}footer{margin-top:42px;border-top:3px solid #aa5131}</style>
 <header>双岛邮局 <a href="/">返回海湾 ↗</a></header><h1>${scope}</h1><p>${toggle}</p>
 <section><div><b>${likes}</b>喜欢</div><div><b>${dislikes}</b>不太喜欢</div><div><b>${total?Math.round(likes/total*100)+'%':'—'}</b>喜欢占比</div></section>
 <p>累计 ${total} 票，来自 ${visitors} 位匿名访客，其中 ${people} 位曾投过喜欢。按北京时间每天每个浏览器限投一次。清除 Cookie 或更换浏览器会重新计数。</p>
 <nav><h2>给船长的建议 · ${notes}</h2><a href="?${query}page=${page}">刷新</a></nav>
 ${rows.map(r=>'<article><small>'+clock.format(new Date(r.sent))+'　'+({en:'English',zh:'中文',ja:'日本語',ko:'한국어'}[r.language])+'</small>'+esc(r.suggestion)+'</article>').join('')||'<p>还没有收到建议。</p>'}
 ${pages>1?'<nav>'+(page>1?'<a href="?'+query+'page='+(page-1)+'">上一页</a>':'<span></span>')+page+' / '+pages+(page<pages?'<a href="?'+query+'page='+(page+1)+'">下一页</a>':'')+'</nav>':''}
 <footer><p>仅本机可用 · 时间按北京时间显示 · 建议按提交时间倒序排列</p></footer></html>`
}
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
 const path=resolve(dir,preview?'preview.sqlite':'feedback.sqlite');
 const stat=fs.lstatSync(path,{throwIfNoEntry:false});
 if(stat&&!stat.isFile())throw new Error('Feedback database must be a regular file');
 const db=new DatabaseSync(path);
 db.exec(`PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS feedback(
   edition INTEGER NOT NULL,visitor TEXT NOT NULL,day TEXT NOT NULL,vote TEXT NOT NULL CHECK(vote IN ('up','down')),
   updated TEXT NOT NULL,suggestion TEXT,sent TEXT,language TEXT,PRIMARY KEY(edition,visitor,day))`);
 return db
}
function ballots(db){
 const record=db.prepare("INSERT INTO feedback(edition,visitor,day,vote,updated) VALUES(?,?,?,?,?) ON CONFLICT(edition,visitor,day) DO NOTHING");
 const reply=db.prepare("UPDATE feedback SET suggestion=?,sent=?,language=? WHERE edition=? AND visitor=? AND day=? AND vote='down' AND suggestion IS NULL");
 const submitted=db.prepare("SELECT 1 FROM feedback WHERE edition=? AND visitor=? AND day=?");
 return {record,reply,submitted}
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

export function webServer({root,dataDir,production=false,publicOrigin,nowDate=()=>new Date()}){
 const origin=production?publicURL(publicOrigin):null;
 root=fs.realpathSync(root);
 for(const name of ['site-flags.json','index.html']){
  if(!fs.lstatSync(resolve(root,name)).isFile())throw new Error('Expected file '+name);
 }
 const flags=JSON.parse(fs.readFileSync(resolve(root,'site-flags.json'),'utf8'));
 if(typeof flags.feedback!=='boolean')throw new Error('site-flags.json requires a boolean feedback flag');
 if(flags.feedback)checkStorage(root,dataDir);
 return serve({root,nowDate,origin,dataDir,feedback:flags.feedback})
}
async function publicFile(root,name){
 const path=resolve(root,name);
 const stat=await fs.promises.lstat(path);
 if(!stat.isFile()||await fs.promises.realpath(path)!==path){
  throw Object.assign(new Error('Unavailable file'),{code:'ENOENT'});
 }
 return {file:path,size:stat.size}
}
function serve({root,nowDate,origin,dataDir,feedback}){
 const preview=!origin;
 const db=feedback?openDatabase(dataDir,preview):null;
 const queries=db?ballots(db):null;
 const buildNumber=preview&&db?buildTracker(db,root):()=>0;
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
     const {file,size}=await publicFile(root,path.slice(1));
     res.writeHead(200,{'Content-Type':assetTypes[asset[1]],'Content-Length':size,
      'Cache-Control':'public, max-age=31536000, immutable'});
     if(req.method==='HEAD')return res.end();
     // .bin.gz is a payload that the model loader decompresses, not HTTP gzip.
     return await pipeline(fs.createReadStream(file),res);
    }
    if(readPath.test(path)){
     const {file}=await publicFile(root,path.slice(1));
     return send(200,await fs.promises.readFile(file),'text/html')
    }
   }
   const post=view&&postPath.exec(path);
   if(post)await publicFile(root,'read/'+post[1]+'.html');
   const entry=view&&(post||sitePages.has(path));
   const stats=db&&preview&&view&&path==='/stats';
   if(!entry&&!stats&&!(db&&path==='/api/feedback'))return send(404);
   const edition=buildNumber();
   if(stats){
    const params=new URL(req.url,allowedOrigin).searchParams;
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    return send(200,dashboard(db,parseInt(params.get('page'),10),edition,params.get('all')==='1'),'text/html')
   }
   const cookie=origin?'__Host-yy_visitor':'yy_visitor_'+port;
   let id=req.headers.cookie?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
   if(db&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)){
    if(!view)return send(403);
    id=randomUUID();
    res.setHeader('Set-Cookie',cookie+'='+id+'; Max-Age=31536000; Path=/; HttpOnly; SameSite=Strict'+(origin?'; Secure':''))
   }
   if(entry){
    const {file}=await publicFile(root,'index.html');
    const html=await fs.promises.readFile(file,'utf8');
    const version=preview&&!db?createHash('sha256').update(html).digest('hex').slice(0,16):edition;
    return send(200,version?html.replace(/<head\b[^>]*>/i,tag=>tag+'<meta name="yy-preview" content="'+version+'">'):html,'text/html')
   }
   if(edition&&req.headers['x-yy-preview']!==String(edition))return send(412);
   const hash=createHash('sha256').update(id).digest('hex');
   const {submitted,record,reply}=queries;
   if(view){
    const now=nowDate(),day=shanghaiDay.format(now);
    const resetMs=Date.parse(day+'T00:00:00+08:00')+86400000-now.getTime();
    return json({submitted:!!submitted.get(edition,hash,day),resetMs})
   }
   if(req.method!=='POST'||req.headers.origin!==allowedOrigin||req.headers['content-type']?.split(';')[0]!=='application/json')return send(403);
   let chunks=[],size=0;
   for await(const part of req){size+=part.length;if(size>4096)return send(413);chunks.push(part)}
   let data;
   try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{return send(400)}
   if(!data||typeof data!=='object')return send(400);
   const stamp=nowDate(),now=stamp.toISOString(),day=shanghaiDay.format(stamp);
   if('suggestion' in data){
    const {suggestion,language}=data;
    if('vote' in data||typeof suggestion!=='string'||!suggestion.trim()||suggestion.length>500||suggestion.includes('\0')||!['zh','ja','ko','en'].includes(language))return send(400);
    // A late draft can never attach to a different day's ballot.
    if(data.day!==day||!reply.run(suggestion.trim(),now,language,edition,hash,day).changes)return send(409);
    return json({sent:true})
   }
   if(!['up','down'].includes(data.vote))return send(400);
   if(!record.run(edition,hash,day,data.vote,now).changes)return send(409);
   return json({accepted:true,day})
  }catch(err){
   if(res.headersSent||res.destroyed)return res.destroy();
   if(err.code==='ENOENT'||err.code==='ENOTDIR')return send(404);
   console.error('Request failed',err.code);send(500)
  }
 });
 server.on('close',()=>db?.close());
 return server
}
