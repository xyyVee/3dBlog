// The same preflight runs in the local editor, the build and the browser.
export function inspectGlb(bytes){
 const fail=reason=>{throw Error('GLB · '+reason)};
 if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))fail('请选择二进制 GLB 文件');
 const v=ArrayBuffer.isView(bytes)?new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength):new DataView(bytes);
 const u32=i=>v.getUint32(i,true);
 if(v.byteLength<28||u32(0)!==0x46546c67||u32(4)!==2)fail('需要 glTF 2.0 二进制模型');
 if(u32(8)!==v.byteLength||u32(16)!==0x4e4f534a)fail('文件头或文件长度不正确');
 const length=u32(12),bin=20+length;
 if(length%4||bin+8>v.byteLength||u32(bin+4)!==0x004e4942||u32(bin)%4||bin+8+u32(bin)!==v.byteLength)
  fail('请使用包含 JSON 和内嵌 BIN 数据的单文件 GLB');
 let doc;
 try{doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(v.buffer,v.byteOffset+20,length)))}
 catch{fail('模型描述无法读取')}
 if(doc?.asset?.version!=='2.0')fail('仅支持 glTF 2.0');
 if(!Array.isArray(doc.buffers)||doc.buffers.length!==1||!doc.buffers[0]||doc.buffers[0].uri!==undefined)
  fail('请将模型缓冲区嵌入 GLB，不可使用外部文件');
 const size=doc.buffers[0].byteLength;
 if(!Number.isSafeInteger(size)||size<=0||size>u32(bin)||u32(bin)-size>3)fail('模型缓冲区不完整');
 const unsupported=['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu','EXT_texture_avif'];
 if([...(doc.extensionsUsed??[]),...(doc.extensionsRequired??[])].some(s=>unsupported.includes(s)))
  fail('请关闭 Draco、Meshopt 和 KTX2 压缩，贴图使用 PNG、JPEG 或 WebP');
 if(!Array.isArray(doc.bufferViews)||!Array.isArray(doc.accessors))fail('缺少模型顶点数据');
 for(const view of doc.bufferViews){
  const at=view.byteOffset??0;
  if(view.buffer!==0||!Number.isSafeInteger(at)||at<0||!Number.isSafeInteger(view.byteLength)||view.byteLength<=0||at+view.byteLength>size)
   fail('模型缓冲区范围无效');
 }
 for(const image of doc.images??[]){
  if(image.uri!==undefined||!Number.isSafeInteger(image.bufferView)||!doc.bufferViews[image.bufferView])
   fail('不支持外部贴图，请把所有贴图嵌入 GLB');
  if(!['image/png','image/jpeg','image/webp'].includes(image.mimeType))fail('仅支持 PNG、JPEG、WebP 贴图');
 }
 for(const accessor of doc.accessors){
  if(!Number.isSafeInteger(accessor.count)||accessor.count<1||accessor.count>size)fail('模型数据数量无效');
 }
 const meshCount=doc.meshes?.length??0;
 if(!Array.isArray(doc.meshes)||!meshCount||!doc.meshes.some(mesh=>mesh.primitives?.some(p=>{
  const positions=doc.accessors[p.attributes?.POSITION];
  return [4,5,6].includes(p.mode??4)&&positions?.type==='VEC3'&&positions.count>=3;
 })))fail('需要包含可见三角面网格的模型');
 const roots=doc.scenes?.[doc.scene??0]?.nodes;
 if(!Array.isArray(roots)||!Array.isArray(doc.nodes))fail('默认场景缺少网格节点');
 const active=new Set(),done=new Set();
 function visit(id){
  const node=doc.nodes[id];
  if(!Number.isSafeInteger(id)||!node)fail('场景中的节点不存在');
  if(active.has(id))fail('场景节点存在循环引用');
  if(done.has(id))return;
  active.add(id);
  for(const child of node.children??[])visit(child);
  active.delete(id);done.add(id);
 }
 for(const id of roots)visit(id);
 if(![...done].some(id=>doc.meshes[doc.nodes[id].mesh]))fail('默认场景缺少网格节点');
 const clips=(doc.animations??[]).map((clip,i)=>{
  if(clip.name!==undefined&&typeof clip.name!=='string')fail('动画名称无效');
  return clip.name||'animation_'+i;
 });
 const hasColor=doc.meshes.some(mesh=>mesh.primitives.some(p=>{
  const material=doc.materials?.[p.material];
  const base=material?.pbrMetallicRoughness;
  const diffuse=material?.extensions?.KHR_materials_pbrSpecularGlossiness;
  const color=base?.baseColorFactor??diffuse?.diffuseFactor;
  return p.attributes?.COLOR_0!==undefined||base?.baseColorTexture!=null||diffuse?.diffuseTexture!=null||
    color?.slice(0,3).some(value=>value!==1);
 }));
 return {clips,meshes:meshCount,hasColor};
}

