// Shared by the 3D site and the text reader. The visitor cookie stays HttpOnly.
export function createMetrics(enabled,host=window){
 const noop=()=>{};
 if(!enabled||!['https:','http:'].includes(host.location.protocol)||!host.fetch)
  return {view:noop,click:noop,dispose:noop};
 const doc=host.document,edition=doc.querySelector('meta[name="yy-preview"]')?.content;
 const headers={'Content-Type':'application/json'};
 if(edition)headers['X-YY-Preview']=edition;
 let scene='',article='',timer,pending=false;
 async function send(type,target=article){
  if(!scene||doc.hidden)return;
  try{
   await host.fetch('/api/events',{method:'POST',credentials:'same-origin',mode:'cors',
    headers,keepalive:true,referrerPolicy:'same-origin',body:JSON.stringify({type,scene,target})})
  }catch{} // A network failure must never interrupt reading or retry a click.
 }
 function stop(){host.clearInterval(timer);timer=undefined}
 function resume(){
  if(!scene||doc.hidden||timer!==undefined)return;
  send(pending?'view':'pulse');pending=false;
  timer=host.setInterval(()=>send('pulse'),45000)
 }
 function visibility(){if(doc.hidden)stop();else resume()}
 function dispose(){
  stop();scene='';
  doc.removeEventListener('visibilitychange',visibility);
  host.removeEventListener('pageshow',resume);host.removeEventListener('pagehide',stop)
 }
 doc.addEventListener('visibilitychange',visibility);
 host.addEventListener('pageshow',resume);host.addEventListener('pagehide',stop);
 return {
  view(next,id='',count=true){
   if(next===scene&&id===article)return;
   stop();scene=next;article=id;pending=count;resume()
  },
  click(target,slug){if(target)send('click',slug?target+':'+slug:target)},
  dispose
 }
}

// Public reactions are separate from the captain's daily ballot. The server
// returns the count and this browser's state, never a list of other visitors.
export function contentLikeRequest(host){
 if(!['http:','https:'].includes(host.location.protocol)||!host.fetch)return null;
 const edition=host.document.querySelector('meta[name="yy-preview"]')?.content;
 return async(id,liked,scene)=>{
  const write=liked!==undefined,headers={};
  if(edition)headers['X-YY-Preview']=edition;
  if(write)headers['Content-Type']='application/json';
  const response=await host.fetch(write?'/api/likes':'/api/likes?id='+encodeURIComponent(id),{
   method:write?'POST':'GET',headers,mode:'same-origin',credentials:'same-origin',redirect:'error',
   cache:'no-store',referrerPolicy:'same-origin',keepalive:write,signal:host.AbortSignal?.timeout?.(9000),
   body:write?JSON.stringify({id,liked,scene}):undefined
  });
  if(!response.ok)throw Object.assign(Error('Like request failed'),{status:response.status});
  return response.json()
 }
}

