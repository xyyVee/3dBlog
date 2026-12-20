import * as T from './three-r165.module.js'
import {clamp,ease,mix} from './motion.mjs'

export function petSettings(key){
 return (typeof PETS!=='undefined'&&PETS[key])||{}
}

export function adjustPet(pet,changes){
 const settings=petSettings(pet.key),{scale,yaw,sound,note,name}=changes;
 if(Number.isFinite(scale))settings.scale=clamp(scale,.5,1.5);
 if(Number.isFinite(yaw))settings.yaw=clamp(yaw,-180,180);
 if(['bark','meow','mew','none','custom'].includes(sound))pet.sound=settings.sound=sound;
 if(pet.key==='silver'&&typeof note==='boolean')settings.note=note;
 if(typeof name==='string'&&name.trim()&&[...name.trim()].length<=24&&!/[<>|\p{Cc}\p{Zl}\p{Zp}\p{Cs}]/u.test(name))
  pet.label=settings.name=name.trim()
}

function fitPet(anchor,settings,size,angle){
 anchor.scale.setScalar(size*(settings.scale??1));
 anchor.rotation.y=angle+(settings.yaw??0)*Math.PI/180
}

function addPetModel(anchor,model){
 const object=model.root||model.mesh;
 if(model.face)anchor.userData.eyeAnchor=model.face;
 if(model.custom)object.traverse(node=>{
  if(node.isMesh){node.userData.live=true;node.userData.petTarget=true}
 });
 anchor.add(object)
}

// A sparse configuration may have just one external model, including offline.
export function createPetQueue(load,attach,keys=['maine','silver','collie'],failed){
 const pending=new Set(keys);
 async function start(key){
  if(!pending.delete(key))return;
  try{
   const model=await load(key);
   if(model)attach(key,model);
   else failed?.(key)
  }catch(error){failed?.(key);console.warn('Keeping lightweight '+key,error)}
 }
 let last;
 return room=>{
  if(last===room||!pending.size)return;
  last=room;
  if(room===0){start('maine');start('silver')}
  else if(room!==1)start('collie')
 }
}

// Features are local to the head, so a blink or a glance never slides off the face.
function petKit(h){
 const {geo,mesh,group,disc}=h;
 const round=geo('coat',()=>new T.SphereGeometry(1,14,10));
 function fur(p,paint,x,y,z,w,v=w,d=w,roll=0){
  const piece=mesh(p,round,paint,x,y,z);
  piece.scale.set(w,v,d);piece.rotation.z=roll;return piece
 }
 function floor(p,x,z,w,d){
  const mat=new T.MeshBasicMaterial({color:0x301b13,transparent:true,opacity:.105,depthWrite:false});
  for(let i=0;i<3;i++){
   const shadow=fur(p,mat,x,.006+i*.003,z,w*(1-.15*i),.003,d*(1-.14*i));shadow.castShadow=false
  }
 }
 return {floor}
}

