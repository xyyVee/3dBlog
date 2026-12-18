import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, rmSync, symlinkSync, truncateSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {normalizePets, readPets} from '../scripts/pets.mjs';

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(), 'island-pets-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  return root;
}

function glb() {
  const doc = {
    asset:{version:'2.0'}, scenes:[{nodes:[0]}], nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}], buffers:[{byteLength:68}],
    bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:24}],
    accessors:[
      {bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},
      {bufferView:1,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},
      {bufferView:2,componentType:5126,count:2,type:'VEC3'}
    ],
    animations:[{name:'Bounce',samplers:[{input:1,output:2}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}]
  };
  const json = Buffer.from(JSON.stringify(doc)), size = Math.ceil(json.length/4)*4;
  const bytes = Buffer.alloc(28+size+68, 32);
  [0x46546c67,2,bytes.length,size,0x4e4f534a].forEach((value,i)=>bytes.writeUInt32LE(value,4*i));
  json.copy(bytes,20);
  bytes.writeUInt32LE(68,20+size);bytes.writeUInt32LE(0x004e4942,24+size);
  [0,0,0,1,0,0,0,1,0,0,1,0,0,0,0,1,0].forEach((value,i)=>bytes.writeFloatLE(value,28+size+4*i));
  return bytes;
}

test('standalone starter has explicit lightweight pets, legacy private sites keep their originals', t => {
  const root = workspace(t);
  const starter = readPets(new URL('../examples/starter', import.meta.url));
  assert.deepEqual(starter, readPets(root));
  assert.ok(Object.values(starter.manifest.pets).every(p=>p.model==='simple'));
  const original = readPets(root,{allowOriginal:true});
  assert.ok(Object.values(original.manifest.pets).every(p=>p.model==='original'));
  assert.equal(original.manifest.pets.silver.note,true);
  assert.throws(()=>normalizePets(original.manifest),/原版模型/);
});

test('all pet slots validate their own controls and unknown fields cannot cross the build boundary', () => {
  for (const [field,value] of [
    ['name',''],['name','<div>'],['name','猫'.repeat(25)],['scale',-1],['scale',Infinity],['scale','1'],
    ['yaw',181],['yaw',NaN],['model','none'],['sound','other'],['note',true],['clips',{run:4}],
    ['clips',{other:'Idle'}],['file','../other.glb']
  ]) {
    const m = normalizePets();
    m.pets.collie[field]=value;
    assert.throws(()=>normalizePets(m),/collie/);
  }
  const m = normalizePets();
  delete m.pets.maine;
  assert.throws(()=>normalizePets(m),/maine/);
  assert.throws(()=>normalizePets({version:2,pets:{}}),/version/);
});

test('a local GLB override is isolated, validates animation names and excludes disabled or unused files', t => {
  const root=workspace(t), manifest=normalizePets();
  Object.assign(manifest.pets.collie,{model:'glb',name:'  雪球  ',scale:1.2,yaw:-90,clips:{react:'Bounce',idle:''}});
  Object.assign(manifest.pets.silver,{model:'off',sound:'custom'});
  const bytes=glb();
  const files={'collie/model.glb':Buffer.concat([Buffer.alloc(7),bytes]).subarray(7), 'maine/model.glb':bytes};
  const result=readPets(root,{manifest,files});
  assert.deepEqual(result.files,{'collie/model.glb':bytes});
  assert.deepEqual(result.manifest.pets.collie,{model:'glb',name:'雪球',scale:1.2,yaw:-90,sound:'bark',clips:{react:'Bounce'}});
  manifest.pets.collie.clips.react='Missing';
  assert.throws(()=>readPets(root,{manifest,files}),/Missing/);
  assert.throws(()=>readPets(root,{manifest,files:{'collie/model.glb':Buffer.of(1,2)}}),/GLB/);
  assert.throws(()=>readPets(root,{manifest}),/collie\/model.glb/);
});

test('a saved custom sound accepts MPEG Layer III frames with and without an ID3 tag', t=>{
  const root=workspace(t), manifest=normalizePets();
  const dir=join(root,'pets/maine');
  mkdirSync(dir,{recursive:true});
  manifest.pets.maine.sound='custom';
  writeFileSync(join(root,'pets/manifest.json'),JSON.stringify(manifest));
  const frame=Buffer.alloc(417);
  frame.set([0xff,0xfb,0x90,0]);
  const bytes=Buffer.concat([Buffer.from('ID3\x03\x00\x00\x00\x00\x00\x00'),frame]);
  const disk=join(dir,'sound.mp3'), file='maine/sound.mp3';
  writeFileSync(disk,bytes);
  assert.deepEqual(readPets(root).files,{[file]:bytes});
  assert.deepEqual(readPets(root,{files:{[file]:frame}}).files,{[file]:frame});
  assert.throws(()=>readPets(root,{files:{[file]:Buffer.from('ID3')}}),/MP3/);
  truncateSync(disk,3*1024**2+1);
  assert.throws(()=>readPets(root),/3 MiB/);
});

test('model size and symlink checks cover the manifest, parent folders and files', t => {
  const manifest=normalizePets();
  manifest.pets.maine.model='glb';
  for(const name of ['pets','pets/manifest.json','pets/maine','pets/maine/model.glb']){
    const root=workspace(t);
    const path=join(root,name);
    mkdirSync(join(path,'..'),{recursive:true});
    symlinkSync(join(root,'other'),path);
    assert.throws(()=>readPets(root,name.endsWith('.json')?{}:{manifest}),/符号链接/);
  }
  const root=workspace(t),dir=join(root,'pets/maine');
  mkdirSync(dir,{recursive:true});
  const path=join(dir,'model.glb');
  writeFileSync(path,glb());
  assert.deepEqual(readPets(root,{manifest}).files,{'maine/model.glb':glb()});
  truncateSync(path,50*1024**2+1);
  assert.throws(()=>readPets(root,{manifest}),/50 MiB/);
});