// A text reader, an open story and a dispatch row use the same control.
// One pending request per slug; an old response can only paint its own slots.
export function createContentLikes(lang='zh',host=window,transport){
 const request=transport??contentLikeRequest(host);
 const labels={
  zh:['点赞','已赞','取消点赞','读取中','重试','未能确认，请重试','页面已更新，请刷新','离线，无法点赞'],
  en:['Like','Liked','Unlike','Loading','Retry','Not confirmed. Retry','Page updated. Reload','Likes unavailable offline'],
  ja:['いいね','いいね済み','いいねを取り消す','読み込み中','再試行','確認できませんでした。再試行','ページが更新されました。再読み込みしてください','オフラインでは使えません'],
  ko:['좋아요','좋아요 표시됨','좋아요 취소','불러오는 중','다시 시도','확인되지 않았습니다. 다시 시도하세요','페이지가 변경되었습니다. 새로고침하세요','오프라인에서는 사용할 수 없습니다']
 };
 if(!Object.hasOwn(labels,lang))lang='zh';
 const [like,liked,unlike,loading,retry,error,refresh,offline]=labels[lang];
 const compact=new Intl.NumberFormat(lang,{notation:'compact',maximumFractionDigits:1});
 const states=new Map(),slots=new Map();
 function paint(id){
  const state=states.get(id);
  for(const slot of slots.values()){
   if(slot.id!==id)continue;
   const {button,label,count,title}=slot;
   const value=state.value,positive=!!value?.liked;
   const action=!request?offline:state.error||(!value?loading:positive?unlike:like);
   const total=value?String(value.count):'';
   const description=[action,title,total].filter(Boolean).join(' · ');
   button.title=description;
   button.setAttribute('aria-label',description);
   button.setAttribute('aria-pressed',String(positive));
   button.setAttribute('aria-busy',String(state.busy));
   button.setAttribute('aria-disabled',String(!request||state.busy));
   button.dataset.status=state.error?'error':state.busy?'busy':'ready';
   label.textContent=!request?offline:state.error?retry:!value?loading:positive?liked:like;
   count.textContent=state.error?'!':!value?'…':slot.compact&&value.count>999?compact.format(value.count):total;
  }
 }
 async function run(id,next,scene){
  const state=states.get(id);
  if(!request||state.busy)return;
  state.busy=true;state.error='';paint(id);
  try{
   const result=await request(id,next,scene);
   if(result?.id!==id||typeof result.liked!=='boolean'||!Number.isSafeInteger(result.count)||result.count<0||
     (result.liked&&result.count===0)||(next!==undefined&&next!==result.liked))throw Error('Invalid reaction');
   state.value=result;state.retry=undefined
  }catch(e){
   // A retry sets the original desired state; an uncertain POST is never toggled twice.
   state.retry=next;state.error=e?.status===412?refresh:error
  }finally{state.busy=false;paint(id)}
 }
 return (container,id,title='',scene='post')=>{
  const previous=slots.get(container);
  if(previous)previous.button.onclick=null;
  slots.delete(container);
  container.replaceChildren();container.hidden=!id;
  if(!id)return;
  const make=tag=>host.document.createElement(tag),button=make('button'),label=make('span'),count=make('span');
  button.type='button';button.className='contentLike';button.disabled=!request;
  button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" aria-hidden="true"><path d="M12 21C9.3 18.6 2 14 2 8.6 2 3.2 8.3 1 12 6c3.7-5 10-2.8 10 2.6C22 14 14.7 18.6 12 21Z"/></svg>';
  label.className='likeText';count.className='likeCount';count.setAttribute('aria-live','polite');
  button.append(label,count);container.append(button);
  const origin=()=>typeof scene==='function'?scene():scene;
  slots.set(container,{button,label,count,id,title,compact:['harbor','bay'].includes(origin())});
  if(!states.has(id))states.set(id,{});
  const state=states.get(id);
  button.onclick=()=>{
   if(!request||state.busy)return;
   return run(id,state.error?state.retry:!state.value?.liked,origin())
  };
  if(!request||state.busy)paint(id);
  else return run(id,undefined,origin())
 }
}

export const contentLikeCSS=`
button.contentLike{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:40px;padding:8px 14px;cursor:pointer;touch-action:manipulation;border:1px solid #d5d9c9;border-radius:22px;background:#fffdf6;color:#415854;font:600 14px/1.35 system-ui,"PingFang SC",sans-serif;vertical-align:middle;white-space:nowrap;letter-spacing:normal}
.contentLike svg{display:block;width:18px;height:18px;flex-shrink:0;color:#be523e}
.contentLike .likeCount{font-variant-numeric:tabular-nums;font-weight:550}
button.contentLike:hover,button.contentLike[aria-pressed=true]{color:#a53627;border-color:#e9a596;background:#ffede6}
.contentLike[aria-pressed=true] svg{fill:currentColor}
button.contentLike:focus-visible{outline:3px solid #d57531;outline-offset:3px}
button.contentLike[aria-busy=true]{cursor:progress;opacity:.76}
button.contentLike:disabled{cursor:default;opacity:.65}
button.contentLike[data-status=error]{color:#923b1f;background:#fff0d6;border-color:#e6ae77}
@media(prefers-reduced-motion:no-preference){
 .contentLike[aria-pressed=true] svg{animation:likePop .24s ease-out}
 @keyframes likePop{0%{transform:scale(.88)}58%{transform:scale(1.22)}100%{transform:scale(1)}}
}
`;


export function textReaderMetrics(id,host=window){
 const metrics=createMetrics(true,host);
 metrics.view('read',id);
 const article=host.document.querySelector('article');
 if(article){
  const heading=article.querySelector('h1'),date=article.querySelector('time'),slot=host.document.createElement('span');
  slot.className='textLike';
  (date||heading).after(slot);
  const lang=new URLSearchParams(host.location.search).get('lang')||host.document.documentElement.lang.split('-')[0];
  createContentLikes(lang,host)(slot,id,heading.textContent,'read')
 }
 host.document.addEventListener('click',e=>{
  const link=e.target.closest('a');
  if(link)metrics.click(link.classList.contains('filing')?'site.filing':link.closest('article')?'read.link':link.closest('header')?'read.brand':
   link.previousElementSibling?'read.scene':'read.home')
 },true)
}

