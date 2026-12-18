import {createServer} from 'node:http';
import {createHash,randomUUID} from 'node:crypto';
import {copyFileSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {parseArgs} from 'node:util';
import {loadContent} from './content.mjs';
import {loadSite} from './site.mjs';
import {readPets} from './pets.mjs';
import {inspectGlb} from '../src/pets/glb.mjs';
import {render} from '../src/bundle.mjs';

const project=realpathSync(join(import.meta.dirname,'..'));
const slots=['collie','maine','silver'];
const MiB=1024**2;
const limits=new Map(slots.flatMap(key=>[[key+'/model.glb',50*MiB],[key+'/sound.mp3',3*MiB]]));
const mime={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',mp3:'audio/mpeg',
 'bin.gz':'application/octet-stream',webp:'image/webp',avif:'image/avif',png:'image/png',jpg:'image/jpeg'};
const studioFiles=new Map([['/','index.html'],['/studio.css','studio.css'],['/studio.mjs','studio.mjs']]);
const digest=data=>createHash('sha256').update(data).digest('hex');
const stat=path=>lstatSync(path,{throwIfNoEntry:false});
function requireInput(test,message,status=400){
 if(!test)throw Object.assign(Error(message),{status});
}

function directory(path,create=false){
 const entry=stat(path);
 requireInput(!entry||entry.isDirectory(),'宠物目录不可使用链接或同名文件。');
 if(!entry&&create)mkdirSync(path,{mode:0o700});
 return path;
}

// Include inactive replacements in the revision, so editing a file in Finder invalidates an older tab.
function snapshot(root,fingerprints){
 const pets=directory(join(root,'pets')),files=[];
 for(const slot of slots)directory(join(pets,slot));
 const hash=createHash('sha256');
 for(const [name,max] of [['manifest.json',65536],...limits]){
  const path=join(pets,name),entry=stat(path);
  if(!entry)continue;
  requireInput(entry.isFile()&&entry.size<=max,'请检查 pets/'+name+' 的文件类型和大小。');
  const signature=[entry.ino,entry.size,entry.mtimeMs,entry.ctimeMs].join(':');
  let file=fingerprints?.get(name);
  if(file?.signature!==signature){
   file={signature,digest:digest(readFileSync(path))};
   fingerprints?.set(name,file);
  }
  hash.update(name+'\0'+file.digest);
  if(name!=='manifest.json')files.push(name);
 }
 return {files,version:hash.digest('hex')};
}

async function parseUpload(req,origin){
 const type=req.headers['content-type']||'';
 requireInput(/^multipart\/form-data\s*;/i.test(type),'请以表单上传。',415);
 const length=Number(req.headers['content-length']);
 requireInput(Number.isSafeInteger(length)&&length>0,'请提供完整的文件长度。',411);
 requireInput(length<=160*MiB,'一次上传不能超过 160 MiB。',413);
 const request=new Request(origin,{method:'POST',headers:{'content-type':type},body:req,duplex:'half'});
 const form=await request.formData().catch(()=>null);
 requireInput(form,'无法读取表单，请重新选择文件。');
 const files={},seen=new Set();
 for(const [name,value] of form){
  requireInput(!seen.has(name),'表单中有重复项。');seen.add(name);
  if(name==='manifest'||name==='version')continue;
  requireInput(limits.has(name)&&value instanceof File,'仅支持为指定宠物上传 GLB 或 MP3 文件。');
  requireInput(value.size>0&&value.size<=limits.get(name),'模型上限 50 MiB，音频上限 3 MiB，文件不能为空。',413);
  files[name]=Buffer.from(await value.arrayBuffer());
 }
 const text=form.get('manifest'),version=form.get('version');
 requireInput(typeof text==='string'&&Buffer.byteLength(text)<=65536,'请检查宠物清单。');
 requireInput(typeof version==='string'&&version.length===64,'缺少编辑版本，请刷新后再试。',409);
 let manifest;
 try{manifest=JSON.parse(text)}catch{throw Error('宠物清单需要有效的 JSON。')}
 return {manifest,files,version};
}

function commit(root,petData,uploaded,version){
 const dir=directory(join(root,'pets'),true);
 const backups=directory(join(root,'.pet-backups'),true);
 const backup=mkdtempSync(join(backups,new Date().toISOString().replaceAll(':','-')+'-'));
 const staged=directory(join(backup,'.pending'),true);
 // Only replace an uploaded file if the manifest selected it and readPets validated it.
 const changes=Object.keys(uploaded).filter(name=>Object.hasOwn(petData.files,name));
 changes.push('manifest.json');
 const previous=new Set(),applied=[];
 try{
  for(const name of changes){
   const dest=join(dir,name);
   directory(dirname(dest),true);
   directory(dirname(join(staged,name)),true);
   if(stat(dest)){
    requireInput(stat(dest).isFile(),'保存目标应为普通文件。');
    directory(dirname(join(backup,name)),true);
    copyFileSync(dest,join(backup,name));
    previous.add(name);
   }
   const data=name==='manifest.json'?JSON.stringify(petData.manifest,null,2)+'\n':petData.files[name];
   writeFileSync(join(staged,name),data,{flag:'wx',mode:0o600});
  }
  writeFileSync(join(backup,'changes.json'),JSON.stringify({version,created:changes.filter(name=>!previous.has(name))},null,2)+'\n');
  requireInput(snapshot(root).version===version,'本地文件已变化，请刷新后再编辑。',409);
  for(const name of changes){
   renameSync(join(staged,name),join(dir,name));
   applied.push(name);
  }
  return snapshot(root);
 }catch(error){
  for(const name of applied.reverse()){
   if(previous.has(name))renameSync(join(backup,name),join(dir,name));
   else rmSync(join(dir,name));
  }
  throw error;
 }finally{
  rmSync(staged,{recursive:true,force:true});
 }
}

function modelInfo(files){
 const clips={},hasColor={};
 for(const slot of slots){
  const buf=files[slot+'/model.glb'];
  if(!buf)continue;
  const info=inspectGlb(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  clips[slot]=info.clips;
  hasColor[slot]=info.hasColor;
 }
 return {clips,hasColor};
}

export function studioServer({root=project}={}){
 root=realpathSync(root);
 const pages=new Map(),fingerprints=new Map();
 function findAsset(path){
  for(const page of pages.values())if(page.assets.has(path))return page.assets.get(path);
 }
 function compile(site,petData,content){
  const assets=new Map();
  function writeAsset(bytes,ext){
   requireInput(Object.hasOwn(mime,ext),'不支持的预览资源格式。');
   const path='/assets/'+digest(bytes).slice(0,20)+'.'+ext;
   assets.set(path,findAsset(path)??{bytes,type:mime[ext]});
   return path;
  }
  const {html}=render({site,root,content,writeAsset,petData,studio:true});
  return {html,assets};
 }
 function remember(id,page){
  pages.delete(id);
  pages.set(id,page);
  while(pages.size>3)pages.delete(pages.keys().next().value);
 }
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"frame-ancestors 'self';base-uri 'none';object-src 'none'");
  const send=(data,type)=>res.writeHead(200,{'Content-Type':type}).end(data);
  const json=(data,status=200)=>res.writeHead(status,{'Content-Type':'application/json;charset=utf-8'}).end(JSON.stringify(data));
  try{
   const host=req.headers.host,port=req.socket.localPort,origin='http://'+host;
   const path=req.url.split('?',1)[0],post=req.method==='POST';
   requireInput(req.headersDistinct.host?.length===1&&['127.0.0.1:'+port,'localhost:'+port].includes(host),'只允许本机访问。',403);
   if(post||req.headers.origin!==undefined)requireInput(req.headers.origin===origin,'请使用同一来源的本地编辑页。',403);
   requireInput(post||req.method==='GET'||req.method==='HEAD','不支持的请求方式。',405);
   if(!post&&studioFiles.has(path)){
    const name=studioFiles.get(path),file=join(project,'studio',name);
    requireInput(realpathSync(file)===file&&stat(file).isFile(),'不允许读取链接文件。',403);
    return send(readFileSync(file),mime[name.split('.').pop()]+';charset=utf-8');
   }
   if(!post&&path.startsWith('/assets/')){
    const asset=findAsset(path);
    requireInput(asset,'预览已过期，请重新预览。',404);
    res.setHeader('Cache-Control','private, max-age=3600, immutable');
    res.setHeader('Content-Length',asset.bytes.length);
    return send(asset.bytes,asset.type);
   }
   const preview=!post&&/^\/preview\/(current|[a-f0-9-]{36})\/(?:villa|desk)?$/.exec(path)?.[1];
   if(preview&&preview!=='current'){
    const page=pages.get(preview);
    requireInput(page,'预览已过期，请重新预览。',404);
    remember(preview,page);
    return send(page.html,'text/html;charset=utf-8');
   }
   requireInput(post?['/api/preview','/api/save'].includes(path):preview||path==='/api/pets','找不到该页面。',404);
   const upload=post?await parseUpload(req,origin):{};
   const site=loadSite(root);
   const allowOriginal=site.features.personalPets;
   requireInput(root===project||(!allowOriginal&&!site.features.personalMedia),'独立站点不能加载原站个人素材。',403);
   site.features.feedback=false;
   let disk=snapshot(root,fingerprints);
   requireInput(!post||upload.version===disk.version,'本地文件已变化，请刷新后再编辑。',409);
   const content=preview||post?loadContent(root):null;
   const pageKey=()=>digest(disk.version+JSON.stringify([site,content]));
   if(preview){
    const cached=pages.get(preview);
    if(cached?.key===pageKey()){
     remember(preview,cached);
     return send(cached.html,'text/html;charset=utf-8');
    }
   }
   const petData=readPets(root,{allowOriginal,manifest:upload.manifest,files:upload.files});
   if(preview){
    const page=compile(site,petData,content);
    page.key=pageKey();
    remember(preview,page);
    return send(page.html,'text/html;charset=utf-8');
   }
   const info={manifest:petData.manifest,allowOriginal,siteName:site.siteName,hasRepository:!!site.githubRepository,...modelInfo(petData.files)};
   if(!post)return json({...info,...disk});
   const page=compile(site,petData,content),id=randomUUID();
   if(path==='/api/save'){
    disk=commit(root,petData,upload.files,disk.version);
    page.key=pageKey();
    remember('current',page);
   }
   remember(id,page);
   return json({id,...info,...disk});
  }catch(error){
   if(res.headersSent||res.destroyed)return res.destroy();
   const message=error.code?'无法读写本地站点，请检查目录、文件与权限。':error.message.replaceAll(root+'/','');
   return json({error:message},error.status??(error.code?500:400));
  }
 });
}

if(import.meta.main){
 const {values}=parseArgs({options:{port:{type:'string',default:'3231'},site:{type:'string',default:project}}});
 if(!/^\d+$/.test(values.port)||Number(values.port)>65535)throw Error('无效端口。');
 const app=studioServer({root:values.site});
 app.listen(Number(values.port),'127.0.0.1',()=>console.log('http://127.0.0.1:'+app.address().port+'/'));
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>app.close());
}
