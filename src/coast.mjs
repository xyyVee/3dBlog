import {meadowCollie} from './pets.mjs'
import {beacon,halo} from './sunlight.mjs';
import * as T from './three-r165.module.js';
import {clamp,mix,ease} from './motion.mjs';
export const ROT=.61;
export const coastX=222,coastZ=-103;
export function portPoint(x,y,z){
 return new T.Vector3(-x,y,z).applyAxisAngle(new T.Vector3(0,1,0),ROT)
}
export function localView(v){
 const a=portPoint(v.x,v.y,v.z),b=portPoint(v.tx,v.ty,v.tz);
 return {x:a.x,y:a.y,z:a.z,tx:b.x,ty:b.y,tz:b.z,fov:v.fov}
}
export function bayView(aspect,az=0,el=0,from=0){
 const narrow=clamp((2.44-aspect)/1.44);
 const d= Math.max(1,1.56/aspect), fit=clamp((2.55-aspect)/1.01)*(1-from);
 const high=clamp((1.63-aspect)/.63);
 const x=86-24*from+az*148;
 const ty=40-14*high+from*10;
 return {x, y:73+el*156+high*39-from*34,z:169*d+30*narrow-from*92+11*(1-from)+fit*(60+14*high*high+Math.max(0,1-aspect)*83),tx:58+narrow*17-from*83-fit*(3+3*high),ty,tz:-6-15*high+from*13,fov:46+5*narrow+5*high+from*8}
}
export function shorePoint(i){
 return i===2?portPoint(-16,49,4.6):i===1?new T.Vector3(185,46,-87):new T.Vector3(246,20,-90)
}
export function shoreView(a,i,az=0,el=0,near=0){
 const t=shorePoint(i),s=i===1;
 const r=(s?83:78)*Math.max(1,1.46/a)*(1-near*.71);
 return {x:t.x+r*((s?-.39:-.56)+az),y:(s?30:19)+r*(.09+el)-near*(s?15:6),z:t.z+r*.88,tx:t.x+3,ty:(s?28:14)-near*(s?11:2),tz:t.z,fov:46}
}
export function archipelago(h){
 const {scene,box,disc,mat,group,mesh,beam,pipe,rand,geo,V,add}=h;
 const {PI,sin,cos}=Math, TAU=2*PI;
 const white=0xfff0ce,roof=0xb54126,shade=0x203e49,red=0xe26937,pine=0x28594c,oak=0x995d3f,sand=0xf6d8a4,mint=0x4b8c81;
 const island=group(scene,coastX,0,coastZ);
 const glow=new T.MeshBasicMaterial({color:0xffe491}),lit=new T.MeshBasicMaterial({color:0xfff6cf});
 const rockG=geo('coastrock',()=>new T.DodecahedronGeometry(1,0)),leafG=geo('leaves',()=>new T.IcosahedronGeometry(1,0));
 function orb(p,c,r,x,y,z,sy=1,sz=1,rock=false){
  const q=mesh(p,rock?rockG:leafG,c,x,y,z);q.scale.set(r,r*sy,r*sz);q.rotation.y=rand()*6.28;return q
 }
 // Irregular shoreline built with concentric rings of rock, coral sand and meadow.
 const meadow=[];
 function bank(rad,color,y,thick,xx=0,zz=0){
  const geo=new T.BufferGeometry(),pts=[],ind=[];
  const N=84;
  for(let i=0;i<N;i++){
   const a=i/N*TAU,r=(1+.049*sin(3*a)+.035*sin(6*a-1)+.018*cos(13*a))*rad;
   for(const [f,v] of [[.82,y],[1,y-thick*.61],[1.025,y-thick]]){
    pts.push(xx+72*r*f*cos(a),v,zz+44*r*f*sin(a));
   }
   const j=i*3,k=(i+1)%N*3;
   ind.push(N*3,k,j);
   for(let b=0;b<=1;b++)ind.push(j+b,k+b,k+b+1,j+b,k+b+1,j+b+1)
  }
  pts.push(xx,y,zz);geo.setIndex(ind);geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.computeVertexNormals();
  const o=mesh(island,geo,color,0,0,0);meadow.push(o);
 }
 bank(1.055,0xe3bc86,1.5,4.7);bank(.99,sand,3.8,4.3);
 bank(.91,0x829342,6,3.6,-2,-2);bank(.80,0x91aa52,6.32,1.4,-5,-5);
 const rocks=[0x9a8b7b,0x777566,0xc3ac8a,0xc89770,0xa9a48c,0x655f59];
 for(let i=0;i<118;i++){
  const a=i/118*TAU;
  if(a>.23&&a<1.46)continue;
  const r=1+rand()*.082,sz=2+rand()*5;
  orb(island,rocks[i%6],sz,r*(70+4*sin(3*a))*cos(a),rand()*.7,r*43*sin(a),.6+rand()*.79,.94,true)
 }
 function tree(p,x,z,s,slim=false){
  const y=4.8;
  const t=group(p,x,y,z);t.scale.setScalar(s);
  disc(t,0x6a4830,.63,7.8,0,3.8,0,8,.55);
  const c=[0x124b41,0x284d40,0x436a35,0x506f36,0x347457][Math.floor(rand()*5)];
  if(slim){
   disc(t,c,2,11,0,7,0,9,.16);disc(t,0x446a38,1.35,6.7,0,10,0,9,.04)
  }else{
   for(let j=0;j<4;j++){
    const a=TAU*j/4+rand()*.66,x=2.01*cos(a),z=2.01*sin(a);
    beam(t,0x67452b,.21,[0,3,0],[x,6.1,z]);orb(t,c,2.95,x,6.9+rand()*1.42,z,.99,1)
   }
   orb(t,0x70863e,3.35,.8,9.43,.04,.86,1.13)
  }
 }
 for(let i=0;i<61;i++){
  let x=rand()*118-59,z=rand()*32-33;
  if((x/62)**2+(z/38)**2<1.03)tree(island,x,z,.59+rand()*1.23,rand()<.48)
 }
 for(const [x,z,r,n] of [[-53,4,1.03],[-49,15,.74],[-24,4,1.58,1],[-29,3,1.4],[-14,8,1.3,1],[-9,9,1.26],[0,13,1.15,1],[4,2,1.73],[43,8,1.42,1],[52,4,1.13],[48,13,.83],[57,-1,1.08,1],[6,14,.91,1],[-3,18,.62],[44,19,1.22,1]])tree(island,x,z,r,n);
 for(let i=0;i<90;i++){
  const a=rand()*3.14,x=58*cos(a),z=29*sin(a);
  if(x>4&&x<50)continue;
  const t=1+rand()*2.2;
  orb(island,[0x577330,0x567d3a,0x285f3f,0x69963f][i%4],t,x,5.3,z,.86,1);
  if(i%3===0)orb(island,i%2?0xd65453:0xf0ac50,t*.52,x,5.5+t*.57,z+.68,.57,.97);
 }
 for(let i=0;i<30;i++){
  let a=i/29;
  box(island,0xf2ce98,2.32,.16,2.63,-28+a*49,6.42,18-5*sin(5*a)).rotation.y=cos(5*a)*.33;
 }
 // Whitewashed, tapering lighthouse with an illuminated Fresnel lantern.
 const tower=group(island,-37,6,16);
 const row=(c,r,h,y,s=1)=>disc(tower,c,r,h,0,y,0,36,s);
 row(0x877566,9.2,2,0);row(white,8.48,3.6,2.11,.94);
 row(0xe4c498,8.16,.72,3.95);row(white,7.96,32,19.87,.64);
 for(const [y,r] of [[4.5,8],[31.7,5.78],[34.6,5.43]])row(0xcbb295,r,.31,y);
 for(let j=0;j<8;j++){
  const a=TAU*j/8,q=group(tower);q.rotation.y=a;
  for(let k=0;k<3;k++){
   let yy=9+k*9.5+(j%2)*2.2,zz=8.31-yy*.089;
   box(q,shade,1.18,2.64,.52,0,yy,zz);
   box(q,j%3?glow:mint,.64,1.93,.14,0,yy,zz+.31);
   box(q,white,1.65,.23,1.01,0,yy-1.42,zz);
  }
  beam(q,shade,.17,[0,32.2,5.2],[0,36,7.7]);
 }
 row(shade,7.95,1.28,36);row(white,7.65,.32,36.73);
 for(let j=0;j<32;j++){
  const a=j*TAU/32;disc(tower,shade,.098,2,7.65*sin(a),37.86,7.65*cos(a),6);
 }
 for(let y of [37.72,38.73]){const rr=mesh(tower,new T.TorusGeometry(7.68,.116,6,40),shade,0,y,0);rr.rotation.x=PI/2}
 row(red,5.3,1.28,37.52);row(glow,4.63,6.2,41.02);
 for(let j=0;j<12;j++){const a=j*TAU/12;disc(tower,shade,.25,6.8,4.89*sin(a),41.14,4.89*cos(a),8)}
 row(shade,5.09,.29,41.25);row(shade,6.43,.62,44.39);
 row(roof,6.51,4.74,46.94,.04);row(0xf4b944,.82,1,49.29);row(shade,.153,4.11,51.58);row(red,.42,.55,53.79);
 const lantern=group(tower,0,41,0);
 const lens=disc(lantern,lit,1.64,.94,0,0,4.85);lens.rotation.x=PI/2;
 function roofline(p,x,y,z,w,d,r,clr){
  const half=d*.5,a=Math.atan2(r,half);
  for(const s of [-1,1]){
   const plate=box(p,clr,w,.7,Math.hypot(r,half),x,y+r*.5,z+s*half*.5);plate.rotation.x=s*a;
   box(p,0x743c2e,w,.62,.48,x,y-.12,z+s*half);
   for(let i=1;i<w;i+=1.35){
    beam(p,0xdb713d,.114,[x-w/2+i,y+.31,z+s*half],[x-w/2+i,y+r+.32,z])
   }
  }
  box(p,0xf09959,w+.18,.53,.78,x,y+r+.24,z);
 }
 const library=group(island,-24,5.4,16);
 library.rotation.y=-.31;
 box(library,0xc1aa82,21,1.24,15,0,.32,0);box(library,oak,19,8,13,0,4.5,0);
 box(library,glow,18,6.4,.51,0,4.66,6.5);
 for(let j=-4;j<=4;j++)box(library,shade,.36,7.2,.68,j*2.08,4.63,6.74);
 for(let j=0;j<3;j++)box(library,shade,18,.18,.61,0,2.34+j*2.32,6.76);
 roofline(library,0,8.8,0,21,15,3.26,0x305b54);
 const glass=new T.MeshBasicMaterial({color:0x34616a});
 const house=group(island,24,6,10);house.rotation.y=-.57;
 function windowAt(x,y,z,w){
  box(house,oak,w+.38,4.22,.25,x,y,z);
  box(house,glass,w,3.82,.38,x,y,z+.08);
  for(let j of [-1,1])box(house,mint,w*.29,4.1,.19,x+j*(w*.64+.28),y,z+.15);
  box(house,white,.21,4,.28,x,y,z+.31);box(house,white,w,.19,.28,x,y+.55,z+.31);
 }
 box(house,0xf7dfab,30,1,21,0,.25,0);
 box(house,white,25,9.2,15,0,5,0);
 box(house,0xf5dfb2,16,6.3,12,-2,12,-.87);
 for(let i=-1;i<=1;i++)windowAt(i*5-2,12,5.17,2.4);
 for(let i=-2;i<=2;i++)windowAt(i*4.68,4.9,7.51,2.56);
 roofline(house,0,8.6,0,29,19,2.75,0xbf4f2c);roofline(house,-2,15,-.9,18.3,14.4,3.91,0xb9482b);
 box(house,white,2.07,6.3,2.3,3.41,16.22,-1.7);box(house,roof,2.62,.76,2.77,3.41,19.61,-1.7);
 box(house,oak,29,.7,6,0,1,10);
 for(let i=-3;i<=3;i++)box(house,white,.56,6,.56,i*4.21,4.31,12.05);
 box(house,0xcc5733,28,.41,5,0,7.28,10.36).rotation.x=.12;
 for(let j=0;j<9;j++)orb(house,j%2?0xc14b5e:0x5c893d,1.26,10+rand()*3,2+rand()*5,11+rand(),1.1,1);
 for(let i=0;i<4;i++){box(house,sand,6-i*.52,.31,1,0,1.2-.34*i,13.3+i*.95)}
 const pier=group(island,13,2.04,33);pier.rotation.y=-.31;
 for(let i=0;i<34;i++){
  box(pier, i%3?0xab7144:0xd5995e,5,.34,1,0,0,i*1.03-9);
  if(i%4===0)for(let f of [-1,1]){disc(pier,oak,.33,6.2,2.37*f,-1.2,i*1.03-9,9);disc(pier,white,.35,.47,2.37*f,1.9,i*1.03-9,9)}
 }
 for(let j=0;j<2;j++){
  const x=26+j*10,z=30-j*4;
  disc(island,white,.125,6,x,5.7,z,9);disc(island,j?0xffab5b:white,3.36,1.54,x,8.86,z,12,.06);
  for(let f of [-1,1])box(island,0xffeee0,1.71,.43,4.11,x+f*2.4,4.21,z+1.23).rotation.y=-.31
 }
 // Interpolate the actual bank triangles under each paw. Index them before
 // batching so each query visits only the small patch around the foot.
 const patches=new Map(),cell=x=>Math.floor(x/2);
 for(const {geometry:{index,attributes:{position}}} of meadow){
  for(let i=0;i<index.count;i+=3){
   const a=V().fromBufferAttribute(position,index.getX(i));
   const b=V().fromBufferAttribute(position,index.getX(i+1));
   const c=V().fromBufferAttribute(position,index.getX(i+2));
   if(Math.max(a.y,b.y,c.y)<4)continue;
   const e=b.clone().sub(a),f=c.clone().sub(a),det=e.x*f.z-e.z*f.x;
   if(Math.abs(det)<1e-10)continue;
   const tri={a,e,f,det};
   for(let j=cell(Math.min(a.z,b.z,c.z));j<=cell(Math.max(a.z,b.z,c.z));j++)
    for(let k=cell(Math.min(a.x,b.x,c.x));k<=cell(Math.max(a.x,b.x,c.x));k++){
     const id=j*128+k;
     if(!patches.has(id))patches.set(id,[]);
     patches.get(id).push(tri)
    }
  }
 }
 function ground(x,z){
  let y=3.8;
  const list=patches.get(cell(z)*128+cell(x));
  if(list)for(const {a,e,f,det} of list){
   const dx=x-a.x,dz=z-a.z,u=(dx*f.z-dz*f.x)/det,v=(dz*e.x-dx*e.z)/det;
   if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001)y=Math.max(y,a.y+u*e.y+v*f.y)
  }
  return y
 }
 const collie=meadowCollie(island,h,ground);
 // Passenger launch on an open channel, with two tapering V-shaped wakes.
 const boat=group(scene);
 const hull=disc(boat,shade,1.83,1.74,0,0,0,14,1.38);hull.scale.z=5.28;
 box(boat,white,4.22,.78,11.67,0,1,0);box(boat,white,3.55,2.5,7.2,0,2.11,-.18);
 box(boat,glass,3.64,1.1,7.33,0,2.54,-.22);
 for(let j=-3;j<=3;j++)box(boat,white,3.71,1.14,.14,0,2.57,j);
 box(boat,red,4,.38,8,0,3.49,-.19);
 box(boat,white,2.03,1.43,2.51,0,4.32,.74);disc(boat,shade,.085,2.64,0,5.23,1.21,8);
 // Wheelhouse, handrails and navigation lights are also seen at bow level.
 box(boat,shade,2.24,.17,2.74,0,5.08,.74);
 box(boat,glass,2.06,.76,2.54,0,4.52,.74);
 for(const x of [-.968,0,.968])box(boat,white,.08,.8,.09,x,4.51,2.02);
 for(const x of [-1.56,0,1.56])box(boat,white,.094,1.15,.09,x,2.55,3.46);
 for(const f of [-1,1]){
  const rail=f*1.94;
  for(const z of [-5.46,3.67,4.76,5.44])disc(boat,white,.044,.83,rail,1.8,z,8);
  box(boat,white,.09,.09,11,rail,2.2,0);
  disc(boat,f===1?0x179178:0xea4b22,.12,.19,.95*f,5.24,1.72,12);
  box(boat,shade,.21,.23,1.14,rail,1.16,4.82);
  const horn=disc(boat,0xd18c33,.082,.55,f*.4,5.34,1.48,18,2.33);
  horn.rotation.x=PI/2;
  disc(boat,shade,.151,.02,f*.4,5.34,1.758,18).rotation.x=PI/2;
  disc(boat,shade,.175,.84,rail,1.13,5.22,10);
 }
 for(const y of [1.73,2.2])box(boat,white,3.92,.074,.075,0,y,5.44);
 box(boat,red,4.24,.18,11.69,0,.87,0);
 const buoy=group(boat,0,1.94,5.56);
 mesh(buoy,geo('life-ring',()=>new T.TorusGeometry(.481,.134,10,40)),red,0,0,0);
 for(let i=0;i<4;i++){
  const band=mesh(buoy,geo('life-band',()=>new T.TorusGeometry(.481,.141,10,8,.35)),white,0,0,0);
  band.rotation.z=i*PI/2-.175
 }
 const wake=group(boat);wake.userData.skipPick=true;
 for(let f of [-1,1])for(let i=0;i<30;i++){
  const b=box(wake,i%3?0xdefef3:0x8cdfd5,(30-i)*.043,.05,1.9,f*(1.84+.272*i)+.013*i*i,-.41,-5-i*1.34);b.rotation.y=-f*.199-i*.011;
  b.castShadow=false;
 }
 // Each wing has a shoulder and a folding wrist. Vary lift/glide intervals
 // along a curved path rather than rotating rigid silhouettes in place.
 const gulls=[];
 const breast=new T.MeshBasicMaterial({color:0xfff9ea}),tips=new T.MeshBasicMaterial({color:0x263e52});
 function wingPanel(p,verts,c){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();
  const part=mesh(p,g,c,0,0,0);part.castShadow=false;return part
 }
 breast.side=tips.side=T.DoubleSide;
 for(let j=0;j<10;j++){
  const g=group(scene),wings=[];
  const hull=mesh(g,geo('gull-body',()=>new T.SphereGeometry(1,9,6)),breast,0,0,0);hull.scale.set(.205,.172,.71);
  const head=mesh(g,hull.geometry,breast,0,.112,.52);head.scale.setScalar(.168);
  const bill=disc(g,0xdc8531,.083,.32,0,.096,.76,6,.12);bill.rotation.x=PI/2;
  for(const s of [-1,1]){
   const wing=group(g),tip=group(wing,1.04,.21,.03);wing.scale.x=s;
   wingPanel(wing,[[.02,0,.27],[1.04,.21,.27],[1.04,.21,-.19],[.04,0,-.47]],breast);
   wingPanel(tip,[[0,0,.24],[.79,-.08,-.09],[.79,-.08,-.38],[0,0,-.22]],breast);
   wingPanel(tip,[[.79,-.08,-.09],[1.49,-.18,-.71],[1.32,-.17,-.68],[.79,-.08,-.38]],tips);
   wingPanel(g,[[0,0,-.32],[.41,.03,-.94],[.30,.04,-1.03],[0,0,-.89]],breast);
   wings.push({wing,tip})
  }
  g.scale.setScalar(j<7?1.44+.25*cos(j*2.7):1.74);
  gulls.push({g,wings})
 }
 let startled=null,absent=false,meeting=0,lastTurn=null;
 function setAbsent(value){
  absent=value;startled=null;
  gulls.forEach(({g})=>g.visible=!absent)
 }
 function scatter(t,instant=false){
  if(absent||startled!==null)return;
  if(instant)setAbsent(true);else startled=t
 }
 function flight(t,sky){
  if(absent)return;
  if(startled!==null&&t-startled>=2.15){setAbsent(true);return}
  breast.color.setRGB(.080+.46*sky.night,.114+.47*sky.night,.157+.53*sky.night);
  gulls.forEach(({g,wings},j)=>{
   const near=j>=7;
   const a=t*(near?.147:.104)+j*.095+(near?1.83:-.29);
   const cx=near?69:102,cz=near?1:-76,rx=near?107:127,rz=near?46:67;
   const bank=sin(a)*.23+cos(t*.91+j*.77)*.115;
   const dt=startled===null?0:Math.max(0,t-startled-(j%5)*.043);
   const alarm=ease(dt,0,.23),veer=j%2?1:-1;
   const phase=t*(5.8+.15*j)+j*1.72+dt*6.8;
   const flap=sin(phase),beat=mix(.12+.88*ease(sin(1.03*t+j*.94),-.47,.53),1,alarm);
   const transit=near?ease(-sin(a),.25,.78)*ease(-cos(a),.04,.46):0;
   g.position.set(cx+rx*sin(a),transit*46+(near?82:75)+7.3*cos(1.24*j)+3.6*sin(.64*t+j*.37)+2.4*sin(2*a)+.17*flap*beat,
     cz+rz*cos(a)-j*1.88);
   g.rotation.order='YXZ';g.rotation.set(-.04-.043*cos(t*.64+j*.37),Math.atan2(rx*cos(a),-rz*sin(a)),bank);
   if(dt){
    const escape=dt*alarm;
    g.position.x+=veer*escape*(19+j*3.1);
    g.position.z-=escape*(12+6*(j%3));
    g.position.y+=escape*(23+dt*38+5*(j%4));
    g.rotation.x-=alarm*.64;g.rotation.z+=veer*.45*alarm;
    g.rotation.y+=alarm*veer*.91;
    g.visible=dt<1.92;
    g.scale.setScalar((near?1.74:1.44+.25*cos(j*2.7))*(1-ease(dt,1.28,1.92)))
   }else g.scale.setScalar(near?1.74:1.44+.25*cos(j*2.7));
   for(const {wing,tip} of wings){
    wing.rotation.z=.122+flap*beat*.62;
    tip.rotation.z=-.29+beat*.48*sin(phase-.88);
    tip.rotation.y=.035+.17*beat*(1-flap)
   }
  })
 }
 const marks=[house,tower];
 const updateLamp=beacon(lantern),lights=[];
 for(let j=0;j<6;j++){
   const l=group(pier,j%2?2.36:-2.36,2,1.03*(4+4*j)-9);
   disc(l,glow,.32,.49,0,.01,0,10);lights.push(halo(l,0,.4,0,4.7,0xffb44b))
 }
 lights.push(halo(library,0,4.9,7.23,31,0xffad43),halo(house,-3,6,12.41,32,0xffbb60),
   halo(house,4,12,6.1,21,0xffb350),halo(boat,0,3.8,2,8,0xffad53));
 const redTip=halo(tower,0,54.29,0,9,0xff3838);
 return {boat,island,collie,lantern,marks,gulls,setAbsent,scatter,get fleeing(){return absent||startled!==null},
  meet(amount){meeting=clamp(amount)},
  tick(t,sky){
  const u=t*.116+.23;
  updateLamp(t,sky);flight(t,sky);collie.tick(t);
  const n=sky.lamps;
  glow.color.setRGB(.91+.09*n,.78-.205*n,.45-.323*n);
  glass.color.setRGB(.036+.957*n,.135+.398*n,.165-.036*n);
  lights.forEach((f,i)=>f(n*(i<6?.85:.44)));
  redTip(.21+.73*Math.pow(.5+.5*cos(t*3.1),4));
  // Leave the regular circuit by its tangent, steer clear of the quay,
  // then line the bow up with the incoming camera on the open channel.
  const heading=Math.atan2(-12*sin(u),39*cos(u)),delta=-.14-heading;
  let turn=Math.atan2(sin(delta),cos(delta));
  // Keep the chosen side of the turn if the route crosses due south.
  if(lastTurn!==null)turn+=TAU*Math.round((lastTurn-turn)/TAU);
  lastTurn=meeting?turn:null;
  const curve=meeting*(1-meeting)**2*28;
  boat.position.set(132+12*cos(u)*(1-meeting)+curve*sin(heading),-1.34+.16*sin(2*t),
   mix(-8+39*sin(u),62,meeting)+curve*(cos(heading)-1));
  boat.rotation.y=heading+turn*ease(meeting,0,.54);
  boat.rotation.z=.053*sin(2.31*t)*(1-.55*meeting);
  wake.scale.setScalar(1-ease(meeting,.52,.94));
  wake.position.z=-5*(1-wake.scale.z);wake.visible=meeting<.94;
 }}
}