// Two little portrait sculptures. All markings are part of the curved coat,
// so the tabby pattern follows each turn of the head.
export function verandaCats(table,h){
 const leftSettings=petSettings('maine'),rightSettings=petSettings('silver');
 const showLeft=leftSettings.model!=='off',showRight=rightSettings.model!=='off';
 if(!showLeft&&!showRight)return {fit(){},tick(){}};
 const {group,mesh,geo,V}=h,{floor}=petKit(h);
 const {sin,cos,PI,exp,abs,sqrt}=Math;
 const cream=0xfff7e9,white=0xfffdf4,grey=0x9ca1ac,pearl=0xe6e1d9;
 const navy=0x132d51,blue=0x92b5e3;
 const plush=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
 const shine=new T.MeshBasicMaterial({color:0xfffdf7});
 const softSphere=geo('porcelain',()=>new T.SphereGeometry(1,18,12));
 const detail=geo('cat detail',()=>new T.SphereGeometry(1,10,7));
 const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.354});
 function oval(p,c,x,y,z,a,b=a,d=a){
  const q=mesh(p,a<.23?detail:softSphere,c,x,y,z);q.scale.set(a,b,d);return q
 }
 // Sculpt a unit ball and colour its surface in the same pass.
 function form(p,x,y,z,w,b,d,sculpt,n=32){
  const g=new T.SphereGeometry(1,n,n/2),pos=g.attributes.position;
  const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3),v=V(),c=new T.Color();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);sculpt(v,c);
   pos.setXYZ(i,v.x,v.y,v.z);colors.setXYZ(i,c.r,c.g,c.b)
  }
  g.setAttribute('color',colors);g.computeVertexNormals();
  // Share the normals at the longitude seam and at the poles.
  for(let j=0;j<=n/2;j++){
   const k=j*(n+1),pole=j===0||j===n/2;
   if(pole)v.set(0,j?-1:1,0);
   else v.fromBufferAttribute(g.attributes.normal,k).add(V().fromBufferAttribute(g.attributes.normal,k+n)).normalize();
   for(let i=0;i<=n;i+=pole?1:n)g.attributes.normal.setXYZ(i+k,v.x,v.y,v.z)
  }
  const q=mesh(p,g,plush,x,y,z);q.scale.set(w,b,d);q.userData.live=true;return q
 }
 // A swept, tapered stroke. Used at very different scales for whiskers,
 // embroidered seams and the full continuous curl of each tail.
 function sweep(p,c,points,r,coat){
  const path=new T.CatmullRomCurve3(points.map(a=>V(...a)));
  const steps=coat?48:Math.max(8,points.length*3),sides=coat?18:6;
  const g=new T.TubeGeometry(path,steps,1,sides,false);
  const pos=g.attributes.position,norm=g.attributes.normal,v=V(),center=V();
  const colors=coat?new T.BufferAttribute(new Float32Array(pos.count*3),3):null;
  for(let i=0;i<=steps;i++){
   const t=i/steps,rad=typeof r==='function'?r(t):r;
   path.getPointAt(t,center);
   for(let j=0;j<=sides;j++){
    const k=i*(sides+1)+j;
    v.fromBufferAttribute(norm,k);
    if(coat){const col=coat(t,v);colors.setXYZ(k,col.r,col.g,col.b)}
    v.multiplyScalar(rad).add(center);pos.setXYZ(k,v.x,v.y,v.z)
   }
  }
  if(coat){g.setAttribute('color',colors);g.computeVertexNormals()}
  return mesh(p,g,coat?plush:c,0,0,0)
 }
 const shade=new T.Color();
 function dye(c,color,k){return c.lerp(shade.set(color),clamp(k))}
 const bell=(a,w)=>exp(-(a*a)/(w*w));
 // Each wisp follows the coat in the local frame of the underlying surface.
 // It shares the root's normals and colour, with only the tip catching more light.
 let seed=8735;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function groom(skin,kind,density,length,baseY){
  const g=skin.geometry,ix=g.index,{position,normal,color}=g.attributes;
  const pos=[],ns=[],rgb=[],root=V(),n=V(),flow=V(),width=V(),tip=V(),col=V(),scale=skin.scale;
  const a=V(),b=V(),c=V(),tmp=V(),tmp2=V(),mid=V();
  function add(p,k){
   // Trim individual wisps at the contact plane, in the local coat frame.
   // Their parent scales vertically as the cat breathes, keeping the roots planted.
   const y=baseY===undefined?p.y:Math.max(p.y,-baseY-skin.position.y);
   pos.push(p.x,y,p.z);ns.push(n.x,n.y,n.z);rgb.push(col.x*k,col.y*k,col.z*k)
  }
  for(let i=0;i<ix.count;i+=3){
   const ia=ix.getX(i),ib=ix.getX(i+1),ic=ix.getX(i+2);
   a.fromBufferAttribute(position,ia).multiply(scale);b.fromBufferAttribute(position,ib).multiply(scale);c.fromBufferAttribute(position,ic).multiply(scale);
   const area=tmp.subVectors(b,a).cross(tmp2.subVectors(c,a)).length()*.5;
   const count=Math.floor(area*density+rnd());
   for(let j=0;j<count;j++){
    const u=sqrt(rnd()),v=rnd(),A=1-u,B=u*(1-v),C=u*v;
    root.copy(a).multiplyScalar(A).addScaledVector(b,B).addScaledVector(c,C);
    const {x,y,z}=root;
    if(z<-.24&&(kind==='face'||kind==='ruff')&&rnd()<ease(-z,.24,2.42))continue;
    n.fromBufferAttribute(normal,ia).multiplyScalar(A).addScaledVector(tmp.fromBufferAttribute(normal,ib),B)
     .addScaledVector(tmp.fromBufferAttribute(normal,ic),C).divide(scale).normalize();
    if(color)col.fromBufferAttribute(color,ia).multiplyScalar(A).addScaledVector(tmp.fromBufferAttribute(color,ib),B)
     .addScaledVector(tmp.fromBufferAttribute(color,ic),C);
    else {const tint=skin.material.color;col.set(tint.r,tint.g,tint.b)}
    let len=length*(.45+.73*rnd());
    if(kind==='ruff'||kind==='face'){
     const side=ease(abs(x),1.68,3.98);
     const brow=ease(y,.14,1.8);
     if(z>1.8&&abs(x)<2.36&&y<1.09&&y>-1.9)continue;
     flow.set(x*.41,.14+1.6*brow-side*1.14-ease(-y,0,1.7),-.54);
     len*=.325+.28*brow+side*(kind==='ruff'?1.23:.86)+.36*ease(-y,.74,2.38)
    }else if(kind==='ear'){flow.set(x*.72,1.4,-.23);len*=.34+ease(y,1.2,3.3)}
    else if(kind==='silver'){
     flow.set(-1.11,-.93+.37*ease(y,0,2.77),-.25);
     len*=.918+.272*ease(y,.14,3.54)
    }else if(kind==='tail')flow.set(.7,-.4,-.19);
    else if(kind==='bib')flow.set(.33*x,-1.55,.61);
    else flow.set(-.37,-1,-.38);
    flow.x+=.34*(rnd()-.5);flow.y+=.23*(rnd()-.5);
    flow.addScaledVector(n,-flow.dot(n)).normalize();
    width.crossVectors(flow,n).normalize().multiplyScalar((.023+.041*rnd())*Math.min(1,len*9));
    if(!n.lengthSq())continue;
    root.addScaledVector(n,-.009);
    tip.copy(root).addScaledVector(flow,len).addScaledVector(n,.019+len*(.12+.244*rnd()));
    mid.copy(root).lerp(tip,.42).addScaledVector(n,.015+len*.091);
    const shade=(kind==='face'||kind==='silver'?.829:.754)+rnd()*.401;
    add(tmp.copy(root).sub(width),shade*.98);add(tmp.copy(root).add(width),shade*.994);
    add(tmp.copy(mid).lerp(tip,.81),shade*1.06);
   }
  }
  const hair=new T.BufferGeometry();
  for(const [key,data] of [['position',pos],['normal',ns],['color',rgb]])hair.setAttribute(key,new T.Float32BufferAttribute(data,3));
  const strands=mesh(skin.parent,hair,coatHair,skin.position.x,skin.position.y,skin.position.z);
  strands.rotation.copy(skin.rotation);strands.userData.live=true;strands.castShadow=false;strands.name='Guard hairs'
 }
 const coatHair=new T.MeshStandardMaterial({vertexColors:true,roughness:.98,side:T.FrontSide});
 function velvetEar(head,s,tabby){
  const ear=group(head,2.21*s,1.824,-.33);ear.rotation.y=s*.39;
  const shell=form(ear,0,0,0,1.667,1,1.195,(v,c)=>{
   const t=(v.y+1)/2,u=v.x,front=v.z;
   const width=1.414-(tabby?1.097:1.027)*t;
   v.x=u*width+s*(t-.25)*(tabby?1.066:1.298);
   v.y=-1.24+t*(tabby?4.711:4.222);
   v.z=front*width*.91-.18*t+.42;
   const inset=ease(front,.44,.794)*ease(t-.046*u*u,.24,.51)*(1-ease(t,.866,.995));
   v.z-=.71*inset;
   c.set(tabby?0x737170:0xc2bbb4);dye(c,cream,ease(front,.11,.62)*.82);
   dye(c,0xc69686,inset);dye(c,0x714842,inset*(1-t)*1.17)
  },40);
  groom(shell,'ear',19,tabby?.276:.149);
  for(let i=0;i<12;i++){
   const k=rnd(),yy=.34+1.48*k,l=.38+.754*rnd();
   sweep(ear,i%4?0xf0e4d7:0xd9c8b7,[[s*(1.405-.074*k),yy,.571-.147*k],[s*(1.19-.26*k),yy+.247*rnd(),.775-.14*k],[s*(1.42-.19*k-l),yy+.174+.612*rnd(),.677-.21*k]],t=>.012*(1-t))
  }
  return ear
 }
 // Eyelids, irises and glints ride the same surface. Invert the cheek
 // profile once when building the eye, so its corners meet the face.
 function cheekWidth(b){return 1+.044*bell(b+.264,.39)-.053*b-.066*ease(b,.11,.6)}
 function browHeight(b){return b*(1-.063*bell(b-.341,.485))}
 function faceDepth(a,b,f){
  return f*(1+ease(f,-.09,.57)*(.106*bell(a,.177)*bell(b+.05,.416)+.2*bell(a,.142)*bell(b+.277,.209)
   +.087*bell(a,.379)*bell(b+.384,.213)-.047*bell(a-.35,.183)*bell(b-.108,.198)))
 }
 function frontAt(x,y){
  let b=y/3.492;
  for(let i=0;i<4;i++)b+=y/3.492-browHeight(b);
  const a=abs(x)/(4.01*cheekWidth(b));
  return 3.112*faceDepth(a,b,sqrt(Math.max(0,1-a*a-b*b)))
 }
 function catEye(head,s,tabby){
  const lens=group(head),lid=group(head);
  lens.name='Open eye';lid.name='Closed eye';
  const w=56,h=28,num=(w+1)*(h+1),ix=[];
  const surface=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(num*3),3).setUsage(T.DynamicDrawUsage);
  const rgb=new T.BufferAttribute(new Float32Array(num*3),3);
  const c=new T.Color(),x0=1.417*s;
  function edge(u){return .158+.082*u-.113*(1-u*u)}
  function at(u,y){
   const x=x0+s*u*.776;
   return [x,y,frontAt(x,y)+.026]
  }
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const k=j*(w+1)+i,u=2*i/w-1,t=2*j/h-1;
   const arc=(1-u*u)**.736;
   const y=.207+.133*u+arc*t*(t>0?.592:.51);
   const [x,,z]=at(u,y);
   pos.setXYZ(k,x,y,z+.321*(1-u*u)*(1-t*t));
   const a=Math.atan2(y-.213,x-x0);
   c.set(tabby?0x939f62:0x91a497);
   dye(c,tabby?0xe1c579:0xc9d99d,ease(-t,-.35,.766)*.712);
   c.multiplyScalar(.964+.113*sin(a*37)+.067*cos(a*71)+.046*sin(a*107));
   dye(c,0x423931,ease(t,.126,.904)*.87);
   dye(c,0x151b1c,1-ease(Math.hypot((u+.058)/.395,(y-.214)/.529),.886,1.036));
   dye(c,0x352923,ease(abs(t),t>0?.731:.825,1)+ease(abs(u),.796,.97));
   rgb.setXYZ(k,c.r,c.g,c.b);
   if(i<w&&j<h){
    const l=k+w+1;
    if(s>0)ix.push(k,k+1,l,l,k+1,l+1);
    else ix.push(k,l,k+1,l,l+1,k+1)
   }
  }
  surface.setAttribute('position',pos);surface.setAttribute('color',rgb);surface.setIndex(ix);
  surface.computeVertexNormals();
  const skin=mesh(lens,surface,glass,0,0,0);skin.userData.live=true;
  const full=pos.array.slice(),shutZ=Array.from({length:w+1},(_,i)=>{
   const u=2*i/w-1;return at(u,edge(u))[2]
  });
  const curve=[-.993,-.71,-.33,0,.382,.74,.98].map(u=>at(u,edge(u)));
  sweep(lid,0x453731,curve,t=>.008+.063*sin(PI*t));
  const glints=[[-.163,.165,.078],[.084,.071,.032]].map(([x,y,r])=>{
   const i=Math.round(w*(1+x*s/.776)/2),j=Math.round(h*(1+y/.592)/2);
   return {dot:oval(lens,shine,0,0,0,r,r*.973,r*.38),index:j*(w+1)+i}
  });
  let previous=-1;
  return open=>{
   if(previous===open)return;
   previous=open;lens.visible=open>.095;lid.visible=!lens.visible;
   if(!lens.visible)return;
   for(let k=0;k<num;k++){
    const u=2*(k%(w+1))/w-1,closed=edge(u);
    pos.setY(k,mix(closed,full[3*k+1],open));
    pos.setZ(k,mix(shutZ[k%(w+1)],full[3*k+2],open));
   }
   pos.needsUpdate=true;
   for(const {dot,index} of glints){
    dot.position.fromBufferAttribute(pos,index);dot.scale.y=dot.scale.x*.973*open;
    dot.visible=open>.48
   }
  }
 }

 function portrait(parent,x,y,z,tabby){
  const head=group(parent,x,y,z),eyes=[],ears=[];
  head.name=tabby?'Tabby face':'Sleepy face';
  head.scale.setScalar(tabby?.838:.901);
  const skull=form(head,0,0,0,4.01,3.492,3.112,(v,c)=>{
   const a=abs(v.x),b=v.y,f=v.z;
   const face=ease(f,-.09,.57),bridge=bell(a,.177)*bell(b+.05,.416);
   v.x*=cheekWidth(b);v.y=browHeight(b);v.z=faceDepth(a,b,f);
   c.set(tabby?0xa4a09a:0xe9e5e0);
   dye(c,tabby?0x686967:0xb8b3ab,ease(b,-.14,.962)*.96);
   const cheek=ease(-b,-.15,.502)*face;
   dye(c,cream,cheek*.957);
   dye(c,white,bell(a,.449)*bell(b+.44,.39)*face);
   dye(c,0xfffaeb,bell(a-.376,.228)*bell(b-.258,.102)*face*(tabby?.89:.59));
   dye(c,tabby?0x635d5c:0x96887e,bell(a-.169,.063)*bell(b+.017,.208)*face*.67);
   dye(c,tabby?0x796d67:0xae9e91,bridge*.68*face);
   const taper=.039+.051*ease(b,.31,.89);
   const fork=bell(a-.065-.262*b,taper*.79)*ease(b,.185,.468);
   const ridge=bell(a-.316-.09*b+.047*sin(b*6),taper)*ease(b,.278,.612);
   const stripes=Math.max(bell(a,taper*.817)*ease(b,.28,.521),fork,ridge);
   const temple=ease(a,.374,.848)*(bell(b-.057-.348*(a-.63),.046)+bell(b+.124-.24*(a-.758),.063)
    +.66*bell(b+.285-.25*(a-.82),.054));
   dye(c,tabby?0x39393a:0x8c877f,(stripes*.94+temple*.91)*(tabby?1:.49));
   dye(c,0x80695d,.41*bell(b+.639,.148)*bell(a,.274)*face);
   c.multiplyScalar(.959+.1*rnd())
  },104);
  groom(skull,tabby?'ruff':'face',tabby?52:39,tabby?.426:.156);
  for(const s of [-1,1]){
   ears.push(velvetEar(head,s,tabby));
   eyes.push(catEye(head,s,tabby))
  }
  // Continuous slope from the brow to the nose leather. Separate whisker
  // pads and a small lower jaw hold their shape while the cat calls.
  const muzzle=group(head,0,-1.167,3.135);
  const mouth=group(muzzle,0,-.558,.532);mouth.name='Meow';
  const jaw=group(muzzle,0,-.626,-.02);
  form(jaw,0,-.091,-.197,1.114,.528,.921,(v,c)=>{
   c.set(cream);dye(c,0xc0ad9c,.71*ease(v.y,-.32,.497))
  },36);
  oval(mouth,0x552d2c,0,0,-.056,.501,.419,.319);
  oval(mouth,0xca7874,0,-.207,.182,.332,.155,.118);
  for(const s of [-1,1]){
   const pad=form(muzzle,.656*s,-.099,-.047,1.072,.699,.862,(v,c)=>{
    v.z-=.39*v.x*s; c.set(0xfcf7ed);
    dye(c,0xb9ac9f,.456*ease(-v.y,.29,.99)+.25*ease(v.x*s,-.04,.93)+.375*ease(v.y,.03,.992))
   });
   groom(pad,'face',25,.144);
   sweep(muzzle,0x5c423c,[[0,-.138,.893],[.099*s,-.296,.878],[.336*s,-.414,.814],[.683*s,-.438,.696],[.906*s,-.37,.657]],t=>.041*(1-.68*t));
   for(let j=0;j<4;j++){
    const k=j/3,l=(tabby?4.72:4.21)-.437*k;
    const start=.88+.16*(j%2);
    sweep(muzzle,0xfff9ed,[[start*s,.083-k*.455,.708-(start-.88)*.5],[1.958*s,.218-.73*k,.86],[3.32*s,.342-k,1.084],[l*s,.188-1.482*k,.89]],t=>.027*(1-.954*t));
    oval(muzzle,0x897566,start*s,.083-k*.455,.676-(start-.88)*.5,.039,.037,.026)
   }
  }
  const nose=group(muzzle,0,.289,.939);
  form(nose,0,0,-.045,.403,.284,.217,(v,c)=>{
   v.x*=.882+.453*v.y;v.y-=.088*bell(v.x,.344);
   c.set(0x9f6254);dye(c,0x593b35,ease(-v.y,.38,.883)*.98+ease(abs(v.x),.56,.87));
   dye(c,0xd89983,ease(v.y,.13,.83)*.73)
  },32);
  for(const s of [-1,1])oval(nose,0x603a33,s*.243,.009,.132,.089,.043,.023).rotation.z=s*.382;
  sweep(nose,0x593c33,[[0,-.201,.086],[0,-.369,.023],[0,-.497,-.049]],t=>.037-.013*t);
  return (time,dt)=>{
   const answer=sin(PI*clamp(dt/(tabby?1.06:1.42)));
   const chirp=sin(PI*clamp((dt-.004)/(tabby?.583:.416)));
   const blink=1-Math.max(0,cos(time*1.381+.17))**139;
   const open=tabby?blink:ease(dt,.03,.256)*(1-ease(dt,.723,1.28));
   for(const setEye of eyes)setEye(open>.9999?1:open);
   for(let j=0;j<2;j++)ears[j].rotation.x=-.11*answer+.143*Math.max(0,sin(2.31*time+j*1.61))**24;
   head.rotation.set((tabby?-.146:.046)+.021*sin(time*1.64)-.167*answer,
    (tabby?.244:-.19)+(tabby?.147:.041)*sin(.773*time)+answer*(tabby?-.088:.042),
    (tabby?-.021:.026)+.017*sin(.867*time)+(tabby?-.097:.061)*answer);
   head.position.y=y+.031*sin(2.164*time)+(tabby?.224:.464)*answer;
   mouth.visible=chirp>.047;mouth.scale.y=Math.max(.01,chirp);
   jaw.position.y=-.626-.405*chirp;mouth.position.y=-.415-.304*chirp
  }
 }

 function paw(p,x,y,z,width){
  const foot=group(p,x,y,z);foot.scale.setScalar(width);
  oval(foot,cream,0,0,0,1.115,.675,1.257);
  for(const s of [-1,1])sweep(foot,0xe1caba,[[.308*s,.24,1.114],[.325*s,.021,1.208],[.352*s,-.241,1.121]],t=>.033*sin(t*PI))
 }
 function plume(p,points,r,tabby){
  const c=new T.Color();
  const tail=sweep(p,null,points,t=>{
   const round=sqrt(clamp(1-((Math.max(0,t-.86))/.14)**2));
   return r*round*(.82+.17*sin(PI*t)+.07*t)
  },(t,v)=>{
   const bands=.5+.5*cos((t-.05)*PI*10.34);
   c.set(tabby?0x999995:0xede8de);
   dye(c,tabby?0x565554:0xc2bdbb,(tabby?.72:.236)*ease(bands,.28,.96));
   dye(c,tabby?cream:0xe9e1d6,ease(t,.83,.97));
   return dye(c,tabby?grey:pearl,ease(-v.y,.44,.98)*.45)
  })
  tail.userData.live=true;groom(tail,'tail',tabby?38:29,tabby?.324:.161,0)
 }
 const tab=showLeft&&group(table,-3.22,.001,.119);if(tab)tab.name='Silver tabby';
 function lightweightTabby(){
  const sit=group(tab);sit.scale.setScalar(.115);
  floor(tab,0,0,.473,.353);
  // Seated haunches, white mittens and a soft, curved coffee apron.
  const back=form(sit,0,3.95,-.849,3.164,3.906,2.553,(v,c)=>{
   v.x*=1-.146*v.y;v.z-=.194*v.y;c.set(0x838182);dye(c,0xd7cec0,ease(v.z,.017,.962))
  });
  groom(back,'bib',26,.343,0);
  oval(sit,blue,0,5.384,.114,2.937,1.874,2.214);
  for(const s of [-1,1]){
   const thigh=form(sit,2.05*s,2.277,-.331,1.57,2.211,2.306,(v,c)=>{
    v.x+=s*.13*(1-v.y);c.set(0x969492);dye(c,0x625e60,.61*bell(v.y-.51*v.z-.33,.219));
    dye(c,0xcac0b2,ease(-v.y,.129,.774)*.634)
   });groom(thigh,'bib',46,.428,0);
   const leg=form(sit,1.028*s,2.993,1.498,.922,2.637,.962,(v,c)=>{
    v.x*=1+.133*v.y;v.z-=.392*v.y+.372*bell(v.y-.084,.38);c.set(0xb3ada6);
    dye(c,0x504e51,.872*ease(.5+.5*cos(v.y*18+v.x*s*1.41),.17,.958));
    dye(c,cream,.36*ease(-v.x*s,-.6,.41))
   });groom(leg,'bib',34,.222);
   const foot=group(sit,1.034*s,.615,2.194);foot.name='Tabby paw';
   const pad=form(foot,0,0,0,.967,.629,1.279,(v,c)=>{
    v.y=Math.max(-.967,v.y);c.set(0xe4ddcd);dye(c,0x8e8782,.78*ease(v.y,-.32,.851))
   });groom(pad,'face',19,.139,.615);
   for(let j=-1;j<2;j++)oval(foot,0xc8c2bb,j*.443,-.093,.762-.129*abs(j),.461,.428,.534);
   oval(sit,blue,2.225*s,5.157,.732,.84,1.41,1.366).rotation.z=s*.091
  }
  const bib=group(sit,0,1.155,.017);bib.name='Coffee apron';
  form(bib,0,2.922,2.11,2.414,1.419,.671,(v,c)=>{
   v.x*=1-.132*v.y;v.y=Math.max(-.816,v.y);c.set(navy);dye(c,0x346490,ease(v.y,-.97,.94)*.39)
  });
  for(const s of [-1,1]){
   const strap=[[1.389*s,3.453,2.577],[1.547*s,4.048,2.429],[1.673*s,4.76,1.984],[1.623*s,5.337,1.332]];
   sweep(bib,0xfff0cc,strap,.176);
   oval(bib,0xe49832,1.389*s,3.491,2.657,.242,.24,.086);
   oval(bib,0xffd675,1.389*s,3.543,2.717,.194,.186,.08)
  }
  sweep(bib,white,[[.38,3.065,2.776],[.693,3.126,2.77],[.804,2.974,2.764],[.692,2.784,2.77],[.306,2.725,2.777]],.085);
  form(bib,-.082,2.944,2.784,.617,.425,.103,(v,c)=>{
   v.y=Math.min(.587,v.y);v.x*=.88+.261*v.y;c.set(white)
  });
  oval(bib,cream,0,2.415,2.765,.873,.082,.071);
  for(const s of [-1,1])sweep(bib,cream,[[s*.21,3.318,2.764],[s*.21+.063,3.45,2.763],[s*.21-.046,3.658,2.712]],t=>.067*sin(PI*t)**.48);
  const ruff=form(sit,0,6.418,.113,3.354,1.957,2.554,(v,c)=>{
   v.x*=1-.142*v.y;v.y-=.246*bell(v.x,.49)*ease(v.z,.29,.88)+.048*sin(13*v.x+v.z*4);
   c.set(0xeae3d8);dye(c,0xbeb3a4,ease(v.y,-.426,.422)*.735);
   dye(c,0x807e7b,ease(abs(v.x),.412,1)*.86)
  },48);
  groom(ruff,'bib',62,.456);
  for(const s of [-1,1])oval(bib,0xb1c9eb,1.203*s,4.474,2.038,1.258,.633,.336).rotation.z=.514*s;
  const look=portrait(sit,0,9.026,.298,true);
  const tip=group(sit,-.161,0,.079);tip.name='Tabby tail';
  plume(tip,[[1.81,1.2,-1.712],[3.395,.899,-.589],[3.827,.847,1.419],[3.488,.826,2.993],[2.44,.766,3.897],[1.24,.608,4.03]],.727,true);
  return {
   fit(wide){tab.position.x=wide?-3.145:-3.212;fitPet(tab,leftSettings,wide?.815:.933,0)},
   tick(t){
    const g=t-(tab.userData.respondAt??-10);
    look(t,g);
    sit.scale.y=.115*(1+.012*sin(t*2.52));
    tip.rotation.y=.042*sin(t*1.95)+.081*sin(PI*clamp(g/.65))
   }
  }
 }
 function placeMaine(cat){
  addPetModel(tab,cat);
  if(cat.custom)floor(tab,0,0,.26,.31);
  else cat.root.traverse(node=>{
   if(!node.isMesh)return;
   node.userData.live=true;
   // Only the deformed body has real pickable triangles. The groom's
   // position buffer is a template ribbon, expanded in the vertex shader.
   if(node.name!=='Silver tabby • Meshy')node.raycast=()=>{};
  });
  let previous,handled;
  return {
   fit(wide,narrow){
    // Aim the sitting cat at the viewer. Keep the front paws clear of
    // the table edge even when the shoulders are at full extension.
    const [x,z,yaw,size]=wide?[-2.81,-.76,.41,3.8]:
     narrow?[-2.79,-.44,.165,5.55]:[-2.76,-.38,.292,5.75];
    tab.position.set(x,.001,z);fitPet(tab,leftSettings,size,yaw)
   },
   tick(t){
    const at=tab.userData.respondAt;
    if(at!==handled){handled=at;if(t-at<2.5)cat.pet()}
    const dt=Math.max(0,Math.min(.2,t-(previous??t)));
    previous=t;
    cat.update(t,dt)
   }
  }
 }
 let left=tab?(h.maine?placeMaine(h.maine):lightweightTabby()):null;
 seed=1100168567;
 const snow=showRight&&group(table,2.9,.001,0);if(snow)snow.name='Silver loaf';
 function placeSilver(silver){
  addPetModel(snow,silver);
  floor(snow,0,0,.965,.974);
  return {
   fit(span){
    const wide=span>5,narrow=span<3;
    fitPet(snow,rightSettings,wide?1.52:narrow?1.62:1.75,wide?-.36:narrow?-.18:-.26);
    snow.position.set(wide?2.77:2.79,.001,wide?-.18:.14);
   },
   tick(t){silver.update(t,t-(snow.userData.respondAt??-10))}
  }
 }
 function lightweightSilver(){
  floor(snow,0,0,.599,.348);
  const loaf=group(snow);loaf.scale.setScalar(.095);
  // A round silver mantle over a cream belly, gathered into a sleeping loaf.
  const mantle=form(loaf,-.35,3.437,-.721,6.174,3.527,3.363,(v,c)=>{
   const t=v.y+.211*v.z+.088*v.x;
   c.set(cream);dye(c,pearl,ease(t,-.6,.37));dye(c,0x969493,ease(t,-.326,.945));
   dye(c,0x927c77,.28*ease(v.z,.29,.78)*bell(v.x-.451,.421));
   v.y=Math.max(-.972,v.y)-.119*v.x*ease(v.y,-.89,.708);
   v.x*=1+.04*bell(v.y+.238,.45);
   v.y+=.089*bell(v.x+.226,.622)*ease(v.y,.06,.888);
   v.z-=.245*bell(v.x-.181,.325)*ease(v.y,.295,.739)*ease(v.z,.16,.637);
   v.z+=.171*bell(v.x+.144,.424)*bell(v.y+.154,.652)*ease(v.z,.31,.842);
   c.multiplyScalar(.907+.188*rnd())
  },72);groom(mantle,'silver',38,.305,0);
  const haunch=form(loaf,-3.747,2.773,1.197,2.587,2.766,2.307,(v,c)=>{
   v.x-=.305*v.y-.079*v.z;
   v.y*=1+.157*v.x*ease(v.y,-.92,.1);
   c.set(0xfaf1e4);dye(c,0xb2aca5,ease(v.y,-.035,1));
   dye(c,0x918b87,ease(-v.z,-.94,.5)*.644+.512*ease(v.x,.18,.948));
   c.multiplyScalar(.907+.182*rnd());
   dye(c,0xb9a391,.35*ease(-v.y,.025,.66))
  },48);groom(haunch,'silver',47,.216,0);
  const chest=form(loaf,3.067,2.209,1.081,3.273,2.22,2.528,(v,c)=>{
   v.x-=.133*v.y;v.y=Math.max(-.982,v.y);
   c.set(0xfaf1e4);dye(c,0xbaa99a,.782*ease(v.y,.061,.543)+.74*ease(-v.x,.026,.87));
   dye(c,pearl,.47*ease(-v.y,.604,.923))
  },44);groom(chest,'bib',36,.204,0);
  paw(loaf,2.367,.441,1.449,.64);paw(loaf,4.032,.441,1.378,.648);
  const rest=group(loaf);rest.scale.setScalar(.845);
  const resting=portrait(rest,3.791,5.147,2.037,false);
  const curl=group(loaf);curl.name='Curled tail';
  plume(curl,[[-5.066,1.677,-2.548],[-6.226,1.194,-.848],[-6.356,1.135,1.23],[-5.408,1.135,2.996],[-3.701,1.144,3.826],[-1.639,1.139,3.596],[.626,.961,2.914]],1.027,false);
  return {
   fit(span){
    const wide=span>5;
    const narrow=span<3;
    fitPet(snow,rightSettings,wide?1.41:narrow?1.48:1.56,-.16);
    snow.position.set(wide?2.88:2.97,.001,wide?.16:.67);
   },
   tick(t){
    const s=t-(snow.userData.respondAt??-10);
    resting(t+.94,s);
    loaf.scale.y=.095*(1+.019*sin(t*2.08));
    curl.rotation.y=-.018*sin(t*1.15)+.045*sin(PI*clamp(s/.92))
   }
  }
 }
 let right=snow?(h.silver?placeSilver(h.silver):lightweightSilver()):null,lastSpan=6;
 function fit(span){
  lastSpan=span;
  left?.fit(span>5,span<3);right?.fit(span)
 }
 if(tab&&!h.maine)h.mounts?.set('maine',{anchor:tab,attach(model){left=placeMaine(model);fit(lastSpan)}});
 if(snow&&!h.silver)h.mounts?.set('silver',{anchor:snow,attach(model){right=placeSilver(model);fit(lastSpan)}});
 return {fit,tick(t){
  if(typeof PET_STUDIO!=='undefined'&&PET_STUDIO)fit(lastSpan);
  left?.tick(t);right?.tick(t)
 }}
}

