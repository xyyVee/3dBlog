import {createPetQueue,petSettings,adjustPet} from './pets.mjs'
import {tr,language,localeParams,localizePage} from './i18n.mjs'
import {harborPlay} from './harbor.mjs'
import {readingDesk,makeStudyRenderer,deskView} from './desk.mjs'
import {MAX_ZOOM,makeInspector,cargoSerial} from './lens.mjs';
import {IslandClock,skyAt} from './sunlight.mjs';
import {bayLights,portPoint,bayView,shoreView,localView} from './coast.mjs';
import {build} from './world.mjs';
import {caption,clamp,ease,mix,approachView,cameraPose,durationFor} from './motion.mjs';
import {entries,catalog,sections,bySection,filterEntries} from './catalog.mjs';
import {makeReader,htmlText,openProjectBox,projectLinks} from './reader.mjs';
import {Session} from './controller.mjs';
import {createMetrics,bindMetrics,createContentLikes,contentLikeCSS} from './metrics.mjs';
// The compiler injects the Three.js loader and local article / image data.
async function runHarbor(){
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const stage=$('#stage'),canvas=$('#view'),story=$('#story'),directory=$('#directory');
 const motion=$('#motion'),jump=$('#jump'),places=$('#places'),hint=$('#entryHint');
 const lightClock=new IslandClock(),sunButtons=all('[data-sky]'),sunMenu=$('#times');
 const media=matchMedia('(prefers-reduced-motion: reduce)'),player=new Session(media.matches);
 let web,world,deadline=0,dead=false,nearby=true,last=0,frame=0,dirty=true,drag=null,shadowPose='';
 let route=2,sceneMode=-1,current=bySection(2)[0],flight=null,lastView=null,porch=false;
 player.id=route;
 const write=(q,v)=>{const a=$(q);if(a.textContent!==v)a.textContent=v};
 const set=(el,key,val)=>{if(el.getAttribute(key)!==String(val))el.setAttribute(key,String(val))};
 const times=n=>(Math.round(n*10)/10).toFixed(1)+'s';
 const names=[tr('近景'),tr('巨臂'),tr('俯瞰'),tr('双岛')];
 const atlas=$('#atlas'),still=$('#still'),query=$('#query');
 let play,requestPets;
 // A shareable inspection angle without another button on the island.
 const preview=typeof PET_STUDIO!=='undefined'&&PET_STUDIO;
 const studio=preview&&window.parent!==window;
 const measured=typeof WEB_BUILD!=='undefined'&&WEB_BUILD&&!preview&&SITE.features.feedback;
 const metrics=createMetrics(measured);
 const likes=measured?createContentLikes(language):undefined;
 if(measured){
  bindMetrics(metrics);
  const rules=document.createElement('style');rules.textContent=contentLikeCSS;document.head.append(rules)
 }
 let started=false,background='';
 const sceneName=()=>['villa','desk','harbor'][sceneMode]||'bay';
 function showScene(){
  if(!started)return;
  background=sceneName();metrics.view(background)
 }
 const tellStudio=(type,key)=>{if(studio&&!dead)window.parent.postMessage({type,key},location.origin)};
 const pagePath=preview?location.pathname.replace(/^\/preview\/[^/]+/,''):location.pathname;
 let portrait=petSettings('collie').model!=='off'&&localeParams.get('view')==='collie'&&pagePath!=='/desk'&&pagePath!=='/villa';
 let span=2.14;
 function leavePortrait(){
  if(!portrait)return;
  portrait=false;
  if(world)world.coast.collie.dog.userData.portrait=false;
  const here=new URL(location.href);here.searchParams.delete('view');
  if(location.protocol!=='file:')history.replaceState(null,'',here)
 }
 const mail=$('#shipMail'),crewDialog=$('#crewDialog');
 localizePage(()=>({backTo:sceneMode??route,reading:story.open?story.dataset.entry:'',sky:lightClock.mode,rate:player.speed,paused:Number(player.reduced),indexOpen:Number(directory.open)}));
 const open=()=>story.open||directory.open||mail.open||crewDialog.open,display=makeReader(story,directory,player,
   v=>v?metrics.view('post',v.key):metrics.view('about'),metrics.click,likes);
 function read(v,animate=false){
  closeCatNote();
  player.pending=false;
  if(player.active&&!player.opened&&player.goal)player.skip();
  story.dataset.enter=animate&&!player.reduced?(v?.route===1?'page':'box'):'direct';
  display(v);
 }
 const boxAction=(entry,fallback=choose)=>openProjectBox(entry,PROJECTS[entry.key],fallback);
 const boxLabels=new Map(bySection(2).map(item=>{
  const link=projectLinks(PROJECTS[item.key]).find(l=>l.event!=='project.source');
  return [item.key,(link?link.label+' ↗':tr('取箱阅读'))+' '+item.short]
 }));
 const verbs=[tr('取卡'),tr('翻页'),tr('取箱')];
 const inRoom=()=>sceneMode===0||sceneMode===1;
 function results(){
  const list=filterEntries(entries,query.value),box=$('#results');
  box.replaceChildren();box.scrollTop=0;write('#count',list.length+' / '+entries.length);
  if(!list.length){box.textContent=tr('没有找到相关内容。试试「屋檐下」或「技术」。');return}
  for(const v of list){
   const row=document.createElement('div');row.className='result';
   const direct=document.createElement('button');direct.className='paper';direct.dataset.key=v.key;direct.onclick=()=>read(v);
   direct.innerHTML='<span class="serial">'+htmlText(sections[v.route].place+' / '+v.category+' · '+v.code)+'</span><b>'+htmlText(v.title)+'</b>';
   const send=document.createElement('button');send.className='send';send.dataset.key=v.key;send.textContent=verbs[v.route]+' '+times(durationFor(v.route,v.slot));send.hidden=dead;
   set(send,'aria-label',verbs[v.route]+' '+v.short+' '+times(durationFor(v.route,v.slot)));send.onclick=()=>choose(v);
   row.append(direct,send);box.append(row);
  }
 }
 const libraryBooks=bySection(1).sort((a,b)=>(documents[b.key]?.date??'').localeCompare(documents[a.key]?.date??''));
 const desk=readingDesk($('#readingDesk'),libraryBooks,documents,player,choose,invalidate,
   forward=>metrics.click(forward?'desk.next':'desk.previous'));
 let windowScene,layout,look=0,aimLook=0;
 const atDesk=()=>sceneMode===1&&!porch&&!flight&&!dead;
 stage.addEventListener('pointermove',e=>{
  if(atDesk()&&!player.active&&e.pointerType==='mouse'&&!player.reduced)
   aimLook=3*(e.clientX/stage.clientWidth-.5)
 });
 function positionRoute(r){
  const key=['near','side','port'][r];
  if(mediaSrc[key]&&still.dataset.shot!==key){still.src=mediaSrc[key];still.dataset.shot=key}
  porch=false;route=r;sceneMode=r;player.id=r;player.s=.365;player.az=player.el=0;
 }
 function visit(r,outdoor=false){
  if(started)metrics.click(['scene.bay','scene.villa','scene.desk','scene.harbor'][r+1]);
  closeCatNote();
  leavePortrait();
  dismissHint();
  endLens();locate(null);look=aimLook=0;
  const a=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  const from=lastView?.room===2?lastView:world&&inRoom()?shoreView(a,route,0,0,.24):world?bayView(a):null;
  const keep=inRoom()&&r===route;
  player.sync(performance.now());player.home();positionRoute(r<0?2:r);sceneMode=r;
  if(!keep)desk.reset();
  if(r===1&&!keep){player.browseSeconds=0;player.browseHold=0}
  porch=outdoor&&inRoom();if(r===-1)player.s=1;
  showScene();
  if(!keep){current=bySection(route)[0]}
  flight=from&&!dead&&!document.hidden&&!player.reduced?{from,time:performance.now(),duration:(r<2&&r>=0?1080:850)/player.speed}:null;
  refresh();invalidate();
  if(stage.getBoundingClientRect().top< -15)window.scrollTo({top:0,behavior:'instant'});
 }
 function mapView(){visit(-1)}
 function choose(v){
  closeCatNote();
  leavePortrait();
  dismissHint();
  endLens();
  if(directory.open)directory.close();
  if(dead)return read(v);
  player.sync(performance.now());
  if(v.route===1){windowScene?.print(v,documents[v.key])}
  locate(null);spot.hidden=true;current=v;flight=null;positionRoute(v.route);player.select(v.route,v.slot);showScene();
  refresh();
  if(stage.getBoundingClientRect().top< -15)window.scrollTo({top:0,behavior:'instant'});
  invalidate();
 }
 function refresh(){
  const {active,goal,reduced,id,t}=player;
  const local=$('#roomItems');
  local.hidden=active||!world||sceneMode!==0||!!flight;
  if(!local.hidden){
   const books=world.rooms.items.filter(b=>b.entry?.route===route);
   const ids=books.map(x=>x.entry.key).join(' ');
   if(local.dataset.keys!==ids){
    local.dataset.keys=ids;local.replaceChildren();
    for(const obj of books){
     const v=obj.entry,btn=document.createElement('button');
     btn.dataset.key=v.key;btn.textContent=v.code+' '+v.short;btn.onclick=()=>choose(v);
     btn.onfocus=()=>{
      locate(v)
     };btn.onblur=()=>locate(null);local.append(btn)
    }
   }
  }
  const room=inRoom()&&!active;
  if(world&&play){
   for(const pet of world.animals){
    const button=pet.button;
    if(button)button.hidden=!petInput()||((pet.key==='collie')!==(sceneMode!==0||porch))
   }
  }
  sunMenu.hidden=dead||active||!!lens;
  atlas.hidden=dead||active||!!flight||(!portrait&&sceneMode===-1)||!!lens;
  if(active||dead||flight||sceneMode!==2)queue.hidden=spot.hidden=true;
  $('#caption').hidden=!active||!current;
  if(active&&current){
   write('#route',sections[id].place+' · '+current.code);
   write('#phase',goal?caption(id,t,current.slot,player.pickupTime):tr('送回原位'));
   places.hidden=true
  }
  jump.hidden=dead||!active||!current||player.opened;
  set(motion,'aria-pressed',reduced);set(motion,'title',reduced?tr('开启动效'):tr('关闭动效'));
  set(motion,'aria-label',motion.title);
  set($('#motion path'),'d',reduced?'M5 3 17 10 5 17Z':'M5 4h3.5v12H5zm6.5 0H15v12h-3.5z');
  write('#motion span',reduced?tr('动效关'):tr('动效开'));
  $('#speed').disabled=reduced;
  stage.classList.toggle('reading',atDesk());
  desk.show(!!world&&atDesk()&&!active);
  windowScene?.things.show(!!world&&atDesk()&&!active);
  refreshScope(active,room)
 }
 const finder=$('#finder'),spot=$('#spotlight');
 // The projected pin, list and crane all consume the same rendered pose.
 const queue=$('#queue'),roll=$('#roll'),hold=$('#hold');
 let liveState=null,leading=null;
 const rowsBySlot=new Map(bySection(2).map(item=>{
  const row=document.createElement('button');
  row.type='button';
  for(const [tag,text] of [['small',item.code],['span',item.short],['i','↗']]){
   const el=document.createElement(tag);el.textContent=text;row.appendChild(el);
  }
  row.style.setProperty('--swatch','#'+item.ink.toString(16).padStart(6,'0'));
  row.setAttribute('aria-label',item.code+' '+boxLabels.get(item.key));
  row.dataset.key=item.key;row.onclick=()=>boxAction(item);
  // A project may open its external website directly. Keep the heart separate
  // so that liking never navigates, even when the queue reorders itself.
  const pair=document.createElement('div');pair.className='dispatchEntry';pair.append(row);
  return [item.slot,pair];
 }));
 function updateQueue(state){
  const show=rowsBySlot.size>0&&!lens&&route===2&&!dead&&!flight&&!player.active&&
   (sceneMode===2||sceneMode===null&&player.s<.93);
  const wasHidden=queue.hidden;
  if(wasHidden===show)queue.hidden=!show;
  if(!show)return;
  if(wasHidden&&likes)for(const item of bySection(2)){
   const pair=rowsBySlot.get(item.slot);
   if(pair.childElementCount>1)continue;
   const slot=document.createElement('div');slot.className='dispatchLike';pair.append(slot);
   likes(slot,item.key,item.title,sceneName)
  }
  const stopped=player.patrolPaused||player.reduced;
  hold.hidden=player.reduced;
  set(hold,'aria-label',stopped?tr('继续巡航'):tr('暂停巡航'));
  set(hold,'title',hold.getAttribute('aria-label'));
  set($('#hold path'),'d',stopped?'M5 3 17 10 5 17Z':'M5 4h3.5v12H5zm6.5 0H15v12h-3.5z');
  const listed=rowsBySlot.has(state.held);
  write('#hoistState',player.reduced||!listed?tr('项目列表'):stopped?tr('巡航暂停'):state.carrying?tr('正在吊运'):tr('换箱中'));
  queue.classList.toggle('between',!listed||!state.carrying);
  queue.classList.toggle('stopped',stopped);
  if(leading===state.held)return;
  const before=Array.from(roll.children),focus=document.activeElement;
  const buttons=state.order.map(slot=>rowsBySlot.get(slot)).filter(Boolean);
  const animate=!wasHidden&&!stopped&&before[1]===buttons[0];
  leading=state.held;
  for(const [i,b] of buttons.entries()){
   set(b.firstElementChild,'aria-current',listed&&i===0);
   if(roll.children[i]!==b)roll.insertBefore(b,roll.children[i]||null);
   b.getAnimations?.().forEach(a=>a.cancel());
   if(animate&&b.animate){
    const offset=-100*i;
    const from=i===buttons.length-1?[
     {transform:'translateY('+offset+'%)',opacity:1},
     {transform:'translateY('+(offset-90)+'%)',opacity:0,offset:.46},
     {transform:'translateY(90%)',opacity:0,offset:.47}
    ]:[{transform:'translateY(100%)',opacity:1}];
    b.animate([...from,{transform:'translateY(0)',opacity:1}],
     {duration:480/player.speed,easing:'cubic-bezier(.25,.68,.27,1)'});
   }
  }
  if(focus!==document.activeElement&&before.some(row=>row.contains(focus)))focus.focus({preventScroll:true});
 }
 const locator=$('#locator'),panel=$('#lensPanel'),ring=$('#focusRing');
 const projectPick=$('#bayRow'),one=$('#oneBox'),showLocator=$('#showLocator');
 let lens=null,scope=null,aimAnim=null,baseView=null,chosen=false,showPick=false;
 const fingers=new Map();
 // Only published projects are selectable. Decorative stacks stay in the yard.
 for(const e of bySection(2))projectPick.add(new Option(e.code+' '+e.short,e.key));
 function flyTo(target,mag){
  const pos=scope.center(target);
  const zoom=clamp(mag||Math.min(pos.width/7.9,pos.height/4.55),1,MAX_ZOOM);
  lens.follow='';
  if(player.reduced){
   lens.x=pos.x;lens.y=pos.y;lens.zoom=zoom;
   if(typeof target==='string')lens.follow=target;
  }else{
   aimAnim={from:{x:lens.x,y:lens.y,zoom:lens.zoom},target,zoom,start:performance.now()}
  }
  invalidate()
 }
 function focusBox(b){
  if(!b||!lens)return;
  lens.selected=b;chosen=true;lens.project=null;
  if(!lens.single)flyTo(b);
  invalidate()
 }
 function followJoint(k){
  if(!lens)beginLens();
  if(!lens)return;
  chosen=false;showPick=false;aimAnim=null;lens.single=false;lens.project=null;
  const pos=scope.center(k),size={elbow:43,wrist:32,grab:15,turret:59}[k];
  flyTo(k,Math.max(1.7,Math.min(pos.width,pos.height)/size))
 }
 function beginLens(){
  if(!world||dead||player.active||inRoom()||flight||lens||!lastView)return;
  dismissHint();
  if(!scope)scope=makeInspector(world);
  baseView={...lastView};
  lens=scope.lens;lens.reset();scope.apply();
  chosen=showPick=false;aimAnim=null;drag=null;flight=null;player.home();
  locate(null);spot.hidden=finder.hidden=queue.hidden=places.hidden=true;
  refresh();invalidate();canvas.focus({preventScroll:true})
 }
 function endLens(){
  if(!lens)return;
  scope.close();lens=null;aimAnim=null;drag=null;fingers.clear();lastView=baseView;
  panel.hidden=locator.hidden=true;stage.classList.remove('inspecting');
  web.shadowMap.needsUpdate=true
 }
 function leaveLens(){endLens();refresh();invalidate();canvas.focus({preventScroll:true})}
 function toggleOne(){
  if(!lens)return;
  aimAnim=null;lens.single=!lens.single;lens.project=null;lens.resetOrbit();invalidate()
 }
 function lensZoom(f,u=0,v=0){
  if(!lens)return;
  if(aimAnim&&typeof aimAnim.target==='string')lens.follow=aimAnim.target;
  aimAnim=null;lens.magnify(f,u,v);invalidate()
 }
 function lensStep(now){
  if(!aimAnim)return;
  const {from,target,zoom,start}=aimAnim,t=ease(now-start,0,520/player.speed);
  const pos=scope.center(target);
  // Interpolate viewport size and centre together to approach along a straight screen path.
  const z=from.zoom*(zoom/from.zoom)**t;
  const k=Math.abs(from.zoom-zoom)<.001?t:(1/from.zoom-1/z)/(1/from.zoom-1/zoom);
  lens.zoom=z;lens.x=mix(from.x,pos.x,k);lens.y=mix(from.y,pos.y,k);
  if(t===1){if(typeof target==='string')lens.follow=target;aimAnim=null}
 }
 function lensHud(){
  const b=lens.selected,project=lens.project,solo=lens.single;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const serial=project?project.code+' · '+project.short:cargoSerial(b);
  $('#serialNo').hidden=!solo&&!chosen;
  write('#serialNo',serial);
  showLocator.hidden=!rowsBySlot.size;
  locator.hidden=showLocator.hidden||!showPick;set(showLocator,'aria-expanded',!locator.hidden);
  write('#showLocator',showPick?tr('收起箱位'):tr('选择箱位'));
  if(projectPick.value!==(project?.key||''))projectPick.value=project?.key||'';
  one.hidden=!solo&&!chosen;
  write('#oneBox',solo?tr('返回场景'):tr('360° 看单箱'));set(one,'aria-pressed',solo);
  const z=solo?lens.scale:lens.zoom;
  write('#zoomRead',+(z.toFixed(z<10?1:0))+'×');
  $('#plus').disabled=z>=(solo?4:MAX_ZOOM);$('#minus').disabled=z<=(solo?.65:1);
  ring.hidden=true;
  if(solo||!chosen||z<2)return;
  const corners=[];
  for(const a of [-2.418,2.418])for(const q of [-1.012,1.012]){
   const p=portPoint(b.x+a,b.y+q,b.z+1.074).project(world.camera);
   corners.push([(1+p.x)*w*.5,(1-p.y)*h*.5])
  }
  const X=corners.map(v=>v[0]),Y=corners.map(v=>v[1]);
  const x=Math.min(...X),y=Math.min(...Y),dw=Math.max(...X)-x,dh=Math.max(...Y)-y;
  if(x+dw<0||y+dh<0||x>w||y>h)return;
  ring.hidden=false;
  Object.assign(ring.style,{width:dw+6+'px',height:dh+6+'px',left:x-3+'px',top:y-3+'px'})
 }
 function dockInput(){return world&&!dead&&!flight&&!player.active&&route===2&&(sceneMode===2||sceneMode===null&&player.s<.91)}
 let lastZoom=-Infinity;
 function zoomAt(x,y,f){
  const now=performance.now();
  if(now-lastZoom>480)metrics.click('camera.zoom');
  lastZoom=now;
  if(portrait){span=clamp(span/f,.51,3.8);invalidate();return true}
  const rect=canvas.getBoundingClientRect();
  if(!lens){if(f<=1)return false;beginLens();if(!lens)return false}
  if(!lens.single&&lens.zoom<=1&&f<1&&fingers.size===0&&!lens.follow){leaveLens();return true}
  lensZoom(f,(x-rect.left)/rect.width-.5,(y-rect.top)/rect.height-.5);return true
 }
 function refreshScope(active,room){
  const isDock=!active&&!dead&&!room&&route===2&&(sceneMode===2||sceneMode===null&&player.s<.91);
  stage.classList.toggle('dockview',isDock);stage.classList.toggle('inspecting',!!lens);
  panel.hidden=!lens;
  if(lens)for(const e of [sunMenu,atlas,queue,spot,finder,places])e.hidden=true;
  set(canvas,'aria-label',lens?tr('拖动平移，加减缩放，Esc 返回。'):room&&route===1?tr('灯塔书屋。目录已展开，按斜杠搜索，点标题翻页阅读。'):tr('双岛海湾。拖动调整视角，点击地标进入。滚轮或双指可以放大。'))
 }
 showLocator.onclick=()=>{showPick=!showPick;invalidate()};
 $('#leaveLens').onclick=leaveLens;
 one.onclick=toggleOne;
 $('#plus').onclick=()=>lensZoom(1.48);$('#minus').onclick=()=>lensZoom(1/1.48);
 $('#fit').onclick=()=>{aimAnim=null;if(lens.single)lens.resetOrbit();else{lens.reset();chosen=false}invalidate()};
 projectPick.onchange=()=>{
  const item=catalog.get(projectPick.value);
  if(!lens||item?.route!==2)return;
  dismissHint();aimAnim=null;lens.single=true;lens.project=item;lens.resetOrbit();
  canvas.focus({preventScroll:true});invalidate()
 };
 let target=null;
 spot.onclick=()=>{if(target)boxAction(target)};
 function positionSpot(){
  if(lens||!world||player.active||dead||flight||marked||sceneMode!==2&&!(sceneMode===null&&Math.abs(player.s-.365)<.02)){spot.hidden=true;return}
  target=bySection(2).find(v=>v.slot===liveState?.held);
  if(!target){spot.hidden=true;return}
  const crate=world.allBoxes.find(b=>b.entry===target);
  if(!crate){spot.hidden=true;return}
  const point=crate.load.getWorldPosition(new T.Vector3());point.y+=1.02;point.project(world.camera);
  if(Math.abs(point.x)>.98||Math.abs(point.y)>.94||point.z>1){spot.hidden=true;return}
  const w=stage.clientWidth,h=stage.clientHeight,x=(point.x+1)*w/2,y=(1-point.y)*h/2;
  if(spot.dataset.key!==target.key)spot.dataset.key=target.key;
  write('#spotlight span',target.short);set(spot,'aria-label',boxLabels.get(target.key));
  spot.hidden=false;
  // Keep the label attached below the box during the entire sweep. Slide
  // the label along the leader at the edges instead of flipping it mid-air.
  const pad=7, headroom=clamp(h*.023,8,19), drop=clamp(h*.062,16,39);
  const ceiling=sunMenu.hidden?h-pad:sunMenu.offsetTop-5;
  const edge=queue.hidden?w-pad:queue.offsetLeft-pad;
  const bw=spot.offsetWidth,bh=spot.offsetHeight;
  const horizontal=y+drop+bh>ceiling;
  const left=clamp(x-bw/2,pad,edge-bw);
  spot.classList.toggle('under',!horizontal);
  if(!horizontal){
   spot.style.left=left+'px';
   spot.style.setProperty('--pin-x',(x-left)+'px');
   spot.style.setProperty('--tether',(drop-headroom)+'px');
   spot.style.top=y+drop+'px';
   return;
  }
  const gap=clamp(h*.036,11,27),line=clamp(w*.025,13,38);
  const atLeft=x-bw-line-gap>pad;
  spot.classList.toggle('right',!atLeft);
  spot.style.setProperty('--leader',line+'px');
  spot.style.top=Math.min(y,ceiling-bh/2)+'px';spot.style.left=(atLeft?x-line-gap:x+line+gap)+'px';
 }
 let marked=null;
 function locate(item){
  marked=item;
  finder.hidden=true;positionSpot();
  if(lens||!world||!item||player.active||dead||open()||sceneMode===-1||flight||porch)return;
  if(finder.dataset.key!==item.key)finder.dataset.key=item.key;
  const obj=world.allBoxes.find(b=>b.entry===item);
  if(!obj)return;
  const point=obj.load.getWorldPosition(new T.Vector3());point.y+=route===2?2.38:obj.slim?.69:1.04;point.project(world.camera);
  if(route===1){
   if(point.z>1||point.z< -1)return;
   const w=stage.clientWidth,h=stage.clientHeight;
   write('#finder',item.title);
   finder.style.borderColor='#'+bookInk(item).toString(16).padStart(6,'0');
   finder.hidden=false;
   const pad=finder.offsetWidth*.5+8,x=clamp((point.x+1)*w/2,pad,w-pad);
   const y=clamp((1-point.y)*h/2-finder.offsetHeight-13,8,h-finder.offsetHeight-12);
   finder.style.left=x+'px';finder.style.top=y+'px';return
  }
  finder.style.removeProperty('border-color');
  if(Math.abs(point.x)>.97||Math.abs(point.y)>.94||point.z>1)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  const x=(point.x+1)*w/2,y=(1-point.y)*h/2;
  finder.style.left=clamp(x,65,w-65)+'px';
  finder.style.top=Math.max(68,y)+'px';finder.hidden=false;
  write('#finder',item.code+'　'+item.short);
 }
 finder.onclick=()=>{if(marked)boxAction(marked)};
 // The model and its light share a destination. Re-test each rendered
 // pose so a stationary mouse can also notice the moving arm.
 const lamps=[...places.querySelectorAll('button')].sort((a,b)=>a.dataset.place-b.dataset.place);
 let lightPositions=[],lit=-1;
 function lightUp(id){
  if(lit===id)return;
  lamps[lit]?.classList.remove('lit');
  lamps[id]?.classList.add('lit');
  lit=id;
 }
 function positionLights(){
  lightPositions=bayLights(world,canvas.clientWidth,canvas.clientHeight,player.clock);
  lightPositions.forEach(({x,y,pulse},i)=>{
   const css=lamps[i].style;
   css.transform='translate3d('+(x-22).toFixed(2)+'px,'+(y-22).toFixed(2)+'px,0)';
   css.setProperty('--breathe',(.83+.29*pulse).toFixed(3));
   css.setProperty('--light',(.54+.42*pulse).toFixed(3));
  })
 }
 let mouse=null,focusPlace=-1,hoverFrame=0,sceneRay;
 const note=$('#catNote'),issue=$('#catIssue');
 const petNames={collie:'边牧',maine:'缅因猫',silver:'银渐层'};
 const namedPet=pet=>petSettings(pet.key).name&&pet.label!==petNames[pet.key];
 const showCatNote=pet=>pet.key==='silver'&&typeof SITE!=='undefined'&&SITE.githubRepository&&petSettings('silver').note;
 const issueURL=issue.href,catTitle=$('#catNoteTitle').lastChild,defaultTitle=catTitle.textContent;
 function syncPetButton(pet){
  const button=pet.button;
  button.textContent=namedPet(pet)?pet.label:tr(pet.label);
  if(pet.key!=='silver')return;
  if(showCatNote(pet)){
   const custom=namedPet(pet);
   catTitle.textContent=custom?pet.label:defaultTitle;
   const subject=custom?pet.label+' · 3D':tr('银渐层的 3D 生成建议');
   issue.href=issueURL+'?title='+encodeURIComponent(subject);
   set(button,'aria-haspopup','dialog');set(button,'aria-controls',note.id);set(button,'aria-expanded',notePet===pet)
  }else{
   if(notePet===pet)closeCatNote();
   for(const name of ['aria-haspopup','aria-controls','aria-expanded'])button.removeAttribute(name)
  }
 }
 let notePet=null,noteAnchor,noteTrigger;
 function closeCatNote(){
  if(!notePet)return;
  set(notePet.button,'aria-expanded',false);
  note.hidden=true;notePet=noteTrigger=null;
 }
 function dismissCatNote(){
  const target=noteTrigger;
  closeCatNote();
  target?.focus({preventScroll:true})
 }
 function placeCatNote(){
  if(!notePet)return;
  const w=stage.clientWidth,h=stage.clientHeight,p=notePet.p;
  // Anchor just above the raised ears so the links stay still as the head moves.
  const a=noteAnchor??=new T.Vector3();
  a.set(.22,p.userData.eyeAnchor?1.18:.85,.43).applyMatrix4(p.matrixWorld).project(world.camera);
  const x=(1+a.x)*w/2,y=(1-a.y)*h/2;
  const width=note.offsetWidth,left=clamp(x-width/2,12,w-width-12);
  const bottom=clamp(h-y+15,12,Math.max(12,h-116));
  note.style.left=Math.round(left)+'px';note.style.bottom=Math.round(bottom)+'px';
  note.style.setProperty('--ear',Math.round(clamp(x-left,22,width-22))+'px');
  note.style.setProperty('--space',Math.floor(h-bottom-12)+'px')
 }
 function activateItem(item,keyboard=false){
  metrics.click(item.kind==='pet'?{collie:'pet.collie',maine:'pet.maine',silver:'pet.silver'}[item.key]:
   {gull:'bay.gull',boat:'bay.boat',worker:'worker.greet',truck:'harbor.truck'}[item.kind]);
  player.sync(performance.now());aimAnim=null;play.activate(item);
  if(item.kind!=='pet'||!showCatNote(item)){closeCatNote();return}
  noteTrigger=keyboard?item.button:canvas;notePet=item;
  note.hidden=false;set(item.button,'aria-expanded',true);
  placeCatNote();
  if(keyboard)note.focus({preventScroll:true})
 }
 $('#catNoteClose').onclick=dismissCatNote;
 document.addEventListener('pointerdown',e=>{
  if(notePet&&e.target!==canvas&&!note.contains(e.target))closeCatNote()
 },true);
 function petInput(){
  return world&&!dead&&!open()&&!player.active&&!flight&&!play?.sailing&&!lens?.single&&!player.trip&&
   (sceneMode===0||porch||sceneMode===-1||sceneMode===null&&player.s>.93)
 }
 function seaInput(){
  return !portrait&&world&&!dead&&!open()&&!player.active&&!flight&&!play?.sailing&&!lens?.single&&!inRoom()&&!player.trip
 }
 function onBay(){
  return !portrait&&world&&!dead&&!open()&&!player.active&&!flight&&!lens&&!play?.sailing&&
   (sceneMode===-1||sceneMode===null&&player.s>.93||porch);
 }
 function rayAt(x,y,w,h){
  sceneRay??=new T.Raycaster();
  sceneRay.setFromCamera({x:x/w*2-1,y:1-y/h*2},world.camera);
  return sceneRay;
 }
 function bayAt(x,y,w,h,touch=false){
  if(!places.hidden&&!porch){
   const radius=touch?22:14;
   const near=lightPositions.findIndex(p=>(p.x-x)**2+(p.y-y)**2<=radius**2);
   if(near>=0)return near;
  }
  const id=world.bayTarget(rayAt(x,y,w,h),!porch);
  if(id!==-1||!touch)return id;
  // A lighthouse can be only a few pixels wide on a phone. Enlarge the
  // touch target around its centre, without creating a mouse hotspot.
  for(const i of [1,0]){
   const p=world.landmarks[i].clone().setY(i?31:16).project(world.camera);
   if(Math.hypot((1+p.x)*w/2-x,(1-p.y)*h/2-y)<21)return i;
  }
  return -1;
 }
 function dismissHint(){
  mouse=null;focusPlace=-1;lightUp(-1);
  hint.hidden=true;canvas.classList.remove('can-enter','petHover');
  if(hoverFrame){cancelAnimationFrame(hoverFrame);hoverFrame=0}
 }
 function updateHint(){
  if(!mouse&&focusPlace<0)return;
  if(mouse&&lens?.single&&lens.project&&!open()&&!drag&&!fingers.size){
   const hit=scope.projectAt(rayAt(mouse.x,mouse.y,canvas.clientWidth,canvas.clientHeight));
   canvas.classList.toggle('can-enter',!!hit);
   return
  }
  if((!onBay()&&!seaInput()&&!petInput())||drag||fingers.size){dismissHint();return}
  const w=canvas.clientWidth,h=canvas.clientHeight,keys=focusPlace>=0;
  const animal=!keys&&petInput()&&world.petAt(mouse.x,mouse.y,w,h);
  canvas.classList.toggle('petHover',!!animal);
  if(animal&&!namedPet(animal)){
   hint.hidden=true;lightUp(-1);canvas.classList.remove('can-enter');return
  }
  const item=animal||!keys&&seaInput()&&world.harborAt(mouse.x,mouse.y,w,h);
  const id=keys?focusPlace:item||!onBay()?-1:bayAt(mouse.x,mouse.y,w,h);
  lightUp(id);
  canvas.classList.toggle('can-enter',!keys&&(!!item||id>=0));
  if(!item&&id<0){hint.hidden=true;return}
  const label=animal?animal.label:item?(item.kind==='worker'?tr('码头工人 ')+String(item.id).padStart(2,'0'):item.kind==='truck'?(!world.staff.helper(item)?tr('无人值班，无法装箱'):item.full?tr('货已装满'):item.quantity===1?tr('装一箱货'):tr('装货')+' × '+item.quantity):item.kind==='boat'?tr('呼叫 {船名} 号').replace('{船名}',()=>SITE.signText):tr('惊动海鸥')):(keys?tr('回车进入'):tr('点击进入'))+sections[id].title;
  if(hint.textContent!==label)hint.textContent=label;
  hint.hidden=false;
  const width=hint.offsetWidth,height=hint.offsetHeight;
  let x,y;
  if(keys){
   const p=lightPositions[id];
   x=p.x-width/2;y=p.y>height+28?p.y-height-18:p.y+18;
  }else{
   x=mouse.x+width+28<w?mouse.x+16:mouse.x-width-16;
   y=mouse.y>height+22?mouse.y-height-12:mouse.y+22;
  }
  hint.style.transform='translate3d('+Math.round(clamp(x,10,w-width-10))+'px,'+
    Math.round(clamp(y,10,h-height-10))+'px,0)';
 }
 function trackMouse(e){
  if(e.pointerType!=='mouse'||e.buttons||(!onBay()&&!seaInput()&&!petInput()&&!lens?.project)||fingers.size)return;
  const b=canvas.getBoundingClientRect();
  mouse={x:(e.clientX-b.left)*canvas.clientWidth/b.width,y:(e.clientY-b.top)*canvas.clientHeight/b.height};
  focusPlace=-1;
  if(!hoverFrame)hoverFrame=requestAnimationFrame(()=>{hoverFrame=0;updateHint()});
 }
 function placeLabels(){
  if(marked)locate(marked);else positionSpot();
  const hide=!onBay()||porch;
  if(places.hidden!==hide)places.hidden=hide;
  if(!hide)positionLights();
  if(!hoverFrame)updateHint();
 }
 // Keep the 3D greeting alive behind the native modal, without enabling scene input.
 const blocked=()=>open()&&!(crewDialog.open&&play?.greeting);
 function request(){
  if(!dead&&!frame&&world&&nearby&&!document.hidden&&!blocked())frame=requestAnimationFrame(draw);
 }
 // The same end time applies even when the browser suspends rAF. Never
 // queue multiple finishes: a new selection, a scrub or a pause replaces it.
 function scheduleEnd(){
  clearTimeout(deadline);
  const end=player.endAt;
  if(end===null||dead)return;
  deadline=setTimeout(()=>{
   if(dead||!player.active||!player.playing||Math.abs(player.endAt-end)>.01)return;
   player.sync(Math.max(end,performance.now()));
   if(player.active&&player.playing)player.skip();
   refresh();dirty=true;
   cancelAnimationFrame(frame);frame=0;
   if(!open()&&world)draw(performance.now(),true);
  },Math.max(0,Math.ceil(end-performance.now())));
 }
 function invalidate(){
  if(dead)return;
  dirty=true;last=0;scheduleEnd();
  if((document.hidden||player.opened)&&world&&!open()){
   // Render one still for a covered window. Resume moving frames on visibilitychange.
   cancelAnimationFrame(frame);frame=0;draw(performance.now(),true);
  }else request();
 }
 function draw(now,still=false){
  frame=0;if(dead||blocked()||(!still&&(!nearby||document.hidden)))return;
  const moving=play.animating||player.playing||!!flight||!!lightClock.fade||!!aimAnim;
  if(!dirty&&!moving&&last&&now-last<(inRoom()&&!porch?15.6:32)){request();return}
  last=now;player.sync(performance.now());
  const {s,t,id,az,el,clock,active,paused,reduced}=player;
  const k=[id,t,active,porch,sceneMode,Math.floor(s*24),Math.floor(clock*8)].join('/');
  if(shadowPose!==k||dirty){web.shadowMap.needsUpdate=true;shadowPose=k}
  const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  let view=null;
  if(lens){
   view={...(lens.single?lens.view(aspect):baseView),room:2};
  }else if(!active){
   if(portrait)view=world.coast.collie.portraitView(aspect,az*4.6,.121+el,span);
   else if(sceneMode===-1)view=bayView(aspect,az,el);
   else if(inRoom()){
    view=porch?shoreView(aspect,route,az,el):route===1?deskView(clock,look):{...world.rooms.frame(aspect,0,0,0,az,el,player.browseSeconds,1),room:0};
   }else if(sceneMode===null&&s>.655){
    view=approachView(localView(cameraPose(.655,0,aspect,az,el,2)),bayView(aspect,az,el),(s-.655)/.345);
   }else view=localView(cameraPose(s,0,aspect,az,el,2,canvas.clientWidth));
   view.room??=2;
   if(flight){
    const p=clamp((now-flight.time)/flight.duration);
    if(still||reduced||p>=1){
     flight=null;
     if(!still&&!reduced&&inRoom()&&!porch&&canvas.animate)canvas.animate([{opacity:.34},{opacity:1}],{duration:195,easing:'ease-out'});
    }else {
     const dest=inRoom()&&!porch?shoreView(aspect,route,0,0,.28):view;
     view={...approachView(flight.from,dest,p),room:2}
    }
    web.shadowMap.needsUpdate=true;
   }
   lastView=view;
  }else{
   lastView=null;
  if(id===1)view=deskView(clock,look);
  }
  if(atDesk()){
   if(!reduced)look+=.085*(aimLook-look);
   view=deskView(clock,look);lastView=null
  }
  if(play.sailing){view=play.steer(view,aspect);web.shadowMap.needsUpdate=true}
  if(reduced){
   world.finishLoading(clock);
   if(world.coast.fleeing)world.coast.setAbsent(true)
  }
  const phase=lightClock.read(clock,reduced);
  document.body.classList.toggle('moonlight',skyAt(phase).night>.46);
  const gallery=sceneMode===0&&!porch&&!flight&&id===0;
  const drawWorld=()=>world.show(aspect,s,t,id,clock,az,el,current?.slot??0,view,phase,active?player.pickupTime:player.patrolSeconds,canvas.clientWidth);
  if(atDesk()){
   windowScene.distant(1,layout,now,phase,dirty,()=>{liveState=drawWorld()})
  }else{
   if(gallery){
    windowScene.distant(0,layout,now,phase,dirty,()=>{
     const backdrop={room:2,x:416,y:34,z:-97,tx:25+az*35,ty:23+el*17,tz:105,fov:55};
     world.show(aspect,s,0,2,clock,0,0,0,backdrop,phase,player.patrolSeconds,canvas.clientWidth)
    });
    web.shadowMap.needsUpdate=true
   }
   liveState=drawWorld()
  }
  if(lens){
   if(play.sailing)lens.crop(world.camera,play.crop);
   else{lensStep(now);scope.apply();lensHud()}
  }
  if(atDesk())windowScene.render(layout,layout.pw,layout.ph,{...skyAt(phase),clock,reduced:reduced||paused},t);
  else if(gallery){
   web.autoClear=false;
   try{web.clearDepth();web.render(world.scene,world.camera)}finally{web.autoClear=true}
  }else web.render(world.scene,world.camera);
  requestPets?.(porch?-1:sceneMode);
  if(!active&&sceneMode===null&&s===1&&!player.trip){
   sceneMode=-1;player.az=player.el=0;
  }
  play.afterDraw(canvas.clientWidth,canvas.clientHeight,seaInput());
  if(notePet&&dirty)placeCatNote();
  updateQueue(liveState);
  if(dirty||moving)refresh();
  if(!lens&&(dirty||moving||!active&&!inRoom()))placeLabels();
  else if(lens&&mouse&&!hoverFrame)updateHint();
  dirty=false;
  if(!player.playing)clearTimeout(deadline);
  if(current&&!open()&&player.consumeOpen()){read(current,true);return}
  if(play.animating||aimAnim||flight||(!paused&&lightClock.fade)||!paused&&(player.playing||(!reduced&&!player.opened&&(!inRoom()||porch||route===1&&!player.browsePaused||route===0||lightClock.mode==='auto'))))request();else last=0;
 }
 function resize(){
  if(dead||!web)return;
  if(mouse)dismissHint();
  const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
  web.setPixelRatio(Math.min(innerWidth<700?1.5:1.75,devicePixelRatio||1,Math.sqrt(2250000/(w*h))));
  web.setSize(w,h,false);layout=desk.resize(w,h);invalidate();
 }
 function fallback(){
  closeCatNote();
  dismissHint();
  endLens();
  const waiting=player.pending;
  dead=true;player.home();flight=null;clearTimeout(deadline);cancelAnimationFrame(frame);
  for(const a of [canvas,atlas,jump,places])a.hidden=true;
  $('#index').hidden=$('#warning').hidden=false;refresh();if(directory.open)results();else if(waiting&&current&&!story.open)read(current);
 }
 const action=fn=>()=>{player.sync(performance.now());fn();refresh();invalidate()};
 const freeCamera=()=>{
  closeCatNote();
  leavePortrait();
  const replace=sceneMode===-1||inRoom();sceneMode=null;flight=null;porch=false;
  if(replace){route=2;player.id=2;current=bySection(2)[0];showScene()}
 };
 function seek(t){if(!player.active)freeCamera();player.seek(t)}
 function shot(s){if(s===1){mapView();return}freeCamera();player.visit(s)}
 atlas.onclick=mapView;
 for(const b of lamps){
  const id=Number(b.dataset.place);
  b.onfocus=()=>{mouse=null;focusPlace=id;updateHint()};
  b.onblur=dismissHint;
  b.onclick=()=>visit(id);
 }
 canvas.onpointerleave=()=>{if(mouse)dismissHint()};
 window.addEventListener('blur',dismissHint);
 document.addEventListener('visibilitychange',dismissHint);
 document.addEventListener('keydown',e=>{canvas.classList.remove('pointing');if(e.key==='Escape'||e.key==='Tab')dismissHint()});
 $('#index').onclick=()=>{closeCatNote();dismissHint();player.pending=false;query.value='';results();directory.showModal();query.focus()};
 query.oninput=results;query.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#results .paper')?.click()};
 all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 document.addEventListener('keydown',e=>{
  if(e.key!=='/'||open()||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.matches('input,select,textarea'))return;
  e.preventDefault();if(atDesk()&&!player.active)desk.focus();else if(!player.active)$('#index').click()
 });
 hold.onclick=action(()=>{player.patrolPaused=!player.patrolPaused});
 jump.onclick=action(()=>{flight=null;player.skip()});
 $('#speed').onchange=action(()=>{
  const next=+$('#speed').value;
  if(flight){
   const now=performance.now(),fraction=(now-flight.time)/flight.duration;
   flight.duration*=player.speed/next;flight.time=now-flight.duration*fraction
  }
  player.speed=next
 });
 sunButtons.forEach(b=>b.onclick=action(()=>{
  if(b.dataset.sky==='auto')windowScene?.things.auto();
  lightClock.choose(b.dataset.sky,player.clock,player.reduced);
  sunButtons.forEach(c=>set(c,'aria-pressed',c===b))
 }));
 motion.onclick=action(()=>player.preferences(!player.reduced));
 media.addEventListener('change',e=>{player.preferences(e.matches);refresh();invalidate()});
 directory.onclose=()=>{refresh();invalidate()};
 story.onclose=()=>{
  // Closing a reader reveals the same scene. Count it only on a direct post landing.
  metrics.view(background||sceneName(),'',!background);background||=sceneName();
  if(player.active){
   player.mark=performance.now();locate(null);flight=null;lastView=null;
   player.home();if(route!==1)positionRoute(route);
   if(route!==1)canvas.focus({preventScroll:true});
  }
  refresh();invalidate();
 };
 function turn(a,b){
  player.trip=null;player.paused=false;flight=null;
  const study=route===1&&inRoom()&&!porch;
  if(study)return;
  if(portrait){player.az=clamp(a,-.42,.42);player.el=clamp(b,-.12,.28);invalidate();return}
  player.az=clamp(a,-.10,.10);player.el=clamp(b,-.05,.14);invalidate();
 }
 // Pointer IDs are tracked until every finger lifts. A pinch cannot
 // accidentally activate a book, open an article or select another box.
 function pinch(){
  const [a,b]=Array.from(fingers.values());
  if(!a||!b)return null;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 canvas.addEventListener('wheel',e=>{
  if(play?.sailing){e.preventDefault();return}
  if(player.active||e.metaKey)return;
  const delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?140:1);
  if(!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  if(portrait||lens||(dockInput()||sceneMode===-1)&&delta<0){
   if(zoomAt(e.clientX,e.clientY,Math.exp(-clamp(delta*(e.ctrlKey?.012:.0029),-.75,.75))))e.preventDefault();
   return
  }
  if(document.activeElement!==canvas||inRoom()||e.ctrlKey||sceneMode===-1||dockInput())return;
  const n=clamp(player.s+delta*.00082);
  if(n!==player.s){e.preventDefault();seek(n);refresh();invalidate()}
 },{passive:false});
 let pinchScale=1;
 canvas.addEventListener('gesturestart',e=>{
  if(lens||dockInput()||sceneMode===-1){e.preventDefault();pinchScale=e.scale||1}
 },{passive:false});
 canvas.addEventListener('gesturechange',e=>{
  if(play?.sailing||!lens&&!dockInput()&&sceneMode!==-1)return;
  e.preventDefault();
  if(fingers.size>1)return;
  const r=canvas.getBoundingClientRect();
  zoomAt(e.clientX||r.left+r.width/2,e.clientY||r.top+r.height/2,e.scale/pinchScale);pinchScale=e.scale
 },{passive:false});
 canvas.onpointerdown=e=>{
  dismissHint();
  if(e.button!==0||play?.sailing)return;
  if(atDesk())return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  canvas.classList.add('pointing');
  canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  if(fingers.size>1){drag=null;return}
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:player.az,b:player.el,moved:false};
  if(lens?.single&&lens.project){
   const r=canvas.getBoundingClientRect();
   drag.project=scope.projectAt(rayAt(e.clientX-r.left,e.clientY-r.top,r.width,r.height))
  }else if(onBay()||seaInput()||petInput()){
   const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,touch=e.pointerType!=='mouse';
   if(petInput())drag.item=world.petAt(x,y,r.width,r.height,touch);
   if(!drag.item&&seaInput())drag.item=world.harborAt(x,y,r.width,r.height,touch);
   if(!drag.item&&onBay())drag.place=bayAt(x,y,r.width,r.height,touch)
  }
  drag.threshold=(drag.item||drag.project)&&e.pointerType!=='mouse'?11:5;
 };
 canvas.onpointermove=e=>{
  const before=fingers.get(e.pointerId);if(!before){trackMouse(e);return}
  const pair=pinch();
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pair){
   if(lens||dockInput()||sceneMode===-1){
    const after=pinch(),ratio=after.d/pair.d;
    if(lens&&!lens.single)lens.pan((after.x-pair.x)/canvas.clientWidth,(after.y-pair.y)/canvas.clientHeight);
    zoomAt(after.x,after.y,ratio)
   }
   return
  }
  if(!drag||drag.id!==e.pointerId)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(x,y)<drag.threshold)return;
  if(!drag.moved&&(lens||!player.active))metrics.click('camera.drag');
  drag.moved=true;
  if(lens){
   aimAnim=null;
   lens.pan((e.clientX-before.x)/canvas.clientWidth,(e.clientY-before.y)/canvas.clientHeight);invalidate()
  }else if(!player.active){
   turn(drag.a-x*(portrait?.00148:.00095),drag.b+y*.00081)
  }
 };
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId);if(drag?.id===e.pointerId)drag=null};
 canvas.onpointerup=e=>{
  fingers.delete(e.pointerId);
  if(!drag||drag.id!==e.pointerId)return;
  const {place,item,project}=drag;
  const click=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<drag.threshold;drag=null;
  if(!click||!world||flight||open())return;
  if(lens?.single){
   // A click must both start and end on the same visible project box.
   const r=canvas.getBoundingClientRect();
   if(project&&scope.projectAt(rayAt(e.clientX-r.left,e.clientY-r.top,r.width,r.height))===project){
    metrics.click('lens.read',project.key);boxAction(project,read)
   }
   return
  }
  if(player.active&&route===1)return;
  if(item&&(item.kind==='pet'?petInput():seaInput())){
   activateItem(item);return
  }
  if(notePet){closeCatNote();return}
  if(portrait)return;
  if(onBay()){
   // Pick at press time so a moving hook cannot escape a successful tap.
   if(place>=0)visit(place);
   else trackMouse(e);
   return;
  }
  const b=canvas.getBoundingClientRect(),ray=rayAt(e.clientX-b.left,e.clientY-b.top,b.width,b.height);
  if(lens&&sceneMode===-1){
   const hit=world.bayTarget(ray,false);if(hit>=0){visit(hit);return}
  }
  if(lens||dockInput()){
   const c=world.crane,hits=ray.intersectObjects([c.anchor,c.reelhead,c.grab,...c.wires.map(v=>v.cable),world.batch,world.platform,...world.freightBoxes.map(v=>v.load)],true);
   const hit=hits.find(v=>v.object.isMesh&&!v.object.material.isShaderMaterial);
   if(!hit)return;
   const belongsTo=obj=>{for(let node=hit.object;node;node=node.parent)if(node===obj)return true;return false};
   const box=world.freightBoxes.find(v=>belongsTo(v.load));
   if(box){metrics.click('harbor.box',box.entry.key);boxAction(box.entry);return}
   if(hit.object===world.batch){metrics.click('harbor.stack');if(!lens)beginLens();focusBox(world.crates[hit.instanceId]);return}
   const part=belongsTo(c.grab)?'grab':belongsTo(c.wrist)||belongsTo(c.reelhead)?'wrist':belongsTo(c.elbow)?'elbow':belongsTo(c.anchor)?'turret':null;
   if(part){
    metrics.click({grab:'crane.grab',wrist:'crane.wrist',elbow:'crane.elbow',turret:'crane.turret'}[part]);
    followJoint(part)
   }
   return
  }
  const picked=world.allBoxes.filter(v=>v.entry?.route===route&&v.load.visible).map(v=>({v:v.entry,hit:ray.intersectObject(v.load,true).find(h=>h.object.visible)})).filter(h=>h.hit).sort((a,b)=>a.hit.distance-b.hit.distance)[0];
  if(picked){
   metrics.click(['villa.card','desk.book','harbor.box'][picked.v.route],picked.v.key);
   boxAction(picked.v,player.active&&picked.v===current?read:choose)
  }
 };
 document.addEventListener('keydown',e=>{
  if(notePet&&e.key==='Escape'){e.preventDefault();metrics.click('cat.dismiss');dismissCatNote();return}
  if(play?.sailing){
   if(!mail.open&&!crewDialog.open&&e.key==='Escape'){e.preventDefault();play.cancel()}
   return
  }
  if(portrait&&!open()&&e.key==='Escape'){e.preventDefault();mapView();return}
  if(lens&&!open()&&e.key==='Escape'){
   e.preventDefault();if(lens.single)toggleOne();else leaveLens()
  }else if(e.key==='Escape'&&!open()&&!player.active&&sceneMode!==-1&&!e.defaultPrevented){mapView()}
 });
 canvas.onkeydown=e=>{
  if(play?.sailing)return;
  if(lens){
   if(e.ctrlKey||e.metaKey||e.altKey||e.key==='Escape')return;
   const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowDown:[0,-1],ArrowUp:[0,1]}[e.key];
   if(d){
    if(lens.single)lens.pan(d[0]*.05,d[1]*.05);
    else{aimAnim=null;lens.pan(.08*d[0],.08*d[1])}
    invalidate()
   }else if(e.key==='+'||e.key==='=')lensZoom(1.3);
   else if(e.key==='-')lensZoom(1/1.3);
   else if(e.key==='Enter'&&lens.single&&lens.project){if(!e.repeat&&!open()){metrics.click('lens.read',lens.project.key);boxAction(lens.project,read)}}
   else if(e.key==='Enter'&&chosen){if(!e.repeat)toggleOne()}
   else if(e.key==='0')$('#fit').click();
   else return;
   e.preventDefault();return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.repeat&&['Enter',' ','1','2','3'].includes(e.key))return e.preventDefault();
  player.sync(performance.now());
  if(portrait&&['Enter','+','=','-','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();
   if(e.key==='Enter')activateItem(world.animals.find(pet=>pet.key==='collie'));
   else zoomAt(0,0,['-','ArrowDown'].includes(e.key)?.83:1.2);
   return
  }
  if(atDesk()&&!player.active){
   if(e.key==='Enter'){e.preventDefault();desk.enter()}
   if(e.key!==' '&&!['1','2','3'].includes(e.key))return
  }
  if(player.active&&route===1&&player.goal===0){if(e.key==="Enter")jump.click();return}
  switch(e.key){
   case 'Enter':
    if(player.active&&current){metrics.click('animation.skip');read(current)}
    else if(!queue.hidden)roll.firstElementChild?.firstElementChild?.click();
    else if(inRoom()){
     const item=world.rooms.items.find(b=>b.entry?.route===route)?.entry;
     if(item){metrics.click(route===0?'villa.card':'desk.book',item.key);choose(item)}
    }
    break;
   case ' ':metrics.click(player.reduced?'animation.on':'animation.off');player.preferences(!player.reduced);break;
   case '1':case '2':case '3':visit(3-Number(e.key));break;
   case 'Home':shot(0);break;
   case 'End':shot(1);break;
   case 'ArrowLeft':case 'ArrowRight':if(!player.active)turn(player.az+(e.key==='ArrowLeft'?-.04:.04),player.el);
    else seek(player.t+(e.key==='ArrowLeft'?-.04:.04));break;
   case 'ArrowUp':case 'ArrowDown':if(inRoom())turn(player.az,player.el+(e.key==='ArrowUp'?.04:-.04));else seek((player.active?player.t:player.s)+(e.key==='ArrowUp'?-.04:.04));break;
   default:return;
  }
  e.preventDefault();refresh();invalidate();
 };
 document.addEventListener('visibilitychange',invalidate);
 new IntersectionObserver(([entry])=>{nearby=entry.isIntersecting;invalidate()}).observe(stage);
 new ResizeObserver(resize).observe(stage);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
 function studioMessage(event){
  if(dead||event.source!==window.parent||event.origin!==location.origin)return;
  const data=event.data;
  if(data?.type==='pet-sky'){
   if(['day','dusk','night'].includes(data.sky))sunButtons.find(b=>b.dataset.sky===data.sky)?.click();
   return
  }
  const pet=world.animals.find(p=>p.key===data?.key);
  if(!pet)return;
  if(data.type==='pet-adjust'){
   adjustPet(pet,data);syncPetButton(pet);invalidate()
  }else if(data.type==='pet-sound')play.previewSound(pet);
  else if(data.type==='pet-play'&&petInput()&&!pet.button.hidden)activateItem(pet)
 }
 window.addEventListener('pagehide',e=>{
  if(!e.persisted){
   dead=true;metrics.dispose();window.removeEventListener('message',studioMessage);
   clearTimeout(deadline);cancelAnimationFrame(frame);play?.dispose();windowScene?.release();world?.release();web?.dispose()
  }
 });
 positionRoute(2);sceneMode=-1;player.s=1;refresh();
 try{
  const three=openThree();
  const online=typeof WEB_BUILD!=='undefined'&&WEB_BUILD;
  const creators=typeof PET_CREATORS==='undefined'?{}:PET_CREATORS;
  const loadPet=async key=>creators[key](await three);
  const offline=online?[]:['maine','collie','silver'].map(key=>creators[key]?loadPet(key).catch(error=>{
   console.warn('Keeping lightweight '+key,error);return null
  }):null);
  const [lib,pictures,maine,meadowDog,silver]=await Promise.all([three,loadPictures(),...offline]);
  if(dead)return;T=lib;
  web=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  web.shadowMap.enabled=true;web.shadowMap.type=T.PCFSoftShadowMap;web.shadowMap.autoUpdate=false;
  web.outputColorSpace=T.SRGBColorSpace;
  world=build(innerWidth<701,pictures,libraryBooks.slice(0,1),true,maine,meadowDog,silver);
  if(portrait){
   world.coast.collie.dog.userData.portrait=true;
   world.coast.collie.tick(0);
  }
  play=harborPlay(world,player,invalidate);
  const petKeys=document.createElement('div');petKeys.className='sr';stage.append(petKeys);
  for(const pet of world.animals){
   const button=pet.button=document.createElement('button');
   syncPetButton(pet);
   button.onclick=()=>{if(petInput()&&!button.hidden)activateItem(pet,true)};
   petKeys.append(button)
  }

  if(online)requestPets=createPetQueue(loadPet,(key,model)=>{
   if(dead)return;
   const pet=world.mountPet(key,model);
   if(!pet){tellStudio('pet-failed',key);return}
   syncPetButton(pet);invalidate();tellStudio('pet-loaded',key)
  },Object.keys(creators),key=>tellStudio('pet-failed',key));
  windowScene=makeStudyRenderer(web,world,player,invalidate);
  if(localeParams.has('paused'))player.preferences(localeParams.get('paused')==='1');
  const rate=localeParams.get('rate');
  if([...$('#speed').options].some(o=>+o.value===Number(rate))){
   player.speed=Number(rate);$('#speed').value=[...$('#speed').options].find(o=>+o.value===player.speed).value
  }
  const sky=sunButtons.find(b=>b.dataset.sky===localeParams.get('sky'));
  if(sky){lightClock.choose(sky.dataset.sky,player.clock,true);sunButtons.forEach(b=>set(b,'aria-pressed',sky===b))}
  resize();refresh();if(localeParams.has('backTo')&&[-1,0,1,2].includes(+localeParams.get('backTo'))){
   visit(+localeParams.get('backTo'));flight=null;refresh();invalidate()
  }else if(location.hash==='#villa'||pagePath==='/villa'){visit(0);flight=null;refresh();invalidate()}
  else if(location.hash==='#desk'||pagePath==='/desk'){visit(1);flight=null;refresh();invalidate()}
  if(studio){
   window.addEventListener('message',studioMessage);
   tellStudio('pet-ready')
  }
 }catch(err){console.error(err);fallback()}
 const previousEntry=localeParams.get('reading')??/^\/posts\/([^/]+)\/?$/.exec(location.pathname)?.[1];
 started=true;
 if(previousEntry==='about'||catalog.has(previousEntry))requestAnimationFrame(()=>read(catalog.get(previousEntry)));
 else{
  showScene();
  if(localeParams.get('indexOpen')==='1')requestAnimationFrame(()=>$('#index').onclick())
 }
}
runHarbor();
