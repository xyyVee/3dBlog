import {tr,previewEdition} from './i18n.mjs'

// A letter is always opened with a clean face. Only eligibility is read.
export function shipFeedback(letter,whistle,language,close=()=>letter.close(),transport){
 const options=letter.querySelectorAll('[data-vote]'),msg=letter.querySelector('[role=status]');
 const note=letter.querySelector('#suggestion'),box=letter.querySelector('#reply'),send=letter.querySelector('#postReply');
 const choices=letter.querySelector('fieldset');
 const available=typeof transport==='function'||['http:','https:'].includes(location.protocol);
 const thanks=tr('今天已投票，明天再来吧。');
 let vote=null,joking=false,timer,fold,dayTimer,seq=0,queue=Promise.resolve(),status='',posting=false,locked=true,ballot='',sent=false;
 function reflect(){
  // Check eligibility before showing any controls, including in local previews.
  choices.hidden=locked&&!vote;
  for(const button of options){
   button.disabled=locked||posting;
   button.setAttribute('aria-pressed',String(button.dataset.vote===vote));
   button.classList.toggle('feint',joking&&button.dataset.vote==='up')
  }
  box.hidden=joking||vote!=='down';
  msg.textContent=joking?'':status;send.disabled=box.hidden||sent||posting||!available||!note.value.trim();
  note.readOnly=posting||sent
 }
 function foldAfter(rev){
  clearTimeout(fold);
  fold=setTimeout(()=>{if(rev===seq&&letter.open&&!posting&&!joking)close()},950)
 }
 function settle(){
  seq++;clearTimeout(timer);clearTimeout(fold);clearTimeout(dayTimer);
  vote=null;joking=false;ballot='';locked=true;sent=false;posting=false;note.value='';status='';reflect()
 }
 async function call(data){
  const headers=previewEdition?{'X-YY-Preview':previewEdition}:{};
  const init={cache:'no-store',signal:AbortSignal.timeout(8000),headers};
  if(data){
   headers['Content-Type']='application/json';
   Object.assign(init,{method:'POST',body:JSON.stringify(data),keepalive:true})
  }
  const res=await fetch('/api/feedback',init);
  if(!res.ok)throw Object.assign(Error('Feedback '+res.status),{code:res.status});
  return res.json()
 }
 function request(data){
  const result=queue.then(()=>(transport??call)(data));
  queue=result.catch(()=>{});return result
 }
 async function show(){
  settle();const rev=seq;
  if(typeof SITE!=='undefined'&&!SITE.features.feedback)return;
  if(!available){status=tr('离线预览，投票和建议无法发送。');reflect();return}
  status=tr('正在查询投票状态…');reflect();
  try{
   const info=await request();
   if(seq!==rev)return;
   if(typeof info.submitted!=='boolean'){
    locked=true;status=tr('请打开新版预览。');reflect();return
   }
   locked=info.submitted;
   status=locked?thanks:tr('每天只能投一次票。');
   if(Number.isFinite(info.resetMs))dayTimer=setTimeout(()=>{
    if(letter.open&&!vote&&!posting&&!note.value.trim())show()
   },Math.max(300,info.resetMs+100))
  }catch(e){
   if(seq!==rev)return;
   locked=true;
   status=e.code===412?tr('页面已更新，请刷新。'):tr('暂时无法连接邮局，请稍后再试。')
  }
  reflect()
 }
 // The choice is a draft until the letter is put away or a note is sent.
 for(const button of options)button.onclick=()=>{
  if(locked||posting)return;
  clearTimeout(timer);clearTimeout(fold);
  const rev=++seq;
  vote=button.dataset.vote;joking=vote==='down';
  status=tr('收起信件或发送建议时，才会记录你的选择。');
  reflect();
  if(joking){
   timer=setTimeout(()=>{if(rev===seq){joking=false;reflect()}},2000);
   try{whistle.error()}catch{}
  }
 };
 async function commit(suggestion=''){
  if(posting)return;
  clearTimeout(timer);clearTimeout(fold);
  if(!vote||locked&&!suggestion){close();return}
  const rev=++seq;
  joking=false;posting=true;status=tr('正在寄出…');reflect();
  try{
   // A reply retry reuses the accepted ballot, never another vote.
   if(!ballot){
    const info=await request({vote});
    if(rev!==seq)return;
    if(!info.accepted||!info.day)throw Error('Missing receipt');
    ballot=info.day;locked=true;
    status=tr('谢谢，已收到今天的投票。')
   }
   if(suggestion){
    const result=await request({suggestion,language,day:ballot});
    if(rev!==seq)return;
    if(!result.sent)throw Error('Reply');
    status=tr('船长收到你的建议了，谢谢！')
   }
   locked=true;sent=!!suggestion;posting=false;reflect();
   if(suggestion)foldAfter(rev);else close()
  }catch(e){
   if(rev!==seq)return;
   posting=false;
   if(ballot){
    sent=e.code===409||e.code===412;
    if(sent)vote=null;
    status=e.code===409?tr('这张票已不能留言。'):e.code===412?tr('页面已更新，请刷新。'):tr('建议未发送，请稍后重试。')
   }else{
    locked=e.code===409||e.code===412;
    if(locked||!suggestion)vote=null;
    status=e.code===409?thanks:e.code===412?tr('页面已更新，请刷新。'):tr('投票未确认，请重新点击。')
   }
   reflect()
  }
 }
 note.oninput=reflect;
 send.onclick=()=>{
  const text=note.value.trim();
  if(text&&!sent&&vote==='down'&&!joking&&(!locked||ballot))return commit(text)
 };
 // Escape, backdrop and the fold button must never send an unfinished draft.
 return {show,settle,dismiss:()=>commit()}
}

