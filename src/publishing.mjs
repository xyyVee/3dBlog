import {createHash,randomBytes} from 'node:crypto';
import {readFileSync,lstatSync} from 'node:fs';
import {join} from 'node:path';
import {editorPage} from './editor.mjs';
import {publishedHTML,readingHTML,projectFields,projectLink} from './edition.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const choices={library:['tech','idea','log'],villa:['comic'],harbor:['product']};
const official=/^\/assets\/([0-9a-f]{20})\.webp$/;
const draftPath=/^\/stats\/image\/([0-9a-f]{64})\.webp$/;
const day=now=>new Date(now+28800000).toISOString().slice(0,10);
function requireValue(valid,message,status=400){
 if(!valid)throw Object.assign(Error(message),{editorStatus:status})
}
function text(value,max,multi=false){
 if(value==null)return '';
 requireValue(typeof value==='string'&&value.length<=max&&!value.includes('\0')&&(multi||!/[\r\n]/.test(value)),'请检查文字长度及换行。');
 return value.trim()
}
function photograph(url){
 const prefix='data:image/webp;base64,';
 requireValue(url.startsWith(prefix),'请选择一张新图片。');
 const b=Buffer.from(url.slice(prefix.length),'base64');
 requireValue(b.length<=4194304,'图片超过 4 MB，请缩小后再试。',413);
 const tag=i=>b.toString('latin1',i,i+4);
 const valid=value=>requireValue(value,'只支持有效的静态 WebP 图片，请重新选择原图。');
 valid(b.length>=26&&tag(0)==='RIFF'&&tag(8)==='WEBP'&&b.readUInt32LE(4)===b.length-8);
 let pixels=false,profile=false;
 for(let pos=12;pos<b.length;){
  valid(pos+8<=b.length);
  const kind=tag(pos),n=b.readUInt32LE(pos+4),start=pos+8;
  valid(start+n+(n%2)<=b.length&&['VP8X','ICCP','ALPH','VP8 ','VP8L'].includes(kind));
  let w,h;
  if(kind==='VP8X'){
   valid(pos===12&&n===10&&!(b[start]&2));
   w=1+b.readUIntLE(start+4,3);h=1+b.readUIntLE(start+7,3)
  }else if(kind==='ICCP'){
   valid(!profile&&!pixels&&pos===30&&tag(12)==='VP8X'&&(b[20]&32)&&n>=128&&tag(start+36)==='acsp');
   profile=true
  }else if(kind==='VP8 '||kind==='VP8L'){
   valid(!pixels);pixels=true;
   if(kind==='VP8 '){
    valid(n>=10&&b.readUIntBE(start+3,3)===0x9d012a);
    w=b.readUInt16LE(start+6)&16383;h=b.readUInt16LE(start+8)&16383
   }else{
    valid(n>=5&&b[start]===47);
    const bits=b.readUInt32LE(start+1);
    w=(bits&16383)+1;h=((bits>>>14)&16383)+1
   }
  }
  if(w!==undefined)valid(w>0&&h>0&&Math.max(w,h)<=3200);
  pos=start+n+(n%2)
 }
 valid(pixels);
 return b
}
function allocate(scene,existing){
 const list=existing.filter(p=>p.scene===scene);
 const used=new Set(list.map(p=>p.slot));
 const slots=scene==='harbor'?[0,-1,1]:[0,1,2,3,4];
 const slot=scene==='library'?1+Math.max(-1,...used):slots.find(n=>!used.has(n));
 requireValue(slot!==undefined,scene==='harbor'?'码头的 3 个箱位都已占用，请编辑现有项目。':'别墅最多挂 5 张图片，请替换已有挂画。',409);
 let n=1;
 while(list.some(p=>Number(p.no)===n))n++;
 return {slot,no:String(n).padStart(2,'0')}
}
function normalize(input,old,posts,now){
 const scene=old?.scene??input.scene,type=old?.type??input.type;
 requireValue(old?(!input.scene||input.scene===scene)&&(!input.type||input.type===type):
  typeof scene==='string'&&Object.hasOwn(choices,scene)&&choices[scene].includes(type),'稿件位置或分类无效。');
 const body=text(input.body,100000,true),title=text(input.title,100)||body.split('\n')[0].replace(/^#+\s*/,'').slice(0,60);
 requireValue(title,'请填写标题或正文。');
 const short=text(input.short,40)||Array.from(title).slice(0,18).join('');
 const summary=text(input.summary,240)||body.replace(/\s+/g,' ').slice(0,100)||title;
 const date=text(input.date,10)||day(now);
 requireValue(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date,'请检查日期。');
 const id=old?.id??'note-'+randomBytes(8).toString('hex');
 const {slot,no}=old||allocate(scene,posts);
 const item={id,title,short,body,summary,scene,type,date,slot,no};
 for(const [field,label] of Object.entries(projectFields)){
  const value=text(input[field]===undefined?old?.[field]:input[field],2048);
  if(!value)continue;
  requireValue(scene==='harbor','只有码头项目可以配置对外链接。');
  try{item[field]=projectLink(value)}catch{requireValue(false,label+'须使用 HTTPS 公开链接，不能包含账号或密码。')}
 }
 return item
}

export function publishing({root,db,preview}){
 const source=[join(root,'articles.json'),new URL('./articles.json',import.meta.url)]
  .find(path=>lstatSync(path,{throwIfNoEntry:false})?.isFile());
 if(!source)return null;
 const space=preview?hash(root):'site';
 db.exec(`CREATE TABLE IF NOT EXISTS manuscripts(
  space TEXT NOT NULL,id TEXT NOT NULL,revision INTEGER NOT NULL,
  published TEXT,draft TEXT,PRIMARY KEY(space,id));
 CREATE TABLE IF NOT EXISTS illustrations(
  space TEXT NOT NULL,digest TEXT NOT NULL,bytes BLOB NOT NULL,
  PRIMARY KEY(space,digest),CHECK(length(digest)=64))`);
 const changes=db.prepare('SELECT id,revision,published,draft FROM manuscripts WHERE space=? ORDER BY rowid');
 const save=db.prepare(`INSERT INTO manuscripts VALUES(?,?,?,?,?)
  ON CONFLICT(space,id) DO UPDATE SET revision=excluded.revision,published=excluded.published,draft=excluded.draft`);
 const writeImage=db.prepare('INSERT OR IGNORE INTO illustrations VALUES(?,?,?)');
 const lookup=db.prepare('SELECT bytes FROM illustrations WHERE space=? AND digest=?');
 const dataVersion=db.prepare('PRAGMA data_version');
 let base,baseHash,originals,current,template,stamp;
 function load(){
  const file=join(root,'index.html'),stat=lstatSync(file),sig=[stat.ino,stat.mtimeMs,stat.size].join(':');
  if(stamp===sig)return;
  base=readFileSync(file,'utf8');baseHash=hash(base);
  originals=JSON.parse(readFileSync(source,'utf8'));
  template=readFileSync(join(root,'read',originals[0].id+'.html'),'utf8');
  stamp=sig;current=undefined
 }
 function snapshot(){
  if(!stamp||preview)load();
  const version=dataVersion.get().data_version;
  if(current&&version===current.version)return current;
  const posts=new Map(originals.map(p=>[p.id,{...p,revision:0,live:true,draft:false}]));
  const active=new Map(),assets=new Map(),privateImages=new Set(),withdrawn=new Set();
  const sourceImages=new Set(originals.map(p=>p.image).filter(Boolean));
  const hiddenAssets=new Set(sourceImages);
  for(const row of changes.all(space)){
   const live=JSON.parse(row.published),draft=JSON.parse(row.draft);
   if(draft?.withdrawn)withdrawn.add(row.id);
   if(live){
    active.set(live.id,live);
    if(live.digest)assets.set(live.image,live.digest)
   }
   const entry=draft||live||posts.get(row.id);
   if(entry)posts.set(row.id,{...entry,revision:row.revision,draft:!!draft,live:!withdrawn.has(row.id)&&(!!live||posts.has(row.id))});
   if(draft?.digest)privateImages.add(draft.digest)
  }
  const overrides=[...active.values()];
  const html=publishedHTML(base,overrides,withdrawn);
  for(const post of [...originals,...overrides]){
   if(withdrawn.has(post.id))continue;
   hiddenAssets.delete((active.get(post.id)||post).image)
  }
  const plain=new Map(overrides.map(p=>[p.id,readingHTML(template,p)]));
  const titles=new Map(originals.map(p=>[p.id,p.title]));
  for(const p of overrides)titles.set(p.id,p.title);
  for(const id of withdrawn)titles.delete(id);
  current={version,posts,assets,privateImages,html,plain,titles,baseHash,hiddenAssets,sourceImages};
  return current
 }
 const external=p=>{
  if(!p)return null;
  const {digest,...fields}=p;return fields
 };
 function image(input,old,live){
  const value=input.image??old?.image??'';
  requireValue(typeof value==='string','请检查图片。');
  if(!value)return {image:''};
  let digest;
  if(value===old?.image){
   if(!old.digest)return {image:value};
   digest=old.digest
  }else{
   const bytes=photograph(value);
   digest=hash(bytes);
   writeImage.run(space,digest,bytes);
  }
  return {image:live?'/assets/'+digest.slice(0,20)+'.webp':'/stats/image/'+digest+'.webp',digest}
 }
 function update(data,now){
  requireValue(data&&typeof data==='object'&&['draft','publish','discard','unpublish'].includes(data.action),'没有识别这次保存操作。');
  db.exec('BEGIN IMMEDIATE');
  try{
   current=undefined;
   const state=snapshot(),existing=state.posts.get(data.id);
   requireValue(data.id===''||existing,'找不到这篇内容。',404);
   requireValue(data.revision===(existing?.revision??0),'这篇内容已在别处更新，请保留当前文字并刷新页面。',409);
   const rev=data.revision+1;
   let id=data.id;
   const saved=changes.all(space).find(r=>r.id===id);
   if(data.action==='unpublish'){
    requireValue(existing?.live,'该内容当前未发布。',409);
    // Keep an existing editing draft when taking its public version offline.
    const {revision,live,draft,...item}=existing;
    Object.assign(item,image({},existing,false),{withdrawn:true});
    save.run(space,id,rev,null,JSON.stringify(item))
   }else if(data.action==='discard'){
    requireValue(!existing?.withdrawn,'已下架的文稿可修改或重新发布。',409);
    requireValue(existing?.draft,'没有可以丢弃的草稿。',409);
    save.run(space,id,rev,saved.published,null)
   }else{
    const live=data.action==='publish';
    const item=normalize(data,existing,[...state.posts.values()],now);
    id=item.id;
    if(existing?.withdrawn&&!live)item.withdrawn=true;
    Object.assign(item,image(data,existing,live));
    requireValue(!live||item.type!=='comic'||item.image,'请先为漫画选择一张图片。');
    const payload=JSON.stringify(item);
    save.run(space,id,rev,live?payload:saved?.published??null,live?null:payload)
   }
   current=undefined;
   const next=snapshot();
   requireValue(Buffer.byteLength(next.html)<12*1024*1024,'当前文稿总量超过页面容量，请缩短正文。',413);
   const previousImages=new Set([existing?.digest,JSON.parse(saved?.published??'null')?.digest]);
   for(const digest of previousImages){
    if(digest&&!next.privateImages.has(digest)&&!next.assets.has('/assets/'+digest.slice(0,20)+'.webp')){
     db.prepare('DELETE FROM illustrations WHERE space=? AND digest=?').run(space,digest)
    }
   }
   db.exec('COMMIT');
   return external(next.posts.get(id))
  }catch(e){db.exec('ROLLBACK');current=undefined;throw e}
 }
 async function editor({req,res,path,send,view,now,allowedOrigin,siteName}){
  if(view){
   const state=snapshot(),draft=draftPath.exec(path);
   if(draft){
    if(!state.privateImages.has(draft[1]))return send(404);
    const row=lookup.get(space,draft[1]);
    if(!row)return send(404);
    return res.writeHead(200,{'Content-Type':'image/webp'}).end(row.bytes)
   }
   const nonce=randomBytes(18).toString('base64');
   res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' blob: data:; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'`);
   return send(200,editorPage({siteName,preview,nonce,posts:[...state.posts.values()].map(external)}),'text/html')
  }
  if(path!=='/stats/editor'||req.method!=='POST'||req.headers.origin!==allowedOrigin)return send(403);
  const json=(status,value)=>send(status,JSON.stringify(value),'application/json');
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(415,{error:'请使用图文编辑器。'});
  let n=0,parts=[];
  for await(const part of req){
   n+=part.length;
   if(n>6500000)return json(413,{error:'上传内容过大，请缩小图片后重试。'});
   parts.push(part)
  }
  let data;
  try{data=JSON.parse(Buffer.concat(parts).toString())}catch{return json(400,{error:'无法读取文档内容。'})}
  try{return json(200,{ok:true,post:update(data,now)})}
  catch(e){if(e.editorStatus)return json(e.editorStatus,{error:e.message});throw e}
 }
 return {snapshot,editor,
  asset(path){
   if(!official.test(path))return;
   const id=snapshot().assets.get(path);
   if(id)return lookup.get(space,id)?.bytes
  }
 }
}