const clickById={
 spotlight:'harbor.hook',finder:'harbor.label',jump:'animation.skip',index:'directory.open',
 plus:'lens.in',minus:'lens.out',fit:'lens.reset',leaveLens:'lens.exit',showLocator:'lens.locator',
 catIssue:'cat.issue',catNoteClose:'cat.dismiss',postReply:'mail.send',railToggle:'reader.menu',
 railShade:'reader.collapse',deskClear:'desk.clear',sampleGallery:'desk.switch'
};

// Resolve the control before it closes a dialog, repaints a list or changes language.
// Never transmit labels, input values, typed text, pointer positions or link URLs.
export function controlMetric(el,change){
 if(change){
  if(el.closest('.locale'))return ({zh:'language.zh',ja:'language.ja',ko:'language.ko',en:'language.en'})[el.value];
  return {query:'directory.search',sideQuery:'reader.search',bookTerm:'desk.search',bookYear:'desk.year',
   speed:'animation.speed',bayRow:'lens.project'}[el.id]
 }
 // Likes are counted by the server only after the desired state actually changes.
 if(el.disabled||el.classList.contains('contentLike'))return;
 const {id,dataset:d}=el,pressed=el.getAttribute('aria-pressed')==='true';
 if(Object.hasOwn(clickById,id))return clickById[id];
 if(id==='hold')return el.closest('.stopped')?'harbor.play':'harbor.pause';
 if(id==='motion')return pressed?'animation.on':'animation.off';
 if(id==='oneBox')return pressed?'lens.back':'lens.single';
 if(d.sky)return {auto:'sky.auto',day:'sky.day',dusk:'sky.dusk',night:'sky.night'}[d.sky];
 if(d.thing==='lamp')return pressed?'desk.lamp-off':'desk.lamp-on';
 if(d.thing==='snack')return el.classList.contains('tipJar')?'desk.star':'desk.snack';
 if(d.thing)return {cup:'desk.cup',plant:'desk.plant'}[d.thing];
 if(d.pour)return {tea:'desk.tea',coffee:'desk.coffee',sip:'desk.sip'}[d.pour];
 if(d.vote)return {up:'mail.like',down:'mail.dislike'}[d.vote];
 if(d.step)return d.step==='1'?'reader.next':'reader.previous';
 if(el.closest('#crewDialog'))return; // Count the dialog result once, including backdrop and keyboard dismissal.
 if(el.closest('.catLinks'))return 'cat.profile';
 if(el.closest('#shipMail'))return 'mail.close';
 if(el.closest('#roll'))return 'harbor.queue';
 if(el.closest('#roomItems'))return 'villa.card';
 if(el.closest('#bookKinds'))return 'desk.category';
 if(el.closest('#bookList'))return el.classList.contains('bookrow')?'desk.book':'desk.clear';
 if(el.closest('#directory'))return el.matches('.send')?'directory.animate':el.matches('.paper')?'directory.read':'directory.close';
 if(el.closest('#story')){
  if(el.matches('.close'))return 'reader.close';
  if(el.matches('.shutRail'))return 'reader.collapse';
  if(el.matches('.chapter'))return 'reader.chapter';
  if(el.matches('.journalLink'))return 'reader.list';
  if(el.matches('.linkrow'))return 'reader.related';
  if(el.closest('.zoomable'))return pressed?'comic.restore':'comic.zoom';
  if(el.closest('.imagebar'))return el.previousElementSibling?'gallery.next':'gallery.previous';
  if(el.closest('#options'))return ['ticket.date','ticket.kind','ticket.time'][Array.from(el.closest('#options').children).indexOf(el.closest('.labrow'))];
  if(el.closest('.demo')){
   if(el.type==='checkbox')return el.closest('#story').dataset.entry==='ticket'?'ticket.stock':'network.option';
   return {system:'network.system',tun:'network.tun',rule:'network.rule',global:'network.global'}[el.value]
  }
 }
 if(el.classList.contains('filing'))return 'site.filing'
}

export function bindMetrics(metrics,doc=document){
 doc.addEventListener('click',e=>{
  const control=e.target.closest('button,a[href],input[type="checkbox"]');
  if(control)metrics.click(controlMetric(control,false),control.dataset.key)
 },true);
 doc.addEventListener('change',e=>{
  if(e.target.matches('select,input[type="search"]'))metrics.click(controlMetric(e.target,true),e.target.id==='bayRow'?e.target.value:undefined)
 },true);
 doc.addEventListener('cancel',e=>{
  metrics.click({story:e.target.classList.contains('railOpen')?'reader.collapse':'reader.close',
    shipMail:'mail.close',directory:'directory.close'}[e.target.id])
 },true);
 doc.addEventListener('close',e=>{
  if(e.target.id!=='crewDialog')return;
  const choice=e.target.returnValue;
  metrics.click(choice==='raise'?'worker.raise':choice==='fire'?'worker.fire':'worker.close')
 },true)
}
