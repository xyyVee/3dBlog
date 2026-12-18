import {clamp,approach,tourPosition,ease,mix,zones,durationFor} from './motion.mjs';
// The route and its position are the only source of truth. No pending timers,
// promises, or independent animations survive a new selection.
export class Session {
 constructor(reduced=false){
  this.speed=1;this.reduced=reduced;this.s=.365;this.az=0;this.el=0;this.id=2;this.slot=0;this.pending=false;
  this.mode='explore';this.trip=null;this.t=0;this.goal=1;this.paused=false;
  this.clock=0;this.browseSeconds=0;this.browsePaused=false;this.browseHold=0;this.patrolSeconds=0;this.patrolPaused=false;this.pickupTime=0;this.mark=null;
 }
 get duration(){return durationFor(this.id,this.slot)}
 // Consume this invitation exactly once, including after seek, replay or skip.
 consumeOpen(){
  if(!this.opened||!this.pending)return false;
  this.pending=false;return true;
 }
 get active(){return this.mode==='delivery'}
 get opened(){return this.active&&this.t===1&&this.goal===1}
 get endAt(){
  if(!this.active||!this.playing||this.mark===null)return null;
  const left=Math.abs(this.goal-this.t)*this.duration;
  return this.mark+1000*left*(this.goal?1:.65)/this.speed;
 }
 get playing(){return !this.paused&&!!(this.trip||(this.active&&this.t!==this.goal))}
 select(id,slot=0){
  if(!zones[id])return;
  if(this.active){this.s=.365;this.az=this.el=0}
  this.pickupTime=this.patrolSeconds;this.id=id;this.slot=slot;this.pending=true;this.t=this.reduced?1:0;
  this.mode='delivery';this.goal=1;this.trip=null;this.paused=false;
 }
 home(){
  this.pending=false;
  this.mode='explore';this.t=0;this.goal=1;this.paused=false;this.trip=null;
 }
 visit(end,tour=false){
  this.home();end=clamp(end);
  if((this.reduced&&!tour)||Math.abs(this.s-end)<.001){
   this.s=end;this.az=0;this.el=0;return;
  }
  this.trip={end,start:this.s,a:this.az,b:this.el,elapsed:0,tour,
    duration:tour?Math.max(1.25,14*(1-this.s)):1.1+2.55*Math.abs(this.s-end)};
 }
 reverse(){
  this.goal=1-this.goal;this.pending=!!this.goal;this.paused=false;
  if(this.reduced||this.goal===this.t)this.skip();
 }
 skip(){
  if(!this.active)return;
  this.paused=false;
  if(this.goal)this.t=1;else this.home();
 }
 preferences(value){
  this.reduced=value;
  if(value){this.trip=null;this.paused=false;if(this.active)this.skip()}
 }
 seek(value){
  this.trip=null;
  if(this.active){
   this.t=clamp(value);this.pending=this.goal===1||this.t===1;this.paused=this.t>0&&this.t<1;
   if(this.t===1)this.goal=1;
   if(this.t===0){this.goal=1;this.paused=true}
  }else{this.s=clamp(value);this.paused=false}
 }
 toggle(){
  if(this.opened){this.select(this.id,this.slot);this.t=0;return}
  if(this.trip||this.active){this.paused=!this.paused;return}
  if(this.s>.998)this.s=0;
  this.visit(1,true);
 }
 // Count time from the input itself. A slow or missing frame must not add latency.
 sync(now){
  if(this.mark!==null&&now>this.mark)this.tick((now-this.mark)/1000);
  this.mark=Math.max(now,this.mark??now);
 }
 tick(dt){
  if(this.paused||dt<=0)return;
  dt*=this.speed;
  if(!this.reduced){
   this.clock+=dt;
   if(!this.active&&this.id===1&&!this.browsePaused){
    this.browseSeconds+=Math.max(0,dt-this.browseHold);
    this.browseHold=Math.max(0,this.browseHold-dt)
   }
   if(!this.active&&!this.patrolPaused)this.patrolSeconds+=dt;
  }
  if(this.active){
   this.t=approach(this.t,this.goal,dt,this.duration);
   if(this.t===0&&this.goal===0)this.home();
  }else if(this.trip){
   const q=this.trip;q.elapsed+=dt;
   const u=clamp(q.elapsed/q.duration),k=q.tour?tourPosition(u):ease(u);
   this.s=mix(q.start,q.end,k);this.az=q.a*(1-k);this.el=q.b*(1-k);
   if(u===1){this.trip=null;this.s=q.end;this.az=this.el=0}
  }
 }
}
