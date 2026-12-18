import * as T from './three-r165.module.js'
import {clamp,ease,mix} from './motion.mjs'

// The same physical object travels from its rest position to the eye.
// Keep the camera and model scale fixed. Plan a smooth arc in the image
// plane, then recover the 3D position at the requested optical depth.
export function makeReach(f){
 const {pw:w,ph:h}=f;
 const a=new T.Vector3(),p=new T.Vector3(),offset=new T.Vector3(),scale=new T.Vector3();
 const pivot=new T.Vector3(),view=new T.Vector3(),spin=new T.Quaternion(),axes=new T.Euler();
 const short=Math.min(w,h);
 const clip=new T.Matrix4(),point=new T.Vector3();
 function carry(o,camera,t,food,tip=0){
  const grip=food?ease(t,0,.135):ease(t,0,.125)*(1-ease(t,.866,1));
  const move=food?ease(t,.045,.36):ease(t,.055,.423)*(1-ease(t,.615,.945));
  const mouth=food?ease(t,.326,.495)*(1-ease(t,.529,.688)):ease(t,.34,.482)*(1-ease(t,.601,.738));
  const end=food?ease(t,.739,.933):0;
  const retreat=food?ease(t,.53,.677):0;
  const parent=o.parent;
  parent.updateWorldMatrix(true,false);parent.getWorldScale(scale);
  pivot.set(0,food?0:.258,0);
  offset.copy(pivot).multiply(o.scale).applyQuaternion(o.quaternion);
  a.copy(o.position).add(offset).applyMatrix4(parent.matrixWorld);
  const height=scale.y*(food?.17:.21);
  a.y+=height*grip;
  a.applyMatrix4(camera.matrixWorldInverse);
  const d0=-a.z;
  const matrix=camera.projectionMatrix.elements;
  const diameter=food?.18:.314;
  const pixels=food?short*(.446+.105*mouth-.043*retreat+.179*end):Math.min(w*.626,h*.723)*(1+.162*mouth);
  const d1=matrix[5]*h*.5*scale.x*diameter/pixels;
  const d=d0*Math.pow(Math.min(1,d1/d0),move);
  view.copy(a).applyMatrix4(camera.projectionMatrix);
  const arc=Math.sin(Math.PI*move);
  const x=w*.5+short*(food?.021-.062*retreat+.053*end:.012-.013*mouth);
  const y=food?mix(mix(.548*h,h+pixels*.05,mouth),h+pixels*.82,end)
              :mix(.538*h,h-pixels*(.135-.126*ease(tip,.5,1.05)),mouth);
  const sx=mix((1+view.x)*w*.5,x,move)+arc*.068*short;
  const sy=mix((1-view.y)*h*.5,y,move)-arc*.069*short;
  p.set((2*sx/w-1+matrix[8])*d/matrix[0],(1-2*sy/h+matrix[9])*d/matrix[5],-d);
  p.applyMatrix4(camera.matrixWorld);
  if(food){
   const tilt=Math.atan2(camera.position.y-.126,camera.position.z);
   // Present the top face, turning the bitten edge a little towards the eye.
   spin.setFromEuler(axes.set(Math.PI/2-tilt-.18+.115*mouth,.10-.34*retreat,-.16+.29*retreat,'ZXY'));
   o.quaternion.slerp(spin,ease(t,.04,.32))
  }else o.quaternion.premultiply(spin.setFromAxisAngle(view.set(Math.cos(.23),0,-Math.sin(.23)),tip));
  offset.copy(pivot).multiply(o.scale).applyQuaternion(o.quaternion);
  o.position.copy(parent.worldToLocal(p)).sub(offset);
  return {x:sx,y:sy,diameter:pixels,focus:move}
 }
 // Cut a hole in the interactive HTML ink, in screen coordinates. The
 // perspective on narrow screens is different from the two-page spread.
 function mask(o,camera,boundary,progress){
  o.updateWorldMatrix(true,false);
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld);
  const pts=[];
  function project(x,y,z){
   point.set(x,y,z).applyMatrix4(clip);
   pts.push([(1+point.x)*w*.5,(1-point.y)*h*.5])
  }
  if(boundary){
   for(const [x,z] of boundary)project(x,.014,z)
  }else{
   for(const [y,r] of [[.024,.103],[.085,.142],[.149,.154],[.263,.161]])
    for(let i=0;i<32;i++)project(r*Math.cos(i*Math.PI/16),y,r*Math.sin(i*Math.PI/16));
   for(const [x,y] of [[.203,.239],[.24,.222],[.256,.183],[.247,.124],[.201,.092],[.142,.077]])
    for(const z of [-.018,.018])project(x,y,z);
   // The handle and cup overlap in projection. Use the outer silhouette.
   const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   const chain=list=>{
    const row=[];
    for(const v of list){
     while(row.length>1&&cross(row.at(-2),row.at(-1),v)<=0)row.pop();
     row.push(v)
    }
    return row.slice(0,-1)
   };
   pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
   const hull=chain(pts).concat(chain(pts.reverse()));pts.splice(0,pts.length,...hull)
  }
  const outline=pts.map(([x,y])=>x.toFixed(1)+' '+y.toFixed(1)).join('L');
  return {path:'path(evenodd, "M0 0H'+w+'V'+h+'H0Z M'+outline+'Z")',focus:progress}
 }
 return {carry,mask}
}