// Three slices of the actual visible sheet meet at their creases. The tray
// stays in the dialog top layer so the camera waits for the paper to leave.
export function foldLetter(letter,player){
 if(!letter.open||letter.classList.contains('folding'))return;
 if(player.reduced||!letter.animate){letter.close();return}
 const form=letter.querySelector('form'),r=letter.getBoundingClientRect(),f=form.getBoundingClientRect();
 const tray=document.createElement('div');
 tray.className='mailTray';tray.inert=true;tray.setAttribute('aria-hidden','true');
 Object.assign(tray.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 const paper=document.createElement('div');paper.className='mailSheet';tray.append(paper);
 const bands=[];
 for(let i=0;i<3;i++){
  const band=document.createElement('div'),front=document.createElement('div'),layer=document.createElement('div');
  band.className='foldBand';front.className='paperFace';layer.className='paperPrint';
  layer.style.height=r.height+'px';layer.style.top=-i*r.height/3+'px';
  const copy=form.cloneNode(true);
  for(const node of copy.querySelectorAll('[id]')){node.dataset.copy=node.id;node.removeAttribute('id')}
  for(const node of copy.querySelectorAll('[autofocus]'))node.removeAttribute('autofocus');
  Object.assign(copy.style,{position:'absolute',top:f.top-r.top+'px',left:f.left-r.left+'px',width:f.width+'px'});
  layer.append(copy);front.append(layer);band.append(front);
  if(i!==1){
   const back=document.createElement('div');back.className='paperBack';
   if(i===2)back.append(form.querySelector('svg').cloneNode(true));
   band.append(back)
  }
  bands.push(band);paper.append(band)
 }
 const prev=letter.style.height;
 const done=()=>{
  tray.remove();letter.classList.remove('folding');letter.style.height=prev;
  form.inert=false;if(letter.open)letter.close()
 };
 letter.style.height=r.height+'px';letter.append(tray);letter.classList.add('folding');form.inert=true;
 const pace=1/Math.max(.75,Math.min(1.6,player.speed||1));
 const swing=(band,sign,delay)=>band.animate([
  {transform:'rotateX(0deg)'},{transform:'rotateX('+sign*90+'deg)',offset:.47},
  {transform:'rotateX('+sign*180+'deg)'}],
  {duration:335*pace,delay:delay*pace,fill:'forwards',easing:'cubic-bezier(.36,.02,.22,1)'});
 try{
  swing(bands[0],-1,0);swing(bands[2],1,305);
  const fly=paper.animate([
   {transform:'translateY(0) scale(1)',opacity:1},
   {transform:'translateY(-3%) rotate(-2deg) scale(.96)',offset:.24,opacity:1},
   {transform:'translateY(15%) rotate(5deg) scale(.64)',offset:.68,opacity:.94},
   {transform:'translateY(31%) rotate(8deg) scale(.22)',opacity:0}
  ],{delay:650*pace,duration:350*pace,fill:'forwards',easing:'ease-in'});
  fly.finished.then(done,done)
 }catch{done()}
}
