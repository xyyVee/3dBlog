import {tr,language} from './i18n.mjs'
import * as T from './three-r165.module.js'
import {clamp,ease} from './motion.mjs'
import {boundVolume,volumeLayout,drawBeacon} from './volume.mjs'
import {bindTeaService} from './cafe.mjs'
import {studioSet} from './studio.mjs'
import {booksMatching} from './stacks.mjs'

// A single, continuous view from the seaward side of the lantern with a scenic setback.
// All dimensions are CSS pixels. The foreground and the live type share the same frame.
export function deskFrame(w,h,format='auto'){
 const single=format==='single'||h<486||(format==='spread'?w<460:w<540||w/h<.68);
 const top=single?(h<486&&w>=620?Math.min(h-240,104):Math.min(h*.29,Math.max(120,h-565))):0;
 const vw=w;
 const vx=Math.floor((w-vw)/2),vh=Math.ceil(Math.min(h*.372,vw*.59));
 const layout=volumeLayout(w,h,single,top);
 return {...layout,single,pw:w,ph:h,x:0,top,vx,vw,vh,
  size: single?clamp(Math.floor((h-top-328)/clamp(h*.073,55,76)),2,7):clamp(Math.floor((layout.bh*.794-87)/Math.max(48,Math.min(62,h*.052))),3,7)}
}
export function deskView(clock,pointer=0){
 const drift=Math.sin(clock*.22)*.39+pointer;
 return {room:2,x:310+drift*.36,y:48,z:159+drift,tx:22,ty:70,tz:-416,fov:57}
}
export function pageOf(books,docs,term,category,year,requested,size){
 const all=booksMatching(books,docs,term,category,year);
 const pages=Math.max(1,Math.ceil(all.length/size)),index=clamp(requested,0,pages-1);
 return {count:all.length,index,pages,rows:all.slice(index*size,(index+1)*size)}
}
export function readingDesk(root,books,docs,player,choose,redraw,onPage=()=>{}){
 const el=s=>root.querySelector(s),term=el('#bookTerm'),year=el('#bookYear'),kinds=el('#bookKinds');
 const list=el('#bookList'),prev=el('#pagePrev'),next=el('#pageNext'),page=el('#deskPage'),reset=el('#deskClear');
 const counter=el('#bookCount'),folio=el('.deskRight'),demo=el('#sampleGallery');
 let frame=null,pageIndex=0,category='',total=1,selected=null,swipe=null,scrollTime=-Infinity;
 let visible=false;
 const vignette=document.createElement('canvas');
 vignette.width=vignette.height=384;
 drawBeacon(vignette.getContext('2d'),192,192,189);
 vignette.className='stampArt';vignette.setAttribute('aria-hidden','true');
 root.append(vignette);
 const hasSamples=books.some(v=>!v.source);
 if(hasSamples){
  demo.hidden=false;
  demo.textContent=books.length>50?tr('切换到 50 本'):tr('切换到 246 本');
  demo.onclick=()=>{location.hash=books.length>50?'flat':'ring';location.reload()};
 }else demo.remove();
 for(const y of [...new Set(books.map(b=>docs[b.key]?.date?.slice(0,4)).filter(Boolean))].sort().reverse())year.add(new Option(y+tr(' 年'),y));
 for(const label of ['',...new Set(books.map(b=>b.category))]){
  const b=document.createElement('button');b.type='button';b.dataset.kind=label;
  b.textContent=label===tr('项目手记')?tr('项目'):label||tr('全部');
  b.onclick=()=>{category=label;render(0)};kinds.append(b)
 }
 function render(requested=0,direction=0){
  if(!frame)return;
  const r=pageOf(books,docs,term.value,category,year.value,requested,frame.size);
  pageIndex=r.index;total=r.pages;
  const filtering=!!(term.value||category||year.value);
  for(const b of kinds.children)b.setAttribute('aria-pressed',String(b.dataset.kind===category));
  reset.hidden=!filtering;
  counter.textContent=filtering?tr('找到 ')+r.count+tr(' 篇'):hasSamples?r.count+tr(' 本演示'):tr('共 ')+r.count+tr(' 篇');
  if(language==='en'&&filtering)counter.textContent=r.count+(r.count===1?' post':' posts');
  list.replaceChildren();list.scrollTop=0;
  if(!r.count){
   const msg=document.createElement('p');msg.textContent=filtering?tr('没有找到文章'):tr('还没有发布文章');
   if(filtering){
    const clear=document.createElement('button');clear.textContent=tr('清除筛选');clear.onclick=clearAll;
    msg.append(clear)
   }
   list.append(msg)
  }
  for(const v of r.rows){
   const b=document.createElement('button'),title=document.createElement('strong'),meta=document.createElement('small'),stamp=document.createElement('time');
   b.type='button';b.className='bookrow';b.dataset.key=v.key;
   b.title=v.title;b.setAttribute('aria-label',v.title);
   title.textContent=v.source?(v.short||v.title):v.title;
   const date=docs[v.key]?.date||'';stamp.dateTime=date;stamp.textContent=date.replaceAll('-','.');
   meta.textContent=v.category;meta.append(stamp);b.append(title,meta);
   b.onclick=()=>{if(player.active)return;selected=b;choose(v)};
   list.append(b)
  }
  prev.disabled=!pageIndex;next.disabled=pageIndex===total-1;
  el('.deskPager').hidden=total<2;
  page.replaceChildren();
  if(total>1)for(let i=1;i<=total;i++)page.add(new Option(i+' / '+total,i-1));
  page.value=String(pageIndex);
  root.style.setProperty("--rows",Math.min(frame.size,Math.max(3,r.rows.length)));
  root.classList.toggle('many',total>1||r.rows.length>3);
  vignette.hidden=total>1||r.rows.length>3;
  if(direction&&!player.reduced&&list.animate){
   const leaf=el('.turningLeaf');
   leaf.getAnimations().forEach(a=>a.cancel());
   if(!frame.single){
    leaf.animate([
     {transform:'perspective(1100px) rotateY(0deg)',opacity:0},
     {transform:'perspective(1100px) rotateY(-27deg)',opacity:.91,offset:.21},
     {transform:'perspective(1100px) rotateY(-104deg)',opacity:.97,offset:.52},
     {transform:'perspective(1100px) rotateY(-155deg)',opacity:.58,offset:.82},
     {transform:'perspective(1100px) rotateY(-178deg)',opacity:0}
    ],{duration:420/player.speed,direction:direction>0?'normal':'reverse',easing:'ease-in-out'})
   }
   list.getAnimations().forEach(a=>a.cancel());
   list.animate([{opacity:.18,transform:'translateX('+direction*14+'px)'},{opacity:1,transform:'none'}],
     {duration:240/player.speed,easing:'ease-out'})
  }
 }
 function go(to){
  if(to<0||to>=total||to===pageIndex)return;
  onPage(to>pageIndex);
  const restore=list.contains(document.activeElement);
  render(to,Math.sign(to-pageIndex));
  if(restore)list.querySelector('button')?.focus({preventScroll:true});
  if(frame.single)root.scrollTop=0;
 }
 function clearAll(){category='';year.value=term.value='';render();term.focus({preventScroll:true})}
 reset.onclick=clearAll;prev.onclick=()=>go(pageIndex-1);next.onclick=()=>go(pageIndex+1);
 page.onchange=()=>go(+page.value);year.onchange=()=>render();term.oninput=()=>render();
 term.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Enter'){e.preventDefault();list.querySelector('.bookrow')?.click()}
  else if(e.key==='ArrowDown'){e.preventDefault();list.querySelector('.bookrow')?.focus()}
 };
 document.addEventListener('keydown',e=>{
  if(root.hidden||document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.defaultPrevented)return;
  if(e.key==='Escape'&&(term.value||year.value||category||e.target===term)){
   e.preventDefault();
   if(term.value||year.value||category)clearAll();else{term.blur();list.querySelector('button')?.focus()}return
  }
  if(e.target.matches('input,select')||e.target.closest('#times'))return;
  const dir=({PageUp:-1,PageDown:1,ArrowLeft:-1,ArrowRight:1})[e.key];
  if(dir){e.preventDefault();go(pageIndex+dir)}
 });
 folio.addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true});
 folio.addEventListener('touchend',e=>{
  if(!swipe||!e.changedTouches.length)return;
  const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
  swipe=null;if(Math.abs(dx)>Math.max(40,1.6*Math.abs(dy)))go(pageIndex-Math.sign(dx))
 },{passive:true});
 folio.addEventListener('wheel',e=>{
  if(total===1||e.ctrlKey||e.metaKey||root.scrollHeight>root.clientHeight+1||e.target.closest('select'))return;
  const d=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(Math.abs(d)<(e.deltaMode?1:12)||e.timeStamp-scrollTime<450)return;
  scrollTime=e.timeStamp;go(pageIndex+Math.sign(d))
 },{passive:true});
 return {
  resize(w,h,format){
   const start=pageIndex*(frame?.size||1);frame=deskFrame(w,h,format);
   root.classList.toggle('single',frame.single);
   const {cx,cy,bw,bh,top}=frame;
   for(const [k,v] of Object.entries({cx,cy,bw,bh,top}))root.style.setProperty('--'+k,v+'px');
   if(player.active&&selected)selected=null;
   render(Math.floor(start/frame.size));return frame
  },
  show(on){
   visible=on;root.hidden=!on;
   if(on&&selected){
    (selected.isConnected?selected:list.querySelector('.bookrow'))?.focus({preventScroll:true});selected=null
   }
  },
  focus(){if(visible){term.focus({preventScroll:true});term.select()}},
  enter(){if(visible)list.querySelector('.bookrow')?.focus({preventScroll:true})},
  reset(){visible=false;selected=null;root.hidden=true}
 }
}

