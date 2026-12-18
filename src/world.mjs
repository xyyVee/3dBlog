import {identity} from './i18n.mjs';
import {petSettings} from './pets.mjs'
import {makeDockhands} from './dockhands.mjs'
import {skyAt,period,skyAndSea,halo} from './sunlight.mjs';
import {ROT,localView,shorePoint,archipelago} from './coast.mjs';
import {interiors} from './rooms.mjs';
import {entries} from './catalog.mjs';
import * as T from './three-r165.module.js';
import {rig,clamp,MAG,deliveryX,dispatch,director,tierX,tierZ,layers,ease} from './motion.mjs';
const {sin,cos,PI}=Math, TAU=2*PI;
const bone=0xfff3d9, chin=0x194743, steel=0x465b56, shadow=0x183635, orange=0xf56232, brass=0xffb543;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function build(compact=false,pictures={},titles,desk=false,maine=null,meadowDog=null,silver=null){
 const site=typeof SITE!=='undefined'?SITE:identity;
 const signText=(site.signText||site.siteName).trim().replace(/\s+/g,' ');
 const {shortName,armMark}=site;
 const rootScene=new T.Scene(),outside=new T.Group(),scene=new T.Group();
 rootScene.add(outside);outside.add(scene);rootScene.fog=new T.FogExp2(0xb7e1fa,0);
 scene.scale.x=-1;scene.rotation.y=ROT;
 // Keep the original harbor layout independent from landscape generation.
 let seed=863817083;
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const materials=new Map(),geos=new Map(), batching=new Map();
 function mat(c){
   if(c?.isMaterial)return c;
   if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.72,metalness:c===steel?.38:.06}));
   return materials.get(c);
 }
 function geo(k,f){ if(!geos.has(k))geos.set(k,f());return geos.get(k); }
 function add(parent,q,x,y,z){parent.add(q);q.position.set(x,y,z);return q}
 const group=(p,x=0,y=0,z=0)=>add(p,new T.Group(),x,y,z);
 function mesh(p,g,c,x,y,z){
   const q=add(p,new T.Mesh(g,mat(c)),x,y,z);q.castShadow=true;q.receiveShadow=true;return q;
 }
 const cube=geo('box',()=>new T.BoxGeometry());
 function box(p,c,w,h,d,x,y,z){let q=mesh(p,cube,c,x,y,z);q.scale.set(w,h,d);return q}
 function disc(p,c,r,h,x,y,z,n=32,tip=1){
   let q=mesh(p,geo('c'+n+','+tip,()=>new T.CylinderGeometry(tip,1,1,n)),c,x,y,z);q.scale.set(r,h,r);return q;
 }
 function pipe(p,c,r,pts){
   const path=new T.CatmullRomCurve3(pts.map(k=>V(...k)));
   return mesh(p,new T.TubeGeometry(path,24,r,8,false),c,0,0,0);
 }
 function beam(p,c,r,a,b) {
   const q=disc(p,c,r,1,0,0,0,12); align(q,V(...a),V(...b));return q;
 }
 function align(q,a,b){
   const d=b.clone().sub(a);q.scale.y=d.length();q.position.copy(a).lerp(b,.5);
   q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
 }
 function label(p,txt,c,w,h,x,y,z,bg=null,angle=0){
   if(typeof document==='undefined')return;
   const el=document.createElement('canvas');el.width=768;el.height=Math.round(768*h/w);
   const ct=el.getContext('2d'); if(bg){ct.fillStyle=bg;ct.fillRect(0,0,el.width,el.height)}
   ct.fillStyle=c;ct.textAlign='center';ct.textBaseline='middle';
   ct.font='bold '+Math.floor(el.height*.74)+'px Helvetica Neue, Arial, sans-serif';
   ct.fillText(txt,384,el.height*.54,743);
   const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
   const q=mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),x,y,z);
   q.rotation.z=angle;q.scale.x=-1;q.castShadow=false;return q;
 }
 // Bake all fixed repetitive parts together, leaving articulated pivots independent.
 const amber=new T.Color(),mx=new T.Matrix4(),orient=new T.Quaternion(),scaling=V(),pos=V();
 function inst(g,c,x,y,z,w,h,d,ry=0,cast=true){
   const key=g.id+':'+cast;
   if(!batching.has(key))batching.set(key,{g,cast,list:[],colors:[]});
   const batch=batching.get(key);
   orient.setFromAxisAngle(V(0,1,0),ry);
   mx.compose(pos.set(x,y,z),orient,scaling.set(w,h,d));batch.list.push(...mx.elements);
   amber.set(c);batch.colors.push(amber.r,amber.g,amber.b);
 }
 function block(c,x,y,z,w,h,d,ry=0,cast=true){inst(cube,c,x,y,z,w,h,d,ry,cast)}
 function flush(){
   for(const {g,cast,list,colors} of batching.values()){
     const q=new T.InstancedMesh(g,mat(0xffffff),list.length/16);
     q.instanceMatrix.array.set(list);q.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3);
     q.castShadow=cast;q.receiveShadow=true;q.computeBoundingSphere();scene.add(q);
   }
   batching.clear();
 }
 function ring(parent,c,r,t,y,h,arc=TAU,start=0){
   const shape=new T.Shape();shape.absarc(0,0,r,0,arc,false);
   shape.absarc(0,0,r-t,arc,0,true);shape.closePath();
   const q=mesh(parent,new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:Math.ceil(54*arc/TAU)}),c,0,y,0);
   q.rotation.order='YXZ';q.rotation.set(-PI/2,start,0);return q;
 }
 const water=skyAndSea(outside),{dome}=water,splashCenter=V();
 const yardGlow=new T.MeshBasicMaterial({color:0xffe6a7});
 const service=new T.MeshBasicMaterial({color:0xff5d25});
 const workLights=[],signals=[],haulers=[];
 const lamp=(p,x,y,z,size,c=0xffbb60)=>workLights.push(halo(p,x,y,z,size,c));
 const warning=(p,x,y,z,size)=>signals.push(halo(p,x,y,z,size,0xff481c));
 const light=new T.DirectionalLight(0xffedcd,2.95);
 light.position.set(-84,155,96);light.castShadow=true;light.shadow.bias=-.00019;light.shadow.normalBias=.043;
 light.shadow.mapSize.setScalar(compact?1024:2048);
 Object.assign(light.shadow.camera,{left:-120,right:120,top:114,bottom:-110,near:1,far:425});light.shadow.camera.updateProjectionMatrix();rootScene.add(light);
 const hemi=new T.HemisphereLight(0xe0f3ff,0xf6ddc9,1.87);rootScene.add(hemi);
 const edge=new T.DirectionalLight(0xe4f6ff,1.03);edge.position.set(6,7,-9);rootScene.add(edge);
 // One shared UV atlas lets even the skyline boxes have ribs, catches and shipping marks.
 const unitCargo=new T.BoxGeometry(1,1,1), sideIndex=unitCargo.attributes.uv;
 for(let j=0;j<sideIndex.count;j++){
   const face=Math.floor(j/4);
   sideIndex.setXY(j,(face===0||face===1?.753:face===2||face===3?.503:.003)+(face===4?1-sideIndex.getX(j):sideIndex.getX(j))*(face>=4?.494:.244),.007+.986*sideIndex.getY(j));
 }
 const freight=new T.MeshStandardMaterial({roughness:.86,metalness:.025,fog:false});
 if(typeof document!=='undefined'){
  let wearSeed=5;
  const age=()=>((wearSeed=(Math.imul(wearSeed,1664525)+1013904223)>>>0)/4294967296);
  const img=document.createElement('canvas');img.width=1024;img.height=256;
  const g=img.getContext('2d');const rect=(c,...a)=>{g.fillStyle=c;g.fillRect(...a)};
  rect('#eeefec',0,0,1024,256);
  for(const [x,w] of [[0,512],[512,256],[768,256]]){
   for(let j=14;j<w-12;j+=23){
    rect('#c2c8c6',x+j,13,10,229);rect('#fcfcfa',x+j+10,13,3,229);
   }
   for(const y of [6,239]){
    rect('#a7aeab',x,y,w,11);rect('#fafbf6',x,y, w,3);
    for(const k of [6,w-19])rect('#5a6764',x+k,y,13,12);
   }
   for(const xx of [6,w-15])rect('#9b9f9d',x+xx,17,9,221);
  }
  rect('#526260',890,18,8,219);
  for(const x of [793,873,909,991]){
   rect('#596b69',x,18,7,221);rect('#d5dad5',x,18,3,221);
   for(const y of [39,160,197])rect('#8d9996',x-4,y,14,9);
  }
  rect('#ffffff',38,42,124,39);g.font='800 29px Arial';g.fillStyle='#445350';g.fillText('Y Y G',49,72);
  for(let i=0;i<4;i++)rect('#535f5b',393,46+8*i,82-11*i,5);
  rect('#fffffa',425,182,32,28);rect('#6f7674',427,198,26,6);
  // Thin edge weathering, lock plates, warning diamonds and a legible rib scale.
  for(let n=0;n<880;n++){
   const h=age()*6+.33,xx=age()*1024,yy=age()<.52?16+age()*24:211+age()*28;
   rect('rgba(84,46,19,.13)',xx,yy,.6+age()*1.7,h);
  }
  rect('#8c9595',16,19,3,226);rect('#fcfffe',19,19,2,226);
  rect('#ffffe9',456,185,24,24);rect('#626866',459,188,18,18);
  const texture=new T.CanvasTexture(img);texture.anisotropy=4;texture.colorSpace=T.SRGBColorSpace;freight.map=texture;
 }
 const crates=[],rows=[],stats={tallest:0,count:0};
 // Each container is painted once, with an independent, reproducible seed.
 let paintSeed=87231;
 const tintRoll=()=>((paintSeed=(Math.imul(paintSeed,1664525)+1013904223)>>>0)/4294967296);
 const paints=[
  [0x00765d,0x009b70,0x18b477,0x57ad47,0x12b9ae,0x087e56,0x008a82],
  [0x174c98,0x1471e4,0x058ed5,0x35afe5,0x103973,0x1465be,0x0065bb],
  [0xe52e1b,0xf64b16,0xba2020,0xff8210,0xde361c,0xfa6219,0xf7a112]
 ];
 const mixed=[0xffedc9,0x138ad7,0x00a080,0xffba12,0x125774,0xc3231c,0xfff9e9,0x1354ae,0xff6712,0x008457,0xf23817,0x103d79];
 for(let i=0;i<40;i++)for(let j=0;j<20;j++){
  const x=tierX(i),z=tierZ(j),n=layers(i,j);
  rows.push({x,z,n,ry:0,y:0,i,j});
  stats.tallest=Math.max(n,stats.tallest);
  const section=Math.floor(tintRoll()*3);
  for(let k=0;k<n;k++){
   const accent=paints[section],tint=tintRoll();
   let c=tint<.4?accent[Math.floor(tintRoll()*accent.length)]:mixed[Math.floor(tintRoll()*mixed.length)];
   if(k===n-1&&tintRoll()<.66)c=accent[(i+2*j)%7];
   if(k%7===2&&tintRoll()<.22)c=0xf5e2c6;

   crates.push({x,y:k*rig.level+1.02,z,c,i,j,k,index:crates.length});
  }
 }
 // A single atlas, with an immutable three-pair ID for every instance.
 // Every door carries its own hardware and markings at all zoom levels.
 if(typeof document!=='undefined'){
  const ids=new Float32Array(crates.length*3);
  for(const b of crates)ids.set([b.j+1,40-b.i,b.k+1],b.index*3);
  unitCargo.setAttribute('bayID',new T.InstancedBufferAttribute(ids,3));
  const panel=document.createElement('canvas');panel.width=1536;panel.height=768;
  const g=panel.getContext('2d');
  function shape(c,...r){g.fillStyle=c;g.fillRect(...r)}
  function paintText(t,x,y,size,c='#fff6d8',font='Menlo,monospace',limit=1536){
   g.font='bold '+size+'px '+font;g.fillStyle=c;g.fillText(t,x,y,limit)
  }
  for(const x of [30,743,1497])shape('#10222270',x,9,10,597);
  shape('#22271eaa',763,15,11,590);
  for(const x of [124,705,830,1411]){
   shape('#1b282891',x-11,28,30,557);shape('#899e9b',x-7,30,15,553);shape('#eee8da',x-7,30,5,553);
   for(const y of [55,188,408,542]){
    shape('#28393a',x-17,y,34,25);shape('#a6b0a7',x-13,y+1,26,17);shape('#eae4d7',x-12,y+1,25,5)
   }
   shape('#232b2f99',x-2,467,x<768?(x<500?118:-118):(x<1000?118:-118),19);
   shape('#d3d5ca',x,463,x<768?(x<500?114:-114):(x<1000?114:-114),12);
   shape('#f6ab3f',x-11,457,22,22)
  }
  for(const x of [44,1438])for(let i=0;i<4;i++){
   shape('#9baaa6',x,90+i*138,54,24);shape('#e2e0cc',x,90+i*138,54,6);
  }
  shape('#173a39',171,93,460,182);
  const words=signText.split(' ');
  const initials=(words.length>=2?words.slice(0,2).map(word=>[...word][0]):[...shortName].slice(0,2)).join('').toUpperCase();
  paintText(initials,194,223,129,'#fff6db','Georgia',200);
  paintText(shortName.toUpperCase(),413,172,40,undefined,undefined,204);
  paintText(armMark.toUpperCase(),414,224,40,'#ffb75a',undefined,204);
  shape('#163a38',880,85,445,126);paintText(initials+'GU',904,144,51);paintText('22G1     /     PORT',907,187,27);
  shape('#fcdda3',885,359,210,119);paintText([...initials].join(' ')+'  /  CARGO',899,391,21,'#1d3636');
  for(let i=0;i<35;i++)shape('#1d3636',900+i*5,406,(i*7)%4+1,51);
  shape('#f8b634',1164,353,128,127);
  paintText('2.6 m',1179,420,32,'#172a28');paintText('8’ 6”',1179,456,31,'#172a28');
  for(let n=0;n<6;n++)shape('#172a28',1166+n*22,353,11,17);
  shape('#ffce61',181,353,91,99);paintText('!',213,431,75,'#1f3935');
  paintText('LIGHTHOUSE BAY',304,386,27);paintText('PORT  /  20 FT',304,431,26);
  for(let i=0;i<10;i++)paintText(String(i),128*i+48,714,51);
  const tex=new T.CanvasTexture(panel);tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=4;
  freight.userData.doorMap=tex;
  freight.onBeforeCompile=shader=>{
   shader.uniforms.doorMap={value:tex};
   shader.vertexShader='attribute vec3 bayID; varying vec3 vBay; varying vec3 vDoor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vBay=bayID;vDoor=vec3(.5-position.x,.5-position.y,normal.z);');
   shader.fragmentShader='uniform sampler2D doorMap; varying vec3 vBay; varying vec3 vDoor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Hardware smaller than a screen pixel should not grey out the entire painted door.
    float doorHeight=1./max(0.00001,length(vec2(dFdx(vDoor.y),dFdy(vDoor.y))));
    float markings=mix(.22,1.,smoothstep(6.,52.,doorHeight));
    if (vDoor.z>.9) {
     vec2 pix=vDoor.xy*vec2(1536.,614.);
     vec4 ink=texture2D(doorMap,pix/vec2(1536.,768.));
     diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a*markings);
     vec2 num=pix-vec2(1058.,96.);
     float d=floor(num.x/32.);
     float pair=d<2.?vBay.x:d<4.?vBay.y:vBay.z;
     float digit=mod(d,2.)<.5?floor(pair/10.):mod(pair,10.);
     vec2 pen=vec2(48.+digit*128.+mod(num.x,32.),666.+num.y);
     vec4 glyph=textureGrad(doorMap,pen/vec2(1536.,768.),dFdx(pix)/vec2(1536.,768.),dFdy(pix)/vec2(1536.,768.));
     if(d>=0.&&d<6.&&num.y>0.&&num.y<53.) diffuseColor.rgb=mix(diffuseColor.rgb,glyph.rgb,glyph.a*markings);
    }`);
  };
 }
 const batch=new T.InstancedMesh(unitCargo,freight,crates.length);
 for(const [i,b] of crates.entries()){
  mx.compose(pos.set(b.x,b.y,b.z),orient.identity(),scaling.set(4.835,2.026,2.148));batch.setMatrixAt(i,mx);
  amber.set(b.c).multiplyScalar(.87+.16*clamp(b.y/22)+.07*tintRoll());batch.setColorAt(i,amber);
 }
 batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);stats.count=crates.length;
 // The entire yard sits on one long paved quay.
 block(0x586765,3,-2.61,-10,232,5.08,92);
 block(0xd4c4a8,3,-.138,-10,232,.276,92,0,false);
 block(0xb7afa2,3,.013,25,231,.021,12,0,false);
 for(let i=-16;i<15;i++){
  const x=i*8;
  if(x<-112||x>118)continue;
  block(0xa6a090,x,.01,-10,.043,.012,90,0,false);
  for(const stripe of [21.48,24.16,27.50])block(bone,x,.031,stripe,4,.015,.12,0,false);
  if(Math.abs(x+8)>15){
   block(0xfff1c7,x,.018,12,7.84,.018,.12,0,false);
   block(0xfde5a4,x,.031,31,7.84,.015,.16,0,false);
  }
  for(let j=0;j<4;j++)block((i+j)%2?brass:steel,x+2*j-3,-.13,35.87,2,.41,.38,0,false);
 }
 for(let z=8;z<36;z+=7)block(0xac9f87,3,.016,z,231,.016,.047,0,false);
 for(let x=-109;x<119;x+=10){
  for(const z of [-55,33.75]){
   block(steel,x,.31,z,.55,.72,.55);
   block(orange,x,.75,z,1.08,.24,.89);
  }
 }
 for(const x of [-110,-96,-61,32,93,110]){
  block(steel,x,5.85,10,.16,11.67,.16);
  block(chin,x,11.71,10,2.43,.17,.34);
  box(scene,yardGlow,2.26,.29,.42,x,11.54,10);lamp(scene,x,11.24,10.15,13);
  lamp(scene,x,.44,10,20,0xff9f40);
 }
 for(let x=-108;x<=111;x+=9){
  box(scene,yardGlow,.85,.25,.35,x,.13,35.88);
  lamp(scene,x,.31,35.97,5.3);
 }
 // All headlands use the same irregular mesh, patches of dry grass, and
 // groups of coastal scrub. Detail and atmospheric light depend on distance.
 const hillside=group(outside,83,0,-353);
 hillside.rotation.y=-.07;
 const noise=(i,j)=>{const a=sin(i*137.74+j*9.333)*7637.82;return a-Math.floor(a)-.5};
 const crest=x=>33+7*cos(.029*x)+3.6*sin(.062*x)+4*sin(.011*x)+7*Math.exp(-(((x+285)/102)**2))-Math.max(0,x-935,-x-962)*.65;
 const browZ=x=>x>0?-x*.207+3*sin(x*.03):-.000065*x*x+6*sin(x*.026);
 const board=group(hillside);
 board.name='Sign hill';board.rotation.y=-.265;
 const grade=x=>70+.125*x+1.35*sin(.046*x+.35);
 function elevation(x,z){
  const ridge=-35-10*sin(x*.016)-5*cos(x*.066);
  const ledge=grade(x)-.64*z-Math.max(0,ridge-z)*1.6;
  const cut=Math.max(0,-x-90)*.55+Math.max(0,x-93)*.94;
  const fade=Math.min(1,Math.abs(z)*.055);
  const swale=sin(.071*x+.047*z)*3.3+2.3*sin(.031*x-.069*z)+1.2*sin(x*.19+z*.088);
  return ledge-cut+fade*(swale-9*ease(-x,35,102)*ease(-z,0,33))
 }
 const slopes=[],brush=[0x394f37,0x405734,0x586637,0x767a42,0x9b8b47,0xae9b53,0x353f37];
 const straw=new T.Color(0xb59a60),shore=new T.Color(0x425d54);
 function landscape(parent,tier,gradeAt,bend,x0,z0,nx,nz,dx,dz,clusters){
  const hillV=[],hillC=[],faces=[],slopeTint=new T.Color();
  const seed=tier*474;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const x=x0+i*dx+noise(i+seed,j)*dx*.66,z=z0+j*dz+noise(i+9,j+seed)*dz*.66;
   const y=gradeAt(x,z)+noise(i+5,j+7)*1.45;
   hillV.push(x,y,bend(x)+z);
   const light=sin(x*.09+z*.072)+.66*cos(z*.14-x*.048)+.38*noise(i,j);
   const mask=clamp(.17+light*.31+noise(i+2,j)*.3);
   slopeTint.set(0x69734c).lerp(straw,mask);
   slopeTint.lerp(shore,.83*(1-ease(y,4,tier===0?65:32)));
   const contact=!tier&&Math.abs(x)<93?.34*Math.exp(-((z+2)**2)/20):0;
   slopeTint.multiplyScalar(.87+.16*noise(i+11,j)-contact);
   hillC.push(...slopeTint.toArray());
   if(i+1<nx&&j+1<nz){
    const a=j*nx+i,b=a+nx;
    if(noise(j,i)<0)faces.push(a,b,a+1,b,b+1,a+1);
    else faces.push(a,b,b+1,a,b+1,a+1)
   }
  }
  const bank=new T.BufferGeometry();
  bank.setIndex(faces);bank.setAttribute('position',new T.Float32BufferAttribute(hillV,3));
  bank.setAttribute('color',new T.Float32BufferAttribute(hillC,3));bank.computeVertexNormals();
  const earth=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true,side:T.DoubleSide});
  const ground=mesh(parent,bank,earth,0,0,0);
  ground.userData.live=true;ground.name='Coastal hillside '+tier;
  const leaves=new T.MeshStandardMaterial({roughness:1,flatShading:true});
  slopes.push({earth,leaves,tier});
  const scrub=new T.InstancedMesh(geo('scrub',()=>new T.IcosahedronGeometry(1,0)),leaves,clusters*6);
  const shrub=new T.Object3D();let plants=0;
  for(let i=0;i<clusters;i++){
   const u=tier?(noise(i,12+seed)+.5)*(nx-1)*dx+x0:noise(i,12)*382+1;
   const v=tier?(noise(42+seed,i)+.5)*(nz-1)*dz+z0:noise(42,i)*182+17;
   const kind=(noise(i,5)+.5)*brush.length|0;
   for(let j=0;j<6;j++){
    const x=u+noise(i+8,j)*20,z=v+noise(i+2,j+4)*14;
    const y=gradeAt(x,z),r=(1.74+1.77*noise(j,i))*(kind===6?1.7:1)*(1+tier*.145);
    if(y<3||(!tier&&Math.abs(x)<97&&z>-8&&z<7))continue;
    shrub.position.set(x,y+.13,bend(x)+z);
    shrub.scale.set(1.71*r,r*(.84+.5*noise(i,j+1)),r*1.1);
    shrub.rotation.set(.26,noise(i,j)*PI,.51*noise(j,i));shrub.updateMatrix();
    scrub.setMatrixAt(plants,shrub.matrix);
    slopeTint.set(brush[kind]).multiplyScalar(.96+.32*noise(i,j+2));
    scrub.setColorAt(plants++,slopeTint)
   }
  }
  scrub.count=plants;scrub.name='Coastal scrub '+tier;parent.add(scrub)
 }
 landscape(board,0,elevation,()=>0,-224,-116,119,72,4,4,600);
 landscape(hillside,1,(x,z)=>crest(x)-Math.abs(z)*.72+
  Math.min(1,Math.abs(z)*.05)*(3.1*sin(x*.065+z*.064)+2.4*sin(x*.028-z*.132)),
  browZ,-1090,-62,365,31,6,5,2050);
 for(let row=0;row<2;row++){
  const rise=(x,z)=>50+row*17+10*cos(x*.015+row*5)+6*sin(x*.041+row*7)
   +3*sin(x*.077+z*.071)-Math.abs(z)*.69+3*sin(x*.035-z*.064)
   -Math.max(0,Math.abs(x)-1180)*.94;
  landscape(hillside,2+row,rise,x=>-203-187*row+28*sin(x*.013+row*2),
    -1320,-146,265,30,10,10,1380)
 }

 // Folded sheet-metal faces, with vertical fluting that fades to a solid
 // white at landscape scale. Cut corners and open counters show the rails.
 const rib=new Uint8Array(64*4);
 for(let i=0;i<64;i++){
  const v=235+15*cos(i*TAU/64)+4*cos(i*TAU/16);
  rib.set([v,v,v,255],i*4)
 }
 const sheet=new T.DataTexture(rib,64,1);sheet.wrapS=T.RepeatWrapping;
 sheet.repeat.x=13;sheet.generateMipmaps=true;sheet.minFilter=T.LinearMipmapLinearFilter;sheet.magFilter=T.LinearFilter;sheet.needsUpdate=true;
 const signFace=new T.MeshStandardMaterial({map:sheet,color:0xfffdf4,emissive:0xfff1d2,roughness:.65,metalness:.085,fog:false});
 const signEdge=new T.MeshStandardMaterial({color:0x626e72,roughness:.71});
 const typeWidth={Y:.70,i:.19,n:.63,g:.64,G:.64,o:.64,' ':.31};
 function glyph(c){
  const face=new T.Shape();
  const poly=(q,coords)=>{for(let i=0;i<coords.length;i+=2)i?q.lineTo(coords[i],coords[i+1]):q.moveTo(coords[0],coords[1]);q.closePath()};
  if(c==='Y')poly(face,[0,1,.21,1,.35,.625,.495,1,.70,1,.446,.411,.446,0,.252,0,.252,.411]);
  if(c==='i')poly(face,[0,0,.19,0,.19,1,0,1]);
  if(c==='n')poly(face,[0,0,0,1,.192,1,.456,.416,.456,1,.63,1,.63,0,.45,0,.174,.596,.174,0]);
  if(c==='o'){
   poly(face,[0,.12,.143,0,.5,0,.64,.12,.64,.88,.5,1,.14,1,0,.88]);
   const hole=new T.Path();
   poly(hole,[.188,.221,.188,.78,.23,.816,.412,.816,.451,.78,.451,.22,.412,.183,.23,.183]);face.holes.push(hole)
  }
  if(c==='G'||c==='g')poly(face,[.64,.68,.64,.88,.5,1,.14,1,0,.88,0,.12,.14,0,.5,0,.64,.12,.64,.55,.3,.55,.3,.384,.452,.384,.452,.225,.41,.183,.23,.183,.188,.22,.188,.78,.23,.816,.41,.816,.452,.78,.452,.68]);
  return new T.ExtrudeGeometry(face,{depth:.043,bevelThickness:.004,bevelSize:.004,bevelSegments:1})
 }
 const letters=group(board);letters.name=signText;
 // Custom names use the browser's fonts without bundling an entire CJK typeface.
 const cutMetal=[...signText].every(c=>Object.hasOwn(typeWidth,c));
 const custom=new Map();
 function printed(c){
  if(custom.has(c))return custom.get(c);
  const surface=signFace.clone();
  if(typeof document!=='undefined'){
   const tile=document.createElement('canvas');
   tile.width=tile.height=256;
   const ctx=tile.getContext('2d');
   ctx.font='900 212px sans-serif';ctx.fillStyle='white';
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(c,128,134,242);
   surface.alphaMap=new T.CanvasTexture(tile);
   surface.alphaTest=.36;surface.side=T.DoubleSide
  }
  custom.set(c,surface);
  return surface
 }
 const widthOf=c=>cutMetal?typeWidth[c]:c===' '?.31:c.codePointAt(0)>255?1:/[ilI1]/.test(c)?.38:.77;
 const step=c=>widthOf(c)+.091;
 const units=Array.from(signText,step).reduce((a,b)=>a+b,0)-.091;
 const hLetter=Math.min(21.7,198/units);
 let running=-units*hLetter/2;
 const frame=0x5c635f;
 for(const [i,c] of [...signText].entries()){
  if(c!==' '){
   const w=widthOf(c)*hLetter,h=hLetter*(!cutMetal||c==='Y'||c==='G'?1:.943);
   const x=running+w/2;
   const g=group(letters,x,grade(x)+2.35+.48*sin(6.7*i),.57*sin(i));g.name=c;
   g.rotation.y=.048*sin(i*3.47)+x*.001;
   g.rotation.x=-.044+.018*sin(i*4.6);
   if(cutMetal){
    const char=add(g,new T.Mesh(geo('hill-'+c,()=>glyph(c)),[signFace,signEdge]),-w/2,0,0);
    char.scale.set(hLetter,h,hLetter)
   }else{
    const char=mesh(g,geo('printed-sign',()=>new T.PlaneGeometry()),printed(c),0,h*.5,0);
    char.scale.set(h,h,1)
   }
   for(const side of [-1,1]){
    const a=side*w*.403;
    box(g,frame,.49,h+7,.56,a,(h-7)*.5,-.51);
    beam(g,frame,.22,[a,h*.84,-.55],[a,1.3,-10.7]);
    box(g,0x918671,1.29,5.42,1.42,a,-3.78,-.51)
   }
   for(let j=0;j<6;j++)box(g,frame,w*.84,.24,.28,0,h*(.04+j*.185),-.51);
  }
  running+=hLetter*step(c)
 }

 // Separate hubs rotate about their own shafts on the same timeline as the sea.
 const windFarm=group(hillside),rotors=[];
 windFarm.name='Wind farm';
 const bladeShape=new T.Shape();
 bladeShape.moveTo(-.56,0);bladeShape.lineTo(-1.32,4);
 bladeShape.quadraticCurveTo(-1.22,10,.4,18.3);
 bladeShape.lineTo(1.02,18.28);bladeShape.lineTo(.79,4);bladeShape.lineTo(.55,0);bladeShape.closePath();
 const blade=geo('blade',()=>new T.ExtrudeGeometry(bladeShape,{depth:.53,bevelEnabled:false,curveSegments:5}));
 const enamel=0xfaf9ee;
 const nacelleLight=new T.MeshBasicMaterial({color:0xff6b42,fog:false});
 for(const [i,x] of [-244,-298,-351,-406,-462,-523,-591,-664,-742,-827,-916].entries()){
  const mast=group(windFarm,x,crest(x)-5,browZ(x));
  mast.userData.ridgeX=x;
  mast.rotation.y=-.03-.0008*x+.08*sin(i*1.77);
  mast.scale.setScalar(1.13+.066*sin(i*1.83)-i*.005);
  mast.userData.baseScale=mast.scale.x;
  disc(mast,enamel,1.63,34,0,17,0,12,.54);
  disc(mast,0xdc5830,1.63,1.25,0,6.6,0,12);
  box(mast,enamel,3.16,3.2,6,0,34,-.6);
  disc(mast,nacelleLight,.73,.96,0,35.9,-2,8);
  box(mast,orange,3.18,1,1.4,0,34.4,-3.05);
  const hub=group(mast,0,34,3.4);rotors.push(hub);hub.name='Rotor '+(i+1);
  disc(hub,enamel,1.86,3.6,0,0,0,16,.47).rotation.x=PI/2;
  for(let k=0;k<3;k++){
   const angle=k*TAU/3;
   mesh(hub,blade,enamel,0,0,0).rotation.z=angle;
   const tip=box(hub,orange,.89,2,.56,-17.5*sin(angle)+.61*cos(angle),17.5*cos(angle)+.61*sin(angle),.27);tip.rotation.z=angle
  }
 }

 // Handrails, lanes, small ground crew and haulers provide human scale.
 const staff=makeDockhands({scene,group,disc,box,geo,mesh,V});
 function truck(x,z,a){
   const p=group(scene,x,0,z);p.rotation.y=a;
   haulers.push(staff.equip(p,x,z,a));
   for(const f of [-1,1]){
    box(p,yardGlow,.44,.28,.16,f*.67,1.29,3.54);box(p,service,.31,.19,.12,f*.69,1.19,-3.61)
   }
   lamp(p,0,1.21,3.73,6.6);
   box(p,steel,2,.53,7.12,0,.73,0);
   box(p,bone,2.1,2.08,2.2,0,1.85,2.42);box(p,chin,2.15,.84,2.24,0,2.28,2.42);
   box(p,brass,2.12,.16,2.23,0,1.77,2.42);box(p,orange,.52,.225,.33,0,3,2.45);
   for(const k of [-1,1]){
     for(const z1 of [-2.7,-1.45,2.4])disc(p,shadow,.49,.33,k*1.01,.5,z1,16).rotation.z=PI/2;
   }
 }
 truck(-51,16,PI/2);truck(52,12,-PI/2);truck(79,25.48,PI/2);truck(-94,29.52,-PI/2);
 for(const k of [-1,1])for(let z=11;z<19;z+=1.36){
  block(k<0?chin:steel,deliveryX+4.57*k,.368,z,.25,.73,.25);
  block(brass,deliveryX+4.57*k,.69,z,.27,.11,.27);
 }
 // Rails sit on independent crossheads and steel posts tucked into the
 // stacks. A wheeled carriage carries the rotating shoulder above the roof.
 const platform=group(scene,(rig.railMin+rig.railMax)/2-53.35,0,0);
 // Diagonals and a lower chord tie the elevated centre span into the
 // container yard. The front truss sits just behind the safety railing.
 const columns=[25.2,35.9,48,60,72,83.5];
 for(let i=1;i<columns.length;i++){
  const a=columns[i-1],b=columns[i];
  for(const z of [6.29,-39.55]){
   box(platform,chin,b-a,.64,.59,(a+b)/2,50.4,z);
   for(const x of [a,b])beam(platform,steel,.31,[x,57.48,z],[(a+b)/2,50.4,z]);
  }
 }
 for(const x of columns){
  for(const z of [6.27,-39.55]){
   box(platform,steel,.74,58.4,.61,x,29.2,z);
   for(const f of [-1,1])box(platform,chin,.98,58.28,.13,x,29.14,z+f*.332);
   for(let j=0;j<11;j++)box(platform,0xa7bab0,.91,.2,.91,x,3.27+j*5.15,z);
   box(platform,brass,1.12,1.3,1.06,x,1,z);
  }
  box(platform,steel,.95,1.26,46.45,x,57.85,-16.62);
 }
 box(platform,chin,60.9,.45,40.5,53.35,58.38,-13.4);
 for(const z of [6.8,-33.5]){
  box(platform,steel,61,.96,.72,53.35,57.99,z);
  box(platform,orange,61,.21,.76,53.35,58.28,z);
  for(let i=0;i<61;i++){
   box(platform,brass,.086,.95,.085,23.4+i,59.035,z);
   if(i%3===0)box(platform,bone,1.05,.14,.09,23.4+i,57.81,z+.4);
  }
  for(const y of [59.13,59.52])box(platform,brass,61,.083,.086,53.35,y,z);
 }
 for(const f of [-1,1]){
  const z=rig.z+f*12.98;
  box(platform,steel,60.58,.42,.71,53.35,58.82,z);
  box(platform,0xcbc8bb,60.5,.12,.92,53.35,59.08,z);
  for(const x of [23.67,83.15])box(platform,orange,.89,1.57,1.27,x,59.27,z);
  for(let i=0;i<=58;i++)box(platform,shadow,.18,.11,1.53,24+i,58.67,z);
 }
 // A single short belt in front of the bank serves every category.
 function makeBelt(d){
   const deck=group(scene,d.base,0,14.7),slats=group(deck);
   box(deck,steel,5.76,.14,7.63,0,.085,0);
   for(const f of [-1,1]){
    box(deck,chin,.36,.19,7.67,f*2.7,.135,0);
    for(let i=-6;i<=6;i++)box(deck,i%2?shadow:brass,.273,.014,.3,2.7*f,.239,i*.56).rotation.y=.24*f;
   }
   for(let i=-8;i<=8;i++)box(deck,i%2?shadow:brass,.3,.135,.012,i*.3,.09,3.825);
   for(let i=0;i<19;i++)box(slats,i%3?0x4e6864:0x709690,5.08,.076,.359,0,.202,-3.6+i*.38);
   return {deck,move(offset){slats.position.z=offset%.38-.19}};
 }
 const belt=makeBelt({base:deliveryX});
 function makeCrane(){
 const accent=orange;
 const anchor=group(scene,rig.railMax,rig.deck,rig.z);
 const carriage=group(anchor);
 for(const f of [-1,1]){
   const z=f*12.98;
   box(carriage,steel,31.2,.53,2.91,0,.08,z);
   for(let j=-5;j<=5;j++){
    const wheel=disc(carriage,shadow,.58,1.57,j*2.85,.07,z,24);wheel.rotation.x=PI/2;
    const hub=disc(carriage,brass,.285,1.75,j*2.85,.07,z,24);hub.rotation.x=PI/2;
   }
 }
 box(carriage,chin,32.25,.58,29.4,0,.525,0);
 for(let j=-7;j<=7;j++)box(carriage,j%2?shadow:brass,1.85,.38,.07,j*2.04,.46,14.73);
 const base=group(anchor,0,.68,0);
 for(let j=0;j<4;j++)ring(base,0xf5ebca,2.1,.08,.012,.018,1.25,j*PI/2);
 for(const [c,r,h,y] of [[shadow,2.17,.23,.115],[bone,2.02,.52,.46],[steel,1.85,.29,.855],[accent,1.88,.085,1.02],[chin,1.78,.44,1.28]])disc(base,c,r,h,0,y,0,56);
 for(let j=0;j<24;j++)disc(base,steel,.072,.089,1.93*sin(j*TAU/24),.75,1.93*cos(j*TAU/24),6);
 base.scale.setScalar(MAG);
 for(let i=0;i<48;i++){
   const a=i/48*TAU;
   box(base,i%6?chin:accent,.087,.33,.15,1.996*sin(a),.47,1.996*cos(a)).rotation.y=a;
   if(i%2===0)box(base,brass,.019,.168,.019,2.095*sin(a),.815,2.095*cos(a));
 }
 for(let h of [.79,.886])ring(base,brass,2.113,.026,h,.018);
 for(let j=0;j<20;j++)box(base,steel,.26,.019,.14,-.38,.083+j*.035,2.074);
 for(let f of [-1,1])box(base,brass,.018,.86,.021,-.38+.139*f,.461,2.132);
 const turret=group(base,0,(rig.y-.68)/MAG,0);
 const limb1=group(turret),elbow=group(limb1,rig.upper/MAG,0,0),limb2=group(elbow),wrist=group(limb2,rig.fore/MAG,0,0);
 function pivot(p,r,d){
   function axle(c,r,h,z){const q=disc(p,c,r,h,0,0,z,40);q.rotation.x=PI/2;return q}
   axle(chin,r,d,0);
   for(const f of [-1,1]){
     axle(bone,r*.92,.099,f*d*.5);
     axle(steel,r*.74,.105,f*(d*.5+.064));
     axle(accent,r*.48,.114,f*(d*.5+.117));
     axle(chin,r*.36,.124,f*(d*.5+.142));
     axle(bone,r*.168,.12,f*(d*.5+.158));
     // Machined collars and stepped bolt heads remain attached to each pivot.
     for(const [ratio,thickness,c,off] of [[.85,.012,brass,.05],[.715,.016,shadow,.119],[.505,.012,brass,.119],[.264,.011,steel,.206]]){
      const g=geo('collar'+r+ratio,()=>new T.TorusGeometry(r*ratio,thickness,6,56));
      mesh(p,g,c,0,0,f*(d*.5+off));
     }
     for(let j=0;j<12;j++){
       const a=j*PI/6,x=r*.61*sin(a),y=r*.61*cos(a);
       for(const [col,rr,z,dz] of [[shadow,.073,.124,.019],[bone,.056,.145,.028],[steel,.025,.161,.008]]){
        const q=disc(p,col,r*rr,dz,x,y,f*(d*.5+z),6);q.rotation.x=PI/2;
       }
     }
     for(let j=0;j<36;j++){
       const a=j*PI/18;
       box(p,j%9?chin:orange,r*.014,r*(j%3?.041:.096),.015,r*.806*sin(a),r*.806*cos(a),f*(d*.5+.054)).rotation.z=-a;
     }
   }
 }
 function profile(parent,c,points,d,z=0,bevel=.07){
   const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
   outline.closePath();const g=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:true,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:6});
   return mesh(parent,g,c,0,0,z-d/2);
 }
 const shell=bone;
 for(const f of [-1,1])profile(turret,shell,[[-1.28,-1.02],[1.23,-1.02],[.84,.23],[.5,.74],[-.65,.62]],.32,f*.82);
 box(turret,chin,1.97,.56,1.9,-.35,-.84,0);
 for(const f of [-1,1]){
  lamp(turret,0,0,1.31*f,15);lamp(elbow,0,0,1.13*f,14);lamp(wrist,0,0,.814*f,11);
  for(let i=0;i<5;i++){
   box(limb1,yardGlow,.36,.038,.045,1.57+i*.637,.606,.59*f);
   box(limb2,yardGlow,.56,.035,.043,1.54+i*.89,.45,.469*f);
  }
  for(const x of [24,43,65,83]){
    box(platform,yardGlow,1.04,.23,.47,x,59.68,6.79*f);lamp(platform,x,59.8,6.91*f,9.5)
  }
 }
 warning(elbow,0,.891,0,9);disc(elbow,service,.091,.102,0,.884,0,10);
 pivot(turret,1.01,2.13);pivot(elbow,.855,1.76);pivot(wrist,.54,1.16);
 function arm(p,l,r,top){
   profile(p,shell,[[.13,-r],[l*.66,-r*.78],[l-.07,-r*.63],[l-.16,r*.65],[l*.52,r*.7],[l*.31,r],[.25,r]],r*1.52);
   for(let f of [-1,1]){
     const z=f*(r*.76+.078);
     profile(p,chin,[[.96,-r*.61],[l-1.0,-r*.4],[l-.9,r*.43],[1.42,r*.61]],.042,z,.025);
     profile(p,shell,[[1.18,-r*.43],[l-1.22,-r*.27],[l-1.12,r*.28],[1.52,r*.45]],.061,z+f*.047,.016);
     box(p,accent,.15,r*.69,.046,1.77,0,z+f*.101).rotation.z=.22;
     box(p,accent,.08,r*.69,.046,2.01,0,z+f*.101).rotation.z=.22;
     for(let j=0;j<5;j++)box(p,chin,.064,r*.33,.039,l-1.43-j*.135,0,z+f*.098).rotation.z=.2;
     pipe(p,shadow,.073,[[.04,r*.7,.4*f],[.8,r+.23,.4*f],[l*.62,r+.09,.38*f],[l-.78,r+.14,.36*f],[l-.03,r*.51,.32*f]]);
     for(let j=1;j<=3;j++)box(p,steel,.14,.12,.19,.53+j*(l-1.14)/4,r+(j===1?.2:.106),.39*f);
   }
   const mark=label(p,top?armMark:shortName, '#143936',top?1.77:2.1,top?.51:.44,l*.49,0,-r*.76-.209);
   if(mark)mark.rotation.y=PI;
   label(p,top?armMark:shortName,'#143936',top?1.77:2.1,top?.51:.44,l*.49,0,r*.76+.209);

 }
 arm(limb1,rig.upper/MAG,.86,true);arm(limb2,rig.fore/MAG,.65,false);
 const cylinders=[];
 for(const f of [-1,1]){
   const line=(A,B)=>{
     const tube=disc(turret,chin,.186,1,0,0,0,18),rod=disc(turret,0xb7c3bd,.105,1,0,0,0,18),cap=disc(turret,accent,.198,1,0,0,0,18);
     for(const q of [tube,rod,cap])q.userData.live=true;
     cylinders.push(()=>{
       const a=A(),b=B(),d=b.clone().sub(a).normalize();
       const m=a.clone().addScaledVector(d,1.86);
       align(tube,a,m);align(cap,m,m.clone().addScaledVector(d,.135));align(rod,m,b);
     });
   };
   const offset=(theta,len,dy,z)=>V(len*cos(theta)-dy*sin(theta),len*sin(theta)+dy*cos(theta),z*f);
   line(()=>V(1.09,-.9,.65*f),()=>offset(limb1.rotation.z,3.98,-.56,.65));
   line(()=>offset(limb1.rotation.z,rig.upper/MAG-.61,-.97,.64),()=>offset(limb1.rotation.z,rig.upper/MAG,0,0).add(offset(limb1.rotation.z+limb2.rotation.z,3.36,-.45,.64)));
 }
 // Service catwalks under the boom, side louvers and a glazed operator cabin.
 const boomLen=rig.fore/MAG;
 for(const f of [-1,1]){
  const side=.61*f;
  box(limb2,steel,4.87,.072,.385,boomLen*.51,-.687,side);
  for(let i=0;i<24;i++)box(limb2,i%5?bone:accent,.026,.188,.024,1.17+.208*i,-.575,.794*f);
  for(const yy of [-.54,-.473])box(limb2,brass,4.839,.02,.025,3.55,yy,.793*f);
  for(let j=0;j<24;j++)box(limb1,steel,.024,.39,.042,1.12+j*.154,-.94,.37*f);
  box(limb1,brass,3.71,.031,.048,2.9,-1.126,.37*f);
 }
 const bridge=group(limb2,5.06,-.93,.34);
 box(bridge,chin,.95,.56,.63,0,0,0);
 box(bridge,yardGlow,.98,.324,.651,0,.043,0);
 box(bridge,bone,1.12,.071,.78,0,.265,0);
 box(bridge,accent,1.018,.076,.688,0,-.191,0);
 for(let i=-3;i<=3;i++)box(bridge,bone,.023,.34,.68,i*.154,.05,0);
 for(let i=-2;i<=2;i++)box(turret,0xf9df9e,.17,.047,.18,i*.23,-1.047,1.22);
 const reelhead=group(scene);
 disc(reelhead,steel,2.93,2.15,0,-2.14,0,36);
 disc(reelhead,brass,3.19,.58,0,-3.23,0,36);
 disc(reelhead,chin,3.04,.85,0,-3.89,0,36);
 box(reelhead,steel,5.6,.59,2.99,0,-4.33,0);
 for(let i=-5;i<=5;i++)box(reelhead,bone,.16,.29,.12,.43*i,-4.34,1.54);
 lamp(reelhead,0,-4.59,1.86,14);warning(reelhead,0,-1.7,3.18,7);
 const wires=[];
 for(let f of [-1,1])for(let n of [-1,1]){
  const cable=disc(scene,0x193131,.116,1,0,0,0,8);cable.userData.live=true;wires.push({cable,f,n});
  box(reelhead,accent,.54,.85,.39,2.24*f,-4.43,1.14*n);
 }
 const grab=group(scene),rack=group(grab,0,-.96,0);
 disc(grab,steel,.41,.42,0,-.36,0);
 disc(grab,brass,.55,.09,0,-.58,0);disc(grab,chin,.61,.22,0,-.72,0);
 box(rack,shadow,4.78,.3,.54,0,0,0);
 lamp(grab,0,-.45,1.13,5);
 const locks=[];
 for(const f of [-1,1]){
   box(rack,brass,.33,.31,2.14,f*2.19,0,0);
   box(rack,accent,4.61,.14,.14,0,.01,f*.86);
   for(let j=-10;j<=10;j++){
    box(rack,j%2?shadow:brass,.134,.127,.018,.212*j,.013,f*.94).rotation.z=.34;
   }
   beam(rack,chin,.088,[.4*f,.19,0],[2.12*f,.0,.78]);beam(rack,chin,.088,[.4*f,.19,0],[2.12*f,.0,-.78]);
   for(const u of [-1,1]){
     const lock=group(rack,f*2.2,-.18,.92*u);
     box(lock,shadow,.28,.18,.26,0,0,0);
     locks.push(box(lock,brass,.18,.076,.085,0,-.099,0));
   }
 }
 locks.forEach(q=>q.userData.live=true);
 function move(k){
  anchor.position.x=k.base;turret.rotation.y=-k.yaw;limb1.rotation.z=k.upper;limb2.rotation.z=k.fore-k.upper;
  cylinders.forEach(f=>f());
  reelhead.position.set(k.x,k.reel,k.z);reelhead.rotation.y=k.turn;
  grab.position.set(k.x,k.H,k.z);grab.rotation.y=k.turn;
  for(const {cable,f,n} of wires){
   const a=V(2.24*f,-4.4,1.14*n).applyQuaternion(reelhead.quaternion).add(reelhead.position);
   const b=V(2.13*f,-.84,.85*n).applyQuaternion(grab.quaternion).add(grab.position);align(cable,a,b);
  }
  locks.forEach(q=>q.rotation.y=k.lock*PI/2);
 }
 return {anchor,turret,elbow,wrist,reelhead,grab,wires,move};
 }
 const crane=makeCrane();
 function crate(d){
 const load=group(scene),doors=[];
 const red=new T.MeshStandardMaterial({color:d.ink,emissive:d.ink,emissiveIntensity:.3,roughness:.65,fog:false});
 box(load,0xab452b,4.66,1.96,.14,0,1.02,-.99);
 for(const f of [-1,1]){
   box(load,red,4.78,.127,2.12,0,1.02+f*.955,0);
   box(load,red,.139,1.96,2.09,2.315*f,1.02,0);
   for(let j=0;j<7;j++)box(load,d.trim,.05,1.75,.137,2.392*f,1.02,.261*j-.79);
   for(const u of [-1,1])for(const a of [-1,1])
     box(load,shadow,.214,.16,.22,2.29*f,1.02+.936*a,.972*u);
   const hinge=group(load,2.36*f,1.02,1.006);
   const panel=group(hinge,-1.17*f,0,0);
   box(panel,red,2.33,1.8,.093,0,0,0);
   for(let j=0;j<10;j++)box(panel,d.trim,.075,1.69,.038,j*.227-1.015,0,.057);
   box(panel,red,1.94,.97,.036,-.018*f,.056,.091);
   for(const u of [-1,1]){
     box(panel,steel,.042,1.77,.048,u*1.09,0,.082);
     for(const a of [-1,1])box(panel,bone,.092,.105,.065,u*1.09,.73*a,.121);
   }
   label(panel,f===-1?d.mark:d.no,'#fff1d2',f===-1?1.72:1.04,.94,0,.108,.122);
   label(panel,f===-1?site.siteName.toUpperCase():d.eng,'#ffe5b7',1.45,.19,0,-.315,.123);
   doors.push(hinge);
 }
 // The monitor rises as soon as the doors swing open.
 const insert=group(load,0,1.02,.16);
 box(load,0x173b38,4.56,1.75,.11,0,1.02,-.56);
  box(insert,chin,3.58,1.48,.21,0,.05,0);
  box(insert,bone,3.36,1.24,.05,0,.05,.115);
  box(insert,steel,.31,.2,.26,0,-.725,0);box(insert,chin,1.68,.09,.43,0,-.82,0);
  box(insert,d.ink,1.37,1.23,.03,-.986,.046,.16);
  label(insert,d.badge??d.no,'#fff7db',1.04,.59,-.98,.16,.19);
  label(insert,d.eng,'#fff7db',.87,.17,-.98,-.25,.19);
  label(insert,d.short,'#143734',1.63,.32,.67,.39,.18);
  const colors=[chin,0x91bbad,orange,0x8db5a8,brass];
  for(let j=0;j<3;j++)for(let i=0;i<5;i++)box(insert,colors[(i+j*3)%5],.26,.122,.032,.04+i*.33,.064-j*.204,.17);
 function reveal(k){
  const a=ease(k,.24,1);
  insert.visible=k>0;
  insert.position.z=-.20+1.11*a;
  insert.scale.setScalar(.71+.29*a);
  insert.position.y=1.02-.36*(1-a);
 }
 function move(item){
  reveal(item.doors);
  load.position.set(item.x,item.bottom,item.z);load.rotation.y=item.turn;
  doors.forEach((q,i)=>q.rotation.y=(i===0?-1:1)*item.doors*1.93);
 }
 return {load,doors,move,insert,entry:d};
 }
 const freightBoxes=entries.filter(d=>d.route===2).map(crate);
 // Unpublished slots keep the hoist moving without becoming clickable articles.
 const patrolBoxes=[...freightBoxes];
 for(const slot of [-1,0,1])if(!freightBoxes.some(b=>b.entry.slot===slot)){
  patrolBoxes.push(crate({slot,no:'',mark:'',eng:'CARGO',short:'',ink:0x50737a,trim:0x74939a}))
 }
 const landmarks=[0,1,2].map(shorePoint);
 flush();
 // Merge rigid surfaces in each joint's local frame. Never bake pivots,
 // locking pins, piston extensions or textured faces into a static transform.
 function bakeRigid(parent) {
   const buckets=new Map();
   for(const node of [...parent.children]){
     if(node.isGroup){bakeRigid(node);continue}
     if(!node.isMesh || Array.isArray(node.material) || node.isInstancedMesh || node.userData.live || node.material.userData.cover || node.material.emissive?.getHex() || node.material.map ||
         !node.material.isMeshStandardMaterial || node.children.length)continue;
     const key=node.material.metalness;
     if(!buckets.has(key))buckets.set(key,[]);
     buckets.get(key).push(node);
   }
   for(const [metalness,parts] of buckets){
     if(parts.length<2)continue;
     const positions=[],normals=[],colors=[],indices=[];
     const v=V(),normal=new T.Matrix3();
     for(const q of parts){
       q.updateMatrix();normal.getNormalMatrix(q.matrix);
       const {position,normal:n}=q.geometry.attributes;
       const start=positions.length/3,ix=q.geometry.index;
       const c=q.material.color;
       for(let i=0;i<position.count;i++){
         v.fromBufferAttribute(position,i).applyMatrix4(q.matrix);
         positions.push(v.x,v.y,v.z);
         v.fromBufferAttribute(n,i).applyNormalMatrix(normal);
         normals.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b);
       }
       for(let i=0;i<(ix?ix.count:position.count);i++)indices.push(start+(ix?ix.getX(i):i));
       parent.remove(q);
     }
     const g=new T.BufferGeometry();
     for(const [key,arr] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(arr,3));
     g.setIndex(indices);g.computeBoundingSphere();
     const m=new T.MeshStandardMaterial({roughness:.72,metalness,vertexColors:true});
     mesh(parent,g,m,0,0,0);
   }
 }
 const mounts=new Map();
 const kit={group,box,mesh,disc,beam,geo,rand,pictures,mat,V,pipe,add,mounts};
 const coast=archipelago({...kit,scene:outside,meadowDog}),rooms=interiors({...kit,scene:rootScene,titles,desk,maine,silver}),allBoxes=[...freightBoxes,...rooms.items];
 bakeRigid(rootScene);
 hillside.traverse(q=>{q.castShadow=false;q.receiveShadow=false});
 windFarm.traverse(q=>{
  if(q.material?.isMeshStandardMaterial){
   q.material.emissive.set(0xaccfe4);
   q.material.emissiveIntensity=.08
  }
 });
 // Hover and tap share the same visible geometry. Ignore the Fresnel beam,
 // decorative halos and mountains, even when they cross the pointer.
 const solids=group=>{
  const list=[];
  group.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.isShaderMaterial)list.push(o)});
  return list;
 };
 let cottages=solids(coast.island);
 const launch=solids(coast.boat),machinery=solids(scene);
 const shoreBounds=new T.Box3(V(126,-9,-167),V(319,63,-29));
 const localRay=new T.Ray(),inverseYard=new T.Matrix4(),hits=[];
 const quay=new T.Box3(V(-113,-1.45,-56),V(119,.04,36));
 // Each stack is continuous. Testing 800 column bounds avoids raycasting
 // against all 14,080 containers on every pointer movement.
 const stacks=rows.map(({x,z,n})=>new T.Box3(V(x-2.418,0,z-1.074),V(x+2.418,n*rig.level,z+1.074)));
 const bounds=new T.Box3(V(-106,0,-40),V(92,stats.tallest*rig.level,6));
 function bayTarget(ray,includePort=true){
  if(!outside.visible)return -1;
  const first=list=>{
   hits.length=0;
   ray.intersectObjects(list,false,hits);
   return hits.find(h=>{
    for(let o=h.object;o;o=o.parent)if(!o.visible||o.userData.skipPick)return false;
    return h.point.y>=-1.65;
   });
  };
  if(ray.ray.intersectsBox(shoreBounds)){
   const island=first(cottages);
   if(island)return island.point.x<217?1:0;
  }
  if(first(launch))return -1;
  if(!includePort||!scene.visible)return -1;
  localRay.copy(ray.ray).applyMatrix4(inverseYard.copy(scene.matrixWorld).invert());
  if(localRay.intersectsBox(quay))return 2;
  if(localRay.intersectsBox(bounds)&&stacks.some(b=>localRay.intersectsBox(b)))return 2;
  return first(machinery)?2:-1;
 }

 const camera=new T.PerspectiveCamera(42,1,.28,2160);
 // Test the same projected hulls on hover and press, with a little room
 // for fingers. No DOM overlays that block dragging or zooming.
 const ship={kind:'boat',p:coast.boat},flock=coast.gulls.map(({g})=>({kind:'gull',p:g}));
 const pickables=[...staff.workers,...haulers,ship,...flock],sample=V(),screen=V(),sight=new T.Ray(),blockPoint=V();
 // Use a press-time target for the moving dog and the cats. Prefer exact
 // silhouettes up close. On distant shots even a few pixels need a hit area.
 function animal(key,p,label,sound){
  const cfg=petSettings(key);
  if(!p||cfg.model==='off')return null;
  return {key,p,kind:'pet',label:cfg.name||label,sound:cfg.sound??sound,audio:cfg.audio}
 }
 const animals=[
  animal('collie',coast.collie.dog,'边牧','bark'),
  animal('maine',rooms.root.getObjectByName('Silver tabby'),maine?'缅因猫':'银灰猫','meow'),
  animal('silver',rooms.root.getObjectByName('Silver loaf'),'银渐层','mew')
 ].filter(Boolean);
 const petRay=new T.Raycaster(),petCenter=V(),petHits=[];
 function petAt(x,y,w,h,touch=false){
  if(!w||!h)return null;
  petRay.setFromCamera({x:2*x/w-1,y:1-2*y/h},camera);
  for(const pet of animals){
   const {p}=pet,isDog=pet.key==='collie';
   if(isDog!==outside.visible)continue;
   let node=p;
   while(node&&node.visible)node=node.parent;
   if(node)continue;
   if(p.userData.eyeAnchor)petCenter.fromArray(p.userData.eyeAnchor);
   else petCenter.set(0,isDog?.738:pet.key==='maine'?.79:.39,0);
   petCenter.applyMatrix4(p.matrixWorld).project(camera);
   if(Math.abs(petCenter.z)>1)continue;
   const distance=Math.hypot((petCenter.x+1)*w*.5-x,(1-petCenter.y)*h*.5-y);
   petHits.length=0;petRay.intersectObject(p,true,petHits);
   if(petHits.some(hit=>hit.object.userData.petTarget||hit.object.material?.depthWrite)||distance<=(touch?19:isDog?10:7))return pet
  }
  return null
 }

 function harborAt(x,y,w,h,touch=false){
  if(!outside.visible)return null;
  let best=null,score=Infinity;
  for(const item of pickables){
   const {p,kind}=item,bird=kind==='gull',boat=kind==='boat',worker=kind==='worker';
   if(!p.visible||p.scale.x<.15||(worker||kind==='truck')&&!scene.visible||worker&&(item.absent||item.task)||bird&&coast.fleeing)continue;
   const y0=worker?.96:bird?0:boat?2.45:1.75;
   sample.set(0,y0,0).applyMatrix4(p.matrixWorld);
   screen.copy(sample).project(camera);
   if(Math.abs(screen.z)>1)continue;
   const cx=(1+screen.x)*w/2,cy=(1-screen.y)*h/2;
   let dx=0,dy=0;
   const a=worker?.39:bird?2.6:boat?2.25:1.14,b=worker?.98:bird?.81:boat?2.72:1.68,c=worker?.32:bird?.9:boat?5.8:3.58;
   for(let i=0;i<8;i++){
    screen.set((i&1)?a:-a,y0+((i&2)?b:-b),(i&4)?c:-c).applyMatrix4(p.matrixWorld).project(camera);
    dx=Math.max(dx,Math.abs((1+screen.x)*w/2-cx));dy=Math.max(dy,Math.abs((1-screen.y)*h/2-cy))
   }
   const pad=touch?21:worker?11:bird?12:9;
   const d=((cx-x)/Math.max(pad,dx+3))**2+((cy-y)/Math.max(pad,dy+4))**2;
   if(d>1.22||d>=score)continue;
   // A foreground stack must still take a click aimed at a hidden vehicle.
   const inv=inverseYard.copy(scene.matrixWorld).invert();
   screen.copy(sample).applyMatrix4(inv);sight.origin.copy(camera.position).applyMatrix4(inv);
   sight.direction.subVectors(screen,sight.origin).normalize();
   const limit=sight.origin.distanceTo(screen)-.1;
   if(scene.visible&&sight.intersectsBox(bounds)&&stacks.some(box=>sight.intersectBox(box,blockPoint)&&sight.origin.distanceTo(blockPoint)<limit))continue;
   best=item;score=d
  }
  return best
 }
 function animate(state,time=0){
  crane.move(state.arm);
  for(const b of patrolBoxes)b.move(state.cargo[b.entry.slot]);
  belt.move(state.belt);
  staff.fleet(haulers,time);
  const surface=water.sea.material.uniforms.entryWave.value;
  if(staff.foam.visible){
   staff.foam.getWorldPosition(splashCenter);
   surface.set(splashCenter.x,splashCenter.z,staff.foam.userData.age)
  }else surface.z=-1
 }
 const colors=new Map();
 function tint(c,a,b,d,s){
   const get=k=>{if(!colors.has(k))colors.set(k,new T.Color(k));return colors.get(k)};
   c.copy(get(a)).multiplyScalar(s.day);
   const v=get(b),q=get(d);
   c.r+=v.r*s.dusk+q.r*s.night;c.g+=v.g*s.dusk+q.g*s.night;c.b+=v.b*s.dusk+q.b*s.night;
 }
 function illuminate(s,time,inside,opening,view){
  const n=s.night,d=s.dusk,l=s.lamps;
  if(inside){
   if(desk){
    rooms.sunlight(s);
    tint(hemi.color,0xeff8ff,0xffd7b6,0xa7c3ef,s);
    tint(hemi.groundColor,0xffdeb9,0xf5bd98,0x82769b,s);
    tint(light.color,0xffedcd,0xffaf79,0xb0ccff,s);
    tint(edge.color,0xc0ecff,0xf88942,0x98baff,s);
    hemi.intensity=1.82-.24*d-.49*n;light.intensity=2.77-.5*d-1.42*n;
    light.position.set(-5.4+2.7*s.wind,9.3,6.8);edge.position.set(1,6,-6);edge.intensity=1.33+.46*d;
    rootScene.fog.density=0;return
   }
   rooms.sunlight(s);hemi.color.set(0xfff2d7);hemi.groundColor.set(0xe3c7b1);
   hemi.intensity=1.84-.35*l;light.color.set(0xffebce);light.intensity=2.92-1.42*l;
   edge.color.set(0xffefd7);edge.intensity=1.06;
   rootScene.fog.color.set(0xffedd7);rootScene.fog.density=0;
   return
  }
  // Keep both islands clear by day. Only the distant ridges carry a sky tint.
  // The sea still compensates for the larger camera setback on portrait screens.
  const range=Math.hypot(view.x-view.tx,view.y-view.ty,view.z-view.tz);
  const dayScale=300/Math.max(300,range);
  rootScene.fog.density=.00148*(1-s.day);
  tint(rootScene.fog.color,0xb7e1fa,0xffaa78,0x163156,s);
  signFace.emissiveIntensity=.055+.52*l;
  for(const material of custom.values())material.emissiveIntensity=signFace.emissiveIntensity;
  for(const {earth,leaves,tier} of slopes){
   const air=[.052,.057,.118,.185][tier]*s.day+.03*d+.006*n;
   earth.emissive.set(0x7baed5).multiplyScalar(air);
   leaves.emissive.copy(earth.emissive);
   const contrast=1-Math.max(0,tier-1)*.12*s.day;
   earth.color.setScalar(contrast);leaves.color.setScalar(contrast)
  }
  rotors.forEach((hub,i)=>{hub.rotation.z=i*1.41-time*(1.025+.085*sin(i*3.86))-.11*sin(time*.78+i*.56)});
  tint(hemi.color,0xe0f3ff,0xffbd9b,0x93baff,s);tint(hemi.groundColor,0xf6ddc9,0xc18991,0x496193,s);
  hemi.intensity=1.87-.38*d-.76*n+opening*(.36*d+.79*n);
  tint(light.color,0xffedcd,0xffa354,0xabcbff,s);
  light.intensity=2.96-.61*d-1.48*n+opening*(.51*d+1.23*n);
  light.position.set(-20+56*s.wind,187-51*d-20*n,65+21*d);
  edge.position.set(6,7,-9);tint(edge.color,0xe4f6ff,0xffb354,0x80bfff,s);edge.intensity=1.04+d*.83+.91*n;
  yardGlow.color.setRGB(.37+.63*l,.43+.28*l,.38-.13*l);
  service.color.setRGB(1.,.207-.143*l,.056-.04*l);
  workLights.forEach(f=>f(.91*l));
  signals.forEach((f,i)=>f((.22+l*.8)*(.24+.76*Math.pow(.5+.5*cos(time*3.72+i*1.8),3))));
  coast.tick(time,s);water.update(time,s,coast.lantern.rotation.y,dayScale);
 }
 let lighting;
 function show(aspect,s,t=0,id=2,time=0,az=0,el=0,slot=0,view=null,phase=time/period,watch=time,width=Infinity){
  const room=view?.room??id,inside=room===1||room===0;
  const state=dispatch(2,id===2?t:0,id===2?slot:0,watch);
  outside.visible=!inside;rooms.update(inside?room:2,t,slot,aspect,time);
  if(!inside){
   // Anchor on the same ridge across aspect ratios, including narrow split views.
   const narrow=clamp((1.04-aspect)/.67),wide=clamp((aspect-1.6)/1.2);
   const x=230-102*narrow+32*wide;
   board.position.set(x,18*narrow,browZ(x));
   if(windFarm.userData.narrow!==narrow){
    windFarm.userData.narrow=narrow;
    for(const mast of windFarm.children){
     const u=mast.userData.ridgeX*(1-.45*narrow);
     mast.position.set(u,crest(u)-5,browZ(u));
     mast.scale.setScalar(mast.userData.baseScale*(1-.34*narrow))
    }
   }
   board.scale.setScalar(1-.17*narrow);
   animate(state,time)
  }
  const q=view||(inside?rooms.frame(aspect,id,t,slot,az,el,time):localView(director(aspect,s,t,id,az,el,state,width)));
  if(room===1)rooms.orient(q.rail);
  if(inside!==lighting){
   lighting=inside;
   if(inside){
    light.target.position.set(0,3,0);light.position.set(-4,8,7);
    Object.assign(light.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:100});
   }else{
    light.target.position.set(66,39,-40);light.position.set(-20,187,65);
    Object.assign(light.shadow.camera,{left:-205,right:205,top:149,bottom:-155,near:1,far:510});
   }
   light.shadow.normalBias=inside?.006:.046;
   light.shadow.camera.updateProjectionMatrix();light.target.updateMatrixWorld();
  }
  const sky=skyAt(phase);
  illuminate(sky,time,inside,ease(t,.47,.86),q);
  if(q.dockFocus){
   const focus=q.dockFocus;
   hemi.intensity+=focus*(.32+.46*sky.night);edge.intensity+=.48*focus;
   light.target.position.set(q.tx,q.ty,q.tz);light.target.updateMatrixWorld();
   const span=205-198*focus;
   Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span});
   light.shadow.normalBias=.046-.041*focus;light.shadow.camera.updateProjectionMatrix();lighting=undefined
  }
  if(!inside)landmarks[2].copy(crane.wrist.getWorldPosition(V())).y+=2;
  if(camera.view?.enabled)camera.clearViewOffset();
  // Optical zoom crops the original outdoor camera. A near plane for
  // a tabletop loses several centimetres of depth at the far island.
  // Reserve the foreground for the sea and keep close-ups on the old plane.
  const range=Math.hypot(q.x-q.tx,q.y-q.ty,q.z-q.tz);
  camera.near=inside||q.dockFocus||t>0?.28:clamp(Math.min(.45*q.y,(range-105)*.22),.28,64);
  camera.aspect=aspect;camera.fov=q.fov;camera.position.set(q.x,q.y,q.z);
  camera.lookAt(q.tx,q.ty,q.tz);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  dome.position.copy(camera.position);
  return state;
 }
 function resources(nodes){
  const found=new Set();
  for(const node of nodes)node.traverse(q=>{
   if(q.isInstancedMesh)found.add(q);
   if(q.isSkinnedMesh&&q.skeleton)found.add(q.skeleton);
   if(q.geometry)found.add(q.geometry);
   if(q.material)for(const m of Array.isArray(q.material)?q.material:[q.material]){
    found.add(m);
    for(const value of Object.values(m))if(value?.isTexture)found.add(value)
   }
  });
  return found
 }
 function mountPet(key,model){
  const target=mounts.get(key);
  if(!target||!(key==='maine'?model?.root:model?.mesh)?.isObject3D||typeof model.update!=='function')return null;
  const {anchor,keep,attach}=target;
  const old=anchor.children.filter(q=>q!==keep);
  attach(model);
  mounts.delete(key);
  anchor.remove(...old);
  if(key==='collie')cottages=solids(coast.island);
  petHits.length=0;
  // The old fur and shadow can share material or geometry with other pets.
  const live=resources([rootScene]);
  for(const item of resources(old))if(!live.has(item))item.dispose();
  const pet=animals.find(a=>a.p===anchor);
  if(key==='maine'&&!petSettings(key).name)pet.label='缅因猫';
  return pet
 }
 function release(){
  mounts.clear();
  freight.userData.doorMap?.dispose();
  resources([rootScene]).forEach(q=>q.dispose());light.shadow.dispose();
 }
 show(16/9,.365);
 return {scene:rootScene,bayTarget,harborAt,petAt,animals,mountPet,staff,loadTruck:staff.startLoad,finishLoading:time=>staff.settle(haulers,time),haulers,light,hemi,water,coast,rooms,freightBoxes,camera,show,release,crane,landmarks,allBoxes,rows,platform,belt,stats,crates,batch,yard:scene};
}
