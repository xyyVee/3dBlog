import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {render} from '../src/bundle.mjs';
import {createMetrics,textReaderMetrics,contentLikeCSS,contentLikeRequest,createContentLikes} from '../src/metrics.mjs';
import {htmlText as escape,renderPost,projectDestinations} from '../src/edition.mjs';
import {loadContent} from './content.mjs';
import {readPets} from './pets.mjs';
import {loadSite} from './site.mjs';

const project=realpathSync(join(import.meta.dirname,'..'));
const {values}=parseArgs({options:{site:{type:'string',default:project},out:{type:'string'}}});
const root=realpathSync(values.site);
if(root!==project&&!values.out)throw Error('请用 --out 为自定义站指定单独的输出目录。');
const out=resolve(values.out??join(project,'dist'));
const site=loadSite(root),content=loadContent(root);
if((site.features.personalPets||site.features.personalMedia)&&project!==root)throw Error('个人素材只可用于原站。');
const petData=readPets(root,{allowOriginal:site.features.personalPets});
const marker='twin-isles.build.v1\n';

function readingPage(article,media){
 const {id,title,date,type,body}=article;
 const picture=media[id]??(type==='album'?media.near:null);
 return `<!doctype html>
<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} · ${escape(site.siteName)}</title>
<meta name="author" content="${escape(site.author)}"><meta name="description" content="${escape(article.summary)}">
<style>
body{margin:0;background:#fffaee;color:#173c39;font:18px/1.94 system-ui,sans-serif}
main{width:min(39em,88vw);margin:clamp(2rem,7vw,6rem) auto;overflow-wrap:anywhere}
a{color:#145c58;text-underline-offset:.25em}header,footer{font-size:.92em;display:flex;gap:1em;justify-content:space-between}
article{border-block:1px solid #d5c4aa;padding:1.75em 0;margin:1.4em 0}
h1,h2,h3{font-family:Georgia,"Songti SC",serif;line-height:1.4}h1{font-size:clamp(1.7rem,5vw,2.4rem);margin:.1em 0 .4em}
h2{font-size:1.36em;margin:1.65em 0 .6em}time,small{color:#82532d}pre{overflow:auto;background:#ede8dc;padding:1rem}
blockquote{border-left:3px solid #bb623d;margin:1.4em 0;padding-left:1em}img{max-width:100%;height:auto;display:block;margin:1em auto}
${site.features.feedback?contentLikeCSS:''}
.textLike{display:inline-block;margin:0 0 .4em;vertical-align:middle}time+.textLike{margin-left:1em}
</style></head><body><main>
<header><a href="/">${escape(site.siteName)}</a><span>${escape(site.author)}</span></header>
<article><h1>${escape(title)}</h1>${date?'<time>'+escape(date)+'</time>':''}
${picture?'<img alt="'+escape(title)+'" src="'+picture+'">':''}${projectDestinations(article)}${renderPost(body)}</article>
<footer><a href="/">返回双岛</a><a href="/posts/${id}">在场景里打开 ↗</a></footer>
</main>
${site.features.feedback?`<script type="module">${createMetrics}
${contentLikeRequest}
${createContentLikes}
;(${textReaderMetrics})(${JSON.stringify(id)})</script>`:''}
</body></html>`;
}

// Only replace directories explicitly created by this command. Finish both builds before swapping.
const targets=['web','offline'];
mkdirSync(out,{recursive:true});
for(const name of targets){
 const dir=join(out,name),info=lstatSync(dir,{throwIfNoEntry:false});
 if(info&&(!info.isDirectory()||readFileSync(join(dir,'.isles'),'utf8')!==marker))throw Error('拒绝覆盖非构建目录 '+dir);
}
const temp=mkdtempSync(join(out,'.build-'));
let completed=false;
const web=join(temp,'web'),offline=join(temp,'offline');
const assets=[],seen=new Set();
function writeAsset(bytes,ext,source){
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const file=sha256.slice(0,20)+'.'+ext;
 if(!seen.has(file)){
  writeFileSync(join(web,'assets',file),bytes);
  assets.push({source,file,bytes:bytes.length,sha256});
  seen.add(file);
 }
 return '/assets/'+file;
}
function install(){
 const previous=[],installed=[];
 try{
  for(const name of targets){
   const dest=join(out,name);
   if(lstatSync(dest,{throwIfNoEntry:false})){
    renameSync(dest,join(temp,name+'.previous'));
    previous.push(name);
   }
   renameSync(join(temp,name),dest);
   installed.push(name);
  }
 }catch(err){
  for(const name of installed)renameSync(join(out,name),join(temp,name));
  for(const name of previous)renameSync(join(temp,name+'.previous'),join(out,name));
  throw err;
 }
}
try{
 for(const name of targets){
  mkdirSync(join(temp,name));
  writeFileSync(join(temp,name,'.isles'),marker);
 }
 mkdirSync(join(web,'assets'));
 mkdirSync(join(web,'read'));
 const {html,media,projectUrls}=render({site,root,petData,content,writeAsset});
 writeFileSync(join(web,'index.html'),html);
 writeFileSync(join(web,'site-flags.json'),JSON.stringify({feedback:site.features.feedback}));
 const catalog=Object.values(content.articles).map(({id,scene,type,no,slot,title,short,summary,body,date=''})=>
  ({id,scene,type,no,slot,title,short,summary,body,date,image:media[id]||'',...projectUrls[id]}));
 writeFileSync(join(web,'articles.json'),JSON.stringify(catalog));
 writeFileSync(join(web,'asset-manifest.json'),JSON.stringify(assets,null,2)+'\n');
 for(const article of catalog){
  writeFileSync(join(web,'read',article.id+'.html'),readingPage(article,media));
 }
 const standalone=render({site,root,petData,content}).html;
 writeFileSync(join(offline,'index.html'),standalone);
 install();
 completed=true;
 console.log(site.siteName+' · '+content.rows.length+' 项 · HTML '+Buffer.byteLength(html)+' B · '+assets.length+' 个独立资源 · 离线版 '+Buffer.byteLength(standalone)+' B\n'+out);
}finally{
 if(completed||!targets.some(name=>lstatSync(join(temp,name+'.previous'),{throwIfNoEntry:false})))rmSync(temp,{recursive:true,force:true});
}
