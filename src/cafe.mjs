import {tr,language} from './i18n.mjs'
import * as T from './three-r165.module.js'
import {makeRituals} from './rituals.mjs'
import {makeReach,makeSnacks} from './taste.mjs'
import {clamp,mix,ease} from './motion.mjs'

// A session belongs to the studio, not its meshes. Reframing the book
// rebuilds the objects, but never resets the reader's tea or light switch.
export class DeskBreak {
 constructor(){
  this.power=0;this.manual=null;this.fade=null;this.action=null;
  this.drink='latte';this.level=1;this.cookies=3;this.watered=false;this.hotUntil=0
 }
 get on(){return this.manual===null?this.power>=.5:!!this.manual}
 press(key,clock){
  if(key==='lamp'||key==='auto'){
   if(key==='auto'&&this.manual===null)return;
   this.manual=key==='auto'?null:Number(!this.on);
   this.fade={start:clock,from:this.power};return
  }
  const action={key,start:clock,old:this.drink,level:this.level};
  if(key==='snack'){
   if(!this.cookies)return;
   this.cookies--;action.seconds=2.58
  }else if(key==='plant'){
   this.wasWet=this.watered;this.watered=true;action.seconds=3.36
  }else if(key==='sip'){
   if(!this.level)return;
   this.level=Math.max(0,this.level-.5);action.seconds=2.82
  }else if(key==='tea'||key==='coffee'){
   this.drink=key;this.level=1;this.hotUntil=clock+17;action.seconds=key==='tea'?4.36:4.68
  }else return;
  this.action=action
 }
 step(clock,reduced,daylight){
  const f=this.fade,a=this.action;
  const u=(f&&!reduced)?clamp((clock-f.start)/.24):1;
  this.power=mix(f?.from??0,this.manual??daylight,ease(u));
  if(u===1)this.fade=null;
  const t=(a&&!reduced)?clamp((clock-a.start)/a.seconds):1;
  if(t===1)this.action=null;
  return t
 }
}

// Compute the touch targets from the same world matrices used by WebGL.
// Use silhouette samples so the lamp shade and the base share one hit area.
export function deskBounds(root,camera,w,h,rings){
 root.updateWorldMatrix(true,false);
 const v=new T.Vector3();let x0=w,x1=0,y0=h,y1=0;
 for(const [x,y,z,r] of rings)for(let i=0;i<16;i++){
  const a=i*Math.PI/8;
  v.set(x+r*Math.cos(a),y,z+r*Math.sin(a)).applyMatrix4(root.matrixWorld).project(camera);
  const u=.5*w*(1+v.x),b=.5*h*(1-v.y);
  x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,b);y1=Math.max(y1,b)
 }
 const width=Math.min(w,Math.max(44,x1-x0+4)),height=Math.min(h,Math.max(44,y1-y0+4));
 return {left:clamp((x0+x1-width)/2,0,w-width),top:clamp((y0+y1-height)/2,0,h-height),width,height}
}

