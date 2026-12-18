import * as T from './three-r165.module.js'
import {clamp} from './motion.mjs'
import {localView,portPoint} from './coast.mjs'
export const twoDigits=n=>String(n).padStart(2,'0');
import {identity} from './i18n.mjs'
const cargoMark=identity.cargoMark||Array.from(identity.shortName.toUpperCase()).slice(0,2).join('');
export const cargoSerial=b=>cargoMark+'GU '+twoDigits(b.j+1)+twoDigits(40-b.i)+twoDigits(b.k+1);
export const MAX_ZOOM=160;
// Full-frame coordinates before the optical crop. Only the camera projection
// changes during a pan or pinch. Selection has no effect on a box's material.
export class CargoLens{
 constructor(crates){
  this.rows=Array.from({length:20},()=>Array.from({length:40},()=>[]));
  for(const b of crates)this.rows[b.j][b.i][b.k]=b;
  this.selected=this.rows[0][26][11];this.reset()
 }
 reset(){
  this.x=0;this.y=0;this.zoom=1;this.follow='';this.project=null;this.single=false;this.resetOrbit()
 }
 resetOrbit(){this.yaw=.48;this.pitch=.23;this.scale=1}
 get index(){return this.selected.i}
 get j(){return this.selected.j}
 select(i=this.index,k=this.selected.k,j=this.j){
  const c=this.rows[clamp(j,0,19)][clamp(i,0,39)];
  return this.selected=c[clamp(k,0,c.length-1)]
 }
 pan(dx,dy){
  if(this.single){
   this.yaw-=dx*5;this.pitch=clamp(this.pitch+dy*5,-1.47,1.47);
  }else{
   this.follow='';this.x=clamp(this.x-dx/this.zoom,-1.3,1.3);this.y=clamp(this.y-dy/this.zoom,-1.3,1.3)
  }
 }
 magnify(factor,u=0,v=0){
  if(this.single){this.scale=clamp(this.scale*factor,.65,4);return}
  const before=this.zoom;this.zoom=clamp(before*factor,1,MAX_ZOOM);
  this.x+=u*(1/before-1/this.zoom);this.y+=v*(1/before-1/this.zoom);
  if(this.zoom===1){this.x=this.y=0;this.follow=''}
 }
 view(a){
  const half=Math.tan(38*Math.PI/360),z=Math.max(2.38,3.98/a)/half;
  return localView({x:0,y:30,z:4+z,tx:0,ty:30,tz:4,fov:2*Math.atan(half/this.scale)*180/Math.PI})
 }
 crop(cam,weight=1){
  const r=1-weight*(1-1/this.zoom);
  cam.setViewOffset(cam.aspect,1,(.5+this.x*weight-.5*r)*cam.aspect,.5+this.y*weight-.5*r,cam.aspect*r,r)
 }
}
export function makeInspector(w){
 const lens=new CargoLens(w.crates),root=new T.Group();
 root.scale.copy(w.yard.scale);root.rotation.copy(w.yard.rotation);root.visible=false;
 w.yard.parent.add(root);
 const sensor=new T.PerspectiveCamera(),target=new T.Vector3(),v=new T.Vector3();
 function center(part){
  if(typeof part==='string'){
   w.crane[part].getWorldPosition(target);
   if(part==='grab')target.y-=1.4;
  }else target.copy(portPoint(part.x,part.y,part.z+1.074));
  const dist=-v.copy(target).applyMatrix4(sensor.matrixWorldInverse).z;
  v.copy(target).project(sensor);
  const height=Math.max(.5,dist)*2*Math.tan(sensor.fov*Math.PI/360);
  return {x:v.x*.5,y:-v.y*.5,width:height*sensor.aspect,height}
 }
 const rigging=new T.Group(),cargo=new T.Group(),cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,12);
 root.add(rigging);rigging.add(cargo);
 const paint=new T.MeshStandardMaterial({color:0xe45838,roughness:.65});
 const edge=new T.MeshStandardMaterial({color:0x9d462d,roughness:.7});
 const metal=new T.MeshStandardMaterial({color:0xc2cdc9,metalness:.38,roughness:.38});
 const black=new T.MeshStandardMaterial({color:0x192f32,roughness:.74});
 const gold=new T.MeshStandardMaterial({color:0xf9b13f,roughness:.62});
 const geom=(g,m,x,y,z,a,b,c)=>{
   const q=new T.Mesh(g,m);q.castShadow=true;q.receiveShadow=true;
   q.position.set(x,y,z);q.scale.set(a,b,c);cargo.add(q);return q;
 };
 const bar=(m,x,y,z,a,b,c)=>geom(cube,m,x,y,z,a,b,c);
 bar(paint,0,0,0,4.81,1.99,2.14);
 for(const side of [-1,1]){
  for(const s of [-1,1]){
   bar(edge,0,s*.967,side*1.07,4.82,.095,.082);
   bar(edge,2.37*s,0,side*1.07,.095,1.96,.075);
   bar(edge,2.379*s,side*.965,0,.097,.097,2.148);
   for(const v of [-1,1]){
    bar(metal,s*2.345,v*.953,side*1.096,.152,.113,.063);
    bar(black,s*2.345,v*.956,side*1.132,.085,.044,.014)
   }
  }
  for(let n=0;n<10;n++)bar(paint,side*2.412,0,(n-4.5)*.198,.055,1.8,.098);
  for(let n=0;n<23;n++)bar(paint,(n-11)*.198,side*.997,0,.081,.034,1.94);
  for(let n=0;n<11;n++){
   const x=side*(.142+n*.203);
   bar(edge,x,0,-1.078,.1,1.77,.035);
   bar(paint,x,0,1.085,.106,1.76,.04)
  }
  for(const l of [.19,2.01]){
   const x=side*l;
   geom(cylinder,metal,x,0,1.151,.027,1.83,.027);
   for(const y of [-.842,-.38,.35,.83]){
    bar(black,x,y,1.128,.126,.084,.057);bar(metal,x,y,1.162,.094,.069,.056)
   }
   bar(metal,x+side*(l<1?.18:-.18),-.52,1.185,.402,.042,.044);
   bar(gold,x,-.52,1.198,.083,.086,.041)
  }
  for(let n=0;n<4;n++){
   const y=(n-1.5)*.45;
   bar(metal,side*2.237,y,1.136,.174,.098,.039);
   bar(black,side*2.31,y,1.166,.037,.13,.048)
  }
 }
 bar(black,0,0,1.096,.045,1.9,.038);
 const projectModels=w.freightBoxes.map(b=>{
   const copy=b.load.clone(true);copy.position.set(0,-1.02,0);copy.visible=false;
   for(const door of b.doors)copy.children[b.load.children.indexOf(door)].rotation.y=0;
   rigging.add(copy);return {entry:b.entry,model:copy}
 });
 // Mirrored local X matches the port coordinates. Canvas lettering is
 // reversed once on upload so that it reads normally on the door.
 let redraw=()=>{};
 if(typeof document!=='undefined'){
  const cv=document.createElement('canvas');cv.width=1536;cv.height=614;
  const c=cv.getContext('2d'),texture=new T.CanvasTexture(cv);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const decal=new T.Mesh(new T.PlaneGeometry(4.79,1.915),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  decal.position.z=1.114;decal.scale.x=-1;cargo.add(decal);
  redraw=(b,entry)=>{
   c.clearRect(0,0,1536,614);
   const label=(t,x,y,size,fill='#fff5d8',font='Menlo,monospace')=>{
    c.fillStyle=fill;c.font='bold '+size+'px '+font;c.fillText(t,x,y)
   };
   c.fillStyle='#153b3a';c.fillRect(171,93,460,182);
   label(cargoMark,194,223,129,'#fff6db','Georgia');label(identity.shortName,413,172,Math.min(40,310/identity.shortName.length));label(identity.armMark.toUpperCase(),414,224,Math.min(40,310/identity.armMark.length),'#ffb75a');
   c.fillStyle='#163a38';c.fillRect(880,85,445,126);
   label(cargoSerial(b),904,144,51);label('22G1     /     PORT',907,187,27);
   c.fillStyle='#fcdda3';c.fillRect(885,359,210,119);
   label('Y Y  /  CARGO',899,391,21,'#1d3636');
   for(let i=0;i<35;i++)c.fillRect(900+i*5,406,(i*7+b.index)%4+1,51);
   c.fillStyle='#f8b634';c.fillRect(1164,353,128,127);
   label('2.6 m',1179,420,32,'#172a28');label('8’ 6”',1179,456,31,'#172a28');
   for(let n=0;n<6;n++)c.fillRect(1166+n*22,353,11,17);
   c.fillStyle='#ffce61';c.fillRect(181,353,91,99);label('!',213,431,75,'#1f3935');
   label('LIGHTHOUSE BAY',304,386,27);label('PORT  /  20 FT',304,431,26);
   texture.needsUpdate=true;
  }
 }
 // Matte display backdrop. Keep the isolated model clear of other rows.
 const studio=new T.Mesh(new T.PlaneGeometry(60,40),new T.ShaderMaterial({
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 p;void main(){float v=exp(-0.027*dot(p,p));float sh=exp(-.10*p.x*p.x-2.8*(p.y+3.)*(p.y+3.));gl_FragColor=vec4(mix(vec3(.045,.127,.146),vec3(.29,.443,.45),v)-.135*sh,1.);}'
 }));
 studio.position.set(0,30,-1);root.add(studio);
 const fill=new T.DirectionalLight(0xfff0d7,1.38);fill.position.set(-4,7,6);
 root.add(fill);
 let shown=-1;
 function apply(){
  const one=lens.single;
  // The separate turntable is entered only on explicit request. Zooming
  // never hides a row, the crane, the cables, vehicles or project loads.
  root.visible=one;w.yard.visible=!one;
  if(!one){
   sensor.copy(w.camera);
   if(lens.follow){
    const aim=center(lens.follow);
    lens.x=aim.x;lens.y=aim.y
   }
   lens.crop(w.camera);return
  }
  const b=lens.selected;
  for(const q of projectModels)q.model.visible=q.entry===lens.project;
  cargo.visible=!lens.project;
  if(shown!==b.index){
   shown=b.index;paint.color.setHex(b.c);edge.color.copy(paint.color).multiplyScalar(.69);redraw(b)
  }
  rigging.position.set(0,30,4);rigging.rotation.set(lens.pitch,lens.yaw,0,'XYZ')
 }
 // Only the active turntable clone is interactive. The backdrop and the
 // hidden models share the same coordinates and must never intercept a tap.
 function projectAt(ray){
  if(!root.visible||!lens.single||!lens.project)return null;
  const active=projectModels.find(q=>q.entry===lens.project&&q.model.visible);
  if(!active)return null;
  const hits=ray.intersectObject(active.model,true);
  return hits.some(({object})=>{
   for(let p=object;p;p=p.parent)if(!p.visible)return false;
   return true
  })?active.entry:null
 }
 function close(){root.visible=false;w.yard.visible=true;w.camera.clearViewOffset()}
 sensor.copy(w.camera);
 return {lens,root,rigging,center,apply,close,projectAt};
}
