import * as T from './three-r165.module.js'
import {clamp,mix,ease} from './motion.mjs'
import {DeskBreak,teaService} from './cafe.mjs'
import {coastalMill} from './coastal.mjs'

// Camera, book pose, table and HTML all use one coordinate system. The book
// spine runs along the table's Z axis. No billboard or camera-facing page.
export function tablePose(f,camera,rig,t=0){
 const {pw:w,ph:h,bw,bh,single}=f;
 const slim=clamp((1.49-w/h)/.55),zoom=ease(t,.66,1);
 const tilt=mix(single?1.13:.818+.159*slim,Math.PI*.499,zoom);
 const scale0=single?bw/.98:Math.min(.492*h,.337*w);
 const depth=single?.5*bh/(scale0*Math.sin(1.13)):.711+.133*slim;
 const range=single?Math.max(6,depth*8):3.04;
 const scale=mix(scale0,Math.max(1.065*w,.545*h/depth),zoom);
 const cx=mix(w*.5,w*.5,zoom);
 const cy=mix(single?f.cy-16:h*.525,h*.5+Math.max(0,(2*scale*depth-h)*.38),zoom);
 const aim=mix(single?.487:0,.49,zoom);
 const yaw=single?-.018:-.070;
 rig.rotation.y=yaw;
 const basis=new T.Vector3(aim,.126,0).applyAxisAngle(new T.Vector3(0,1,0),yaw);
 camera.near=.04;camera.far=range+40;
 camera.position.copy(basis).add(new T.Vector3(Math.sin(yaw)*zoom*Math.cos(tilt),Math.sin(tilt),Math.cos(tilt)*Math.cos(zoom*yaw)).multiplyScalar(range));
 camera.up.set(0,1,0);camera.lookAt(basis);
 camera.rotateZ(yaw*zoom);
 camera.fov=Math.atan(h/(2*range*scale))*360/Math.PI;
 camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 return {depth,tilt,range,scale,cy}
}

// Project a printed rectangle into CSS pixels. Both the text and its hit
// area follow perspective, so navigation stays selectable at either edge.
export function paperMatrix(camera,model,f){
 const {pw:w,ph:h,bw,bh}=f;
 model.updateWorldMatrix(true,false);
 const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(model.matrixWorld);
 const project=(x,y,z,k)=>{
  const a=new T.Vector4(x,y,z,k).applyMatrix4(vp);
  return [(a.x+a.w)*w*.5,(a.w-a.y)*h*.5,0,a.w]
 };
 const o=project(0,.603,.114,1),x=project(.98/bw,0,0,0),y=project(0,-1.206/bh,0,0);
 return [...x,...y,0,0,o[3],0,...o].map(a=>a/o[3])
}