// Screen coordinates stay in CSS pixels. Each point follows its physical
// landmark without changing apparent size when the camera moves.
export function bayLights(world,w,h,time){
 const project=p=>{
  p.project(world.camera);
  return {x:(1+p.x)*w/2,y:(1-p.y)*h/2};
 };
 const [house,tower]=world.coast.marks;
 const roof=project(house.localToWorld(new T.Vector3(-2,19.7,-.9)));
 const lamp=project(tower.localToWorld(new T.Vector3(0,54.1,0)));
 const arm=world.crane.elbow.getWorldPosition(new T.Vector3());
 arm.y+=8.2;
 const joint=project(arm);
 // In wide windows the elbow can leave the frame. Slide along the visible
 // upper link until there is room above it for the point.
 if(joint.y<42){
  const shoulder=project(world.crane.turret.getWorldPosition(new T.Vector3()));
  const k=clamp((42-joint.y)/Math.max(1,shoulder.y-joint.y));
  joint.x=mix(joint.x,shoulder.x,k);joint.y=mix(joint.y,shoulder.y,k);
 }
 return [roof,lamp,joint].map((p,id)=>{
  const phase=time*2.15+id*2.0944;
  return {x:clamp(p.x,18,w-18),y:clamp(p.y-17-1.6*Math.sin(phase),18,h-72),
    pulse:.5+.5*Math.sin(phase-.65)};
 });
}