export function teaService(kit,f,camera,H,k,X,back,tools,mill,state){
 const {group,mesh,disc,pipe}=tools;
 const {herb,readingLamp,coffee,ring,brass,ivory,enamel}=mill;
 const {pw:w,ph:h,single:s}=f;
 const tray=group(kit);tray.name='Tea break';
 // Short windows have less free timber above the top edge of the book.
 const top=h-60-f.bh,fit=s?clamp((top-16)/f.bw*(top<110?2.54:3.05),.18,1):1;
 const compact=s&&top<155&&w>400;
 const pos=x=>compact?x*(1-136/w):x;
 const z=-H-.059-.165*fit;
 const plant=s?herb(tray,pos(.112),.001,z,.359*fit,1,.68):herb(tray,X+.023,.001,back+.252,k*.751,0,Math.PI-.68);
 const light=s?readingLamp(tray,pos(.363),z,.332*fit,true):readingLamp(tray,-X-.036,-H*.64,k*.926,false);
 const lamp=tray.getObjectByName('reading-lamp');
 const cup=s?coffee(tray,pos(.629),.001,z,.413*fit):coffee(tray,X-.012,.001,.241,k*.796);
 const plate=group(tray,s?pos(.875):1.101+.164*k,.002,s?z+.008:.241+.376*k);
 plate.scale.setScalar(s?.402*fit:k*.676);plate.name='Biscuit plate';
 const rect=(o,points)=>deskBounds(o,camera,w,h,points);
 const bounds={
  plant:rect(plant,[[0,.03,0,.175],[0,.49,0,.295],[0,.65,0,.16]]),
  lamp:rect(lamp,[[0,0,0,.193],[s?.117:.245,.68,.097,.236],[0,.819,0,.144]]),
  cup:rect(cup,[[0,.04,0,.244],[0,.26,0,.156],[.21,.2,0,.032]]),
  snack:rect(plate,[[0,.04,0,.221]])
 };
 // Turned china with two coloured rings, toasted edges and chocolate chips.
 disc(plate,ivory,.187,.031,0,.016,0,48,1.18);
 disc(plate,0xffedcd,.221,.012,0,.034,0,48);
 ring(plate,ivory,.21,.013,0,.04,0,48);
 ring(plate,enamel,.207,.004,0,.053,0,48);
 ring(plate,brass,.185,.0024,0,.041,0,48);
 const reach=makeReach(f),take=makeSnacks(plate,tools,reach,f);
 const rituals=makeRituals(tray,f,cup,plant,tools,mill,state,reach);
 let foreground=null;
 let lastActive=true,closeup=null,targets=bounds;
 function update(t,clock,reduced,turning){
  const key=state.action?.key;
  light(state.power);
  const snack=take(state,t,camera);
  closeup=rituals.step(t,clock,reduced,camera,turning);
  foreground=turning?null:(snack||rituals.foreground);
  if(!closeup)targets=bounds;
  else{
   const {tx,ty,zoom}=closeup;
   targets={};
   for(const [id,b] of Object.entries(bounds)){
    targets[id]={left:b.left*zoom+tx,top:b.top*zoom+ty,width:b.width*zoom,height:b.height*zoom}
   }
  }
  const changed=lastActive||!!key;lastActive=!!key;return changed
 }
 tray.traverse(o=>{o.userData.cafe=true});
 return {get foreground(){return foreground},get bounds(){return targets},get closeup(){return closeup},update,dispose(){}}
}

