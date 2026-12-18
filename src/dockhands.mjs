import * as T from './three-r165.module.js'
import {clamp,mix,ease} from './motion.mjs'
import {localView} from './coast.mjs'

export const raiseLimit=50;

// Quay coordinates are in metres. Workers stand on the apron (+Z faces
// the water). Trucks and their equipment use local +Z towards the cab.
export function makeDockhands({scene,group,disc,box,geo,mesh,V}){
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,up=V(0,1,0);
 const navy=0x203e4d,ink=0x172b33,gold=0xffbb29,reflect=0xfff4c6;
 const ball=geo('crew-oval',()=>new T.SphereGeometry(1,16,12));
 const dropMat=new T.MeshStandardMaterial({color:0x79dcff,emissive:0x287090,roughness:.19});
 const shine=new T.MeshBasicMaterial({color:0xffdd66});
 function oval(g,c,x,y,z,w,h=w,d=w){
  const o=mesh(g,ball,c,x,y,z);o.scale.set(w,h,d);return o
 }
 function live(o){o.userData.live=true;return o}
 function rig(id,x,z,a,vest,skin,hat=gold){
  const p=group(scene,x,.043,z);p.rotation.y=a;p.name='Dockhand '+id;
  const pelvis=group(p,0,.79,0),body=group(pelvis),head=group(body,0,.774,0);
  // Swappable safety gear uses instance-local paints. The underlying arm
  // joints and face stay the same throughout the turn.
  const jacket=new T.MeshStandardMaterial({color:vest,roughness:.71});
  const shell=new T.MeshStandardMaterial({color:hat,roughness:.46,metalness:.14});
  const trim=new T.MeshStandardMaterial({color:reflect,roughness:.55});
  const kitBody=group(body),kitHead=group(head);
  const badge=group(kitBody,0,.427,.183),radio=group(kitBody,.183,.471,.205);
  const lamp=group(kitHead,0,.251,.25),muffs=group(kitHead),goggles=group(kitHead);
  const shoulder=group(kitBody),medal=group(kitBody,-.074,.44,.199);
  for(const s of [-1,1]){
   box(badge,0xffd062,.072,.022,.02,s*.027,.049,0).rotation.z=-s*.55;
   box(badge,0xffda73,.072,.022,.02,s*.027,.01,0).rotation.z=-s*.55;
   box(shoulder,navy,.142,.042,.325,.174*s,.591,0);
   for(let j=0;j<3;j++)box(shoulder,gold,.016,.051,.326,(.127+j*.037)*s,.593,0);
   oval(muffs,ink,.268*s,.041,-.006,.072,.097,.083);
   oval(muffs,gold,.296*s,.049,-.006,.056,.076,.067);
   box(muffs,navy,.033,.148,.046,s*.269,.145,-.005);
   box(goggles,ink,.143,.073,.043,s*.08,.079,.218).rotation.y=s*.32;
   box(goggles,0x356478,.124,.056,.04,s*.08,.08,.23).rotation.y=s*.32;
   box(goggles,0xb6eef4,.027,.039,.012,s*.08,.087,.252).rotation.z=-.42
  }
  box(goggles,ink,.046,.017,.024,0,.093,.237);
  box(radio,ink,.095,.123,.052,0,0,0);box(radio,navy,.013,.081,.014,-.029,.089,0);
  for(let i=0;i<3;i++)box(radio,0x799291,.063,.008,.009,0,-.013+i*.021,.029);
  box(radio,0xf98739,.021,.022,.01,.023,-.038,.029);
  box(medal,0xc3362c,.063,.095,.013,0,.043,0);
  disc(medal,gold,.048,.02,0,0,.015,8).rotation.x=pi/2;
  for(const [color,r,d] of [[ink,.074,.01],[gold,.059,.028],[shine,.044,.043]]){
   disc(lamp,color,r,.034,0,0,d,16).rotation.x=pi/2
  }
  const grades=[
   [vest,hat,reflect],[0x167b9b,0xf4f5e6,0xffe182],[0xc43e31,0xc83725,0xffedb5],
   [0x166859,0x194847,0xffca57],[0x464074,0xe9eff5,0xaeecec],[0x152f51,0xffca41,0xf7ba4e],
   [0x126db4,0x7be6ed,0xe7fff7],[0x87283a,0xffeed3,0xffbd42],[0x396457,0x63c1aa,0xf4fbc5],
   [0x4e305e,0x522665,0xfdd36f],[0x202c3c,0xefe9d2,0xf3b332]
  ];
  function dress(level){
   const palette=grades[level]||grades[1+(level-1)%(grades.length-1)];
   jacket.color.set(palette[0]);shell.color.set(palette[1]);trim.color.set(palette[2]);
   badge.visible=level>0;lamp.visible=level>=1;radio.visible=level>=2;
   muffs.visible=level>=3;shoulder.visible=level>=4;medal.visible=level>=5;
   goggles.visible=level===4||level===7||level===9;
   person.uniform=level
  }
  const sparkles=group(p);
  sparkles.visible=false;
  for(let j=0;j<14;j++){
   const flash=group(sparkles),size=.02+.012*(j%3);
   for(const rot of [0,pi/2]){
    const q=oval(flash,shine,0,0,0,size*.38,size*1.78,size*.36);q.rotation.z=rot
   }
  }
  function change(progress){
   sparkles.visible=progress>0&&progress<1;
   if(!sparkles.visible)return;
   for(const [j,flash] of sparkles.children.entries()){
    const u=clamp(1.45*progress-.45*(j%7)/6);
    const a=2.4*j+u*3.4,r=.31+.55*sin(pi*u);
    flash.position.set(cos(a)*r,.47+u*2.15+.09*sin(j),sin(a)*r);
    flash.rotation.z=progress*4+j;flash.scale.setScalar(1.45*sin(pi*u))
   }
  }

  const legs=[],arms=[],features=[],drops=[],stars=[];
  box(pelvis,navy,.432,.183,.32,0,-.013,0);
  live(box(body,jacket,.484,.58,.343,0,.289,0));
  live(box(body,trim,.492,.067,.351,0,.202,0));
  box(body,ink,.485,.062,.345,0,.038,0);
  box(body,navy,.065,.58,.35,0,.30,0);
  box(body,0xb68746,.098,.061,.018,0,.04,.18);
  disc(body,skin,.103,.155,0,.615,0,12);
  oval(head,skin,0,.026,0,.233,.251,.223);
  oval(head,0x4c3021,0,.081,-.039,.245,.24,.214);
  oval(head,skin,0,.015,.213,.035,.032,.029);
  live(oval(head,shell,0,.185,0,.275,.189,.268));
  live(disc(head,shell,.299,.042,0,.186,.035,24));
  disc(head,0xae621e,.253,.023,0,.16,.006,24);
  live(box(head,shell,.061,.078,.285,0,.333,0));
  box(head,reflect,.105,.055,.022,0,.252,.248);
  const smile=group(head,0,-.054,.211);
  const mouth=live(oval(smile,0x552f28,0,-.006,.003,.051,.035,.01));
  const tongue=live(oval(smile,0xf2876b,0,-.022,.011,.029,.012,.006));
  // Four bent strokes make a little comic frustration mark just above the helmet.
  const temper=group(head,.32,.32,.08);
  for(let n=0;n<4;n++){
   const spike=group(temper);spike.rotation.z=n*pi*.5;
   box(spike,0xff532a,.055,.018,.02,.055,.027,0).rotation.z=-.39;
   box(spike,0xff532a,.018,.055,.02,.027,.055,0).rotation.z=.39
  }
  for(const s of [-1,1]){
   const hip=group(pelvis,.119*s,0,0),knee=group(hip,0,-.36,0);
   box(hip,0x354e60,.192,.38,.246,0,-.18,0);
   box(knee,navy,.18,.347,.214,0,-.165,0);
   box(knee,0xe7be62,.181,.045,.217,0,-.239,0);
   box(knee,ink,.2,.153,.326,0,-.353,.04);
   legs.push({hip,knee,s});
   live(box(body,trim,.05,.35,.352,s*.155,.406,0));
   live(box(body,jacket,.117,.116,.016,s*.142,.302,.183));
   box(body,navy,.104,.021,.017,s*.142,.344,.195);
   oval(head,skin,.224*s,.02,0,.04,.064,.043);
   oval(head,0xef926b,.124*s,-.013,.181,.036,.017,.016);
   const eye=live(oval(head,ink,.085*s,.057,.206,.019,.027,.014));
   const brow=live(box(head,0x573623,.062,.015,.014,.089*s,.114,.191));
   const lip=live(oval(smile,0x552f28,s*.031,0,0,.038,.0095,.009));
   features.push({s,eye,brow,lip});
   for(let j=0;j<2;j++){
    const drop=group(head);drop.visible=false;drops.push({drop,s,j});
    oval(drop,dropMat,0,0,0,.022,.035,.022);
    oval(drop,reflect,-.008,.01,.018,.0065)
   }
   const upper=live(box(body,navy,.16,1,.168,0,0,0));
   const lower=live(box(body,0x3e5962,.14,1,.143,0,0,0));
   const glove=group(body);
   oval(glove,0xd78d3e,0,0,0,.084,.093,.083);
   oval(glove,0xffcb70,-s*.052,.023,.039,.037,.048,.035);
   arms.push({s,root:V(s*.299,.502,0),upper,lower,glove,fore:V(),hand:V()});
   for(let j=0;j<3;j++){
    const star=group(p);star.visible=false;
    for(const angle of [0,pi/2]){
     const q=disc(star,shine,.033,.098,0,.049,0,4,.02);q.rotation.z=angle;
     const r=disc(star,shine,.033,.098,0,-.049,0,4,.02);r.rotation.z=angle+pi
    }
    stars.push({star,s,j})
   }
  }
  const axis=V(),bend=V();
  function bone(o,from,to){
   axis.subVectors(to,from);o.scale.y=axis.length()+.045;
   o.position.lerpVectors(from,to,.5);o.quaternion.setFromUnitVectors(up,axis.normalize())
  }
  // Two-link arms, with the palms locked to the handle or the carton.
  function reach(arm,x,y,z){
   const {s,root,fore,hand,upper,lower,glove}=arm;
   hand.set(x,y,z);axis.subVectors(hand,root);
   const length=axis.length();axis.normalize();
   bend.set(.46*s,-1,-.38);bend.addScaledVector(axis,-bend.dot(axis)).normalize();
   fore.lerpVectors(root,hand,.5).addScaledVector(bend,Math.sqrt(Math.max(0,.334**2-length**2*.25)));
   bone(upper,root,fore);bone(lower,fore,hand);glove.position.copy(hand)
  }
  function pose(t,{stride=0,joy=0,sad=0,wave=0,happy=0,angry=0,dive=0,walk=0,lever=0,lift=0,hold=0,crateY=0,push=0,duck=0}={}){
   const gait=sin(t*15.3)*stride+sin(t*6.8)*walk;
   const smileHeld=person.expression==='happy'&&sad===0;
   const frown=person.expression==='angry'?1:0;
   const grin=Math.max(joy,happy,smileHeld?.88:0);
   const scowl=Math.max(angry,frown,person.expression==='sad'?.84*(1-sad):0);
   const wobble=sin(t*15)*wave;
   const grumble=sin(t*13)*angry;
   temper.visible=angry>.15;
   temper.scale.setScalar(angry*(1+.15*sin(t*16)));
   temper.rotation.z=.1*grumble;
   mouth.visible=grin>.1||sad>.2||scowl>.4;tongue.visible=grin>.32;
   mouth.scale.y=.002+.032*grin+.025*sad*(.76+.24*sin(t*18))+.012*scowl;
   mouth.position.y=-.003-.009*grin-.006*sad;
   tongue.scale.y=.011*grin;tongue.position.y=-.025*grin;
   const squat=duck*.113+.045*Math.abs(gait);
   pelvis.position.y=.79-squat;
   body.rotation.x=.16*stride+.084*sad+.07*angry+.11*dive+.052*walk;
   body.rotation.z=.048*wobble-.06*wave;
   head.rotation.set(.13*sad-.12*joy-.17*happy+.13*angry+.07*sin(8*t)*wave+.04*sin(t*24)*sad,
    .062*sin(t*4)*sad+.30*grumble,.038*joy-.13*wave+.07*grumble);
   for(const {hip,knee,s} of legs){
    const crook=.08+.72*duck+.48*Math.abs(gait)+joy*(s>0?.49:.78)+.64*dive+(s<0?.29*angry*(1+sin(t*15)):0);
    hip.rotation.x=-crook*.5+s*gait*.64+s*.34*dive;knee.rotation.x=crook
   }
   for(const arm of arms){
    const {s}=arm;
    let x=s*(.307+.287*joy),y=-.12+1.17*joy+.134*stride,z=.076+.066*joy+.382*gait*s;
    if(wave&&s===-1){
     x=mix(x,-.523+.168*sin(t*14.5),wave);y=mix(y,1.012+.036*cos(t*29),wave);z=mix(z,.212,wave)
    }
    if(angry){x=mix(x,-s*.162,angry);y=mix(y,.287+.072*s+.021*grumble,angry);z=mix(z,.30,angry)}
    if(dive){x=mix(x,.88*s,dive);y=mix(y,.67+.095*s,dive);z=mix(z,.19,dive)}
    if(sad&&s===1){const wipe=sad*(.93-.16*stride);x=mix(x,.1+.041*sin(t*16),wipe);y=mix(y,.798,wipe);z=mix(z,.268,wipe)}
    if(lever){x=mix(x,s*.195,lever);y=mix(y,.33+lift*.674+squat,lever);z=mix(z,.444-.14*lift,lever)}
    if(hold){x=mix(x,s*.36,hold);y=mix(y,crateY+.16-pelvis.position.y,hold);z=mix(z,.49+.138*push,hold)}
    reach(arm,x,y,z)
   }
   for(const {s,eye,brow,lip} of features){
    eye.scale.y=.027-.015*grin-.015*sad-.009*scowl;eye.rotation.z=s*(-.46*grin+.25*sad+.35*scowl);
    brow.rotation.z=s*(.61*scowl-.47*sad-.074);
    brow.position.y=.112-.027*scowl+.012*grin;brow.position.z=.194+.009*scowl;
    lip.rotation.z=s*(.41*grin-.47*sad-.38*scowl);
    lip.position.y=.004-.004*grin+.009*sad+.004*scowl
   }
   for(const {drop,s,j} of drops){
    drop.visible=sad>.06;
    if(drop.visible){
     const u=(t*2.7+j*.5+(s>0?.26:0))%1;
     drop.position.set(s*(.087+.189*u),.049-.355*u*u,.222+.087*u);
     drop.scale.setScalar(sad*Math.min(1,6*u,5*(1-u)))
    }
   }
   for(const {star,s,j} of stars){
    star.visible=joy>.01;
    if(star.visible){
     star.position.set(s*(.34+.25*j),2.223-.174*j+.073*sin(t*8+j),.027);
     star.rotation.z=.24*sin(t*6+j);star.scale.setScalar(joy*(.65+.37*sin(t*12+j)**2))
    }
   }
  }
  const person={id,kind:'worker',p,x,z,a,pose,absent:false,task:null,stars,drops,arms,temper,
   home:{x,z,a},raises:0,dress,change,expression:null,features,greeting:null,stroll:null};
  dress(0);pose(0);return person
 }
 const workers=[
  rig(1,-42,14,-.38,0xff722d,0xc58254),rig(2,42,16,.21,0x279286,0xe5a579,0xffc749),
  rig(3,6.7,12,.1,0xff722d,0xf2bd8c),rig(4,-16,17,.22,0xf37434,0xbc7546,0xffac20)
 ];
 const vehicles=[];
 // The number of boxes in a lift is independent of the two pallet locations.
 const liftCount=()=>1+workers.reduce((sum,w)=>sum+w.raises,0);
 const stackGeo=geo('mixed-lot',()=>new T.BoxGeometry());
 const stackMat=new T.MeshStandardMaterial({roughness:.88});
 function bundleCrates(pallet,count){
  const one=pallet.children[0];one.visible=count===1;
  let bundle=pallet.children[1];
  if(bundle)bundle.visible=count>1;
  if(count===1)return;
  if(!bundle||bundle.instanceMatrix.count<count*2){
   if(bundle){pallet.remove(bundle);bundle.dispose()}
   bundle=new T.InstancedMesh(stackGeo,stackMat,count*2);
   bundle.castShadow=bundle.receiveShadow=true;pallet.add(bundle)
  }
  bundle.count=count*2;
  const cols=Math.ceil(Math.cbrt(count)),rows=Math.ceil(Math.sqrt(count/cols)),levels=Math.ceil(count/(cols*rows));
  const dx=.674/cols,dy=Math.min(.91/levels,dx*.79),dz=.596/rows;
  const matrix=new T.Matrix4(),color=new T.Color();
  for(let i=0;i<count;i++){
   const x=(i%cols-(cols-1)/2)*dx,y=(Math.floor(i/(cols*rows))+.5)*dy,z=(Math.floor(i/cols)%rows-(rows-1)/2)*dz;
   bundle.setMatrixAt(i*2,matrix.makeScale(dx*.95,dy*.97,dz*.95).setPosition(x,y,z));
   bundle.setColorAt(i*2,color.set(i%2?0xc57437:0xe7a55b));
   bundle.setMatrixAt(i*2+1,matrix.makeScale(dx*.18,dy*.99,dz*.97).setPosition(x,y,z));
   bundle.setColorAt(i*2+1,color.set(0xffda91))
  }
  bundle.instanceMatrix.needsUpdate=true;bundle.instanceColor.needsUpdate=true;bundle.computeBoundingSphere()
 }
 const seaY=-1.85,diveStart=2.92,impact=3.88,fireDuration=6.26;
 // Use one pool of spray for the active shot, with independent ballistic droplets.
 const foam=group(scene),buoy=group(foam),spray=[];
 foam.visible=false;
 for(let i=0;i<8;i++){
  const arc=geo('rescue-'+i,()=>new T.TorusGeometry(.525,.13,10,9,pi/4));
  const stripe=mesh(buoy,arc,i%2?0xff6327:reflect,0,0,0);
  stripe.rotation.set(pi/2,0,i*pi/4);stripe.castShadow=false
 }
 for(let i=0;i<30;i++){
  const q=oval(foam,i%3?0xfffce5:0x9fe9ff,0,0,0,.026);
  q.castShadow=false;spray.push(q)
 }
 function pay(w,n){
  w.raises=Math.max(0,Math.min(raiseLimit,Math.floor(n)||0));
  if(!w.task?.promote)w.dress(Math.floor(w.raises/10))
 }
 function reset(w){
  w.change(0);w.dress(Math.floor(w.raises/10));
  if(w.task?.kind==='fire')foam.visible=false;
  w.task=null;w.greeting=null;w.p.visible=!w.absent;w.p.scale.setScalar(1);
  w.p.position.set(w.x,.043,w.z);w.p.rotation.set(0,w.a,0);w.pose(0)
 }
 function greet(w,time,angry,instant){
  if(w.absent||w.task)return;
  w.expression=angry?'angry':'happy';
  w.greeting={start:time,angry,instant,from:w.p.rotation.y};
  w.a=w.home.a;
  if(w.stroll)w.stroll=null,w.roam=true
 }
 function salute(w,time){
  const g=w.greeting,dt=time-g.start;
  const u=g.instant?1:ease(dt,.15,.78);
  const energy=g.instant?0:u*(1-ease(dt,1.78,2.34));
  w.p.rotation.y=mix(g.from,w.a,u);
  w.p.position.y=.043;
  w.pose(g.instant?.92:dt,g.angry?{angry:energy}:{wave:energy,happy:energy})
 }
 // Re-enter the same conversation without spending another greeting.
 function holdConversation(w,time){
  if(w.absent)return;
  reset(w);w.stroll=null;
  w.greeting={start:time,instant:true,angry:false,from:w.a}
 }
 function releaseGreeting(w,t){
  if(!w.greeting)return;
  w.greeting=null;
  if(w.roam)planWalk(w,t+.4);
  reset(w)
 }
 // The waiting spot is just clear of the rear bumper. Pick short, irregular
 // walks parallel to the lanes instead of sending staff back to their home.
 function planWalk(w,at){
  const span=3.4+Math.random()*5.4;
  let dir=Math.random()<.5?-1:1;
  if(w.x+dir*span>103||w.x+dir*span<-99)dir=-dir;
  let end=w.x+dir*span;
  if(w.z<19){
   // The delivery belt and the two reserved bays interrupt the apron.
   for(const [lo,hi] of [[-13.25,-2.75],[-56,-46],[47,57]]){
    if(w.x<lo)end=Math.min(end,lo-.18);
    if(w.x>hi)end=Math.max(end,hi+.18)
   }
  }
  w.roam=true;
  w.stroll={at,startX:w.x,end,from:w.a,duration:Math.abs(end-w.x)/1.44+.64,
   heading:Math.sign(end-w.x)*pi/2}
 }
 function wander(w,t){
  const a=w.stroll,dt=t-a.at;
  if(dt<=0)return;
  const u=clamp(dt/a.duration),step=ease(u,0,.13)*(1-ease(u,.86,1));
  const r=.12,distance=u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2;
  const x=mix(a.startX,a.end,distance/(1-r));
  const busy=workers.some(o=>o!==w&&!o.absent&&Math.abs(o.z-w.z)<.83&&Math.abs(o.x-x)<1.02&&Math.abs(o.x-w.x)>Math.abs(o.x-x));
  if(busy||dt>=a.duration){
   if(!busy)w.x=a.end;
   w.a=w.home.a;reset(w);planWalk(w,t+1.1+Math.random()*2.9);return
  }
  w.x=x;w.a=mix(mix(a.from,a.heading,ease(u,0,.12)),w.home.a,ease(u,.87,1));
  w.p.position.set(x,.043+.032*step*Math.abs(sin(dt*6.8)),w.z);
  w.p.rotation.y=w.a;w.pose(dt,{walk:step})
 }
 function takeoffX(w){
  // Choose a clear gap between bollards, away from passing truck bodies.
  let best=w.x,score=-Infinity;
  for(let i=-16;i<=16;i++){
   const x=w.x+i*.66;
   if(x<-106||x>110||Math.abs(x-(1+10*Math.round((x-1)/10)))<1.17)continue;
   let safety=6;
   for(const truck of vehicles){
    if(!truck.p.visible||truck.z<w.z-.4)continue;
    const u=clamp((truck.z-w.z)/(35.65-w.z)),eta=.78+u*(diveStart-.78);
    const tx=truck.p.position.x+(truck.parked||truck.loading?0:Math.sign(truck.a)*3.1*eta);
    safety=Math.min(safety,Math.abs(mix(w.x,x,ease(u,0,.63))-tx))
   }
   const rank=Math.min(5.2,safety)-.066*Math.abs(i);
   if(rank>score){score=rank;best=x}
  }
  return best
 }
 function react(w,kind,time,instant=false){
  if(w.absent||w.task||(kind!=='fire'&&kind!=='raise'))return false;
  if(kind==='raise'&&w.raises>=raiseLimit)return false;
  if(kind==='raise')w.raises++;
  const promote=kind==='raise'&&w.raises%10===0;
  w.greeting=null;w.stroll=null;w.absent=kind==='fire';w.expression=w.absent?'sad':'happy';
  if(instant){reset(w);if(!w.absent&&w.roam)planWalk(w,time+1)}
  else w.task={kind,promote,start:time,edge:w.absent?takeoffX(w):w.x};
  return true
 }
 function exitPath(w,dt){
  const edge=w.task?.edge??w.x;
  const run=clamp((dt-.78)/(diveStart-.78));
  const air=clamp((dt-diveStart)/(impact-diveStart));
  const afloat=Math.max(0,dt-impact);
  const x=mix(w.x,edge,ease(run,0,.63))+.075*afloat;
  const z=mix(w.z,35.65,run)+3.95*air+.15*afloat;
  const y=.043+4.08*air-5.973*air*air;
  return {x,z,y,run,air,afloat}
 }
 function splash(dt,x,z){
  foam.visible=true;foam.userData.age=dt;foam.position.set(x-.075*dt,seaY,z-.15*dt);
  buoy.position.set(.075*dt,.09+.073*sin(9*dt),.15*dt);
  buoy.scale.setScalar(ease(dt,.06,.37));buoy.rotation.z=.074*sin(dt*7);
  for(const [i,q] of spray.entries()){
   const t=Math.max(0,dt-(i%6)*.031),theta=2.4*i;
   const r=.31+t*(.96+(i%6)*.36),h=t*(3.46+(i%7)*.56)-6.04*t*t;
   q.visible=h>0;q.position.set(cos(theta)*r,h,sin(theta)*r);
   q.scale.set(.041,.107,.041).multiplyScalar(.8+.41*sin(4*i)**2)
  }
 }
 function perform(w,t){
  const {p,a,task}=w,dt=t-task.start;
  if(task.kind==='raise'){
   if(task.promote&&dt<2.8){
    // Spring up, change at the half turn and land facing the camera.
    const u=ease(dt,.27,1.43),high=Math.max(0,sin(pi*clamp((dt-.22)/1.28)));
    if(u>=.5&&w.uniform!==Math.floor(w.raises/10))w.dress(Math.floor(w.raises/10));
    p.position.y=.043+high*.57+.19*sin(pi*clamp((dt-1.6)/.65));
    p.rotation.y=a+2*pi*u;
    w.change(clamp((dt-.25)/1.75));
    w.pose(dt,{joy:ease(dt,.14,.56)*(1-ease(dt,1.96,2.52)),duck:sin(pi*ease(dt,0,.26))+.8*sin(pi*ease(dt,1.38,1.69))});
    return
   }
   if(dt>=1.68){reset(w);if(w.roam)planWalk(w,t+.63);return}
   const u=clamp((dt-.113)/.706,0,2),j=u%1,h=4*j*(1-j)*(u<1?.52:.32);
   p.position.y=.043+h;p.rotation.y=a+.077*sin(8*dt);
   w.pose(dt,{joy:ease(dt,.07,.29)*(1-ease(dt,1.31,1.57)),duck:sin(pi*ease(dt,0,.17))+.56*sin(pi*ease(dt,.736,.914))})
  }else{
   if(dt>=fireDuration-.12){reset(w);return}
   const {x,z,y,air,afloat}=exitPath(w,dt);
   const stride=ease(dt,.68,.95)*(1-ease(dt,diveStart-.13,diveStart));
   const swim=ease(afloat,0,.29),submerge=ease(air,.83,1);
   const floating=seaY-1.08+.066*sin(afloat*9);
   const altitude=mix(y-.97*submerge,floating,swim);
   p.position.set(x,altitude+.056*Math.abs(sin(15.3*dt))*stride,z);
   p.rotation.y=mix(a,Math.atan2(task.edge-w.x,35.65-w.z),ease(dt,.63,.94))*(1-ease(dt,2.04,2.56))+2.37*swim;
   p.rotation.x=.14*sin(air*pi);
   w.pose(dt,{stride,sad:ease(dt,0,.18)*(1-ease(dt,1.1,1.69)),dive:sin(pi*air)+.47*swim,duck:.73*sin(pi*ease(dt,2.66,2.96))});
   if(afloat>0)splash(afloat,x,z)
  }
 }

 // A hollow box body. Each door slat runs up the jambs then along the
 // underside of the roof, leaving the full rear aperture clear.
 function equip(p,x,z,a){
  const side=(z>=25?1:-1)*Math.sign(a),teal=0x386e73,rail=0xa9c5bd;
  const panels=[],parcels=[];
  box(p,teal,2,.09,4.64,0,2.902,-1.1);box(p,teal,1.94,1.86,.074,0,1.95,1.18);
  box(p,0x263e40,1.98,.084,4.64,0,1.037,-1.1);
  for(const s of [-1,1]){
   box(p,teal,.078,1.91,4.64,s*.963,1.98,-1.1);
   box(p,rail,.093,1.87,.11,s*.962,1.98,-3.427);
   for(let j=0;j<13;j++)box(p,0x468782,.055,1.81,.16,s*1.01,1.985,-3.14+j*.34)
  }
  for(let i=0;i<17;i++)disc(p,0x798c8b,.039,1.7,0,1.094,-3.33+i*.26,12).rotation.z=pi/2;
  for(let i=0;i<14;i++){
   const slat=group(p);
   box(slat,i===0?navy:i===4?0xf9b848:0x55928b,1.827,.123,.064,0,0,0);
   if(i===0){
    box(slat,ink,.68,.054,.072,0,0,-.076);
    for(const s of [-1,1])box(slat,rail,.067,.067,.092,s*.302,0,-.048)
   }
   panels.push(slat)
  }
  const cart=group(p,-side*1.34,0,-4.76);
  box(cart,0xd18d35,.83,.082,.782,0,.733,0);box(cart,navy,.75,.057,.69,0,.191,0);
  for(const s of [-1,1])for(const q of [-1,1]){
   disc(cart,ink,.093,.083,s*.317,.132,q*.291,12).rotation.z=pi/2;
   box(cart,navy,.046,.53,.046,s*.337,.457,q*.305)
  }
  for(let i=0;i<2;i++){
   const pallet=group(p),c=group(pallet);
   box(c,i?0xd27b39:0xe6a45c,.646,.429,.534,0,.215,0);
   for(const s of [-1,1])box(c,0xffdb94,.057,.433,.537,s*.195,.215,0);
   box(c,reflect,.205,.135,.006,0,.209,-.27);
   for(let j=0;j<8;j++)box(c,ink,j%3?.009:.015,.074,.009,-.071+j*.02,.208,-.273);
   pallet.visible=false;parcels.push(pallet)
  }
  const truck={kind:'truck',p,a,x,z,side,cart,panels,parcels,parked:z<=22,delay:0,loaded:0,loads:0,loading:null,get quantity(){return liftCount()},get full(){return this.loads===2||this.loaded>=Math.max(2,this.quantity)}};
  vehicles.push(truck);
  truck.lane=truck.parked?(a>0?22.85:20.12):z;truck.bay=z;
  door(truck,0);cart.visible=false;return truck
 }
 function door(truck,q){
  truck.opening=q;
  truck.panels.forEach((slat,j)=>{
   const distance=.0625+j*.125+q*1.719;
   const angle=clamp((distance-1.566)/.24)*pi*.5;
   slat.position.set(0,1.08+Math.min(1.566,distance)+.153*sin(angle),
    -3.431+.153*(1-cos(angle))+Math.max(0,distance-1.806));
   slat.rotation.x=angle
  })
 }
 function helper(truck){
  let nearest=null,d=Infinity;
  for(const w of workers){
   if(w.absent||w.task||w.greeting)continue;
   const r=Math.hypot(w.x-truck.p.position.x+4*Math.sign(truck.a),w.z-truck.z);
   if(r<d){nearest=w;d=r}
  }
  return nearest
 }
 const duration=5.86;
 function brake(dt){
  const t=clamp(dt,0,duration),r=.44;
  return t<r?t*t/(2*r):t>duration-r?duration-r-(duration-t)**2/(2*r):t-r/2
 }
 function startLoad(truck,time,instant=false){
  if(truck.loading||truck.full)return false;
  const w=helper(truck);
  if(!w)return false;
  const count=truck.quantity,parcel=truck.parcels[truck.loads];
  bundleCrates(parcel,count);
  truck.rollingShot=truck.parked&&(truck.loaded+count>=2);
  w.stroll=null;truck.loading={start:time,worker:w,parcel,count};w.task={kind:'loading',truck};
  parcel.visible=true;
  if(instant)finishLoad(truck,time);else delivery(truck,0);
  return true
 }
 function finishLoad(truck,time,abort=false){
  if(!truck.loading)return;
  const {start,worker,parcel}=truck.loading;
  parcel.visible=!abort;parcel.scale.setScalar(1);
  if(!abort){
   parcel.position.set(0,1.134,.37-truck.loads++*2.15);
   truck.loaded+=truck.loading.count
  }
  truck.cart.visible=false;door(truck,0);truck.delay+=brake(time-start);
  truck.loading=null;
  if(!abort){
   // A loaded vehicle pulls out under its own power, from its actual position.
   if(truck.rollingShot){
    truck.parked=false;truck.launch=time;truck.delay=time;
   }
   const end=standBy(truck);
   worker.x=end.x;worker.z=end.z;worker.a=worker.home.a;
   planWalk(worker,time+5)
  }else if(worker.roam)planWalk(worker,time+.6);
  reset(worker)
 }
 function standBy(truck){
  const z=truck.z;
  const waitingZ=z<18?z+1.86:z<21?17.59:z<24?21.48:z<28?27.49:31.54;
  return {x:truck.p.position.x-Math.sign(truck.a)*4.66,z:waitingZ}
 }
 function delivery(truck,t){
  const {worker:w,parcel}=truck.loading,{p,a,z,side,cart}=truck;
  const out=ease(t,.08,.996),apart=ease(t,4.88,5.72);
  const step=ease(t,1.67,2.43)-ease(t,2.84,3.54);
  const x=-side*.84*step,r=-3.984-.776*step;
  const turn=-side*pi*.5*(ease(t,1.66,2.35)-ease(t,2.94,3.55));
  const dx=p.position.x+r*sin(a),dz=z-x*sin(a);
  // Approach via the walking strip between the parked and moving lanes.
  const nearby=Math.abs(w.x-dx)<5;
  const pathX=mix(w.x,dx,nearby?out:ease(out,.11,.89));
  const pathZ=nearby?mix(w.z,dz,out):mix(w.z,20,ease(out,0,.35))+mix(0,dz-20,ease(out,.65,1));
  const walk=sin(pi*out)+sin(pi*apart),stride=walk+.55*sin(pi*step);
  const end=standBy(truck);
  w.p.position.set(mix(pathX,end.x,apart),.043+walk*.06*Math.abs(sin(17*t)),mix(pathZ,end.z,apart));
  w.p.rotation.y=mix(mix(w.a,a+turn,out),w.home.a,apart);
  const open=ease(t,1.035,1.645)-ease(t,4.17,4.75);
  const grab=ease(t,2.236,2.485)-ease(t,3.747,3.94);
  const lift=ease(t,2.526,2.856),put=ease(t,3.526,3.76),push=ease(t,3.615,3.825);
  const lever=ease(t,.805,1.039)-ease(t,1.466,1.74)+ease(t,3.94,4.18)-ease(t,4.73,4.94);
  const bottom=.774+.436*lift-.076*put;
  door(truck,open);
  cart.visible=t<5.55;cart.scale.setScalar(ease(t,0,.34)*(1-ease(t,4.89,5.51)));
  if(t<2.48){
   parcel.position.copy(cart.position);parcel.position.y=.774*cart.scale.y;parcel.scale.copy(cart.scale)
  }else{
   const slide=ease(t,3.798,4.157),reach=.5+.117*push;
   parcel.scale.setScalar(1);
   parcel.position.set(x+sin(turn)*reach,bottom,mix(r+cos(turn)*reach,.37-truck.loads*2.15,slide))
  }
  w.pose(t,{stride,lever,lift:ease(open,0,.51),hold:grab,crateY:bottom-.043,push,
   duck:ease(t,2.05,2.45)*(1-lift)})
 }
 function fleet(trucks,time){
  for(const truck of trucks){
   const {p,x,a,parcels,loading}=truck;
   let wait=0;
   if(loading){
    const t=time-loading.start;
    if(t>=duration)finishLoad(truck,loading.start+duration);
    else wait=brake(t)
   }
   if(!truck.parked){
    const start=-101,span=208;
    const dir=Math.sign(a);
    // Stationary trucks ease into dedicated exit lanes, clear of the belt.
    const elapsed=Math.max(0,time-truck.delay-wait);
    const age=truck.launch==null?Infinity:elapsed;
    const dist=3.1*(age<1.46?age*age/2.92:elapsed-(truck.launch==null?0:.73));
    const beat=((x-start+dist*dir)%span+span)%span;
    if(truck.launch!=null){
     const u=clamp(dist/16);
     truck.z=p.position.z=mix(truck.bay,truck.lane,ease(u));
     p.rotation.y=a-dir*Math.atan((truck.lane-truck.bay)*30*u*u*(1-u)*(1-u)/16);
     if(u===1){truck.delay+=.73;truck.launch=null;truck.side=-dir}
    }
    if(!truck.loading&&(beat<1||beat>span-1)){truck.loaded=truck.loads=0;parcels.forEach(q=>q.visible=false)}
    p.position.x=start+beat;
    p.visible=beat>1&&beat<span-1;
    p.scale.setScalar(ease(Math.min(beat,span-beat),0,4))
   }
   if(truck.loading)delivery(truck,time-truck.loading.start)
  }
  for(const w of workers){
   if(w.task){if(w.task.kind!=='loading')perform(w,time)}
   else if(w.greeting)salute(w,time);
   else if(!w.absent&&w.stroll)wander(w,time)
  }
 }
 function offDuty(w,off,time){
  if(w.absent===off)return;
  if(w.task?.kind==='loading')finishLoad(w.task.truck,time,true);
  w.absent=off;w.expression=null;w.stroll=null;w.roam=false;Object.assign(w,w.home);reset(w)
 }
 function closeView(item,aspect,phase,elapsed){
  if(item.kind==='worker'){
   const k=Math.max(1,.77/aspect);
   const firing=phase==='fire';
   const pan=firing?ease(elapsed,.52,2.77):0,wide=firing?ease(elapsed,.45,1.52):0;
   const leap=firing?exitPath(item,elapsed):null;
   const tx=leap?.x??item.x,tz=leap?.z??item.z;
   const ty=phase==='choose'||phase==='back'||phase==='raise'?1.39:
    1.39-.5*wide+.29*(leap?.y||0)-1.17*ease(elapsed,3.54,4.18);
   const d=(5.26+5.23*wide-2.2*(firing?ease(elapsed,3.3,4.5):0))*k,angle=mix(item.a,2.29,pan);
   return localView({x:tx+sin(angle)*d,y:(1.87+4.99*wide)*k,z:tz+cos(angle)*d,
    tx,ty,tz,fov:36})
  }
  const k=Math.max(1,1.29/aspect),u=Math.sign(item.a);
  // On a full load, frame both the cab pulling away and the waiting worker.
  const leaving=phase==='loading'&&item.rollingShot?ease(elapsed,duration-.94,duration+.68):0;
  const tx=item.p.position.x-(3.78-2.11*leaving)*u;
  return localView({x:tx-(5.39+.72*leaving)*k*u,y:(3.58+3.01*leaving)*k,z:item.z-item.side*u*(4.29+6.6*leaving)*k,tx,ty:1.35,tz:item.z+.12*item.side*u,fov:36})
 }
 function settle(trucks,time){
  for(const truck of trucks)if(truck.loading)finishLoad(truck,time);
  for(const w of workers)if(w.task)reset(w)
 }
 return {workers,pay,equip,helper,startLoad,finishLoad,react,offDuty,closeView,fleet,settle,duration,fireDuration,impact,greet,holdConversation,releaseGreeting,foam,buoy}
}