// A level free surface inside a rotating ceramic cup. Each radial sample
// stops at the inner wall of the original turned profile. The low edge of
// the rim meets the liquid before the first drop leaves the cup.
export function cupSurface(latte,tea,black,amber,surface,lemon){
 const samples=[latte,amber,surface].map(mesh=>({
  mesh,base:mesh.geometry.attributes.position.array.slice(),active:false
 }));
 const profile=[[.059,0],[.0592,.034],[.0596,.051],[.0606,.066],[.062,.081],[.063,.1],[.08,.119],[.107,.13],[.17,.141],[.254,.144],[.265,.145]];
 function wall(y){
  if(y<.059)return 0;
  for(let i=1;i<profile.length;i++){
   const [b,r]=profile[i],[a,q]=profile[i-1];
   if(y<=b)return mix(q,r,(y-a)/(b-a))
  }
  return .144
 }
 const item=new T.Vector3(),plane=new T.Quaternion();
 const up=new T.Vector3(0,1,0),side=new T.Vector3();
 const garnishes=black.children.filter(o=>o!==surface);
 const roots=garnishes.map(o=>o.position.clone());
 function bend(liquid,theta,level,height,t){
  const {mesh,base}=liquid,attr=mesh.geometry.attributes.position;
  if(theta===0&&!liquid.active)return;
  if(theta===0){
   attr.array.set(base);liquid.active=false;
   if(mesh===surface)garnishes.forEach((g,i)=>{g.position.copy(roots[i]);if(g.geometry.type==='TorusGeometry'){g.rotation.x=-Math.PI/2;g.visible=i===0}else{g.quaternion.identity();g.visible=true}});
  }else{
   liquid.active=true;
   // Cup handle faces slightly towards the reader at rest.
   const sy=Math.tan(theta),sx=Math.sin(.23)*sy,sz=Math.cos(.23)*sy;
   const h=height-.069*Math.pow(1-clamp(level/.48),1.5);
   // The final puddle retreats to the drinking edge, not the centre.
   const run=.14*Math.pow(1-clamp(level/.445),2);
   const cx=Math.sin(.23)*run,cz=Math.cos(.23)*run;
   const slosh=.0009*Math.sin(t*56)*Math.sin(t*Math.PI);
   for(let i=0;i<attr.count;i++){
    const u=base[3*i],v=-base[3*i+1],len=Math.hypot(u,v);
    const dx=len?u/len:0,dz=len?v/len:0;
    let lo=0,hi=.29;
    for(let j=0;j<10;j++){
     const mid=(lo+hi)*.5,x=cx+dx*mid,z=cz+dz*mid;
     const r=wall(h+x*sx+z*sz);
     if(r*r>x*x+z*z)lo=mid;else hi=mid
    }
    const radius=lo*len/.144*ease(level,0,.038);
    const x=cx+dx*radius,z=cz+dz*radius;
    attr.setXYZ(i,x,-z,h-height+x*sx+z*sz+slosh*(1-len/.144))
   }
   plane.setFromUnitVectors(up,side.set(-sx,1,-sz).normalize());
   if(mesh===amber){
    const l=lemon.position;
    l.x=.047-.028*theta;l.z=-.04+.103*theta;
    l.y=.005+h-height+l.x*sx+l.z*sz;
    lemon.quaternion.copy(plane);
    lemon.scale.setScalar(clamp(level/.32,.04,1))
   }
   if(mesh===surface)garnishes.forEach((g,i)=>{
    if(g.geometry.type==='TorusGeometry'){g.visible=false;return}
    const origin=roots[i],k=.92*clamp(level/.47,.003,1);
    item.set(origin.x*k+cx,0,origin.z*k+cz);
    item.y=h-height+item.x*sx+item.z*sz+.001;
    g.position.copy(item);g.quaternion.copy(plane);g.visible=level>.115
   });
  }
  attr.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()
 }
 return (theta,level,h,t)=>{
  lemon.scale.setScalar(1);
  samples.forEach((record,i)=>{
   const face=[latte,tea,black][i];
   const tilt=face.visible?theta:0;
   if(tilt)face.scale.setScalar(1);
   bend(record,tilt,level,h,t)
  })
 }
}