// A focusable control per physical object. Only the drink choices and
// temporary hover hints are painted; the scene itself supplies the icons.
export function starTarget(host=location.hostname,path=location.pathname){
 if(typeof SITE!=='undefined')return SITE.githubRepository?'https://github.com/'+SITE.githubRepository:null;
 const owner=host.match(/^([a-z0-9][a-z0-9-]{0,38})\.github\.io$/i)?.[1];
 const repo=path.split('/')[1];
 if(owner&&repo&&/^[a-z0-9_.-]+$/i.test(repo)&&repo!=='.'&&repo!=='..'&&!['desk','villa','glow','50','246'].includes(repo)&&!repo.endsWith('.html'))return 'https://github.com/'+owner+'/'+repo;
 return 'https://github.com/'
}
export function bindTeaService(root,studio,player,invalidate){
 const state=studio.cafe,buttons=Array.from(root.querySelectorAll('[data-thing]'));
 const button=k=>buttons.find(b=>b.dataset.thing===k);
 const cup=button('cup'),menu=root.querySelector('#cupChoice'),report=root.querySelector('[role=status]');
 const sip=menu.querySelector('[data-pour=sip]'),lamp=button('lamp');
 const ink=document.getElementById('deskInk'),stage=root.parentElement;
 let oldBounds,inFront=false;
 const plant=button('plant');
 let restAt=null;
 function restoreHint(){restAt=null;plant.classList.remove('resting')}
 function focusObject(front){
  if(!front&&!inFront)return;
  inFront=!!front;
  ink.style.clipPath=front?.path||'';
  stage.classList.toggle('tasting',inFront);
  if(inFront){
   ink.style.filter='blur('+(1.7*front.focus).toFixed(2)+'px)';
   stage.style.setProperty('--quiet',1-ease(front.focus,0,.47))
  }else{
   ink.style.removeProperty('filter');stage.style.removeProperty('--quiet')
  }
 }
 const abort=new AbortController(),capture={signal:abort.signal,capture:true};
 // Enter/leave also fire when the camera moves underneath a still pointer.
 plant.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  restAt=[e.clientX,e.clientY];plant.classList.add('resting')
 },capture);
 document.addEventListener('pointermove',e=>{
  if(!restAt)return;
  if(state.action?.key==='plant'){restAt[0]=e.clientX;restAt[1]=e.clientY}
  else if(Math.hypot(e.clientX-restAt[0],e.clientY-restAt[1])>3)restoreHint()
 },capture);
 document.addEventListener('keydown',restoreHint,capture);
 plant.addEventListener('pointercancel',restoreHint,capture);
 function label(el,text){
  if(el.getAttribute('aria-label')===text)return;
  el.setAttribute('aria-label',text);el.querySelector('span').textContent=text
 }
 function sync(){
  focusObject(root.hidden?null:studio.foreground);
  const bounds=studio.bounds;
  if(!bounds)return;
  if(oldBounds!==bounds){
   oldBounds=bounds;
   for(const b of buttons){
    const box=bounds[b.dataset.thing];
    for(const [prop,num] of Object.entries(box))b.style[prop]=num+'px';
    b.style.setProperty('--shift',clamp(0,51-box.left-box.width/2,studio.width-51-box.left-box.width/2)+'px');
    b.classList.toggle('below',box.top<42)
   }
   const c=bounds.cup,cx=clamp(c.left+c.width/2,113,studio.width-113);
   menu.style.left=cx+'px';menu.style.top=(c.top>75?c.top-55:c.top+c.height+6)+'px'
  }
  const busy=state.action?.key;
  root.classList.toggle('pouring',!!busy);
  label(lamp,state.on?tr('关灯'):tr('开灯'));if(lamp.getAttribute('aria-pressed')!==String(state.on))lamp.setAttribute('aria-pressed',String(state.on));
  const snack=button('snack'),empty=state.cookies===0;
  snack.hidden=empty&&typeof SITE!=='undefined'&&!SITE.githubRepository;
  if(empty&&!snack.hidden&&!snack.classList.contains('tipJar')){
   snack.classList.add('tipJar');
   const name=tr('请打赏'),hint=snack.querySelector('span');hint.textContent=name;
   const tag=document.createElement('small');tag.textContent=tr('去 GitHub 点颗 Star')+' ↗';hint.append(tag);
   snack.setAttribute('aria-label',name+' · '+tag.textContent)
  }
  if(empty){
   const b=bounds.snack,mid=b.left+b.width/2,pad=Math.min(studio.width/2,104);
   snack.style.setProperty('--shift',clamp(0,pad-mid,studio.width-pad-mid)+'px')
  }
  if(sip.disabled!==(state.level===0))sip.disabled=state.level===0
 }
 function expand(open,focus=false){
  menu.hidden=!open;cup.setAttribute('aria-expanded',String(open));
  root.classList.toggle('choosing',open);
  if(focus)(open?menu.querySelector('button'):cup).focus({preventScroll:true})
 }
 function act(key){
  player.sync(performance.now());
  state.press(key,player.clock);
  report.textContent=({lamp:state.on?tr('台灯已打开'):tr('台灯已关闭'),snack:language==='en'?state.cookies+(state.cookies===1?' cookie left':' cookies left'):tr('盘里还剩')+' '+state.cookies+tr('块曲奇'),tea:tr('泡了一杯柠檬茶'),coffee:tr('手冲咖啡已泡好'),plant:tr('绿植浇好水了'),sip:state.level?tr('喝了一口'):tr('杯子空了')})[key];
  sync();invalidate()
 }
 for(const b of buttons)b.onclick=e=>{
  const key=b.dataset.thing;
  if(state.action?.key==='sip'||state.action?.key==='snack'){
   if(key==='lamp'){act(key);return}
   state.action=null;invalidate();return
  }
  if((key==='plant'&&state.action?.key==='plant')||(key==='cup'&&['tea','coffee'].includes(state.action?.key))){
   state.action=null;invalidate();return
  }
  if(key==='cup'){expand(menu.hidden,e.detail===0);return}
  expand(false);
  if(key==='snack'&&!state.cookies){
   const target=starTarget();if(target)window.open(target,'_blank','noopener,noreferrer');
   return
  }
  act(key)
 };
 for(const b of menu.querySelectorAll('button'))b.onclick=e=>{
  expand(false,e.detail===0);act(b.dataset.pour)
 };
 document.addEventListener('pointerdown',e=>{
  if(!menu.hidden&&!menu.contains(e.target)&&!cup.contains(e.target))expand(false)
 },capture);
 document.addEventListener('focusin',e=>{
  if(!menu.hidden&&!root.contains(e.target))expand(false)
 },capture);
 document.addEventListener('keydown',e=>{
  if(!root.hidden&&menu.hidden&&e.key==='Escape'&&['plant','coffee','tea','sip','snack'].includes(state.action?.key)){
   e.preventDefault();e.stopPropagation();state.action=null;invalidate();return
  }
  if(!menu.hidden&&e.key==='Escape'){e.preventDefault();e.stopPropagation();expand(false,true)}
 },capture);
 return {sync,show(on){if(root.hidden===!on)return;root.hidden=!on;if(!on){restoreHint();expand(false);focusObject(null);if(['sip','snack'].includes(state.action?.key))state.action=null}else sync()},
  auto(){state.press('auto',player.clock);report.textContent=tr('台灯随昼夜自动开关')},dispose(){abort.abort()}}
}
