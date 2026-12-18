import {tr} from './i18n.mjs'
// Coordinates in metres. Columns run left to right, each accessible door
// lies on the upper edge of the continuous front row.
export const MAG=8;
export const rig={y:2.48*MAG,z:-13,upper:5.82*MAG,fore:6.95*MAG,level:2.04,deck:59.6,railMin:-5,railMax:21};
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export function ease(t,lo=0,hi=1){let x=clamp((t-lo)/(hi-lo));return x*x*x*(x*(x*6-15)+10)}
export const mix=(a,b,t)=>a+(b-a)*t;
export const stops=[0,.365,.655,1];
export const deliveryX=-8;
export const zones=[
 {id:'life',ink:0x147364,place:tr('C 区'),color:'#177461',first:11,center:13},
 {id:'writing',ink:0x345d98,place:tr('B 区'),color:'#305884',first:16,center:17},
 {id:'work',ink:0xf56232,place:tr('A 区'),color:'#b04425',first:21,center:21}
];
export const tierX=i=>(i-21)*4.91, tierZ=j=>4.6-j*2.22;
// Fixed loading plan, with short blocks grouped by bay and row. Rows are
// independent of browser, texture creation, time and camera position.
function berthPlan(){
 const skyline=[13,14,12,23,22,22,16,15,20,19,17,21,17,10,9,16,16,22,21,23,17,17,18,13,12,19,18,19,14,12,22,23,22,19,22,18,20,22,16,15];
 const plan=[skyline];
 let seed=328116;
 const dice=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
 const band=[14,22,14,19,13,20,23,15,20,14,21,17,21,15,14,21];
 for(let j=1;j<20;j++){
  const row=[];
  for(let i=0;i<40;i++){
   const h=band[Math.floor(i/2.5)] + dice(7)-3;
   const near=j%4!==1&&dice(4)?plan[j-1][i]:h;
   row.push(clamp(near+dice(5)-2,5,28))
  }
  plan.push(row);
 }
 // Shorter loading aisles and a few taller clusters distinguish the groups.
 for(let j=1;j<20;j++){
  for(const i of [1,6,14,23,29,38])plan[j][i]=clamp(plan[j][i],7,15);
 }
 plan[12][14]=3;plan[19][39]=28;
 let delta=14080-plan.flat().reduce((a,b)=>a+b,0);
 while(delta){
  const i=dice(40),j=1+dice(19);
  if((i===14&&j===12)||(i===39&&j===19)||plan[j][i]>=27||plan[j][i]<=5)continue;
  plan[j][i]+=Math.sign(delta);delta-=Math.sign(delta)
 }
 return plan;
}
const stackPlan=berthPlan();
export const layers=(i,j=0)=>stackPlan[j][i];
export function homeBox(id,slot=0){
 const i=zones[id].first+slot;
 return {x:tierX(i),z:tierZ(0),bottom:layers(i)*rig.level,doors:0,turn:0};
}
export function durationFor(id,slot=0){
 if(id===1)return 1.65;
 if(id===0)return 1.12;
 if(slot===0)return 2.8;
 const b=homeBox(id,slot),p=homeBox(2);
 const dist=Math.hypot(b.x-p.x,b.bottom-p.bottom);
 return Math.round(clamp(2.82+dist*.14,2.8,4.75)*10)/10;
}
export function caption(id,t,slot=0,watch=0){
 if(id===1)return t<.16?tr('寻找书名'):t<.49?tr('从书架取书'):t<.9?tr('摊开书页'):tr('开始阅读');
 if(id===0)return t<.6?tr('摘下卡片'):tr('展开收藏');
 const job=patrol(watch),first=job.carrying&&job.held===slot;
 if(!first&&t<.39)return job.carrying&&t<.15?tr('放回上一箱'):t<.31?tr('沿轨定位'):tr('锁定箱位');
 return t>=1?tr('已开箱'):t<(first?.2:.515)?tr('提箱'):t<(first?.488:.658)?tr('吊运'):t<(first?.69:.79)?tr('落箱'):t<(first?.8:.86)?tr('送上阅读台'):tr('开箱');
}
export function approach(t,goal,dt,duration){
 const step=Math.max(0,dt)/(goal?duration:duration*.65);
 return goal?Math.min(1,t+step):Math.max(0,t-step);
}
function solveArm(base,x,z,reel,H,lock){
 const {upper:a,fore:b}=rig;
 const dx=x-base,dz=z-rig.z;
 const yaw=Math.atan2(dz,dx),l=Math.hypot(dx,dz),h=reel-rig.deck-rig.y,distance=Math.hypot(l,h);
 if(distance>=a+b||distance<=Math.abs(a-b))throw Error(tr('目标超出机械臂行程'));
 const upper=Math.atan2(h,l)+Math.acos(clamp((a*a+distance*distance-b*b)/(2*a*distance),-1,1));
 const fore=Math.atan2(h-a*Math.sin(upper),l-a*Math.cos(upper));
 return {upper,fore,yaw,distance,H,reel,x,z,turn:0,lock,base};
}
// One free berth lets three distinct boxes change places without spawning
// doubles. The box and berth cycles coincide after twelve transfers.
export const liftPeriod=6.4;
// Two pairs of accessible berths straddle the central turntable.
// Alternate banks and visit the neighbouring berth on each empty return.
const patrolSlots=[0,-1,1],berths=[16,-10,13,-13].map(i=>homeBox(2,i));
const railAt=x=>mix(rig.railMin,rig.railMax,clamp((x+65)/145));
const dockReel=b=>Math.max(46,b.bottom+17);
// Integral of a smooth acceleration ramp, a long constant-speed pass and
// a mirrored braking ramp. This avoids a sudden whip through the centre.
function traverse(t,start,end){
 const u=clamp((t-start)/(end-start)),r=.25;
 const ramp=k=>r*k*k*k*(1-k/2);
 return (u<r?ramp(u/r):u>1-r?1-r-ramp((1-u)/r):u-r/2)/(1-r);
}
function bridgeArc(u){return 4*u*(1-u)}
function lineArm(x,z,H,base,reel,lock){
 reel=Math.max(reel,H+7);
 const reach=Math.sqrt(100**2-(z-rig.z)**2-(reel-rig.deck-rig.y)**2);
 return solveArm(clamp(base,x-reach,x+reach),x,z,reel,H,lock);
}
export function patrol(time=0){
 const n=Math.floor(time/liftPeriod+1e-10),q=Math.max(0,time-n*liftPeriod);
 const order=patrolSlots.map((_,j)=>patrolSlots[(n+j)%3]);
 const held=order[0],cargo={};
 order.forEach((s,j)=>cargo[s]={...berths[(n+j)%4]});
 const src=cargo[held],dest=berths[(n+3)%4],next=cargo[order[1]];
 const carrying=q<5.1;
 const rise=ease(q,0,1.66),travel=traverse(q,.55,4.52),lower=ease(q,3.44,5.1);
 const arch=bridgeArc(travel);
 const height=mix(mix(src.bottom,70,rise),dest.bottom,lower)+4*arch;
 // Keep the load out in front of the rails and the shoulder while
 // crossing the centre line. The four fall lines always remain vertical.
 const box=cargo[held]={...src,x:mix(src.x,dest.x,travel),z:src.z+37*arch,bottom:height};
 // Twistlocks open on contact. Lift the spreader clear of both loads
 // before travelling to the next berth, then close on the corner fittings.
 const across=ease(q,5.48,6.04),up=ease(q,5.23,5.56),down=ease(q,5.96,6.26);
 const x=mix(box.x,next.x,across),z=box.z;
 const H=mix(mix(height,Math.max(dest.bottom,next.bottom)+9,up),next.bottom,down)+3.27;
 const base=mix(mix(railAt(src.x),railAt(dest.x),ease(q,.51,4.55)),railAt(next.x),across);
 const reel=mix(mix(mix(dockReel(src),87+4*arch,ease(q,0,1.57)),dockReel(dest),ease(q,3.53,5.1)),dockReel(next),across);
 const lock=1-ease(q,5.10,5.23)+ease(q,6.27,6.4);
 const arm=lineArm(x,z,H,base,reel,lock);
 return {arm,cargo,order,held,carrying,src,dest};
}
// A manual order starts from the exact patrol pose. The timeline is
// reversible so cancelling also restores every berth and the live queue.
export function dispatch(id,t,slot=0,watch=0){
 t=clamp(t);
 const run=patrol(watch),{cargo,held,carrying,src,dest,arm:a}=run;
 const first=carrying&&slot===held;
 const result={...run,selected:id,slot,first,belt:0,parked:cargo[held],load:cargo[slot]};
 if(t===0)return result;
 let parked=cargo[held];
 if(!first&&carrying){
  const to=Math.abs(src.x-parked.x)<Math.abs(dest.x-parked.x)?src:dest;
  const coast=ease(t,0,.112),land=ease(t,.047,.15);
  parked=cargo[held]={...parked,x:mix(parked.x,to.x,coast),z:mix(parked.z,to.z,coast),bottom:mix(parked.bottom,to.bottom,land)};
 }
 const source=cargo[slot];
 const rise=first?ease(t,.01,.21):ease(t,.392,.523);
 const sweep=first?ease(t,.11,.51):ease(t,.49,.665);
 const descent=first?ease(t,.47,.695):ease(t,.626,.792);
 const belt=4.6*(first?ease(t,.747,.817):ease(t,.815,.874));
 const doors=first?ease(t,.795,.978):ease(t,.843,.988);
 const bottom=mix(mix(source.bottom,69,rise),.24,descent);
 const x=mix(source.x,deliveryX,sweep);
 const seaward=first?ease(t,.022,.176):ease(t,.4,.55);
 const z=mix(source.z,12.4,seaward)+15*bridgeArc(sweep);
 const load=cargo[slot]={x,z:z+belt,bottom,turn:0,doors};
 const reach=first?1:ease(t,carrying?.205:.082,.32);
 const oldX=carrying?parked.x:a.x;
 const ax=mix(oldX,x,reach);
 const az=mix(carrying?parked.z:a.z,z,reach)+32*bridgeArc(reach)*clamp(Math.abs(oldX-x)/104);
 const up=first?1:ease(t,carrying?.17:.025,carrying?.22:.105),down=first?1:ease(t,.312,.37);
 const H=mix(mix(carrying?parked.bottom+3.27:a.H,70,up),bottom+3.27,down)
         +9*(first?ease(t,.709,.784):ease(t,.799,.856));
 const lock=first?1-ease(t,.69,.71):
   a.lock*(1-ease(t,carrying?.15:0,carrying?.17:.025))+ease(t,.37,.39)-ease(t,.787,.8);
 const base=mix(a.base,railAt(ax),ease(t,0,.128));
 const reel=mix(mix(a.reel,84,ease(t,0,first?.195:.235)),48,descent);
 const arm=lineArm(ax,az,H,base,reel,lock);
 return {...result,arm,load,parked,belt};
}
export const tourPosition=p=>clamp(p)-Math.sin(clamp(p)*Math.PI*2)*.103;
function blendViews(a,b,k){
 if(k<=0)return a;if(k>=1)return b;
 const q={};for(const j in a)q[j]=mix(a[j],b[j],k);return q;
}
export function approachView(from,to,t){
 const v=blendViews(from,to,ease(t));
 if(t<=0||t>=1)return v;
 const lift=Math.sin(t*Math.PI)*Math.min(28,Math.hypot(from.x-to.x,from.z-to.z)*.18);
 return {...v,y:v.y+lift,z:v.z+lift*.62};
}
function viewAt(aspect,x,y,z,tx,ty,tz,fov){
 const q=clamp((1.50-aspect)/.94);
 const k=1+q*.43;
 const f=fov+q*15;
 return {x:tx+(x-tx)*k,y:ty+(y-ty)*(1+q*.5),z:tz+(z-tz)*k,tx,ty,tz,
   fov:aspect<.56?2*Math.atan(Math.tan(f*Math.PI/360)*.56/Math.max(.25,aspect))*180/Math.PI:f};
}
export function yardView(aspect,route,az=0,el=0,width=Infinity){
 const narrow=clamp((1.67-aspect)/.94);
 if(route===-1){
  const dist=Math.max(203,257/Math.max(.26,aspect));
  return {x:-46+az*dist,y:35+dist*(.55+el),z:-5+dist*.85,tx:-7,ty:43,tz:-5,fov:50};
 }
 // The low camera is deliberately outside the yard. Keep the highest joint
 // and the unbroken horizon of cargo together at phone widths.
 if(route===2){
  // Leave the sky at the right for the project list even when the wrist
  // is over the lowest berth. Keep a fixed horizon for the return swing.
  const fov=46+6*narrow,angle=-.085+az;
  const reserved=width<=360?121:width<=500?132:width<=720?171:0;
  const edge=(width-reserved-20)/width;
  const fit=reserved?146/(edge-16/width-.035):0;
  const span=Math.max(255+28*narrow,fit);
  const distance=Math.max(173,span/(2*aspect*Math.tan(fov*Math.PI/360)));
  const tx=reserved?Math.min(-13-24*narrow,-64+(edge-.53)*span):-13-24*narrow;
  return {x:tx+Math.sin(angle)*distance,y:25+el*distance+14*narrow,
   z:Math.cos(angle)*distance-1,tx,ty:55+5*narrow,tz:-3,fov};
 }
 const distance=[164,166][route]*(1+narrow*.19)*Math.max(1,.79/aspect);
 const angle=[-.42,-.285,-.13][route]+az;
 const tx=[-14,-9][route]+narrow*11;
 return {x:tx+Math.sin(angle)*distance,y:[27,38,22][route]+el*distance+12*narrow,
  z:Math.cos(angle)*distance-1,tx,ty:[48,50,54][route]+6*narrow,tz:-3,fov:46+narrow*12};
}
export function cameraPose(s,t,aspect,az=0,el=0,id=2,width=Infinity){
 const hero=yardView(aspect,id,az,el,width);
 const a=viewAt(aspect,-41+az*90,Math.max(1.7,5+el*90),72,7,48,-2,69);
 const b=viewAt(aspect,-85+az*190,103+el*132,172,-3,43,-7,43);
 if(s<.365)return blendViews(a,hero,ease(s,0,.365));
 if(s<.655)return blendViews(hero,b,ease(s,.365,.655));
 const map=yardView(aspect,-1,az,el);
 return blendViews(b,map,ease(s,.655,1));
}
export function doorwayView(aspect){
 const halfH=Math.max(1.14,2.56/aspect),dist=halfH/Math.tan(18*Math.PI/180);
 return {x:deliveryX,y:1.32,z:18.08+dist,tx:deliveryX,ty:1.26,tz:17,fov:36};
}
export function director(aspect,s,t,id,az=0,el=0,state=dispatch(id,t),width=Infinity){
 if(t<=0)return cameraPose(s,0,aspect,az,el,id,width);
 const {x,z,bottom:y}=state.load;
 const hero=yardView(aspect,id,az,el,width);
 const detail=viewAt(aspect,x-5,y+5.9,z+18,x,y+1.4,z,37);
 if(!state.first&&t<.496)return blendViews(hero,detail,ease(t,.146,.307));
 if(state.first&&t<.285)return blendViews(hero,detail,ease(t,.08,.28));
 if(t<(state.first?.504:.662)){
  const v=yardView(aspect,id);
  return {...v,x:v.x-7,ty:v.ty-2,y:v.y+7,fov:v.fov+2};
 }
 const follow=viewAt(aspect,x+8,y+5.1,z+19,x,y+1.3,z,39);
 const opening=viewAt(aspect,deliveryX+1.4,3.8,z+12.6,deliveryX,1.35,z,35);
 const near=blendViews(follow,opening,state.first?ease(t,.585,.795):ease(t,.693,.848));
 return blendViews(near,doorwayView(aspect),state.first?ease(t,.789,1):ease(t,.84,1));
}