function petMotionClips(T,scene,animations,mapping={}){
 const patterns={
  idle:/idle|rest|breathe|sleep|stand|待机|呼吸|睡眠/i,
  walk:/walk|trot|行走|散步/i,
  run:/run|gallop|sprint|奔跑|跑步/i,
  react:/react|petting|sit|bark|wag|meow|stretch|wake|greet|interact|互动|伸懒腰|坐下/i
 };
 const selected={};
 for(const [role,test] of Object.entries(patterns)){
  selected[role]=mapping[role]?animations.find(c=>c.name===mapping[role]):animations.find(c=>test.test(c.name));
  if(mapping[role]&&!selected[role])throw Error('模型中找不到动画 '+mapping[role]);
 }
 selected.idle??=animations.find(clip=>!Object.values(selected).includes(clip));
 // The island route already moves the dog. Remove horizontal root displacement
 // from locomotion clips while retaining stride, body sway and paw lift.
 for(const clip of new Set([selected.walk,selected.run])){
  for(const track of clip?.tracks??[]){
   if(!track.name.endsWith('.position')||track.times.length<2)continue;
   const node=T.PropertyBinding.findNode(scene,track.name.slice(0,-9));
   if(!node||node.parent!==scene&&!(node.isBone&&!node.parent?.isBone))continue;
   const {values,times}=track;
   const stride=values.length/times.length,mid=stride===9?3:0;
   const duration=times[times.length-1]-times[0];
   if(duration<=0)continue;
   for(const axis of [0,2]){
    const start=mid+axis,drift=values[values.length-stride+start]-values[start];
    for(let i=1;i<times.length;i++)values[i*stride+start]-=drift*(times[i]-times[0])/duration;
   }
  }
 }
 const mixer=new T.AnimationMixer(scene);
 let action;
 function play(role,once=false){
  const next=selected[role]&&mixer.clipAction(selected[role]);
  if(action===next&&!once)return;
  if(action&&action!==next)action.fadeOut(.16);
  if(next){
   next.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity);
   next.clampWhenFinished=once;
   if(action&&next!==action)next.fadeIn(.16);
   next.play();
  }
  action=next;
 }
 play('idle');mixer.update(0);
 let reacting=false;
 const clips={moving:!!(selected.walk||selected.run),reacting:!!selected.react,idle:!!selected.idle};
 return function tick(dt,travel,running,react){
  if(react&&selected.react){
   play('react',true);reacting=true;
  }else if(!reacting||!action?.isRunning()){
   reacting=false;
   const gait=running&&selected.run?'run':selected.walk?'walk':selected.run?'run':'idle';
   play(travel?gait:'idle');
  }
  mixer.update(dt);
  return clips;
 };
}

export async function createGlbPet(T,key,config,bytes,GLTFLoader){
 inspectGlb(bytes);
 const data=ArrayBuffer.isView(bytes)?bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength):bytes;
 const manager=new T.LoadingManager();
 manager.setURLModifier(url=>{
  if(!url.startsWith('blob:'))throw Error('只允许模型内嵌贴图');
  return url;
 });
 const {scene,animations}=await new GLTFLoader(manager).parseAsync(data,'');
 const move=petMotionClips(T,scene,animations,config?.clips);
 const lights=[];
 let surfaces=0;
 scene.traverse(node=>{
  if(node.isLight||node.isCamera)lights.push(node);
  if(!node.isMesh)return;
  ++surfaces;
  node.userData.live=node.castShadow=node.receiveShadow=true;
  if(!node.geometry.attributes.normal)node.geometry.computeVertexNormals();
  // Outdoor lighting has no HDR map. Untextured metallic defaults would render black.
  for(const material of [node.material].flat()){
   if(!material.metalnessMap&&material.metalness===1)material.metalness=.12;
  }
 });
 for(const light of lights)light.removeFromParent();
 const bounds=new T.Box3().setFromObject(scene,true);
 const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 if(!surfaces||bounds.isEmpty()||![size.x,size.y,size.z].every(Number.isFinite)||size.y<=0)
  throw Error('GLB 默认场景没有可用的立体模型');
 const limits={maine:[.52,.70,.70],silver:[1.89,1.08,1.89],collie:[.98,1.45,1.98]}[key];
 const scale=Math.min(limits[0]/size.x,limits[1]/size.y,limits[2]/size.z);
 const root=new T.Group(),pivot=new T.Group(),fit=new T.Group();
 root.name='GLB '+key;
 root.add(pivot);pivot.add(fit);fit.add(scene);
 fit.scale.setScalar(scale);
 fit.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
 const face=[0,size.y*scale*.72,size.z*scale*.28];
 let lastTime,reactAt=-Infinity,previousAge=Infinity,wasActive=false;
 function update(t,react,dog){
  const dt=Math.max(0,Math.min(.2,t-(lastTime??t)));
  lastTime=t;
  if(react)reactAt=t;
  const strength=dog?.strength??0;
  const clips=move(dt,strength>.03,dog?.run>.05,react);
  const age=Math.min(1,Math.max(0,(t-reactAt)/1.2));
  const respond=clips.reacting?0:Math.sin(Math.PI*age)**2;
  const gait=clips.moving?0:strength;
  pivot.rotation.y=respond*.13+gait*.029*Math.sin(dog?.phase??0);
  pivot.scale.y=1+.026*respond+(clips.idle?0:.006*Math.sin(t*2.35));
  pivot.position.y=gait*.028*Math.abs(Math.sin(dog?.phase??0));
  if(dog?.ground)pivot.position.y+=dog.ground(0,0)+.004;
 }
 if(key==='maine'){
  let pending=false;
  return {custom:true,root,face,pet(){pending=true},update(t){update(t,pending);pending=false}};
 }
 if(key==='silver')return {custom:true,mesh:root,face,update(t,age){
  update(t,age>=0&&age<2.5&&age<previousAge);
  previousAge=age;
 }};
 return {custom:true,mesh:root,face,update(state){
  const active=state.sit>.005||state.bark>.005;
  update(state.time,active&&!wasActive,state);
  wasActive=active;
 }};
}
