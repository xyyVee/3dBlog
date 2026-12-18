import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/three-r165.module.js';
import {createGLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createGlbPet,inspectGlb} from '../src/pets/glb.mjs';

const Loader=createGLTFLoader(T);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');

// Indexed, off-center tetrahedron. Using a real binary fixture exercises both
// the browser's parser and the build preflight without a model from the owner.
function fixture({motion=false,texture=false,edit=()=>{}}={}){
 const chunks=[],views=[],accessors=[];
 function part(data){
  const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  const index=views.push({buffer:0,byteOffset:chunks.reduce((n,b)=>n+b.length,0),byteLength:bytes.length})-1;
  chunks.push(bytes,Buffer.alloc((4-bytes.length%4)%4));
  return index;
 }
 function accessor(data,type,extra={}){
  return accessors.push({bufferView:part(data),componentType:data instanceof Float32Array?5126:5123,
    type,count:data.length/(type==='VEC3'?3:1),...extra})-1;
 }
 const position=accessor(new Float32Array([1,4,0,3,4,0,2,4,3,2,8,2]),'VEC3',{min:[1,4,0],max:[3,8,3]});
 const indices=accessor(new Uint16Array([0,1,2,0,3,1,1,3,2,2,3,0]),'SCALAR');
 const pbr={baseColorFactor:[.22,.44,.88,1],metallicFactor:.13};
 const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Body',mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:position},indices,material:0}]}],materials:[{pbrMetallicRoughness:pbr}],
  bufferViews:views,accessors};
 if(texture){
  pbr.baseColorTexture={index:0};
  doc.images=[{bufferView:part(png),mimeType:'image/png'}];doc.textures=[{source:0}];
 }
 if(motion){
  const input=accessor(new Float32Array([0,.5,1]),'SCALAR',{min:[0],max:[1]});
  doc.animations=['Idle','Walk','Run','Wave'].map((name,i)=>{
   const endX=name==='Walk'||name==='Run'?10:0;
   const output=accessor(new Float32Array([0,0,0,endX/2,i,0,endX,0,0]),'VEC3');
   return {name,samplers:[{input,output}],channels:[{sampler:0,target:{node:0,path:'translation'}}]};
  });
 }
 const data=Buffer.concat(chunks);
 doc.buffers=[{byteLength:data.length}];edit(doc);
 const json=JSON.stringify(doc),raw=Buffer.from(json+' '.repeat((4-Buffer.byteLength(json)%4)%4));
 const length=raw.length+28+data.length;
 const words=(...values)=>Buffer.from(new Uint32Array(values).buffer);
 return Buffer.concat([words(0x46546c67,2,length,raw.length,0x4e4f534a),raw,words(data.length,0x004e4942),data]);
}

test('self-contained GLBs align to each surface without flattening or replacing the imported material',async()=>{
 const file=fixture();
 assert.deepEqual(inspectGlb(file),{clips:[],meshes:1,hasColor:true});
 for(const key of ['maine','silver','collie']){
  const pet=await createGlbPet(T,key,{},file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),Loader);
  const root=pet.root??pet.mesh,mesh=root.getObjectByName('Body');
  assert.equal(pet.custom,true);
  assert.ok(mesh.isMesh&&mesh.userData.live&&mesh.castShadow);
  assert.ok(Math.abs(mesh.material.color.g-.44)<1e-6);
  const bounds=new T.Box3().setFromObject(root,true),center=bounds.getCenter(new T.Vector3()),extent=bounds.getSize(new T.Vector3());
  assert.ok(Math.abs(bounds.min.y)<1e-6&&Math.abs(center.x)+Math.abs(center.z)<1e-6);
  assert.ok(extent.y>0&&extent.y<=1.46&&Math.abs(extent.z/extent.y-.75)<1e-6);
  if(key==='maine'){pet.pet();pet.update(0,0);pet.update(.5,.2)}
  if(key==='silver'){pet.update(0,0);pet.update(.5,.5)}
  if(key==='collie'){pet.update({time:0,bark:1});pet.update({time:.5,sit:1})}
  assert.ok(root.children[0].rotation.y>.08);
 }
});

test('a normal map alone does not count as a colored coat',()=>{
 const white=fixture({texture:true,edit:d=>{
  d.materials[0]={normalTexture:{index:0},pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}};
 }});
 assert.equal(inspectGlb(white).hasColor,false);
 assert.equal(inspectGlb(fixture({texture:true,edit:d=>delete d.materials[0].pbrMetallicRoughness.baseColorFactor})).hasColor,true);
});

test('named clips run in place, react once and return to idle',async()=>{
 const data=fixture({motion:true});
 assert.deepEqual(inspectGlb(data).clips,['Idle','Walk','Run','Wave']);
 const model=await createGlbPet(T,'collie',{clips:{react:'Wave'}},data,Loader);
 const part=model.mesh.getObjectByName('Body');
 for(let i=0;i<=5;i++)model.update({time:i*.1,strength:1,run:0});
 assert.ok(Math.abs(part.position.x)<1e-6&&Math.abs(part.position.y-1)<.01);
 for(let i=6;i<=10;i++)model.update({time:i*.1,strength:1,run:1});
 assert.ok(Math.abs(part.position.x)<1e-6&&Math.abs(part.position.y-2)<.01);
 for(let i=11;i<=15;i++)model.update({time:i*.1,bark:1,sit:1});
 assert.ok(Math.abs(part.position.y-3)<.01);
 for(let i=16;i<=30;i++)model.update({time:i*.1,sit:1});
 assert.ok(Math.abs(part.position.y)<1e-6);
 await assert.rejects(createGlbPet(T,'silver',{clips:{react:'missing'}},data,Loader),/找不到动画/);
});

test('embedded PNG uses a local object URL, preserves sRGB and releases the URL after loading',async t=>{
 const old=globalThis.self;
 globalThis.self=globalThis;
 t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old});
 let image;
 t.mock.method(T.TextureLoader.prototype,'load',function(url,done){
  image=this.manager.resolveURL(url);
  done(new T.Texture());
 });
 const model=await createGlbPet(T,'silver',{},fixture({texture:true}),Loader);
 assert.ok(image.startsWith('blob:'));
 assert.equal(model.mesh.getObjectByName('Body').material.map.colorSpace,T.SRGBColorSpace);
 await assert.rejects(fetch(image));
});

test('preflight rejects bad chunks, external buffers and image links before invoking a loader',async()=>{
 const guard=class {constructor(){assert.fail('should not call the loader')}};
 assert.throws(()=>inspectGlb(fixture({edit:d=>d.nodes[0].children=[0]})),/循环/);
 const short=fixture().subarray(0,-1);
 assert.throws(()=>inspectGlb(short),/长度/);
 const external='https://invalid.example/pet';
 for(const edit of [
  d=>d.buffers[0].uri=external,
  d=>d.images=[{uri:external}],
  d=>d.images=[{uri:'../texture.jpg'}],
  d=>d.images=[{uri:'file:///x'}],
  d=>d.images=[{bufferView:0,uri:'blob:persisted',mimeType:'image/png'}],
 ]){
  await assert.rejects(createGlbPet(T,'maine',{},fixture({edit}),guard),/外部/);
 }
 assert.throws(()=>inspectGlb(fixture({edit:d=>d.extensionsRequired=['KHR_draco_mesh_compression']})),/Draco/);
 assert.throws(()=>inspectGlb(fixture({edit:d=>d.bufferViews[0].byteOffset=2**32})),/范围/);
});
