import {cupSurface} from './taste.mjs'
import * as T from './three-r165.module.js'
import {clamp,mix,ease} from './motion.mjs'

// Everything is modelled in the local units of the porcelain or the planter.
// Moving tools keep their physical size. Only the camera changes magnification.
export function makeRituals(tray,f,cup,plant,tools,mill,state,reach){
 const {group,mesh,disc,box,pipe}=tools;
 const {brass,ring,enamel,ivory}=mill;
 const {pw:w,ph:h,single}=f,side=single?1:-1,pi=Math.PI,tau=2*pi;
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const chrome=(color,roughness=.28,metalness=.1)=>{
  const m=new T.MeshStandardMaterial({color,roughness,metalness});m.userData.pottery=true;return m
 };
 const sharedBall=new T.SphereGeometry(1,16,10);
 function oval(p,c,x,y,z,a,b=a,d=a){
  const q=mesh(p,sharedBall,c,x,y,z);q.scale.set(a,b,d);return q
 }
 function lathe(p,c,profile,n=48){
  return mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),c,0,0,0)
 }
 function mounted(o,name){
  const q=group(tray);q.position.copy(o.position);q.scale.copy(o.scale);q.name=name;return q
 }
 const garden=mounted(plant,'Watering'),counter=mounted(cup,'Brewing');
 const brassRim=chrome(0xc58b42,.27,.54),wood=chrome(0x874621,.48,.06);
 const water=chrome(0xbdeafb,.13,.14);water.transparent=true;water.opacity=.8;water.emissive.set(0x273c42);
 const coffee=chrome(0x54200d,.18),cream=chrome(0xffecc4,.37);
 const up=v(0,1,0),tmp=v(),axis=v(),obj=new T.Object3D();
 // A single instanced draw per flow. Velocity increases with time under
 // gravity. Streams narrow as the water accelerates away from the spout.
 function flow(parent,name,material,count=40){
  const q=new T.InstancedMesh(sharedBall,material,count);
  q.name=name;q.frustumCulled=false;q.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(q);q.visible=false;
  function bead(a,b,r){
   axis.subVectors(b,a);const l=axis.length();if(l<1e-6)return;
   obj.position.lerpVectors(a,b,.5);obj.scale.set(r,l*.5+r*.4,r);
   obj.quaternion.setFromUnitVectors(up,axis.multiplyScalar(1/l));
   obj.updateMatrix();q.setMatrixAt(q.count++,obj.matrix)
  }
  const prev=v(),next=v();
  function arc(start,end,t,r,from=0,to=1,n=24){
   if(to<=from)return;
   const fall=Math.min(.25,Math.max(0,start.y-end.y)*.68);
   for(let j=0;j<=n;j++){
    const u=mix(from,to,j/n);
    next.lerpVectors(start,end,u);next.y+=fall*u*(1-u);
    if(j)bead(prev,next,r*(1-.28*u));
    prev.copy(next)
   }
  }
  return {q,arc,bead,reset(){q.count=0;q.visible=false},finish(){
   q.visible=q.count>0;if(q.visible)q.instanceMatrix.needsUpdate=true
  }}
 }
 function ripple(parent,color){
  const m=chrome(color,.14);m.transparent=true;m.depthWrite=false;
  const r=ring(parent,m,1,.031,0,0,0,48);r.castShadow=false;r.visible=false;
  return (t,x,y,z,size)=>{
   r.visible=t>=0&&t<1;if(!r.visible)return;
   r.position.set(x,y+.0025,z);r.scale.setScalar(size*(.1+.9*t));m.opacity=.74*(1-t)
  }
 }
 // The handle remains on the outside of the frame. Position the body
 // from the moving nozzle, so the water never detaches during a tilt.
 function hold(body,mouth,where,turn,azimuth=0){
  body.rotation.set(0,(side>0?0:pi)+azimuth,turn,'YXZ');
  tmp.copy(mouth).applyQuaternion(body.quaternion);
  body.position.copy(where).sub(tmp);
 }
 const wet=chrome(0x2a1810,.22);wet.transparent=true;wet.depthWrite=false;
 const damp=mesh(plant,new T.CircleGeometry(1,52),wet,0,.2397,0);
 damp.rotation.x=-pi/2;damp.castShadow=false;damp.name='Moist compost';
 const leaves=plant.getObjectByName('Pothos'),soilY=.241;
 const leafPoints=leaves.geometry.attributes.position,pearls=[];
 for(let i=0;i<5;i++){
  const a=i*2.35;let nearest=Infinity,at=0;
  for(let j=0;j<leafPoints.count;j++){
   const score=Math.hypot(leafPoints.getX(j)-.25*Math.cos(a),leafPoints.getZ(j)-.25*Math.sin(a))-leafPoints.getY(j)*.19;
   if(score<nearest){nearest=score;at=j}
  }
  const p=oval(leaves,water,leafPoints.getX(at),leafPoints.getY(at)+.006,leafPoints.getZ(at),.009,.006,.011);
  oval(p,ivory,-.27,.68,.16,.28);pearls.push(p)
 }
 // Painted sheet metal, open fill hole, double seams, arched handle,
 // tapered lance and perforated brass rose. The opening faces the soil.
 const can=group(garden);can.name='Watering can';
 const sage=chrome(0x3d9183,.29,.26),edge=chrome(0x124b45,.23,.26);
 lathe(can,sage,[[0,0],[.174,0],[.187,.012],[.187,.253],[.178,.28],[.128,.311],[.104,.311],[.101,.3],[.092,.27],[.084,.20],[0,.20]]);
 disc(can,0x123933,.095,.006,0,.262,0);
 for(const y of [.019,.042,.244,.268])ring(can,y===.042||y===.244?brassRim:edge,.186,.005,0,y,0);
 ring(can,edge,.104,.01,0,.312,0);
 pipe(can,edge,.018,[[-.172,.25,0],[-.148,.407,0],[-.05,.48,0],[.087,.47,0],[.18,.38,0],[.181,.242,0]]);
 pipe(can,wood,.022,[[-.097,.457,0],[-.03,.484,0],[.055,.482,0],[.12,.451,0]]);
 pipe(can,sage,.022,[[.171,.244,0],[.3,.27,0],[.336,.166,0],[.276,.065,0],[.165,.046,0]]);
 const points=[[-.152,.061,0],[-.278,.113,0],[-.494,.251,0],[-.661,.312,0]];
 pipe(can,edge,.032,points);pipe(can,sage,.055,[[-.149,.058,0],[-.207,.084,0],[-.255,.107,0]]);
 pipe(can,brassRim,.008,[[-.158,.23,0],[-.256,.18,0],[-.367,.169,0]]);
 const rose=group(can,-.661,.312,0);rose.rotation.z=2.024;
 disc(rose,brassRim,.03,.075,0,.033,0,36,2.52);
 disc(rose,0xffce73,.074,.009,0,.075,0,36);ring(rose,brassRim,.075,.005,0,.077,0);
 const pores=[];
 for(let j=0;j<7;j++){
  const a=j*pi/3,r=j?.045:0;
  const x=r*Math.cos(a),z=r*Math.sin(a);
  disc(rose,0x644424,.006,.003,x,.081,z,10);
  pores.push(v(x,.082,z).applyQuaternion(rose.quaternion).add(rose.position))
 }
 const rain=flow(garden,'Watering spray',water,112),from=v(),target=v(),to=v(),nozzle=v();
 const gardenAngle=single?.68:pi-.68;
 const dryLeaves=new T.Color(0xffffff),freshLeaves=new T.Color(0xeaffeb);
 function tend(t,clock,active){
  const wetness=active&&!state.wasWet?ease(t,.34,.86):Number(state.watered);
  damp.visible=wetness>0;
  const area=wetness;
  damp.position.set(side*.09*(1-area),.2397,.065*(1-area));damp.scale.setScalar(.152*Math.sqrt(area));
  wet.opacity=.4+.53*(active?Math.sin(pi*ease(t,.34,.94)):0);
  const sway=active?.028*Math.sin(23*t)*ease(t,.26,.45)*(1-ease(t,.58,.94)):0;
  leaves.rotation.set(sway*.42,sway*1.1,-sway*side);
  leaves.material.color.copy(dryLeaves).lerp(freshLeaves,wetness);
  pearls.forEach((p,i)=>{
   const start=.34+.067*i;
   const size=active&&!state.wasWet?ease(t,start,start+.14):Number(state.watered);
   p.visible=size>0;p.scale.set(.009*size,.006*size,.011*size)
  });
  rain.reset();can.visible=active&&t>.056&&t<.949;
  if(!can.visible)return;
  const inHand=ease(t,.064,.263)*(1-ease(t,.787,.949)),tilt=ease(t,.194,.36)*(1-ease(t,.63,.784));
  const sweep=Math.sin((t-.3)*pi*4.4)*.26;
  const az=gardenAngle+sweep;
  target.set(.113*Math.cos(az),soilY,.113*Math.sin(az));
  nozzle.set((single?.391:.304)*Math.cos(az)+side*(1-inHand)*3,(single?1.071:.616)+.281*(1-inHand),single?.043+.06*sweep:.304*Math.sin(az)+.033);
  hold(can,pores[0],nozzle,.03+.64*tilt,single?.175:.27);
  if(t>.267&&t<.788){
   for(let j=0;j<pores.length;j++){
    const a=pi*j/3;
    from.copy(pores[j]).applyQuaternion(can.quaternion).add(can.position);
    to.copy(target);to.x+=j?.026*Math.cos(a):0;to.z+=j?.026*Math.sin(a):0;
    // Continuous fine streams avoid aliasing the old 59 droplets/s against RAF.
    const head=clamp((t-.267)*12),tail=clamp((t-.704)*12);
    rain.arc(from,to,t,.0038+.00032*Math.sin(16*t+j),tail,head,12)
   }
   for(let i=0;i<11&&t>.342&&t<.753;i++){
    const q=(clock*6.2+i*.382)%1,a=i*2.4;
    v0.copy(target).add(v1.set(.042*q*Math.cos(a),.039*4*q*(1-q),.038*q*Math.sin(a)));
    v1.copy(v0);v1.y+=.008;rain.bead(v0,v1,.0042)
   }
  }
  rain.finish()
 }
 const v0=v(),v1=v();

 // A tapered paper sachet with folded seams. Its string passes over the
 // rolled lip, then hangs under gravity with a printed tag outside the cup.
 const teaRig=group(counter);teaRig.name='Tea preparation';
 const bag=group(teaRig);bag.name='Tea sachet';
 const fabric=chrome(0xe4c793,.77);fabric.transparent=true;fabric.opacity=.87;
 const pouch=mesh(bag,new T.CylinderGeometry(.047,.068,.108,4,1,false,pi/4),fabric,0,0,0);
 pouch.scale.z=.66;
 box(bag,cream,.092,.008,.047,0,-.054,0);
 box(bag,cream,.069,.011,.036,0,.056,0);
 box(bag,brass,.012,.007,.0365,0,.057,0);
 for(let i=0;i<14;i++){
  const a=i*2.39;
  const flake=oval(bag,i%3?0x593715:0x788147,.038*Math.cos(a),-.043+.042*(i%4)/4,.022*Math.sin(a),.008,.013,.004);
  flake.rotation.z=a
 }
 const thread=flow(teaRig,'Cotton string',cream,27);
 const tag=group(teaRig);tag.name='Tea label';
 box(tag,0x0b6456,.064,.082,.005,0,-.041,0);
 box(tag,brass,.058,.003,.006,0,-.073,0);
 oval(tag,0xffdb82,0,-.036,.003,.014,.021,.002).rotation.z=-.66;
 oval(tag,cream,0,-.009,.003,.005);
 const pot=group(teaRig);pot.name='Porcelain teapot';
 const porcelain=chrome(0xf9dfaa,.24),celadon=chrome(0x508781,.29);
 lathe(pot,porcelain,[[0,0],[.104,0],[.11,.01],[.158,.032],[.188,.084],[.193,.123],[.173,.168],[.118,.203],[.115,.212],[0,.212]]);
 ring(pot,celadon,.11,.008,0,.01,0);ring(pot,brassRim,.116,.005,0,.211,0);
 lathe(pot,celadon,[[.114,.213],[.117,.22],[.097,.235],[.072,.246],[.031,.252],[0,.251]]);
 oval(pot,wood,0,.271,0,.031,.023,.031);ring(pot,brass,.03,.004,0,.266,0);
 for(let i=0;i<12;i++){
  const a=tau*i/12;
  const sprig=group(pot,.191*Math.cos(a),.112,.191*Math.sin(a));sprig.rotation.y=pi/2-a;
  oval(sprig,celadon,-.012,0,0,.012,.025,.004).rotation.z=.51;
  oval(sprig,celadon,.011,.009,0,.011,.022,.004).rotation.z=-.51;
 }
 pipe(pot,wood,.017,[[0,.167,-.154],[0,.342,-.157],[0,.432,-.064],[0,.442,.038],[0,.355,.157],[0,.168,.154]]);
 pipe(pot,0xd3984b,.021,[[0,.391,-.124],[0,.438,-.049],[0,.442,.03],[0,.405,.11]]);
 for(const z of [-.155,.155])oval(pot,celadon,0,.166,z,.028);
 const spout=v(-.335,.221,0);
 pipe(pot,porcelain,.042,[[-.156,.084,0],[-.209,.105,0],[-.253,.183,0],[-.29,.21,0]]);
 pipe(pot,porcelain,.029,[[-.267,.192,0],[-.298,.215,0],spout.toArray()]);
 ring(pot,brassRim,.029,.004,spout.x,spout.y,0).rotation.z=pi/2;
 const infusion=flow(teaRig,'Hot water',water);
 const tea=group(cup);tea.name='Lemon tea';
 // The first liquid is almost clear. Tannin diffuses outwards from the
 // sachet through concentric rings of vertices, stirred by the current.
 const teaMesh=new T.RingGeometry(.00001,.144,56,12);
 const colors=new T.BufferAttribute(new Float32Array(teaMesh.attributes.position.count*3),3);
 teaMesh.setAttribute('color',colors);
 const tint=chrome(0xffffff,.22,.02);tint.vertexColors=true;
 const amber=mesh(tea,teaMesh,tint,0,0,0);amber.rotation.x=-pi/2;amber.castShadow=false;
 const pale=new T.Color(0xf8dfb2),strong=new T.Color(0xac480e),blend=new T.Color();
 let stained=-1;
 function diffuse(t){
  if(t===stained)return;stained=t;
  const pos=teaMesh.attributes.position;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i)+.04,z=-pos.getY(i)-.025;
   const wave=.065*Math.sin(13*t+36*x-41*z)+.039*Math.cos(23*t+54*z);
   const stain=clamp((t-.29)*2.9-2.85*Math.hypot(x,z)+wave);
   blend.copy(pale).lerp(strong,Math.sqrt(stain));colors.setXYZ(i,blend.r,blend.g,blend.b)
  }
  colors.needsUpdate=true
 }
 const lemon=group(tea);lemon.name='Lemon slice';
 disc(lemon,0xe29d1c,.065,.01,0,0,0,48);disc(lemon,0xffefb5,.058,.003,0,.006,0,48);
 for(let j=0;j<9;j++){
  const wedge=mesh(lemon,new T.RingGeometry(.008,.053,7,1,j*tau/9+.04,tau/9-.08),j%2?0xffcd46:0xf7ba32,0,.008,0);
  wedge.rotation.x=-pi/2
 }
 for(let i=0;i<2;i++){
  const leaf=oval(lemon,0x66833c,-.069-i*.018,.007,-.009-i*.038,.016,.004,.03);
  leaf.rotation.y=.72-i*1.1
 }
 const teaRipple=ripple(tea,0xfffee1),lineA=v(),lineB=v();
 function steep(t,level,y,active,show,travel){
  teaRig.visible=active||show;tea.visible=show&&level>.001;
  if(tea.visible){
   diffuse(active?t:1);
   const settle=active?ease(t,.736,.847):1;
   lemon.visible=settle>0;
   lemon.position.set(.047+(1-settle)*travel,.005+(1-settle)*.55+.012*Math.sin(settle*pi),-.04);
   lemon.rotation.set((1-settle)*1.17,.25+(1-settle)*1.4,0);
   teaRipple(active&&t>.297&&t<.91?((t>.836?t-.836:t-.297)*9)%1:-1,0,0,0,.117)
  }
  if(!teaRig.visible)return;
  const fall=active?ease(t,.163,.289):1;
  const shake=active?.08*(.5+.5*Math.cos((t-.552)*pi*14))*ease(t,.428,.534)*(1-ease(t,.693,.782)):0;
  const floating=active?ease(t,.44,.642):1;
  bag.visible=tag.visible=active?t>.163:true;
  bag.position.set(-.046-.12*(1-fall),.124+floating*Math.max(0,y-.158)+shake+(1-fall)*1.94,.035);
  bag.rotation.z=active?.23*Math.sin(t*21):-.09;
  fabric.color.setHex(0xf8e2b4).lerp(strong,active?ease(t,.36,.78)*.51:.51);
  tag.position.set(-.101,.211+.024*(1-floating)+shake*.43+(1-fall)*1.86,.137);
  tag.rotation.set(-.12,-.58,active?.14*Math.sin(t*31)*(1-ease(t,.6,.91)):0);
  thread.reset();
  if(bag.visible){
   lineA.set(0,.058,0).applyQuaternion(bag.quaternion).add(bag.position);
   lineB.set(-.092,.271+shake*.5+(1-fall)*1.89,.12);
   thread.arc(lineA,lineB,0,.002,0,1,6);
   thread.arc(lineB,tag.position,0,.002,0,1,9);thread.finish()
  }
  infusion.reset();
  pot.visible=active&&t>.19&&t<.681;
  if(pot.visible){
   const approach=ease(t,.194,.294)*(1-ease(t,.56,.681));
   const tilt=ease(t,.268,.368)*(1-ease(t,.474,.556));
   nozzle.set(.029+side*.064+(1-approach)*travel,.52+.29*(1-approach),single?.018:-.033);
   hold(pot,spout,nozzle,.061+.84*tilt);
   if(t>.293&&t<.559){
    to.set(.024,y,-.021);
    infusion.arc(nozzle,to,t,.012,ease(t,.518,.559),ease(t,.293,.335));
    infusion.finish()
   }
  }
 }

 // A coffee dripper rests on a brass bridge above the cup. The bed swells
 // slightly when wet, then drains after the kettle has been righted.
 const coffeeRig=group(counter);coffeeRig.name='Pour over';
 const filter=group(coffeeRig);filter.name='Dripper';
 const blue=chrome(0x205065,.28),steel=chrome(0xa6b6b5,.27,.54);
 ring(filter,brassRim,.15,.008,0,.009,0);
 ring(filter,brassRim,.075,.006,0,.152,0);
 for(let i=0;i<3;i++){
  const a=pi*.46+i*tau/3,x=Math.cos(a),z=Math.sin(a);
  pipe(filter,brassRim,.007,[[x*.146,.009,z*.146],[x*.128,.024,z*.128],[x*.097,.142,z*.097],[x*.072,.152,z*.072]])
 }
 lathe(filter,blue,[[.019,.096],[.038,.106],[.047,.118],[.165,.273],[.166,.292],[.156,.298],[.142,.29],[.036,.15],[.018,.117]]);
 ring(filter,ivory,.161,.006,0,.294,0);
 pipe(filter,blue,.014,[[.149,.266,0],[.212,.271,0],[.209,.208,0],[.088,.174,0]]);
 for(let j=0;j<20;j++){
  const u=tau*j/20;
  const rib=group(filter);rib.rotation.y=u;
  tools.beam(rib,0x437687,.0043,[.063,.141,0],[.163,.275,0])
 }
 const paper=lathe(filter,cream,[[.019,.146],[.141,.281],[.17,.323],[.165,.324],[.091,.232],[.018,.15]],64);
 const folds=paper.geometry.attributes.position;
 for(let j=0;j<folds.count;j++){
  if(folds.getY(j)<.28)continue;
  const u=Math.atan2(folds.getX(j),folds.getZ(j)),s=1+.031*Math.cos(32*u);
  folds.setXYZ(j,folds.getX(j)*s,folds.getY(j)+.002*Math.cos(32*u),folds.getZ(j)*s)
 }
 paper.geometry.computeVertexNormals();
 const grounds=chrome(0x744126,.85),bed=group(filter);bed.name='Coffee bed';
 const mound=oval(bed,grounds,0,0,0,.124,.015,.124);
 const foam=[];
 for(let j=0;j<22;j++){
  const a=j*2.39,r=.104*Math.sqrt((j+.2)/22);
  const bubble=oval(bed,j%4?0xb7743e:0xf9cd8c,Math.cos(a)*r,.015,Math.sin(a)*r,.006);
  foam.push(bubble)
 }
 const rippleBed=ripple(bed,0xeab676);
 const kettle=group(coffeeRig);kettle.name='Gooseneck kettle';
 lathe(kettle,steel,[[0,0],[.149,0],[.168,.017],[.166,.064],[.115,.221],[.11,.243],[0,.243]]);
 for(const [r,y] of [[.157,.01],[.167,.044],[.161,.077],[.116,.222]])ring(kettle,0x546a6e,r,.004,0,y,0);
 disc(kettle,0x273b40,.117,.014,0,.249,0,36,.94);
 disc(kettle,wood,.039,.034,0,.272,0,24,.87);
 pipe(kettle,0x3e3028,.022,[[.122,.204,0],[.211,.245,0],[.277,.214,0],[.303,.042,0]]);
 pipe(kettle,wood,.027,[[.262,.222,0],[.286,.169,0],[.302,.041,0]]);
 const tip=v(-.373,.236,0);
 pipe(kettle,steel,.016,[[-.144,.048,0],[-.209,.06,0],[-.243,.186,0],[-.274,.247,0],[-.329,.257,0],tip.toArray()]);
 ring(kettle,brassRim,.016,.003,tip.x,tip.y,0).rotation.z=pi/2;
 const rinse=flow(coffeeRig,'Spiral pour',water),drip=flow(coffeeRig,'Filtered drops',coffee);
 const black=group(cup);black.name='Filter coffee';
 const surface=mesh(black,new T.CircleGeometry(.144,56),coffee,0,0,0);
 surface.rotation.x=-pi/2;surface.castShadow=false;
 ring(black,0x864117,.139,.002,0,.001,0,56);
 for(let i=0;i<21;i++){
  const a=.1+i*.087+Math.sin(i)*.08,r=.134-.015*(i%3)/2;
  const b=.002+.003*(1+Math.cos(i*2.5))*.5;
  oval(black,i%3?0xab5e2e:0xd9a262,Math.cos(a)*r,.001,Math.sin(a)*r,b,.002,b)
 }
 const rippleCoffee=ripple(black,0xf6c48c);
 function filterCoffee(t,y,clock,active){
  coffeeRig.visible=active;
  rippleCoffee(active&&t>.395&&t<.862?(t-.395)*13%1:-1,0,0,0,.127);
  if(!active)return;
  const set=ease(t,.177,.29),remove=ease(t,.78,.901);
  filter.visible=t>.177&&t<.901;
  filter.position.set((1-set+remove)*2.12,.266+Math.pow(1-set+remove,.62)*1.36,-.17*(1-set+remove));
  filter.rotation.y=side>0?0:pi;
  const bloom=ease(t,.344,.461)*(1-ease(t,.65,.784));
  bed.position.y=.257+bloom*.017;
  mound.scale.set(.12+bloom*.012,.013+.008*bloom,.12+bloom*.012);
  grounds.color.setHex(0x754521).lerp(coffee.color,ease(t,.344,.471));
  foam.forEach((b,j)=>{
   const q=.55+.45*Math.sin(j+clock*6);
   b.visible=bloom>.005;b.scale.setScalar((.005+.008*q)*bloom);b.position.y=.012+.005*bloom+.003*q
  });
  const a=pi*(1.4+5.25*clamp((t-.358)/.299)),r=.013+.052*ease(t,.393,.566);
  const x=r*Math.cos(a),z=r*Math.sin(a);
  rippleBed(t>.37&&t<.703?(t-.37)*19%1:-1,x,.019,z,.05);
  kettle.visible=t>.22&&t<.801;
  const reach=ease(t,.22,.331)*(1-ease(t,.687,.801));
  const tilt=ease(t,.298,.387)*(1-ease(t,.614,.697));
  nozzle.set(x+side*(.039+(1-reach)*2.65),.785+.252*(1-reach),z-.028);
  hold(kettle,tip,nozzle,.02+.52*tilt,-side*.077);
  rinse.reset();drip.reset();
  if(t>.336&&t<.686){
   to.set(x,.266+bed.position.y+.017,z);
   const from=ease(t,.648,.686),until=ease(t,.336,.372);
   const pulse=1-.69*ease(t,.394,.43)*(1-ease(t,.451,.48));
   rinse.arc(nozzle,to,t,.0085*pulse,from,until);rinse.finish()
  }
  if(t>.384&&t<.784){
   from.set(0,.364,0);to.set(0,y,0);
   const run=ease(t,.409,.478)*(1-ease(t,.641,.731));
   if(run>.12)drip.arc(from,to,t,.006*run,0,1,16);
   for(let j=0;j<3;j++){
    const u=(clock*3.13+j/3)%1;
    if(u>(t-.384)*17||u<(t-.724)*17)continue;
    v0.lerpVectors(from,to,u*u);v1.copy(v0);v1.y+=.014;
    drip.bead(v0,v1,.0075)
   }
   drip.finish()
  }
 }

 // Separate the mug from the saucer. Exchange a full mug for an empty
 // one before brewing; the saucer stays planted on the desk.
 const latte=cup.getObjectByName('Latte'),vessel=cup.getObjectByName('Rolled ceramic rim');
 const movable=cup.children.slice(cup.children.indexOf(vessel));
 const mug=group(cup);mug.name='Removable mug';mug.add(...movable);
 const freeSurface=cupSurface(latte,tea,black,amber,surface,lemon);
 const cupInverse=cup.quaternion.clone().invert(),upright=new T.Quaternion(),steamAxis=v(0,1,0);
 let foreground=null;
 const mist=new T.MeshBasicMaterial({color:0xfff8db,transparent:true,opacity:.32,depthWrite:false});
 mist.userData.pottery=true;
 const curls=[-1,0,1].map(i=>{
  const q=pipe(mug,mist,.0036,[[0,0,0],[.016,.063,-.004],[-.016,.125,0],[.018,.205,-.015]]);
  q.castShadow=q.receiveShadow=false;q.position.x=i*.055;return q
 });
 const focus=v();
 function compose(camera,amount,watering){
  if(amount<=0)return null;
  const anchor=watering?plant:cup,unit=anchor.scale.x;
  const pt=focus.copy(anchor.position);pt.y+=unit*(watering?.421:.28);
  pt.project(camera);
  const a=(1+pt.x)*w/2,b=(1-pt.y)*h/2;
  const ref=v1.copy(anchor.position);ref.x+=unit;ref.y+=unit*(watering?.421:.28);
  ref.project(camera);
  const px=Math.abs(ref.x-pt.x)*w/2;
  const max=Math.min(w/(watering?2.08:1.56),h/(watering?1.85:2.08));
  const magnify=clamp(max/px,1.08,4.7);
  const zoom=mix(1,magnify,amount);
  const dx=mix(a,w*.5-side*px*magnify*(watering?.271:.09),amount);
  const dy=mix(b,Math.min(h*.63,h*(watering?.437:.45)+px*magnify*(watering?.09:.286)),amount);
  const tx=dx-a*zoom,ty=dy-b*zoom;
  const old=camera.view;
  camera.setViewOffset(w,h,old.offsetX-tx/zoom,old.offsetY-ty/zoom,w/zoom,h/zoom);
  camera.updateProjectionMatrix();
  return {zoom,tx,ty}
 }
 function step(t,clock,reduced,camera,turning){
  const a=state.action,key=a?.key,isTea=key==='tea',isCoffee=key==='coffee',preparing=isTea||isCoffee;
  const watering=key==='plant';
  const focusTime=(watering||isCoffee)&&!reduced&&!turning?ease(t,0,.205)*(1-ease(t,.836,1)):0;
  // Tea stays in the full desk view. Enter from the right, clear of the book.
  // Measure to the frame edge at cup depth, allowing room for the whole pot.
  let travel=2.235;
  if(isTea){
   focus.copy(cup.position).project(camera);
   focus.x=1;
   travel=(focus.unproject(camera).x-cup.position.x)/cup.scale.x+.72
  }
  const old=preparing&&t<.104;
  const current=old?a.old:state.drink;
  const swap=preparing&&(a.level>0||a.old==='tea');
  const away=swap?ease(t,.01,.101)*(1-ease(t,.108,.192)):0;
  mug.position.set(away*travel,.34*Math.sin(away*pi*.5),.227*away);
  mug.rotation.set(0,0,-side*.072*away);
  const sipping=key==='sip'&&!reduced&&!turning;
  foreground=null;
  const fill=isTea?ease(t,.326,.56):ease(t,.414,.758);
  const level=old?a.level:preparing?fill:sipping?mix(a.level,state.level,ease(t,.459,.63)):state.level;
  const y=.067+.172*level;
  let tilt=0;
  if(sipping){
   const lip=Math.atan2(.257-y+.069*Math.pow(1-clamp(level/.48),1.5),.143);
   tilt=lip*ease(t,.335,.465)*(1-ease(t,.638,.781));
   const pose=reach.carry(mug,camera,t,false,tilt);
   foreground=reach.mask(mug,camera,null,pose.focus)
  }
  latte.visible=current==='latte'&&level>.001;
  black.visible=current==='coffee'&&level>.001;
  for(const liquid of [latte,tea,black]){
   liquid.position.y=y;liquid.scale.setScalar(.813+.177*ease(level,0,.6))
  }
  tend(t,clock,watering);
  steep(t,level,y,isTea&&!old,current==='tea',travel);
  teaRig.position.copy(mug.position).applyQuaternion(cup.quaternion);
  teaRig.quaternion.copy(cup.quaternion).multiply(mug.quaternion).multiply(cupInverse);
  filterCoffee(t,y,clock,isCoffee&&!old);
  freeSurface(tilt,level,y,t);
  upright.copy(mug.quaternion).invert();
  curls.forEach((o,i)=>{
   o.visible=!reduced&&clock<state.hotUntil&&level>.15&&(!preparing||t>(isTea?.5:.84));
   if(!o.visible)return;
   const q=(clock*.77+i/3)%1;
   o.position.set(0,q*.134,0).applyQuaternion(upright);
   o.position.x+=i*.055;o.position.y+=.26;
   o.quaternion.setFromAxisAngle(steamAxis,clock*1.63+i).premultiply(upright);
   o.scale.setScalar(Math.sin(pi*q)*(.76+i*.11)*clamp(state.hotUntil-clock))
  });
  return compose(camera,focusTime,watering)
 }
 return {step,get foreground(){return foreground}}
}