// Keep the large exterior scene out of the foreground shadow pass. The
// distant camera renders on its own cadence, while the near scene uses RAF.
export function makeStudyRenderer(renderer,world,player,invalidate){
 const studio=studioSet(world.rooms.furniture),book=boundVolume(renderer,studio.rig);
 const things=bindTeaService(document.getElementById("deskThings"),studio,player,invalidate);
 const bay=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
 bay.texture.colorSpace=T.SRGBColorSpace;
 const bg=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const panel=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:bay.texture,depthTest:false,depthWrite:false,toneMapped:false}));
 lens.position.z=1;bg.add(panel);
 let previous='',stamp=-1000,phaseAt=-1000;
 function distant(kind,layout,now,phase,dirty,prepare){
  const {pw:w,ph:h}=layout,desk=kind===1,displayH=desk?Math.min(h,Math.max(layout.vh,Math.ceil(h*.55))):h;
  const ratio=Math.min(renderer.getPixelRatio(),1.4,Math.sqrt(1130000/(w*displayH)));
  const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(displayH*ratio)),key=[kind,w,h,W,H].join('/');
  const prevFlag=renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate=false;
  try{
   if(key!==previous||dirty||now-stamp>=1000/30-1.6||Math.abs(phase-phaseAt)>.0014){
    prepare();
    const camera=world.camera;
    if(desk){
     const shift=clamp(1.44*layout.vh/w-.31,0,.97);
     camera.setViewOffset(w,layout.vh,-w*.5*shift,layout.vh*.227,w,displayH)
    }
    const restore=renderer.getRenderTarget(),visible=world.coast.island.visible,cast=world.light.castShadow;
    world.coast.island.visible=false;world.light.castShadow=false;
    try{
     bay.setSize(W,H);renderer.setRenderTarget(bay);renderer.render(world.scene,camera);
     stamp=now;phaseAt=phase;previous=key
    }finally{
     if(desk)camera.clearViewOffset();
     world.light.castShadow=cast;world.coast.island.visible=visible;
     renderer.setRenderTarget(restore)
    }
   }
   renderer.setViewport(0,h-displayH,w,displayH);
   renderer.render(bg,lens);
  }finally{
   renderer.setViewport(0,0,w,h);renderer.shadowMap.needsUpdate=prevFlag
  }
 }
 function render(frame,w,h,sky,t){
  renderer.autoClear=false;
  try{studio.draw(renderer,frame,w,h,sky,t,book);things.sync()}finally{renderer.autoClear=true}
 }
 return {render,distant,things,release(){
  things.dispose();
  studio.dispose();book.dispose();panel.geometry.dispose();panel.material.dispose();bay.dispose()
 },print:book.print}
}
