import {readPets} from '../scripts/pets.mjs';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {stripTypeScriptTypes} from 'node:module';
import {join} from 'node:path';
import {htmlText,renderPost,projectFields,projectLink} from './edition.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const merge=files=>files.map(f=>read(f+'.mjs').replace(/^import .*$/gm,'').replace(/^export \{[^}\n]+\};?$/gm,'').replace(/^export /gm,'')
 .replace("typeof SITE==='undefined'?loadSite(new URL('../',import.meta.url)):SITE","SITE")).join('\n');

const originals={
 maine:['sit','maine'],silver:['pose','coat','silver'],collie:['motion','collie']
};
const cache=new Map();
function originalAsset(key,name){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]+$/.test(name))throw Error('Invalid original asset '+name);
 const source='pets/original/'+key+'/'+name;
 const file=join(import.meta.dirname,'..',source);
 const info=lstatSync(file);
 if(!info.isFile()||realpathSync(file)!==file)throw Error('Expected file '+source);
 const signature=[info.ino,info.size,info.mtimeMs,info.ctimeMs].join(':');
 if(cache.get(source)?.signature!==signature){
  cache.set(source,{signature,data:gzipSync(readFileSync(file),{level:6})});
 }
 return {source,bytes:cache.get(source).data};
}

function petBundle(data,writeAsset,studio,preview){
 const slots=structuredClone(data.manifest.pets);
 for(const slot of Object.values(slots))if(slot.hidden)slot.model='off';
 const creators=[],parts=['const PET_STUDIO='+!!studio];
 const binary=(bytes,source)=>writeAsset?writeAsset(bytes,'bin.gz',source):bytes.toString('base64');
 const glb=Object.values(slots).some(slot=>slot.model==='glb');
 if(glb&&!preview){
  const loader=readFileSync(new URL('../vendor/three/GLTFLoader.js',import.meta.url));
  const moduleURL=writeAsset?writeAsset(loader,'js','GLTFLoader'):'data:text/javascript;base64,'+loader.toString('base64');
  parts.push(`const loadCustomPet=(()=>{
   ${merge(['pets/glb'])}
   let loader;
   return async(T,key,bytes)=>{
    const [lib,buffer]=await Promise.all([import(${json(moduleURL)}),bytes]);
    loader??=lib.createGLTFLoader(T);
    return createGlbPet(T,key,PETS[key],buffer,loader)
   }
  })()`);
 }
 for(const [key,slot] of Object.entries(slots)){
  if(slot.model==='off'||preview)continue;
  if(slot.sound==='custom'){
   const source=key+'/sound.mp3',audio=data.files[source];
   slot.audio=writeAsset?writeAsset(audio,'mp3','pets/'+source):'data:audio/mpeg;base64,'+audio.toString('base64');
  }
  if(slot.model==='glb'){
   const file=key+'/model.glb';
   const asset=binary(gzipSync(data.files[file],{level:4}),'pets/'+file);
   creators.push(`${key}:T=>loadCustomPet(T,'${key}',petBytes(${json(asset)}))`);
  }else if(slot.model==='original'){
   const assets={};
   const list=read('../pets/original/'+key+'/assets.list').trim().split(/\s+/);
   for(const name of list){
    const {bytes,source}=originalAsset(key,name);
    assets[key+'/'+name]=binary(bytes,source);
   }
   creators.push(`${key}:(()=>{
    const assets=${json(assets)};
    const PET_ASSET=id=>petBytes(assets[id]);
    ${merge(originals[key].map(file=>'pets/'+key+'/'+file))}
    return create
   })()`);
  }
 }
 if(creators.length)parts.push(`async function petBytes(payload){
  if(!payload)throw Error('Missing local pet resource');
  ${writeAsset?`const res=await fetch(payload);
  if(!res.ok||!res.body)throw Error('Failed to load '+payload);
  const stream=res.body;`:`const stream=new Blob([Uint8Array.fromBase64?Uint8Array.fromBase64(payload):Uint8Array.from(atob(payload),c=>c.charCodeAt(0))]).stream();`}
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 }`);
 parts.push('const PETS='+json(slots),'const PET_CREATORS={'+creators.join(',\n')+'}');
 return parts;
}

function optional(file){
 const stat=lstatSync(file,{throwIfNoEntry:false});
 if(!stat)return;
 if(!stat.isFile())throw Error('Expected file '+file);
 return readFileSync(file);
}

function localText(root,rows){
 const captions=Object.create(null),projects=Object.create(null),projectUrls=Object.create(null),labels=[];
 const array=file=>{
  const rows=JSON.parse(optional(file)??'[]');
  if(!Array.isArray(rows)||rows.some(row=>typeof row!=='string'||row.split('|').length!==4||row.split('|').some(x=>!x.trim()||/[<>&\r\n]/.test(x))))throw Error('Invalid translation '+file);
  return rows;
 };
 const about=array(join(root,'content','about.json'));
 labels.push(...about);
 for(const [id] of rows){
  const dir=join(root,'content',id);
  labels.push(...array(join(dir,'labels.json')));
  const project=optional(join(dir,'project.json'));
  if(project){
   const details=JSON.parse(project);
   const {facts,log,remark}=details;
   if(!Array.isArray(facts)||!facts.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(s=>typeof s==='string'))||
      typeof log!=='string'||typeof remark!=='string')throw Error('Invalid project details '+id);
   const urls={};
   for(const name of Object.keys(projectFields)){
    const url=projectLink(details[name]);
    if(url)urls[name]=url;
   }
   projectUrls[id]=urls;
   projects[id]={log,facts,remark,...urls};
  }
  const chart=optional(join(dir,'captions.json'));
  if(chart){
   const lines=JSON.parse(chart);
   if(!lines||Object.values(lines).some(arr=>!Array.isArray(arr)||arr.some(x=>typeof x!=='string')))throw Error('Invalid captions '+id);
   captions[id]=lines;
  }
 }
 return {captions,labels,projects,projectUrls,about:about.map(x=>x.split('|')[0])};
}