export function studioSet(furniture){
 const {group,mesh,box,disc,pipe,beam}=furniture;
 const room=new T.Scene(),camera=new T.PerspectiveCamera(),rig=group(room);
 const mill=coastalMill(furniture);
 const {woods,pine,brass,enamel,ivory,red,notebook,pen,pad,ring}=mill;
 const sun=new T.DirectionalLight(0xffedcd,2.95),fill=new T.HemisphereLight(0xe0f3ff,0xf6ddc9,1.87);
 const rim=new T.DirectionalLight(0xffefd7,.55);
 rim.position.set(1,5,4);sun.position.set(-2.8,4.6,-2.46);sun.castShadow=true;
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.0017;sun.shadow.mapSize.set(1280,1280);
 Object.assign(sun.shadow.camera,{left:-2.28,right:2.28,top:2.28,bottom:-2.28,near:.1,far:16});sun.shadow.camera.updateProjectionMatrix();
 room.add(sun,fill,rim);let last=null,kit=null,service=null,previous=-12;
 const cafe=new DeskBreak();
 function clean(){
  if(!kit)return;
  const expired=new Set();
  kit.traverse(o=>{
   if(o.isInstancedMesh)o.dispose();
   if(o.geometry&&!['BoxGeometry','CylinderGeometry'].includes(o.geometry.type))expired.add(o.geometry);
   if(o.material?.userData.pottery||o.userData.live&&o.material?.vertexColors){
    expired.add(o.material);if(o.material.map)expired.add(o.material.map)
   }
  });
  expired.forEach(asset=>asset.dispose());
  service?.dispose();room.remove(kit)
 }
 function arrange(f,d){
  clean();kit=group(room);
  const {pw:w,ph:h,single}=f,H=d.depth;
  const half=Math.max(3.85,w/d.scale*.75),gap=Math.max(.31,Math.min(.67,w/d.scale*.5-1.024));
  const k=clamp(gap/.646,.56,1),B=single?.48:0;
  const back=-(H+(single?.38:.32)),front=Math.max(H+.95,h/d.scale);
  // Individual timber boards, brass-headed fasteners, rear sill and window rail.
  const n=Math.ceil((front-back)/.305);
  for(let i=0;i<n;i++){
   const z=back+(i+.5)*.305;
   box(kit,woods[[1,0,3,1,0,2,0,1][i%8]],half*2,.09,.304,B,-.045,z);
   for(const sign of [-1,1])disc(kit,0x904c29,.011,.002,B+sign*1.68,.0002,z-.082,10);
  }
  box(kit,woods[5],half*2,.105,front-back,B,-.12,(back+front)/2);
  box(kit,woods[4],2*half,.09,.083,B,.022,back-.032);
  box(kit,0xede0bc,half*2,.29,.12,B,-.04,back-.116);
  box(kit,pine,half*2,.05,.12,B,.088,back-.116);
  for(const sign of [-1,1]){
   const x=B+sign*(single?.52:1.75);
   box(kit,0x225d5e,.095,3,.12,x,1.48,back-.115);
   box(kit,ivory,.027,3,.072,x-sign*.049,1.48,back-.099);
   box(kit,brass,.109,.066,.136,x,.191,back-.115);
  }
  const padWidth=2.19,mat=group(kit);mat.rotation.y=-.055;
  pad(mat,0x102e32,0,.001,0,padWidth,2*H+.188,.018,.062);
  pad(mat,0x245654,0,.019,0,padWidth-.012,2*H+.165,.003,.054);
  const stitch=0xc19d58;
  for(let side of [-1,1]){
   box(mat,stitch,.003,.0008,2*H+.046,side*1.061,.0223,0);
   box(mat,stitch,2.045,.0008,.003,0,.0223,side*(H+.047));
   for(let end of [-1,1])disc(mat,brass,.011,.003,side*1.059,.024,end*(H+.044),12)
  }
  // Weighted tools stand on the wood, never on a made-up background plane.
  const X=1.086+.265*k;
  service=teaService(kit,f,camera,H,k,X,back,furniture,mill,cafe);
  if(!single){
   notebook(kit,X+.021,0,-.239,k*.73,-.135,red);
   notebook(kit,X+.021,k*.057,-.246,k*.73,.093,0x275666);
   pen(kit,-1.176,.002,.274,.91,-.15,0xb6492c);
   // Dockmaster's brass compass with a red north needle.
   const compass=group(kit,-X-.035,0,.119);compass.scale.setScalar(k);
   disc(compass,brass,.166,.032,0,.017,0,32);disc(compass,ivory,.147,.008,0,.035,0,36);ring(compass,brass,.146,.011,0,.041,0);
   for(let i=0;i<24;i++){
    const a=group(compass);a.rotation.y=i*Math.PI/12;
    box(a,enamel,.005,.002,i%3?.012:.035,0,.04,-.114);
   }
   for(let sign of [-1,1]){
    const needle=mesh(compass,new T.ConeGeometry(.026,.108,4),sign>0?red:enamel,0,.05,.053*sign);
    needle.rotation.x=sign*Math.PI*.5;needle.scale.z=.24
   }
   disc(compass,brass,.017,.016,0,.057,0,12);compass.rotation.y=.48;
  }
  kit.name='Writing table';
  // Repeated fixed geometry shares a draw call.
  const batches=new Map();kit.updateMatrixWorld(true);
  kit.traverse(o=>{if(!o.isMesh||o.userData.cafe)return;const id=o.geometry.id+'/'+o.material.id;if(!batches.has(id))batches.set(id,[]);batches.get(id).push(o)});
  for(const members of batches.values()){
   if(members.length<2)continue;
   const first=members[0],batch=new T.InstancedMesh(first.geometry,first.material,members.length);
   members.forEach((v,i)=>{batch.setMatrixAt(i,v.matrixWorld);v.removeFromParent()});batch.castShadow=batch.receiveShadow=true;kit.add(batch)
  }
 }
 const skyBlue=new T.Color(0xe0f3ff),twilight=new T.Color(0xffbe94),moon=new T.Color(0x91baff);
 function draw(renderer,f,w,h,sky,t=0,volume=null){
  // Always project the idle click targets, even on a resize mid-turn.
  const changed=f!==last;
  let d=tablePose(f,camera,rig,changed?0:t);
  if(changed){
   arrange(f,d);last=f;previous=-12;
   if(t)d=tablePose(f,camera,rig,t)
  }
  const n=sky.night||0,a=sky.dusk||0,l=sky.lamps||0;
  fill.color.copy(skyBlue).lerp(twilight,a*.61).lerp(moon,n);
  fill.intensity=1.77-.22*a-.72*n;sun.intensity=2.67-.49*a-1.77*n;
  sun.color.set(0xffedcd).lerp(twilight,a).lerp(moon,n);
  sun.position.x=-3.2+1.35*(sky.wind||0);
  rim.intensity=.51-.21*l;
  const clock=sky.clock||0,q=cafe.step(clock,sky.reduced,l);
  if(service.update(q,clock,sky.reduced,t>0))renderer.shadowMap.needsUpdate=true;
  // Redraw even for sub-pixel light changes. The desk light owns its map.
  if(sun.position.x!==previous||t>0){renderer.shadowMap.needsUpdate=true;previous=sun.position.x}
  volume?.draw(f,w,h,{...sky,lamps:cafe.power,closeup:!!service.closeup},t,d,camera);
  renderer.clearDepth();renderer.render(room,camera)
 }
 return {draw,rig,camera,cafe,get foreground(){return service?.foreground},get bounds(){return service?.bounds},get width(){return last?.pw},dispose(){clean();woods.forEach(o=>{o.map?.dispose();o.dispose()});brass.dispose();sun.shadow.dispose()}}
}
