import {petRecordings} from './pet-recordings.mjs'
import {tr,language,islesKey} from './i18n.mjs'
import {shipFeedback,foldLetter} from './feedback.mjs'
import {raiseLimit} from './dockhands.mjs'
import * as T from './three-r165.module.js'
import {clamp,ease,approachView} from './motion.mjs'

// A real local calendar day, independent of the scene's repeating sky cycle.
export function harborDay(date=new Date()){
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].join('-')
}
export function localFlock(coast,redraw,host=window){
 const key=islesKey+'gulls-away',read=()=>{try{return host.localStorage.getItem(key)}catch{return null}};
 let away=read(),timer;
 function check(){
  const now=new Date();
  const hide=away===harborDay(now);
  if(hide!==coast.fleeing){coast.setAbsent(hide);redraw()}
  clearTimeout(timer);
  const next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  timer=setTimeout(check,Math.max(100,+next-now+80))
 }
 function other(e){if(e.key===key||e.key===null){away=read();check()}}
 host.addEventListener('storage',other);host.addEventListener('pageshow',check);
 host.document.addEventListener('visibilitychange',check);
 check();
 return {
  scare(time,reduced){
   away=harborDay();
   try{host.localStorage.setItem(key,away)}catch{}
   coast.scatter(time,reduced);check()
  },
  dispose(){
   clearTimeout(timer);host.removeEventListener('storage',other);host.removeEventListener('pageshow',check);
   host.document.removeEventListener('visibilitychange',check)
  }
 }
}

// A separate daily record per uniform prevents one dismissal in a second
// tab from undoing another. Re-check the date when a sleeping tab resumes.
export function staffRegistry(staff,player,redraw,host=window){
 const prefix=islesKey+'fired.',payKey=islesKey+'raise.',memo=new Map();
 function read(key){
  try{return host.localStorage.getItem(key)??memo.get(key)}catch{return memo.get(key)}
 }
 function save(key,value){
  memo.set(key,value);
  try{host.localStorage.setItem(key,value)}catch{}
 }
 let timer;
 function check(){
  const now=new Date(),date=harborDay(now);
  for(const w of staff.workers){
   const key=prefix+w.id;
   const off=read(key);
   const raises=Number(read(payKey+w.id))||0;
   if(raises!==w.raises)staff.pay(w,raises);
   staff.offDuty(w,off===date,player.clock)
  }
  clearTimeout(timer);
  timer=setTimeout(check,Math.max(100,+new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now+80));
  queueMicrotask(redraw)
 }
 const sync=e=>{if(!e.key||e.key.startsWith(prefix)||e.key.startsWith(payKey))check()};
 host.addEventListener('storage',sync);host.addEventListener('pageshow',check);
 host.document.addEventListener('visibilitychange',check);check();
 return {
  greet(w){
   const key=islesKey+'greet.'+w.id,day=harborDay();
   const [stamp,n]=String(read(key)||'').split('/');
   const count=stamp===day?(Number(n)||0)+1:1;
   save(key,day+'/'+count);
   staff.greet(w,player.clock,count>5*(1+w.raises),player.reduced)
  },
  decide(w,choice){
   if(!staff.react(w,choice,player.clock,player.reduced))return false;
   if(choice==='fire')save(prefix+w.id,harborDay());
   else save(payKey+w.id,String(w.raises));
   return true
  },
  dispose(){
   clearTimeout(timer);host.removeEventListener('storage',sync);host.removeEventListener('pageshow',check);
   host.document.removeEventListener('visibilitychange',check)
  }
 }
}