export function render({site,root,content,writeAsset,preview,petData,studio=false}){
 const {rows,docs,translations}=content;
 const {captions,labels,about,projects,projectUrls}=localText(root,rows);
 const terms=new Set();
 for(const row of labels){
  const key=row.split('|',1)[0];
  if(terms.has(key))throw Error('重复的译文标签 '+key);
  terms.add(key);
 }
 const media=Object.create(null);
 const picture=(key,file)=>{
  const data=optional(file);
  if(!data)return;
  const ext=file.split('.').pop();
  media[key]=writeAsset?writeAsset(data,ext,key):'data:image/'+ext+';base64,'+data.toString('base64');
 };
 if(site.features.personalMedia){
  const ids=['port','side','near',...rows.filter(r=>r[3]==='comic').map(r=>r[0])];
  petData??=readPets(root,{allowOriginal:site.features.personalPets});
  if(!writeAsset&&!petData.manifest.pets.collie.hidden&&petData.manifest.pets.collie.model==='original')ids.unshift('collie','collie-face');
  for(const key of ids){
   const quality=['port','side','near'].includes(key)?44:46;
   if(writeAsset)picture(key,join(import.meta.dirname,'../assets/images/web',key+'-'+quality+'.avif'));
   if(!media[key])picture(key,join(import.meta.dirname,'../assets/images/offline',key+'.webp'));
  }
 }
 for(const key of ['port','side','near'])picture(key,join(root,'content',key+'.webp'));
 for(const [id,,,type] of rows)if(type==='comic')picture(id,join(root,'content',id,'cover.webp'));
 for(const [id,,,type,,,,,source] of rows)if(!source&&type==='comic'&&!media[id])throw Error('Missing cover.webp for '+id);
 const three=readFileSync(new URL('three-r165.module.js',import.meta.url));
 const moduleURL=writeAsset?writeAsset(three,'js','three'):'data:text/javascript;base64,'+three.toString('base64');
 const labs=rows.some(row=>row[3]==='lab'&&!row[8])?['tickets','simulation'].map(name=>
  stripTypeScriptTypes(read('text/'+name+'.ts'),{mode:'transform'}).replace(/^export /gm,'').replace(/"[^"\n]*[一-鿿][^"\n]*"/g,s=>'tr('+s+')')).join('\n'):'';
 const selected=petData??readPets(root,{allowOriginal:site.features.personalPets});
 const pets=petBundle(selected,writeAsset,studio,preview);
 const code=[
  'const SITE='+json(site),'const WEB_BUILD='+!!writeAsset,'const CONTENT_ROWS='+json(rows),
  'const CONTENT_LABELS='+json(labels),'const ABOUT='+json(about),'const COMIC_LINES='+json(captions),'const PROJECTS='+json(projects),
  'const mediaSrc='+json(media),
  `const loadPictures=async()=>Object.fromEntries((await Promise.all(Object.entries(mediaSrc).map(async([k,url])=>{
   const im=new Image();im.src=url;try{await im.decode();return [k,im]}catch{return null}
  }))).filter(Boolean))`,
  "const openThree=()=>import('"+moduleURL+"')",
  ...pets,preview?'const T=await openThree();const scenePhotos=await loadPictures();':'let T;',
  merge(['i18n','catalog','motion','sunlight','pets','coast','stacks','coastal','rooms','dockhands','world','lens']),
  'const documents='+json(docs),...(preview?[]:['const articleLocales='+json(translations),
  'for(const [key,doc] of Object.entries(documents))doc.body=articleLocales[key]?.[language]||doc.body',labs,
  String(htmlText),String(renderPost),
  merge(['controller','reader','volume','taste','rituals','cafe','studio','desk','metrics','feedback','pet-recordings','harbor','app'])])
 ].join(';\n');
 const repo=site.githubRepository,owner=repo?.split('/')[0];
 const fields={SITE_NAME:htmlText(site.siteName),SHORT_NAME:htmlText(site.shortName),AUTHOR:htmlText(site.author),
   PROFILE:repo?'github.com/'+owner:'',PROFILE_HREF:repo?'href="https://github.com/'+owner+'"':'',
   ISSUE_HREF:repo?'href="https://github.com/'+repo+'/issues/new"':''};
 const links=writeAsset?rows.map(([id,,,,,,title])=>'<p><a href="/read/'+id+'.html">'+htmlText(title)+'</a></p>').join(''):'';
 const html=read((preview||'index')+'.template.html').replace(/\{\{([A-Z_]+)}}/g,(_,name)=>fields[name])
  .replace('<!-- DESK -->',()=>read('desk.html'))
  .replace('/* STYLES */',()=>read('style.css')+'\n'+read('desk.css')+(studio?'\n#atlas,#times{display:none!important}':'')+(links?'\nnoscript{position:fixed;inset:0;z-index:999;overflow:auto;padding:2rem;color:#153f3d;background:#fff9e9}':''))
  .replace('</noscript>',()=>links+'</noscript>')
  .replace('<!-- THREE_LICENSE -->',()=>('<!--\n'+read('three-r165.LICENSE.txt')+'\n-->'))
  .replace('/* APP */',()=>code+'\n');
 return {html,media,projectUrls};
}