// Short grassy lanes in front of the veranda. A smooth heading change at
// each end gives the collie time to plant its feet before accelerating.
export function meadowCollie(island,h,ground){
 const {group,mesh,V,pictures}=h;
 const {PI,sin,cos,abs,exp,sqrt,min,max}=Math;
 const bell=(a,w)=>exp(-((a/w)**2));
 const dog=group(island),settings=petSettings('collie');
 dog.name='Border collie';
 if(settings.model==='off'){dog.visible=false;return {dog,tick(){}}}
 let imported=h.meadowDog;
 if(imported)addPetModel(dog,imported);
 let light=imported?null:lightweightCollie();
 function lightweightCollie(){
  // One shared rest-space for all the lofted surfaces. Up is Y and the
  // dog walks along +Z. One unit spans 555 ticks of the side elevation.
  const S=555,origin=[0,420,530],skull=[0,158,920],haunch=[0,330,268];
  function joint(p,base,[x,y,z],name){
   const q=group(p,(x-base[0])/S,(base[1]-y)/S,(z-base[2])/S);q.name=name;return q
  }
  const body=group(dog,0,.718,0);
  body.name='Collie torso';
  const face=joint(body,origin,skull,'Collie face'),tail=joint(body,origin,haunch,'Brush');
  const ears=[],legs=[];
  face.scale.set(1.18,1.1,.922);
  // The simple dog and the first frame of a streamed dog have no photos.
  // Paint their existing UV charts once, so the guard hairs pick up the
  // same markings as the moving skin. Coordinates are in the source charts.
  function fallbackAtlas(portrait){
   const w=256,h=portrait?256:128,scale=(portrait?1254:1774)/w;
   const data=new Uint8Array(w*h*4);
   const black=0x1e222b,white=0xf6f3eb;
   function saddle(u,v){
    // The chin and breast use the far right of the chart. The plume
    // and hind paw share the bottom left, with the same white tips.
    const ruff=692-.25*(v-245)+9*sin(v*.05);
    if(u>ruff||v>578+26*sin(u*.035))return white;
    if(u>430&&v>458+.0008*(u-480)**2)return white;
    return black
   }
   function blaze(u,v){
    if(v>805)return 0xe27983; // tongue
    const dx=u-650,eye=abs(dx)-171,dy=v-380;
    if((eye/53)**2+(dy/39)**2<1){
     if((eye+10)**2+(dy+12)**2<9**2)return white;
     const r=eye**2+dy**2;
     return r>18**2&&r<33**2?(dy<0?0x563623:0x996238):0x100f16
    }
    // The muzzle shifts to the right in the frontal UV chart.
    const x=abs(dx+22*(1-ease(v,158,327))-61*ease(v,399,630));
    if((x/99)**2+((v-665)/58)**2<1)return v<637?0x373a40:0x15151b;
    const stripe=31+47*bell(v-172,115)+142*ease(v,387,590)+44*ease(v,663,756)+4*sin(.055*v);
    return x<stripe?white:black
   }
   const paint=portrait?blaze:saddle;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*((h-1-y)*w+x);
    const rgb=paint((x+.5)*scale,(y+.5)*scale);
    data[i]=rgb>>16;data[i+1]=(rgb>>8)&255;data[i+2]=rgb&255;data[i+3]=255
   }
   const map=new T.DataTexture(data,w,h);
   map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
   return map
  }
  function fabric(key){
   const im=pictures[key];
   const map=im?new T.Texture(im):fallbackAtlas(key==='collie-face');
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
   return new T.MeshStandardMaterial({map,roughness:.96,vertexColors:true});
  }
  const coat=fabric('collie'),mask=fabric('collie-face');
  function section(rows,t){
   const i=min(rows.length-2,Math.floor(t)),a=rows[max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[min(rows.length-1,i+2)];
   const u=t-i;
   return b.map((v,k)=>v+.5*u*((c[k]-a[k])+u*((2*a[k]-5*v+4*c[k]-d[k])+u*(3*(v-c[k])+d[k]-a[k]))))
  }
  // Ring planes can be transverse (spine) or horizontal (limbs, head).
  // UVs are attached once in bind pose. Moving joints never reproject them.
  function loft(parent,base,name,mat,rows,sides,sub,point){
   const g=new T.BufferGeometry(),pos=[],uv=[],col=[],ix=[];
   const w=mat===mask?1254:1774,ht=mat===mask?1254:887;
   const last=(rows.length-1)*sub;
   for(let j=0;j<=last;j++){
    const row=section(rows,j/sub);
    for(let i=0;i<sides;i++){
     const a=2*PI*i/sides;
     const [x,y,z,u=z,v=y,k=1]=point(row,sin(a),cos(a),j/last);
     pos.push((x-base[0])/S,(base[1]-y)/S,(z-base[2])/S);
     uv.push(u/w,1-v/ht);
     col.push(k,k,k);
     if(j===last)continue;
     const l=i+j*sides,r=(i+1)%sides+j*sides;
     ix.push(l,l+sides,r,r,l+sides,r+sides);
    }
   }
   const end=last*sides;
   for(let i=1;i<sides-1;i++)ix.push(0,i,i+1,end,end+i+1,end+i);
   g.setIndex(ix);
   for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,n));
   g.computeVertexNormals();
   const part=mesh(parent,g,mat,0,0,0);part.name=name;part.userData.live=true;
   return part
  }
  // The rib cage, tuck, withers and white ruff are a continuous skin.
  const torso=loft(body,origin,'Saddle and ruff',coat,[
   [213,351,358,3],[234,306,416,46],[270,285,454,74],[321,265,497,91],
   [387,246,493,91],[465,251,466,83],[537,254,492,86],[609,257,512,95],
   [678,246,534,107],[729,232,545,115],[774,216,543,118],[810,192,525,119],
   [851,157,478,116],[895,142,430,105],[930,170,380,86],[950,209,335,54],[963,269,270,1]
  ],40,3,([z,top,bottom,width],a,b)=>{
   const y=mix(bottom,top,.5+b*.5),x=a*width*(1-.109*b);
   const u=z-.07*max(z-850,0)+2*sin(y*.048)*a;
   const v=mix(y,(top+bottom)/2,.048);
   // Hide the coat change under the nape, not at the throat.
   const neckline=ease(z,818,904)*(1-ease(y,326,388));
   return [x,y,z,mix(u,849+x*.075,neckline),mix(v,259+.41*(y-188),neckline),(.91+.09*abs(a))*(1-.38*neckline*bell(y-223,59))]
  });
  // Breast feathering curves around the shoulders. Use the frontal
  // texture chart here to keep the direction of the hair vertical.
  const chest=loft(body,origin,'Breast feathering',coat,[
   [166,889,8,7],[194,892,53,43],[232,889,82,68],[280,887,95,86],
   [325,875,103,101],[384,840,103,111],[429,813,95,103],
   [479,789,78,79],[520,766,55,61],[543,745,19,30],[548,735,1,1]
  ],32,3,([y,z,w,d],a,b)=>{
   const x=w*a;
   return [x,y,z+d*b,1509+x*1.42+.04*(y-330),clamp(534+(y-210)*.94-20*b,507,861),.97+.1*b]
  });
  // Broad forehead, shallow eye sockets, short stop, whisker pads and
  // nose leather are sculpted into a single closed cross-section surface.
  const muzzle=loft(face,skull,'Blaze and muzzle',mask,[
   // portrait row, half width, occiput, brow, bridge, muzzle half-width
   [66,4,926,931,0,15],[83,35,882,968,0,19],[121,54,866,984,0,19],
   [180,71,850,998,0,20],[260,83,840,1008,0,19],[330,89,831,1016,0,18],
   [378,92,827,1015,6,19],[418,96,828,1016,19,23],[458,100,831,1017,40,27],
   [503,101,835,1018,56,31],[560,102,839,1014,74,35],[609,102,844,1010,82,39],
   [664,99,848,1005,88,41],[718,96,853,998,92,42],[756,89,860,994,90,42],
   [782,77,871,989,85,41],[798,66,881,984,70,37],[811,48,895,977,31,34],[841,6,914,926,0,28]
  ],104,4,([r,w,rear,front,bridge,mw],a,b)=>{
   const x=a*w,ax=abs(x),y=56+.204*r+ease(r,600,799)*(4*bell(ax,26)+4*bell(ax-57,24))*(.5+.5*b);
   const slope=clamp(b*4),pad=exp(-((ax/mw)**3.22));
   const eye=bell(ax-37,10)*bell(r-380,55);
   const socket=bell(ax-37,19)*bell(r-380,82);
   const snout=bell(ax,19)*bell(r-670,92);
   const z=mix(rear,front,.5+b*.5)+slope*(bridge*pad+13*eye-6*socket+15*snout
    +3.8*bell(ax-22,10)*bell(r-698,60)-3*bell(ax-11,4)*bell(r-678,17));
   let u=650+4.62*x+(61*ease(r,399,630)-22*(1-ease(r,158,327)))*pad;
   let v=r-8*a;
   // Continue the dark side fur around the back of the skull.
   if(b<0){
    u=300+77*a;v=clamp(292+.57*(r-300),220,492)
   }
   else{
    const edge=1-ease(b,0,.57);
    u=mix(u,a<0?227:1014,edge*.69);
    v=mix(v,clamp(v,161,681),edge);
    v=min(v,786-73*ease(ax,27,54));
    if(r>798)v-=ease(r,798,837)*40;
   }
   return [x,y,z,u,v,b<0?.78:1+.16*eye]
  });
  // Separate the two UV charts at the occiput. Duplicating only
  // seam vertices keeps the shared lighting normals along the crown.
  function separateCharts(g){
   const ix=g.index,attrs=Object.entries(g.attributes);
   const buffer=Object.fromEntries(attrs.map(([key,a])=>[key,[...a.array]]));
   const split=new Map(),uv=g.attributes.uv;
   for(let i=0;i<ix.count;i+=3){
    const ids=[ix.getX(i),ix.getX(i+1),ix.getX(i+2)];
    const us=ids.map(j=>uv.getX(j));
    if(max(...us)-min(...us)<.35)continue;
    for(let j=0;j<3;j++){
     const id=ids[j];
     if(us[j]<.5)continue;
     if(!split.has(id)){
      split.set(id,buffer.uv.length/2);
      for(const [key,a] of attrs){
       for(let k=0;k<a.itemSize;k++)buffer[key].push(key==='uv'&&k===0?1-us[j]:a.array[id*a.itemSize+k])
      }
     }
     ix.setX(i+j,split.get(id))
    }
   }
   for(const [key,a] of attrs)g.setAttribute(key,new T.Float32BufferAttribute(buffer[key],a.itemSize))
  }
  separateCharts(muzzle.geometry);
  // Low swept ears frame the cheeks. Both hinge independently below
  // the crown, with folded tips and longer feathering along the jaw.
  for(const s of [-1,1]){
   const pivot=[s*72,130,916];
   const ear=joint(face,skull,pivot,'Folded ear');ears.push(ear);
   loft(ear,pivot,'Ear fringe',mask,[
    [81,91,896,2,2],[90,85,896,12,22],[102,81,900,21,42],
    [129,82,907,24,58],[162,85,909,24,68],[199,88,899,24,77],
    [217,90,885,20,61],[230,89,878,15,37],[239,85,871,1,1]
   ],22,3,([y,c,z,w,d],a,b)=>{
    const x=s*(c+1.4*sin(y*.092))+w*a;
    return [x,y,z+d*b,292+118*b+12*a,clamp(236+(y-81)*1.69-24*b,213,510),.96+.12*b]
   });
  }
  // The whiskers are thin curved strands rooted in the whisker pads.
  const filament=new T.MeshStandardMaterial({color:0xeee4d3,roughness:.8,transparent:true,opacity:.48,depthWrite:false});
  for(const s of [-1,1]){
   const pts=[],idx=[];
   for(let i=0;i<6;i++){
    const k=pts.length/3,reach=40+6*(i%3);
    for(let j=0;j<=10;j++){
     const t=j/10,x=s*(24+reach*t),y=186+i*3-5*sin(t*PI)+t*t*(2.2*i-2),z=1036-13*t-10*t*t;
     const r=(.32-.235*t)/S;
     for(let n=0;n<3;n++){
      const a=2*PI*n/3,l=k+3*j+n,h=k+3*j+(n+1)%3;
      pts.push(x/S,(skull[1]-y)/S+r*cos(a),(z-920)/S+r*sin(a));
      if(j!==10)idx.push(l,h,l+3,h,h+3,l+3)
     }
    }
   }
   const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   lines.setIndex(idx);lines.computeVertexNormals();
   const whiskers=mesh(face,lines,filament,0,0,0);whiskers.name='Whiskers';
   whiskers.userData.live=true;whiskers.castShadow=false;whiskers.raycast=()=>{}
  }
  // Mouth closes around an articulated mandible with a curved lower lip.
  const hinge=[0,201,982],jaw=joint(face,skull,hinge,'Mandible');
  function along([z,t,d,w],a,b){return [w*a,mix(d,t,.5+.5*b),z]}
  loft(jaw,hinge,'Lower jaw',coat,[
   [991,204,209,5],[1007,204,231,32],[1022,218,240,31],
   [1051,232,248,27],[1064,235,246,18],[1069,241,244,4]
  ],28,3,(row,a,b)=>{
   const [x,y,z]=along(row,a,b);
   return [x,y,z,clamp(z-193,808,885),302+.74*(z-1006)+7*b,.64]
  });
  const velvet=new T.MeshStandardMaterial({color:0x41191a,roughness:.79});
  loft(jaw,hinge,'Lip',velvet,[
   [988,204,208,3],[996,193,219,35],[1013,202,229,33],[1043,218,239,28],
   [1067,224,242,26],[1076,228,237,17],[1078,232,235,3]
  ],28,3,along);
  loft(jaw,hinge,'Tongue',mask,[
   [210,1037,17,5,819],[216,1064,24,11,827],[224,1083,25,10,843],
   [236,1088,23,7,887],[245,1089,20,5,937],[252,1088,14,4,958],[254,1088,2,1,964]
  ],30,3,([y,z,w,d,v],a,b)=>{
   return [w*a,y-1.6*bell(a,.18),z+d*b-2*bell(a,.15),693+3.94*w*a,v,1.2]
  });
  // The root leaves the pelvis low. The white plume is a continuation
  // of the same rings, so it follows the base during a turn.
  const brush=loft(tail,haunch,'White tipped plume',coat,[
   [293,296,7,5],[310,256,34,32],[339,211,38,38],[408,165,44,47],
   [493,134,48,52],[573,120,54,53],[639,83,49,49],[697,42,38,43],
   [729,8,24,32],[746,-21,8,15],[751,-32,1,1]
  ],24,3,([y,z,w,d],a,b,t)=>{
   const u=clamp(281-232*t+min(25,d*.44)*b,62,317);
   return [w*a,y,z+d*b,u,y-28*t,.91]
  });
  // Each lock starts at a barycentric point on the skin and inherits
  // its root UV. The layout is repeatable and independent of the scenery.
  let state=742;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  function groom(part,density,span,comb){
   const g=part.geometry,{position,normal,uv}=g.attributes,ix=g.index;
   const xyz=[],rgb=[],tex=[],nm=[],p=V(),n=V(),d=V(),w=V(),a=V(),b=V(),c=V(),q=V();
   let u,v;
   function tuft(x,y,z,f){
    xyz.push(x,y,z);nm.push(n.x,n.y,n.z);rgb.push(f,f,f);tex.push(u,v)
   }
   for(let i=0;i<ix.count;i+=3){
    const ia=ix.getX(i),ib=ix.getX(i+1),ic=ix.getX(i+2);
    a.fromBufferAttribute(position,ia);b.fromBufferAttribute(position,ib);c.fromBufferAttribute(position,ic);
    const count=Math.floor(.5*density*q.subVectors(b,a).cross(d.subVectors(c,a)).length()+random());
    for(let j=0;j<count;j++){
     const f=sqrt(random()),A=1-f,B=f*random(),C=f-B;
     p.copy(a).multiplyScalar(A).addScaledVector(b,B).addScaledVector(c,C);
     n.fromBufferAttribute(normal,ia).multiplyScalar(A).addScaledVector(q.fromBufferAttribute(normal,ib),B)
       .addScaledVector(q.fromBufferAttribute(normal,ic),C).normalize();
     u=A*uv.getX(ia)+B*uv.getX(ib)+C*uv.getX(ic);
     v=A*uv.getY(ia)+B*uv.getY(ib)+C*uv.getY(ic);
     const length=comb(p,n,d)*(.49+.74*random());
     if(length<.002)continue;
     d.x+=.26*(random()-.5)+.07*cos(p.y*56+p.z*24);
     d.y+=.21*(random()-.5)+.098*sin(p.z*46+p.x*32);
     d.z+=.22*(random()-.5);
     d.normalize().addScaledVector(n,.21-min(0,n.dot(d))).normalize();
     w.crossVectors(d,n).normalize().multiplyScalar(span*(.32+.81*random()));
     const intensity=.84+.26*random();
     tuft(p.x-w.x,p.y-w.y,p.z-w.z,intensity*.94);
     tuft(p.x+w.x,p.y+w.y,p.z+w.z,intensity*.91);
     p.addScaledVector(d,length);
     tuft(p.x,p.y,p.z,intensity*1.14)
    }
   }
   const geo=new T.BufferGeometry();
   for(const [key,data,size] of [['position',xyz,3],['normal',nm,3],['color',rgb,3],['uv',tex,2]])
     geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
   const strands=mesh(part,geo,part.material,0,0,0);
   strands.name='Guard hairs';strands.userData.live=true;
   strands.castShadow=false;strands.raycast=()=>{}
  }
  groom(torso,3100,.0021,(p,n,d)=>{
   d.set(.55*p.x,-.74+.53*n.y,-.89);
   return .031+.043*ease(-n.y,-.34,.83)+.047*bell(p.z+.51,.22)
  });
  groom(chest,4500,.00162,(p,n,d)=>{
   d.set(.71*p.x,-1,-.38+.27*n.z);
   return (.052+.04*ease(-p.y,-.19,.18))*(.91+.22*cos(52*p.x-6*p.y))
  });
  groom(brush,5300,.00325,(p,n,d)=>{
   d.set(.39*n.x,-.95,-.8);
   return .098*(1-.62*ease(-p.y,.61,.754))
  });
  groom(muzzle,9100,.00122,(p,n,d)=>{
   if(n.y>.58&&p.z<.05)return 0;
   if(p.y<-.052&&p.z>.061){
    if(abs(p.x)<.073||p.z>.184)return 0;
    d.set(1.65*p.x,-.82,-.67);return .039;
   }
   d.set(1.7*p.x,-.46+.76*n.y,-.85);
   return (.014+.024*ease(-p.y,-.06,.08))*(1-ease(p.z,.045,.147))
  });
  for(const [i,ear] of ears.entries()){
   groom(ear.children[0],13400,.00178,(p,n,d)=>{
    const top=ease(p.y,.018,.092);
    d.set((i?1:-1)*(.18+.64*top),-1+1.79*top,-.85);
    return (.033+.039*ease(-p.y,-.04,.105))*(.92+.19*cos(52*p.z-5*p.y))
   })
  }
  // The shoulder, stifle and hock each follow a different arc. Keep
  // the wrists over the support points and tension the skin between them.
  function makeLeg(side,front){
   const px=side*(front?.123:.129),upper=front?.429:-.515;
   const foot=group(dog);foot.name=(front?'Fore':'Hind')+' paw '+side;
   const base=530+S*upper;
   const pad=loft(foot,[0,822,base],'Paw pad',coat,[
     [-29,807,812,3],[-25,792,819,17],[-12,778,821,25],[3,774,821,29],
     [20,783,821,33],[43,793,821,32],[56,800,821,26],[63,809,820,18],[66,815,817,3]
   ],20,2,([d,t,bottom,r],a,b)=>{
     const x=r*a,y=mix(bottom,t,.5+.5*b)+4*bell(abs(x)-12,2)*ease(d,18,59)*max(0,b);
     return [x,y,base+d,front?768+.92*d:232+.82*d,clamp(y+(front?-4:3),780,818),1-.26*ease(d,23,52)*bell(abs(x)-11,2)]
   });
   const rows=front?[
    [320,748,2,3],[365,742,42,49],[421,744,54,67],[466,740,52,68],[510,743,47,63],
    [553,758,35,48],[602,763,30,39],[655,763,27,34],[704,765,25,30],
    [734,767,25,25],[754,768,24,24],[783,771,24,26],[804,776,21,23]
   ]:[
    [291,338,3,7],[326,331,41,58],[399,328,58,87],[463,337,60,90],
    [523,338,57,79],[568,317,46,68],[611,284,37,57],[660,246,30,44],
    [692,225,27,33],[714,224,24,27],[750,236,23,23],[786,241,23,25],[804,244,18,17]
   ];
   const sides=16,sub=2;
   const limb=loft(dog,[0,822,530],front?'Foreleg':'Hind leg',coat,rows,sides,sub,([y,z,r,d],a,b)=>{
    const u=z+d*b;
    // Feather the backs of the pasterns and break up the sock line.
    const fringe=max(0,-b)**3*(front?bell(y-618,76):bell(y-531,91));
    const tu=front?mix(u,z,.15):mix(u,z,.32)-6;
    return [S*px+r*a,y,u-18*fringe,tu,y+3*a,.9+.14*side*a]
   });
   const g=limb.geometry,attr=g.attributes.position,rest=attr.array.slice();
   attr.setUsage(T.DynamicDrawUsage);
   g.boundingSphere=new T.Sphere(V(px,.49,upper),.902);
   const rings=Array.from({length:(rows.length-1)*sub+1},(_,j)=>{
    const [y]=section(rows,j/sub);
    return {u:(y-rows[0][0])/(804-rows[0][0]),y:(822-y)/S}
   });
   function pose(step,raise,support,hipY,hipZ){
    foot.position.set(px,support+raise,upper+step);
    const shift=hipY-.789;
    for(let j=0;j<rings.length;j++){
     const {u,y}=rings[j],bend=bell(u-(front?.5:.48),.236);
     const dz=mix(hipZ-upper,step,ease(u,.172,.984))+raise*bend*(front?-.52:.62);
     const dy=mix(shift,foot.position.y,u);
     const dx=side*.013*sin(u*PI);
     for(let i=0;i<sides;i++){
      const k=j*sides+i;
      attr.setXYZ(k,rest[k*3]+dx,y+dy,rest[k*3+2]+dz)
     }
    }
    attr.needsUpdate=true;g.computeVertexNormals()
   }
   return {pose,side,front,px,upper}
  }
  for(const s of [-1,1])legs.push(makeLeg(s,true),makeLeg(s,false));
  return {body,face,tail,jaw,legs,ears}
 }
 // A contact shadow follows the same grass triangles instead of sinking
 // into the slope or floating beyond its edge.
 const shadowGeo=new T.PlaneGeometry(.944,1.88,12,24);
 const shadow=mesh(dog,shadowGeo,new T.MeshBasicMaterial({transparent:true,opacity:.175,depthWrite:false,color:0x302119,
  vertexColors:true}),0,0,0);
 shadow.name='Ground shade';shadow.castShadow=shadow.receiveShadow=false;
 shadowGeo.rotateX(-PI*.5);
 const sp=shadowGeo.attributes.position;
 const rgba=new T.BufferAttribute(new Float32Array(sp.count*4),4);
 for(let i=0;i<sp.count;i++){
  const r=(sp.getX(i)/.472)**2+(sp.getZ(i)/.94)**2;
  rgba.setXYZW(i,1,1,1,clamp(1-r)**1.68)
 }
 shadowGeo.setAttribute('color',rgba);

 // Vary the stops each lap without depending on frame rate. Each leg starts
 // at the preceding destination, including across the loop boundary.
 const trips=[[-10.5,7.3,1.39],[8,2.77,.76],[19.36,4.1,2.1],[12.5,4.1,.83],[-9,4.3,.73],[2,2.53,1.28]];
 const cycle=trips.reduce((a,t)=>a+t[1]+t[2],0);
 function stop(i){
  const k=i%trips.length;
  return trips[k][0]+[.65,2.13,.41,1.82,1.47,2.19][k]*sin(i*2.39)
 }
 // Pause the route clock while the collie greets a visitor. Repeated
 // pats extend the greeting without restarting the transition or jumping.
 let stoppedUntil=-1,delay=0,stoppedAt=-1,handled;
 function tick(time){
  const pausedForPortrait=!!dog.userData.portrait;
  const pressed=dog.userData.respondAt;
  if(pressed!==undefined&&pressed!==handled){
   handled=pressed;
   const start=Math.max(pressed,stoppedUntil);
   if(pressed>=stoppedUntil)stoppedAt=pressed;
   stoppedUntil=pressed+5.25;
   delay+=stoppedUntil-start
  }
  const elapsed=time-stoppedAt,remaining=Math.max(0,stoppedUntil-time);
  const sit=remaining?ease(elapsed,.08,.91)*ease(remaining,0,.82):0;
  const movement=remaining?1-ease(elapsed,0,.25):ease(time-stoppedUntil,0,.26);
  const walkTime=pausedForPortrait?7.87:Math.max(0,time-delay+remaining);
  let dt=walkTime%cycle,index=0;
  while(index<trips.length-1&&dt>=trips[index][1]+trips[index][2]){
   dt-=trips[index][1]+trips[index][2];index++
  }
  const trip=Math.floor(walkTime/cycle)*trips.length+index;
  const [,duration,wait]=trips[index],a=stop(trip),b=stop(trip+1),next=stop(trip+2);
  const u=clamp(dt/duration),r=.13;
  const path=u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2;
  const progress=path/(1-r),travel=(b-a)*progress;
  // The villa is oblique to the beach. Arc around the outer stair corners
  // and stay on the upper lawn, short of the pier, parasols and rockery.
  const x=a+travel,bend=3.39*Math.exp(-((x-17)**2)/54);
  const wander=.44*sin(trip*1.52);
  const z=22.67+.12*x+1.02*cos(.18*x)+bend+wander*sin(progress*PI)**2;
  const slope=.12-.1836*sin(.18*x)-(x-17)*bend/27+wander*PI*sin(2*progress*PI)/(b-a);
  const orient=mix(Math.sign(b-a),Math.sign(next-b),ease(dt,duration,duration+wait));
  const strength=movement*ease(u,0,.119)*(1-ease(u,.866,1));
  const fast=Math.abs(b-a)/duration>4,run=fast?strength:0;
  fitPet(dog,settings,1.95,pausedForPortrait?0:orient*(PI/2-Math.atan(slope)));
  const yaw=dog.rotation.y,sc=dog.scale.x,base=ground(x,z);
  dog.position.set(x,base+.011,z);
  const dx=sc*cos(yaw),dz=sc*sin(yaw);
  function height(u,v){
   return (ground(x+u*dx+v*dz,z+v*dx-u*dz)-dog.position.y)/sc
  }
  for(let i=0;i<sp.count;i++)sp.setY(i,height(sp.getX(i),sp.getZ(i))+.0105);
  sp.needsUpdate=true;
  // Keep the landing arc shorter than half the distance between front
  // and rear ankles, reserving room for both toe caps at full extension.
  const stepLength=fast?1.414:.963;
  const cycles=abs(travel)*Math.hypot(1,slope)/(sc*stepLength),phase=2*PI*cycles;
  if(imported){
   const t=time-(pressed??-10);
   const bark=sin(PI*clamp(t/.246))+sin(PI*clamp((t-.343)/.284));
   imported.update({time,phase,strength,run,sit,bark,ground:height,portrait:pausedForPortrait});
   return
  }
  const {body,face,tail,jaw,legs,ears}=light;
  const frontLevel=height(0,.42),backLevel=height(0,-.459);
  const tilt=Math.atan2(backLevel-frontLevel,.879)-.091*run*sin(phase);
  const since=time-(dog.userData.respondAt??-1);
  const bark=sin(PI*clamp(since/.246))+sin(PI*clamp((since-.343)/.284));
  body.position.y=.718+.5*(frontLevel+backLevel)+run*(.037+.064*cos(phase))+
    .015*strength*sin(phase*2)+.007*(1-strength)*sin(time*2.8);
  body.rotation.x=tilt;
  body.rotation.z=.023*strength*sin(phase);
  face.rotation.set(.046*strength*sin(phase)+(1-strength)*.103*sin(time*3.1)-.195*bark,
    (pausedForPortrait?-.095*sin(time*1.41):-.28*(1-strength)*sin(2.81*time))+.144*orient*bark,.053*cos(1.71*time));
  jaw.rotation.x=.008+.02*sin(time*7.7)+.162*bark;
  ears.forEach((e,i)=>e.rotation.x=-.018-.099*run+.071*strength*sin(phase*2+i)-.102*bark);
  tail.rotation.y=sin(7*time)*(.229-.061*run)+.056*bark*sin(23*time);
  tail.rotation.x=.295+.092*sin(4*time)+.486*run;
  for(const {pose,side,front,px,upper} of legs){
   // During stance the foot travels back at the speed of the body.
   // Return it along a lifted arc, with the hind paws following the fronts.
   const offset=fast?(front?0:.49)+side*.069:(side*(front?1:-1)<0?.5:0);
   const u=(cycles+offset+1)%1,stance=fast?.324:.568;
   const swing=clamp((u-stance)/(1-stance));
   const step=strength*stepLength*(stance*.5-u+swing*swing*(3-2*swing));
   const rise=strength*(fast?.151:.111)*sin(PI*swing)**2;
   const fz=upper+step+.025;
   // Support the full paw, including its toes, at breaks in the slope.
   let floor=-Infinity;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    floor=Math.max(floor,height(px+.083*i,fz+.118*j));
   pose(step,rise,floor+.003,body.position.y+.071-sin(tilt)*upper,upper*cos(tilt)+.071*sin(tilt))
  }
 }
 // Optional linked close-up, anchored on the lawn. The normal route
 // remains untouched when returning from this view.
 function portraitView(aspect,yaw,pitch,span){
  dog.userData.portrait=true;
  const full=ease(span,.76,2.1);
  const face=imported?.custom&&imported.face;
  const focus=face?V(face[0],face[1]*(1-.31*full),face[2]*(1-full)):imported?
   V(mix(.185,.008,full),mix(1.14,.656,full),mix(.628,0,full)):
   V(0,mix(1.143,.694,full),mix(.827,-.044,full));
  const target=dog.localToWorld(focus);
  // A fixed preview distance makes the editor's size slider visible.
  const studio=typeof PET_STUDIO!=='undefined'&&PET_STUDIO;
  const unit=studio?2.36:dog.scale.x,ratio=studio?1.13:imported?mix(.8,.675,full):.795;
  const height=span*max(1,ratio/aspect)*unit,r=unit*4.65;
  return {room:2,x:target.x+r*sin(yaw)*cos(pitch),y:target.y+r*sin(pitch),z:target.z+r*cos(yaw)*cos(pitch),
   tx:target.x,ty:target.y,tz:target.z,fov:360/PI*Math.atan(height/(2*r))}
 }
 if(!imported)h.mounts?.set('collie',{anchor:dog,keep:shadow,attach(model){
  imported=model;light=null;addPetModel(dog,model)
 }});
 tick(0);return {dog,tick,ground,portraitView}
}
