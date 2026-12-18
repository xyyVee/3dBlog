import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import {request} from 'node:http';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {gunzipSync} from 'node:zlib';
import {studioServer} from '../scripts/studio.mjs';

async function fixture(t){
 const root=fs.mkdtempSync(join(tmpdir(),'studio '));
 fs.cpSync(resolve(import.meta.dirname,'../examples/starter'),root,{recursive:true});
 const server=studioServer({root});
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
  fs.rmSync(root,{recursive:true,force:true});
 });
 const get=path=>fetch(origin+path);
 const state=()=>get('/api/pets').then(r=>r.json());
 const post=(path,{manifest,version},files={},source=origin)=>{
  const body=new FormData();
  body.set('manifest',JSON.stringify(manifest));body.set('version',version);
  for(const [name,bytes] of Object.entries(files))body.set(name,new Blob([bytes]),'ignored.bin');
  return fetch(origin+'/api/'+path,{method:'POST',headers:{origin:source},body});
 };
 return {root,origin,get,state,post};
}
const mp3=Buffer.alloc(417);
mp3.set([0xff,0xfb,0x90,0]);

test('view, edit and preview use separate manifests and never write project files',async t=>{
 const {root,get,state,post}=await fixture(t);
 const editor=await (await get('/')).text();
 const ids=[...editor.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length,'control ids must not collide with SVG icons');
 const client=await (await get('/studio.mjs')).text();
 for(const [,id] of client.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
 const current=await state();
 assert.equal(current.allowOriginal,false);
 assert.equal(current.hasRepository,false);
 assert.equal(current.siteName,JSON.parse(fs.readFileSync(join(root,'site.config.json'))).siteName);
 assert.deepEqual(current.hasColor,{});
 const edited=structuredClone(current);
 edited.manifest.pets.maine.name='森林喵';
 edited.manifest.pets.maine.sound='custom';
 edited.manifest.pets.collie.model='off';
 const files={'maine/sound.mp3':mp3};
 const response=await post('preview',edited,files);
 assert.equal(response.status,200);
 const draft=await response.json();
 assert.equal(draft.version,current.version);
 const html=await get('/preview/'+draft.id+'/villa?sky=day').then(r=>r.text());
 assert.ok(html.includes('森林喵')&&html.includes('const PET_STUDIO=true'));
 const url=html.match(/\/assets\/[a-f0-9]+\.mp3/)[0];
 assert.deepEqual(Buffer.from(await (await get(url)).arrayBuffer()),mp3);
 const original=await get('/preview/current/?view=collie&sky=day').then(r=>r.text());
 assert.ok(original.includes('const PET_STUDIO=true')&&!original.includes('森林喵'));
 assert.deepEqual(await state(),current);
 assert.equal(fs.existsSync(join(root,'.pet-backups')),false);
 assert.equal(fs.existsSync(join(root,'pets/maine/sound.mp3')),false);
 for(let i=0;i<3;i++)assert.equal((await post('preview',current)).status,200);
 assert.equal((await get('/preview/'+draft.id+'/villa')).status,404);
 assert.equal((await get(url)).status,404);
});

test('studio preserves inactive media, backs up overwrites and rejects stale versions',async t=>{
 const {root,state,post}=await fixture(t);
 const path=join(root,'pets/maine/sound.mp3');
 fs.mkdirSync(join(root,'pets/maine'));
 fs.writeFileSync(path,'previous');
 const manifest=fs.readFileSync(join(root,'pets/manifest.json'));
 const before=await state();
 assert.deepEqual(before.files,['maine/sound.mp3']);
 before.manifest.pets.maine.sound='custom';
 const response=await post('save',before,{'maine/sound.mp3':mp3,'silver/sound.mp3':mp3});
 assert.equal(response.status,200);
 const saved=await response.json();
 assert.notEqual(saved.version,before.version);
 assert.equal(saved.version,(await state()).version);
 assert.deepEqual(saved.files,['maine/sound.mp3']);
 assert.deepEqual(fs.readFileSync(path),mp3);
 assert.equal(fs.existsSync(join(root,'pets/silver/sound.mp3')),false);
 const backups=join(root,'.pet-backups'),dirs=fs.readdirSync(backups);
 assert.equal(dirs.length,1);
 assert.deepEqual(fs.readFileSync(join(backups,dirs[0],'manifest.json')),manifest);
 assert.equal(fs.readFileSync(join(backups,dirs[0],'maine/sound.mp3'),'utf8'),'previous');
 assert.equal((await post('save',before)).status,409);
 saved.manifest.pets.maine.sound='none';
 assert.equal((await post('save',saved)).status,200);
 assert.deepEqual(fs.readFileSync(path),mp3);
});

test('if the final rename fails the previous model settings and media are restored',async t=>{
 const {root,state,post}=await fixture(t);
 const path=join(root,'pets/maine/sound.mp3');
 fs.mkdirSync(join(root,'pets/maine'));
 fs.writeFileSync(path,'unchanged');
 const initial=await state(),edit=structuredClone(initial);
 edit.manifest.pets.maine.sound='custom';
 const rename=fs.renameSync;
 const stub=t.mock.method(fs,'renameSync',(from,to)=>{
  if(to.endsWith('/pets/manifest.json'))throw Error('test failure');
  return rename(from,to);
 });
 syncBuiltinESMExports();
 try{
  const result=await post('save',edit,{'maine/sound.mp3':mp3});
  assert.equal((await result.json()).error,'test failure');
 }finally{
  stub.mock.restore();syncBuiltinESMExports();
 }
 assert.deepEqual(await state(),initial);
 assert.equal(fs.readFileSync(path,'utf8'),'unchanged');
});

test('only local, same-origin editor requests can save, and links or unrelated paths are refused',async t=>{
 const {get,origin,root,state,post}=await fixture(t);
 const before=await state();
 const hostStatus=await new Promise((ok,fail)=>{
  request(origin+'/api/pets',{headers:{host:'example.org'}},res=>{res.resume();ok(res.statusCode)}).on('error',fail).end();
 });
 assert.equal(hostStatus,403);
 assert.equal((await post('save',before,{},'https://example.org')).status,403);
 assert.equal((await post('save',before,{'../site.config.json':mp3})).status,400);
 assert.equal((await post('save',before,{'collie/sound.mp3':Buffer.alloc(3*1024**2+1)})).status,413);
 for(const url of ['/pets/manifest.json','/api/feedback','/stats','/site.config.json','/assets/abc.js','/preview/current/unknown']){
  assert.equal((await get(url)).status,404);
 }
 fs.symlinkSync(root,join(root,'.pet-backups'));
 assert.equal((await post('save',before)).status,400);
 fs.symlinkSync(root,join(root,'pets/maine'));
 assert.equal((await post('save',before)).status,400);
 assert.equal(fs.existsSync(join(root,'manifest.json')),false);
});

test('the studio maps an uploaded GLB to a hash URL and returns its animation choices',async t=>{
 const {get,state,post}=await fixture(t);
 const data=await state();
 const doc={
  asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0}}]}],buffers:[{byteLength:80}],
  bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:36}],
  accessors:[
   {bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},
   {bufferView:1,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},
   {bufferView:2,componentType:5126,count:2,type:'VEC3'}
  ],
  animations:[{name:'Greet',samplers:[{input:1,output:2}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}]
 };
 const json=JSON.stringify(doc),size=Math.ceil(json.length/4)*4,glb=Buffer.alloc(size+28+80);
 glb.write(json.padEnd(size),20);
 [0x46546c67,2,glb.length,size,0x4e4f534a].forEach((value,i)=>glb.writeUInt32LE(value,4*i));
 glb.writeUInt32LE(80,size+20);glb.writeUInt32LE(0x004e4942,size+24);
 [0,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0].forEach((v,i)=>glb.writeFloatLE(v,size+28+i*4));
 const files={'collie/model.glb':glb,'collie/sound.mp3':mp3};
 Object.assign(data.manifest.pets.collie,{model:'glb',clips:{react:'Greet'},hidden:true,sound:'custom'});
 const hidden=await (await post('save',data,files)).json();
 assert.deepEqual(hidden.files,Object.keys(files));
 const page=await (await get('/preview/'+hidden.id+'/villa')).text();
 assert.doesNotMatch(page,/\/assets\/[a-f0-9]+\.(?:bin\.gz|mp3)/);
 const restored=await state();
 assert.deepEqual(restored.manifest.pets.collie,data.manifest.pets.collie);
 delete restored.manifest.pets.collie.hidden;
 const response=await post('save',restored);
 assert.equal(response.status,200);
 const saved=await response.json();
 assert.deepEqual(saved.clips,{collie:['Greet']});
 assert.deepEqual(saved.hasColor,{collie:false});
 assert.deepEqual(saved.clips,(await state()).clips);
 const html=await (await get('/preview/'+saved.id+'/?view=collie')).text();
 const path=html.match(/\/assets\/[a-f0-9]+\.bin\.gz/)[0];
 const model=await get(path);
 assert.equal(model.headers.get('content-encoding'),null);
 assert.deepEqual(gunzipSync(Buffer.from(await model.arrayBuffer())),glb);
});

test('current preview picks up changes on disk while switching between the two cached views',async t=>{
 const {root,get,state}=await fixture(t);
 const home=await (await get('/preview/current/?view=collie')).text();
 const villa=await (await get('/preview/current/villa?sky=day')).text();
 assert.ok(home===villa);
 const initial=await state();
 initial.manifest.pets.collie.name='芝麻';
 fs.writeFileSync(join(root,'pets/manifest.json'),JSON.stringify(initial.manifest));
 const updated=await (await get('/preview/current/villa')).text();
 assert.ok(updated.includes('芝麻')&&updated!==villa);
 assert.notEqual((await state()).version,initial.version);
});