// Decode on demand. The Web Audio buffers below are shared across taps.
function petRecording(kind,rate){
 const raw=atob(petRecordings[kind]),n=raw.length/2;
 const pcm=new Float32Array(n);
 for(let i=0;i<n;i++){
  const bits=raw.charCodeAt(2*i)|raw.charCodeAt(2*i+1)<<8;
  pcm[i]=(bits<<16>>16)/32768
 }
 if(rate===24000)return pcm;
 const out=new Float32Array(Math.round(n*rate/24000));
 for(let j=0;j<out.length;j++){
  const t=j*24000/rate,k=Math.floor(t);
  out[j]=pcm[k]+(t-k)*((pcm[k+1]??0)-pcm[k])
 }
 return out
}
// Integrate the instantaneous pitch so glides do not introduce phase jumps.
export function harborClip(kind,rate=24000){
 if(Object.hasOwn(petRecordings,kind))return petRecording(kind,rate);
 const duration={boat:2.52,truck:.49,raise:1.04,fire:1.54,splash:.82}[kind];
 const samples=new Float32Array(Math.ceil(duration*rate)),tau=Math.PI*2;
 let seed=87391;
 const noise=()=>((seed=1664525*seed+1013904223>>>0)/2147483648-1);
 const smooth=(x,a,b)=>ease(x,a,b);
 function note(at,len,paint){
  let angle=0,air=0;
  const from=Math.round(at*rate),end=Math.min(samples.length,Math.floor((at+len)*rate));
  for(let i=from;i<end;i++){
   const t=(i-from)/rate,u=t/len;
   air+=.39*(noise()-air);
   const v=paint(t,u,air,hz=>{angle+=tau*hz/rate;return angle});
   samples[i]+=v*smooth(t,0,.005)*(1-smooth(u,.92,1))
  }
 }
 if(kind==='boat'){  // Two low ship whistles with a slightly staggered valve and a distant echo.
  for(const [hz,delay,level] of [[85.6,0,.26],[114.4,.046,.16],[143.1,.084,.093]]){
   note(delay,2.38,(t,u,air,phase)=>{
    const a=phase(hz*(.947+.053*smooth(t,0,.22)-.032*smooth(u,.72,.92)+.0023*Math.sin(t*8)));
    const brass=Math.sin(a)+.52*Math.sin(2*a+.42)+.31*Math.sin(3*a)+.17*Math.sin(4*a+.2)+.087*Math.sin(5*a)+.041*Math.sin(7*a);
    const valve=smooth(t,0,.184)*(1-smooth(u,.63,.95));
    return level*valve*(brass+.061*air)*(.97+.03*Math.sin(4.7*t))
   })
  }
  for(let i=samples.length-1;i>=rate*.21;i--)samples[i]+=.15*samples[i-Math.round(rate*.21)]
 }else if(kind==='truck'){
  for(const [start,len] of [[0,.156],[.218,.235]]){
   for(const hz of [416,512])note(start,len,(t,u,_,phase)=>{
    const a=phase(hz*(.981+.019*smooth(t,0,.025)-.012*u));
    return .124*(Math.sin(a)+.43*Math.sin(a*2)+.23*Math.sin(a*3)+.09*Math.sin(a*5))*smooth(t,0,.023)*(1-smooth(u,.66,1))
   })
  }
 }else if(kind==='splash'){
  let low=0;
  note(0,.82,(t,u,air,phase)=>{
   low+=.07*(air-low);
   const a=phase(172-112*smooth(t,0,.24));
   return (low*1.41+air*.24+.17*Math.sin(a)*Math.exp(-12*t))*smooth(t,0,.032)*Math.exp(-4.4*t)
  });
  for(let j=0;j<20;j++){
   const freq=460+410*(noise()+1);
   note(.055+j*.027,.082,(t,u,_,phase)=>.023*Math.sin(phase(freq*(1+u*.44)))*Math.sin(Math.PI*u))
  }
 }else{
  // A rounded /u/ glissando and a breathy falling sob, driven by vocal formants.
  const joy=kind==='raise';
  const syllables=joy?[[0,.384,242,476,425],[.342,.68,376,587,267]]:[[0,.55,344,407,219],[.62,.86,365,442,175]];
  for(const [at,len,on,peak,end] of syllables){
   note(at,len,(t,u,air,phase)=>{
    const trill=Math.sin(tau*t*(joy?6.6:8.4));
    const pitch=(on+(peak-on)*smooth(u,.016,.32)+(end-peak)*smooth(u,.38,1))*(1+(joy?.012:.051)*trill+.006*air);
    const a=phase(pitch),open=joy?smooth(u,.09,.38)*(1-smooth(u,.68,1)):.84-.32*u;
    const f1=joy?320+88*open:585+205*open,f2=joy?729+173*open:1280+233*open;
    let voice=0;
    for(let n=1;n<=10;n++){
     const f=n*pitch;
     const amp=.73/(n*n)+.62/(1+((f-f1)/154)**2)+.33/(1+((f-f2)/177)**2)+.094/(1+((f-2320)/207)**2);
     voice+=amp*Math.sin(n*a+.2*n*n)
    }
    const breath=at>0?1-smooth(u,.035,.155):0;
    const envelope=smooth(u,at>0?.05:0,.16)*(1-smooth(u,joy?.61:.52,1));
    return .242*(voice+.094*air)*envelope*(joy?1:.86+.14*trill)+.143*air*breath*smooth(t,0,.025)
   })
  }
 }
 return samples
}
export function harborAudio(){
 let ctx,custom;const clips=new Map(),active=new Map();
 function ready(){
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)return;
   ctx??=new Audio();if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }catch{}
 }
 function play(kind,url){
  if(kind==='none')return;
  if(kind==='custom'||Object.hasOwn(petRecordings,kind))custom?.pause();
  if(kind==='custom'){
   if(!url||typeof Audio==='undefined')return;
   const previous=active.get('animals');
   previous?.sound.stop();active.delete('animals');
   try{
    if(custom?.getAttribute('src')!==url)custom=new Audio(url);
    custom.currentTime=0;custom.play().catch(()=>{})
   }catch{}
   return
  }
  ready();if(!ctx||ctx.state==='closed')return;
  try{
   if(!clips.has(kind)){
    const data=harborClip(kind),buffer=ctx.createBuffer(1,data.length,24000);
    buffer.getChannelData(0).set(data);clips.set(kind,buffer)
   }
   const sound=ctx.createBufferSource();sound.buffer=clips.get(kind);
   // Crossfade interrupted calls so rapid taps never stack up or pop.
   const pet=Object.hasOwn(petRecordings,kind),key=pet?'animals':kind;
   const old=active.get(key),level=pet&&ctx.createGain?ctx.createGain():null;
   if(old?.level){
    const t=ctx.currentTime;
    old.level.gain.setValueAtTime(old.level.gain.value,t);
    old.level.gain.linearRampToValueAtTime(0,t+.014);
    old.sound.stop(t+.017)
   }else old?.sound.stop();
   active.set(key,{sound,level});
   if(level){sound.connect(level);level.connect(ctx.destination)}
   else sound.connect(ctx.destination);
   sound.onended=()=>{
    sound.disconnect();level?.disconnect();
    if(active.get(key)?.sound===sound)active.delete(key)
   };
   sound.start()
  }catch{}
 }
 return {
  ready,play,

  error(){
   this.ready();if(!ctx||ctx.state==='closed')return;
   const now=ctx.currentTime+.025;
   for(const [i,hz] of [440,311,185].entries()){
    const t=now+i*.09,len=i===2?.18:.09;
    const tone=ctx.createOscillator(),gain=ctx.createGain();
    tone.type='square';tone.frequency.setValueAtTime(hz,t);
    tone.frequency.exponentialRampToValueAtTime(hz*.82,t+len);
    gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.034,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+len);
    tone.connect(gain);gain.connect(ctx.destination);
    tone.onended=()=>{tone.disconnect();gain.disconnect()};tone.start(t);tone.stop(t+len+.01)
   }
  },
  dispose(){custom?.pause();ctx?.close().catch(()=>{})}
 }
}
export function harborPlay(world,player,invalidate,mailRequest){
 const stage=document.getElementById('stage'),note=document.getElementById('freightNote');
 const crew=document.getElementById('crewDialog'),roster=staffRegistry(world.staff,player,invalidate);
 const letter=document.getElementById('shipMail');
 const whistle=harborAudio(),point=new T.Vector3(),flock=localFlock(world.coast,invalidate);
 crew.querySelector('.crewClose').onclick=()=>crew.close('');
 const raise=crew.querySelector('[value=raise]');
 function employee(w){
  document.getElementById('crewTitle').textContent=tr('码头工人 ')+String(w.id).padStart(2,'0');
  document.getElementById('onShift').textContent=world.staff.workers.filter(w=>!w.absent).length+tr(' 人在岗');
  raise.disabled=w.raises>=raiseLimit;
 }
 const feedback=shipFeedback(letter,whistle,language,()=>foldLetter(letter,player),mailRequest);
 for(const event of ['submit','cancel'])letter.addEventListener(event,e=>{e.preventDefault();feedback.dismiss()});
 let trip=null,receipt=null;
 function finish(){
  if(trip?.phase==='choose')world.staff.releaseGreeting(trip.item,player.clock);
  if(note.classList.contains('cheer')||note.classList.contains('batch')){note.hidden=true;note.classList.remove('cheer','batch')}
  trip=null;world.coast.meet(0);stage.classList.remove('sailing')
 }
 letter.onclose=()=>{
  feedback.settle();
  if(!trip)return;
  player.mark=performance.now();
  if(player.reduced)finish();else trip={back:true,start:player.clock};
  invalidate()
 };
 letter.addEventListener('click',e=>{
  if(e.target!==letter)return;
  const r=letter.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)feedback.dismiss()
 });
 function message(item,text){
  receipt={item,until:player.clock+2.35,expire:performance.now()+2350,text}
 }
 function startShot(item,phase){
  trip={item,phase,start:player.clock};stage.classList.add('sailing')
 }
 function resumeConversation(w){
  if(w.absent){finish();return}
  world.staff.holdConversation(w,player.clock);
  note.hidden=true;note.classList.remove('cheer');
  startShot(w,'choose');
  trip.start=player.clock-2.5
 }
 crew.onclose=()=>{
  if(trip?.phase!=='choose')return;
  player.mark=performance.now();
  const w=trip.item,choice=crew.returnValue;
  if((choice==='raise'||choice==='fire')&&!w.absent&&roster.decide(w,choice)){
   whistle.play(choice);
   const promote=choice==='raise'&&w.raises%10===0;
   if(player.reduced){
    if(choice==='raise')resumeConversation(w);
    else {message(w,tr('今天已离岗'));finish()}
   }
   else {startShot(w,choice);trip.promote=promote}
  }else{
   world.staff.releaseGreeting(w,player.clock);
   if(player.reduced)finish();else startShot(w,'back')
  }
  invalidate()
 };
 crew.addEventListener('click',e=>{
  if(e.target!==crew)return;
  const r=crew.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)crew.close('')
 });
 function activate(item){
  if(trip)return;
  const time=player.clock,still=player.reduced;
  receipt=null;note.hidden=true;
  if(item.kind==='pet'){
   whistle.play(item.sound,item.audio);
   if(!still)item.p.userData.respondAt=time
  }
  if(item.kind==='gull')flock.scare(time,still);
  if(item.kind==='worker'&&!item.absent){
   whistle.ready();roster.greet(item);startShot(item,'choose')
  }
  if(item.kind==='truck'){
   whistle.play('truck');
   if(!world.staff.helper(item))message(item,tr('没有工人在岗，无法装箱'));
   else if(!world.loadTruck(item,time,still))message(item,tr('货已装满'));
   else if(still)message(item,language==='en'?'Loaded '+item.loaded+(item.loaded===1?' crate':' crates'):tr('已装上 ')+item.loaded+tr(' 箱'));
   else {startShot(item,'loading');trip.count=item.loading.count}
  }
  if(item.kind==='boat'){
   whistle.play('boat');
   trip={start:time,at:performance.now()};stage.classList.add('sailing')
  }
  invalidate()
 }
 function delivery(w,h,enabled){
  if(!receipt)return;
  const {item,until,expire,text}=receipt;
  if(!enabled||player.clock>=until||performance.now()>=expire&&!item.loading||(!item.p.visible&&item.kind!=='worker')){
   note.hidden=true;receipt=null;return
  }
  point.set(0,item.kind==='worker'?2.15:4.15,0).applyMatrix4(item.p.matrixWorld).project(world.camera);
  note.hidden=Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;
  if(note.hidden)return;
  if(text!==note.textContent)note.textContent=text;
  const pad=note.offsetWidth/2+6;note.style.left=clamp(w*(point.x+1)*.5,pad,w-pad)+'px';
  note.style.top=clamp(h*(1-point.y)*.5-6,43,h-32)+'px'
 }
 function steer(view,aspect){
  if(!trip)return view;
  if(trip.phase){
   if(trip.phase==='raise'&&(player.reduced||player.clock-trip.start>=(trip.promote?2.82:1.70))){
    resumeConversation(trip.item);
    if(!trip)return view
   }
   const {phase,item}=trip,dt=player.clock-trip.start;
   const duration={choose:Infinity,raise:Infinity,fire:world.staff.fireDuration,back:.72,loading:world.staff.duration+(item.rollingShot?2:0)}[phase];
   if(phase==='fire'&&!trip.splashed&&dt>=world.staff.impact){
    trip.splashed=true;if(dt<duration)whistle.play('splash')
   }
   if(dt>=duration||player.reduced&&phase!=='choose'){
    if(phase==='loading'&&item.loading)world.staff.finishLoad(item,Math.min(player.clock,trip.start+world.staff.duration));
    finish();return view
   }
   const enter=phase==='choose'?.76:phase==='loading'?.98:0;
   const leave=phase==='loading'?1.04:.72;
   const u=player.reduced?1:Math.min(enter?clamp(dt/enter):1,clamp((duration-dt)/leave));
   const close=world.staff.closeView(item,aspect,phase,dt);
   // Ease distance on a logarithmic scale, so the final metre doesn't snap.
   const ratio=Math.max(1,Math.hypot(view.x-close.tx,view.y-close.ty,view.z-close.tz)/6);
   const v=ease(u),k=ratio<1.01?v:(1-Math.pow(ratio,-v))/(1-1/ratio);
   const pose={room:2,dockFocus:v};
   for(const name of ['x','y','z','tx','ty','tz','fov'])pose[name]=view[name]+(close[name]-view[name])*k;
   pose.y+=Math.sin(Math.PI*k)*Math.min(15,ratio*.41);
   trip.u=k;return pose
  }
  const dt=player.clock-trip.start,back=trip.back;
  const t=player.reduced?1:clamp(dt/(back?1.32:2.06)),u=back?1-t:t;
  if(back&&t>=1){finish();return view}
  trip.u=ease(u);
  world.coast.meet(ease(u,0,.98));
  // Look back at the bow, leaving space for the letter to starboard.
  const wide=aspect>=1.15&&stage.clientWidth>=680;
  const portrait=aspect<=1&&stage.clientHeight>=640;
  const k=Math.max(1,.84/aspect,portrait?1.38:1),offset=wide?aspect*3.13:0;
  const q={x:132-8.6*k,y:5.74*k,z:62+17*k,tx:132+offset,ty:1.04-(portrait?3.23*k:0),tz:62+offset*.5,fov:36};
  return {...approachView(view,q,u),room:2}
 }
 function afterDraw(w,h,enabled){
  delivery(w,h,enabled);
  if(!trip||trip.back)return;
  if(trip.phase){
   if(trip.phase==='loading'&&trip.count>1){
    const dt=player.clock-trip.start;
    const label=tr(dt>=4.15?'已装上':'装货')+' × '+trip.count;
    if(note.textContent!==label)note.textContent=label;
    note.classList.add('batch');note.hidden=dt<1||dt>5.6;
    note.style.left=w*.5+'px';note.style.top=h*.15+'px'
   }
   if(trip.phase==='raise'){
    const dt=player.clock-trip.start;
    const end=trip.promote?2.73:1.56;
    note.classList.add('cheer');note.hidden=dt<.09||dt>end;
    if(!note.hidden){
     if(note.textContent!=='Wuhoo~')note.textContent='Wuhoo~';
     const pulse=ease(dt,.09,.28)*(1-ease(dt,end-.35,end));
     note.style.left=(.5*w+Math.min(w*.27,h*.29))+'px';
     note.style.top=(h*(.305-.059*pulse+.013*Math.sin(dt*9)))+'px';
     note.style.setProperty('--pulse',pulse)
    }
   }
   if(trip.phase==='choose'&&trip.u>=.999999&&!trip.presented&&!crew.open){
    trip.presented=true;
    employee(trip.item);
    crew.returnValue='';crew.showModal()
   }
   return
  }
  if(trip.u===1&&!trip.presented&&!letter.open&&(player.reduced||performance.now()-trip.at>2260/Math.min(1.25,player.speed))){
   trip.presented=true;feedback.show();letter.showModal()
  }
 }
 return {
  get greeting(){return trip?.phase==='choose'&&!player.reduced&&player.clock-trip.start<2.48},
  get sailing(){return !!trip},get animating(){return !!(trip||receipt)},get crop(){return 1-(trip?.u||0)},
  activate,steer,afterDraw,
  previewSound(pet){whistle.play(pet.sound,pet.audio)},
  cancel(){
   if(letter.open)feedback.dismiss();else if(crew.open)crew.close('');else if(trip){world.finishLoading(player.clock);finish();invalidate()}
  },
  dispose(){feedback.settle();flock.dispose();roster.dispose();whistle.dispose()}
 }
}