// Cut the lower edge into a row of scallops. The cut profile and exposed
// pale interior are real geometry. The top and bottom have rolled edges.
export function makeSnacks(plate,tools,reach,f){
 const {group,mesh}=tools;
 const biscuits=[],crumbs=[],tau=Math.PI*2;
 let seed=9107;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const toasted=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
 toasted.userData.pottery=true;
 const crumbGeo=new T.DodecahedronGeometry(1,0);
 const edge=(x)=>.025+1.35*x*x+.014*Math.pow(x/.1,4)+.0037*Math.cos(x*238+.42);
 function baked(i,bitten){
  const perimeter=[],xyz=[],colors=[],color=new T.Color();
  for(let n=0;n<128;n++){
   const a=tau*n/128;
   const r=.1+.0018*Math.sin(7*a+i)+.0012*Math.cos(23*a+2*i)+.00085*Math.sin(31*a);
   const sin=Math.sin(a),cos=Math.cos(a);
   perimeter.push([r*cos,r*sin])
  }
  if(bitten){
   const ring=perimeter.filter(([x,z])=>z<edge(x));
   const start=ring.findIndex(([x])=>x<0);
   const holes=[];
   for(let j=1;j<96;j++){
    const x=mix(ring[start-1][0],ring[start][0],j/96);
    holes.push([x,edge(x)])
   }
   perimeter.splice(0,perimeter.length,...ring.slice(0,start),...holes,...ring.slice(start))
  }
  const shape=new T.Shape();
  perimeter.forEach(([x,z],j)=>j?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  const solid=new T.ExtrudeGeometry(shape,{depth:.034,bevelEnabled:true,bevelSize:.0023,bevelThickness:.0042,bevelSegments:2});
  solid.rotateX(-Math.PI/2);solid.translate(0,-.016,0);
  const pos=solid.attributes.position;
  function vertex(x,y,z,c,k=1){
   xyz.push(x,y,z);color.setHex(c).multiplyScalar(k);colors.push(color.r,color.g,color.b)
  }
  for(let j=0;j<pos.count;j++){
   const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
   const rim=Math.hypot(x,z)>.094,inside=bitten&&z>.013&&Math.abs(z-edge(x))<.006;
   const shade=.96+Math.sin(x*600-z*360)*.054+Math.sin(z*493)*.023;
   vertex(x,y,z,inside&&y<.0215?0xffce81:y<.018?0xb75c25:rim?0xdc8439:i===1?0xe39a4e:0xf2b962,shade)
  }
  solid.dispose();
  const bit=crumbGeo.attributes.position;
  function morsel(x,y,z,r,c,sy){
   if(bitten&&z>edge(x)-r*1.16)return;
   for(let j=0;j<bit.count;j++){
    const a=bit.getX(j),b=bit.getY(j),d=bit.getZ(j);
    vertex(x+a*r,y+b*r*sy,z+d*r*.94,c,.92+.09*b+.05*a)
   }
  }
  for(let j=0;j<13;j++){
   const a=j*2.39+i*.65,r=.082*Math.sqrt(j/12);
   morsel(r*Math.cos(a),.0226,r*Math.sin(a),.008+.004*Math.sin(11*j),j%4?0x492011:0x864027,.67)
  }
  for(let j=0;j<150;j++){
   const a=j*2.39,r=.096*Math.sqrt(j/150),u=Math.sin(j*157.2+i);
   morsel(r*Math.cos(a),.022,r*Math.sin(a),.0013+.00074*u,j%3?0xcf7832:0xffdf96,.64)
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  geometry.userData.edge=perimeter;
  return geometry
 }
 for(const [x,z,r] of [[-.093,-.055,.46],[.093,-.055,-.19],[.002,.108,.98]]){
  const i=biscuits.length,o=group(plate,x,.063,z);
  o.name='Cookie '+(i+1);
  const whole=mesh(o,baked(i,false),toasted,0,0,0);
  const bitten=mesh(o,baked(i,true),toasted,0,0,0);
  bitten.name='Bitten '+(i+1);bitten.visible=false;
  biscuits.push({o,x,z,r,whole,bitten})
 }
 for(let i=0;i<18;i++){
  const o=mesh(plate,crumbGeo,i%4?0xf9b858:0x663016,0,0,0);
  o.castShadow=false;o.name='Crumb '+i;
  crumbs.push({o,dx:(rand()-.5)*.51,dy:.19+rand()*.19,r:.002+rand()*.0026,lag:rand()*.04})
 }
 return function take(state,t,camera){
  const key=state.action?.key;
  let front=null,pose;
  biscuits.forEach(({o,x,z,r,whole,bitten},i)=>{
   const eating=key==='snack'&&state.cookies===i;
   o.visible=eating||i<state.cookies;
   o.position.set(x,.063,z);o.rotation.set(0,r,0);
   o.scale.setScalar(.9);
   bitten.visible=eating&&t>=.5;whole.visible=!bitten.visible;
   if(!eating)return;
   pose=reach.carry(o,camera,t,true);
   const rim=(bitten.visible?bitten:whole).geometry.userData.edge;
   front=reach.mask(o,camera,rim,pose.focus*(1-ease(t,.92,1)))
  });
  const w=f.pw,h=f.ph,unit=Math.min(w,h);
  const v=new T.Vector3(),m=camera.projectionMatrix.elements;
  crumbs.forEach(({o,dx,dy,r,lag},i)=>{
   const q=(t-(i<12?.491:.842)-lag)/.212;
   o.visible=!!pose&&q>0&&q<1;
   if(!o.visible)return;
   const sx=w*.5+unit*(dx*(.38+q)-.03),sy=h+unit*(.018-dy*q*2+.71*q*q);
   const depth=plate.scale.x*.19*m[5]*h/(unit*1.04);
   v.set((2*sx/w-1+m[8])*depth/m[0],(1-2*sy/h+m[9])*depth/m[5],-depth).applyMatrix4(camera.matrixWorld);
   o.position.copy(plate.worldToLocal(v));o.rotation.set(i+q*7,q*4,i*.54);o.scale.setScalar(r)
  });
  return front
 }
}

