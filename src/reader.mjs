import {tr,language} from './i18n.mjs'
import {drawBeacon} from './volume.mjs'
import {htmlText,renderPost} from './edition.mjs'
export {htmlText,renderPost};
const externalLabels={
 zh:['查看项目','官方网站','源码仓库','在新标签页打开'],
 ja:['作品を見る','公式サイト','ソースコード','新しいタブで開く'],
 ko:['프로젝트 보기','공식 사이트','소스 코드','새 탭에서 열기'],
 en:['View project','Official site','Source code','Open in a new tab']
}[language];
export function projectLinks(details){
 const links=[];
 for(const [field,event,label] of [['projectUrl','project.open',externalLabels[0]],['websiteUrl','project.website',externalLabels[1]],['repoUrl','project.source',externalLabels[2]]]){
  const raw=details?.[field];
  if(typeof raw!=='string'||!/^https:\/\//i.test(raw))continue;
  let url;
  try{url=new URL(raw)}catch{continue}
  if(url.protocol!=='https:'||url.username||url.password||links.some(item=>item.href===url.href))continue;
  links.push({href:url.href,event,label})
 }
 return links
}
// Called synchronously by box gestures only. Automatic arrivals and shared links stay in the reader.
export function openProjectBox(entry,details,fallback,host=window){
 const link=entry.type==='product'&&projectLinks(details).find(item=>item.event!=='project.source');
 if(!link||host.navigator?.userActivation?.isActive===false)return fallback(entry);
 host.open(link.href,'_blank','noopener,noreferrer')
}
function addProjectLinks(root,details,key,record){
 const links=projectLinks(details);
 if(!links.length)return;
 const bar=document.createElement('div');bar.className='projectLinks';
 for(const {href,label,event} of links){
  const a=document.createElement('a');
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  a.textContent=label+' ↗';a.setAttribute('aria-label',label+' · '+externalLabels[3]);
  a.onclick=()=>record(event,key);
  a.onauxclick=e=>{if(e.button===1)record(event,key)};
  bar.append(a)
 }
 root.prepend(bar)
}
function ticketLab(root){
 const list=tickets.map(v=>({...v})),chosen={time:tr('上午')};
 root.innerHTML=tr('<p>一张船票由日期、票种和时段共同决定。先选上午，观察哪些选项变灰。再给 04 号票补库存，看看能多出哪些选择。</p><div class="demo"><div id="options"></div><label><input type="checkbox"> 给 04 号票补 1 张库存</label><p aria-live="polite"></p></div><div class="stock"></div><p class="remark">再次点击已选项可取消。每次试选都会替换同一行的选择，再检查其他条件和余票。</p>');
 const options=root.querySelector('#options'),box=root.querySelector('input');
 function paint(){
  options.replaceChildren();
  fields.forEach((key,i)=>{
   const row=document.createElement('div');row.className='labrow';
   row.innerHTML='<b>'+[tr('日期'),tr('票种'),tr('时段')][i]+'</b>';
   for(const value of new Set(list.map(t=>t[key]))){
    const option=inspectOption(list,chosen,key,value);
    const b=document.createElement('button'),on=chosen[key]===value;
    b.textContent=value+(option.reason?' · '+option.reason:'');
    b.disabled=!!option.reason&&!on;b.setAttribute('aria-pressed',String(on));
    b.onclick=()=>{if(on)delete chosen[key];else chosen[key]=value;paint();options.children[i].querySelectorAll('button')[index].focus({preventScroll:true})};
    const index=row.querySelectorAll('button').length;
    row.append(b);
   }
   options.append(row);
  });
  const a=list.filter(v=>v.stock&&matches(v,chosen));
  root.querySelector('.demo p').textContent=a.length?tr('可选票号　')+a.map(t=>('0'+t.id)+'（¥'+t.price+'）').join('、'):tr('当前组合已售罄。取消一个条件再试试。');
  root.querySelector('.stock').innerHTML=list.map(t=>'<div class="result"><p>0'+t.id+'　'+t.date+' · '+t.type+' · '+t.time+'</p><b class="'+(!t.stock?'fail':'')+'">'+(t.stock?tr('余 ')+t.stock+tr(' 张'):tr('售罄'))+'</b></div>').join('');
 }
 box.onchange=()=>{list[3].stock=Number(box.checked);paint()};paint();
}
function networkLab(root){
 const settings={...initialSettings};
 const controls=[['capture',tr('接管方式'),['system',tr('系统代理')],['tun','TUN']],['routing',tr('路由模式'),['rule',tr('规则')],['global',tr('全局')]]];
 root.innerHTML=tr('<p>聊天可以正常收发，远程连接却超时。试着把接管方式切换到 TUN，观察两条请求的路径。</p><div class="demo"></div><div class="paths" aria-live="polite"></div><p class="remark">这是一个简化的离线模型，只计算示例请求。它不会访问网络或更改设备设置。</p>');
 const demo=root.querySelector('.demo');
 function paint(){
  demo.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(settings[b.name]===b.value)));
  root.querySelector('.paths').innerHTML=['chat','remote'].map((kind,i)=>{
   const result=simulate(settings,kind);
   return '<h3>'+[tr('聊天请求'),tr('远程连接')][i]+'</h3><p>'+htmlText(result.reason)+'<br><b class="'+(result.failure?'fail':'')+'">'+htmlText(statusAt(result,6))+'</b></p>';
  }).join('');
 }
 for(const [key,label,...choices] of controls){
  const row=document.createElement('div');row.className='labrow';row.innerHTML='<b>'+label+'</b>';
  for(const [value,title] of choices){
   const b=document.createElement('button');b.textContent=title;b.name=key;b.value=value;b.onclick=()=>{settings[key]=value;paint()};row.append(b);
  }demo.append(row);
 }
 for(const [key,title] of Object.entries({ignoreSystem:tr('远程客户端忽略系统代理'),missingRule:tr('遗漏远程域名规则'),directReachable:tr('允许示例服务直连'),dnsFailure:tr('模拟 DNS 故障'),websocketFailure:tr('模拟远程心跳丢失')})){
  const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=settings[key];
  input.onchange=()=>{settings[key]=input.checked;paint()};label.append(input,' '+title);demo.append(label);
 }
 paint();
}
function albumPage(root,v){
 const shots=[['port',tr('双岛 · 阳光下的海湾')],['side',tr('海岬 · 夜里的灯塔书屋')],['near',tr('海滩 · 日落时的度假别墅')]];
 root.innerHTML=tr('<p></p><img class="photo"><div class="imagebar"><button>上一张</button><span aria-live="polite"></span><button>下一张</button></div>');
 root.querySelector('p').textContent=v.note;
 const image=root.querySelector('img');let i=0;
 function show(){const [key,label]=shots[i];image.src=mediaSrc[key];image.alt=label;root.querySelector('span').textContent=(i+1)+' / 3　'+label}
 root.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{i=(i+(j?1:2))%3;show()});show();
}
function comicPage(root,v){
 root.innerHTML=tr('<p class="remark">屋檐下　/　点击画面放大或还原</p><div class="zoomable"><button aria-label="放大漫画" aria-pressed="false"><img class="photo"></button></div>');
 const img=root.querySelector('img'),button=root.querySelector('button');img.src=mediaSrc[v.key];img.alt=tr('屋檐下 · ')+v.title;
 const captions=COMIC_LINES[v.key]?.[language];
 if(captions){
  const list=document.createElement('ol');list.className='comicLines';
  for(const text of captions){const li=document.createElement('li');li.textContent=text;list.append(li)}
  root.append(list)
 }
 button.onclick=()=>{const on=button.classList.toggle('zoom');button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',on?tr('还原漫画'):tr('放大漫画'))};
}
import {booksMatching} from './stacks.mjs'
export function makeReader(story,directory,player,onRead=()=>{},onProject=()=>{},bindLike=()=>{}){
 const root=story.querySelector('#body'),links=story.querySelector('#related');
// Persistent, independent navigation. Selecting a different post must not discard
// a query or the page kept on the physical volume underneath this dialog.
 const q=s=>story.querySelector(s),side=q('#journalSide'),rail=q('#railToggle'),shade=q('#railShade');
 const body=q('article'),jumpList=q('#chapterList'),list=q('#journalList'),term=q('#sideQuery'),close=q('.close');
 const smallScreen=matchMedia('(max-width:820px)');
 let selected=null,group=[],headings=[],buttons=[],last=-1;
 function toggle(on,focus=true){
  on=on&&smallScreen.matches&&!!selected;
  story.classList.toggle('railOpen',on);
  rail.setAttribute('aria-expanded',String(on));
  for(const a of [body,q('.toolbar'),rail])a.inert=on;
  // Let readers navigate without opening the phone keyboard.
  if(focus)(on?q('.shutRail'):rail).focus({preventScroll:true})
 }
 rail.onclick=()=>toggle(true);shade.onclick=q('.shutRail').onclick=()=>toggle(false);
 smallScreen.addEventListener('change',()=>toggle(false,false));
 story.addEventListener('cancel',e=>{
  if(story.classList.contains('railOpen')){e.preventDefault();toggle(false)}
 });
 story.addEventListener('close',()=>{toggle(false,false);term.value='';selected=null});
 function choosePost(post){
  if(!post||post.key===selected?.key){toggle(false,false);body.focus({preventScroll:true});return}
  read(post)
 }
 function showList(reveal=false){
  if(!selected)return;
  list.replaceChildren();let marked=null;
  const items=booksMatching(group,documents,term.value,'','');
  for(const entry of items){
   const b=document.createElement('button'),n=document.createElement('small'),text=document.createElement('span');
   b.className='journalLink';b.dataset.key=entry.key;b.type='button';
   n.textContent=entry.no;text.textContent=entry.source?entry.short:entry.title;b.append(n,text);
   b.setAttribute('aria-label',entry.title);b.title=entry.title;
   if(entry.key===selected.key){b.setAttribute('aria-current','page');marked=b}
   b.onclick=()=>choosePost(entry);list.append(b)
  }
  if(!items.length){const p=document.createElement('p');p.textContent=tr('没有找到文章');list.append(p)}
  q('#sideCount').textContent=tr('文章目录 · ')+items.length;
  const area=q('.sideBody');
  if(reveal&&marked&&marked.offsetTop>area.clientHeight*.85)area.scrollTop=marked.offsetTop-area.clientHeight*.5;
  else if(reveal)area.scrollTop=0
 }
 term.oninput=()=>showList();
 term.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();list.querySelector('button')?.click()}};
 const step=dir=>choosePost(group[group.indexOf(selected)+dir]);
 for(const b of side.querySelectorAll('[data-step]'))b.onclick=()=>step(+b.dataset.step);
 function highlight(){
  if(!selected||!headings.length)return;
  const y=body.getBoundingClientRect().top+62;
  let idx=0;
  headings.forEach((h,i)=>{if(h.getBoundingClientRect().top<=y)idx=i});
  if(body.scrollTop>1&&body.scrollTop+body.clientHeight>=body.scrollHeight-3)idx=headings.length-1;
  if(idx===last)return;last=idx;
  buttons.forEach((b,i)=>{if(i===idx)b.setAttribute('aria-current','location');else b.removeAttribute('aria-current')})
 }
 body.addEventListener('scroll',highlight,{passive:true});
 function configureJournal(v,post){
  const was=selected;
  selected=v?.route===1?v:null;
  story.classList.toggle('journal',!!selected);
  side.hidden=rail.hidden=shade.hidden=!selected;
  toggle(false,false);
  body.scrollTop=0;
  close.textContent=selected&&player.active&&player.id===1?tr('返回目录　×'):tr('返回场景　×');
  close.setAttribute('aria-label',selected&&player.active&&player.id===1?tr('关闭文章，返回目录'):tr('关闭内容，返回场景'));
  body.getAnimations().forEach(a=>a.cancel());
  if(!selected){body.removeAttribute('tabindex');return}
  drawBeacon(side.querySelector('canvas').getContext('2d'),144,144,141);
  body.tabIndex=0;
  group=bySection(1).sort((a,b)=>(documents[b.key]?.date??'').localeCompare(documents[a.key]?.date??''));
  const index=group.indexOf(v);
  q('[data-step="-1"]').disabled=index<=0;q('[data-step="1"]').disabled=index>=group.length-1;
  q('#issue').textContent=tr('灯塔书屋　/　')+v.category;
  q('#folio').textContent=(post?.date||'').replaceAll('-','.')+'　 ·　'+v.code;
  jumpList.replaceChildren();buttons=[];last=-1;
  headings=[...root.querySelectorAll('h2')];
  if(headings.length){
   const label=document.createElement('h3');label.textContent=tr('本篇章节');jumpList.append(label);
   headings.forEach(h=>{
    const b=document.createElement('button');b.type='button';b.className='chapter';b.textContent=h.textContent;
    b.onclick=()=>{
     toggle(false,false);body.focus({preventScroll:true});
     body.scrollTo({top:Math.max(0,body.scrollTop+h.getBoundingClientRect().top-body.getBoundingClientRect().top-21),behavior:player.reduced?'instant':'smooth'})
    };
    jumpList.append(b);buttons.push(b)
   })
  }
  showList(true);highlight();
  if(was&&was.key!==v.key&&!player.reduced&&body.animate){
   const dir=index>=group.indexOf(was)?1:-1;
   body.animate([{transform:'perspective(1300px) rotateY('+dir*10+'deg) translateX('+dir*18+'px)',opacity:.16},{opacity:1,transform:'none'}],
     {duration:300/player.speed,easing:'ease-out'})
  }
 }
 function related(key,verb){
  if(!catalog.has(key)||story.dataset.entry===key)return;
  const b=document.createElement('button');b.className='linkrow';b.dataset.key=key;
  b.innerHTML='<span>'+verb+'　'+htmlText(catalog.get(key).title)+'</span><span>↗</span>';
  b.onclick=()=>read(catalog.get(key));links.append(b);
 }
 function read(v){
  if(directory.open)directory.close();
  root.replaceChildren();links.replaceChildren();
  const post=v&&documents[v.key];
  story.dataset.entry=v?.key||'about';
  story.dataset.kind=v?.type||'about';
  story.querySelector('#folio').textContent=v?sections[v.route].stamp+'　 /　'+v.eng+'　 ·　'+v.code:SITE.siteName.toUpperCase();
  story.style.setProperty('--accent',v?sections[v.route].color:'#ad452c');
  story.querySelector('#issue').textContent=v?sections[v.route].title+'　/　'+v.category+'　'+v.code+(post?'　'+post.date:''):tr('关于我');
  story.querySelector('#heading').textContent=v?v.title:SITE.siteName;
  bindLike(q('#storyLike'),v?.key,v?.title,'post');
  const first=(route,type)=>bySection(route).find(e=>!type||e.type===type)?.key;
  const life=first(0,'comic')||first(0);
  if(!v){
   root.innerHTML='<p>'+htmlText(SITE.author)+'</p><p>'+htmlText(tr('你好，欢迎来我的双岛。'))+'</p>'+ABOUT.map(line=>'<p>'+htmlText(tr(line))+'</p>').join('');
   related(first(2),tr('看项目'));related(first(1),tr('读手记'));related(life,tr('屋檐下'));
  }else if(v.type==='comic'&&mediaSrc[v.key]){
   comicPage(root,v);
   if(post?.body)root.insertAdjacentHTML('beforeend',renderPost(post.body));
   const group=entries.filter(a=>a.type==='comic');related(group[(group.indexOf(v)+1)%group.length].key,tr('下一则漫画'));
  }else if(post||v.type==='product'){
   const details=v.type==='product'?PROJECTS[v.key]:null;
   const facts=details?.facts?.map(([name,value])=>'<div><b>'+htmlText(tr(name))+'</b><span>'+htmlText(tr(value))+'</span></div>').join('');
   root.innerHTML=(facts?'<section class="projectFacts">'+facts+'</section>':'')
    + renderPost(post?.body??documents[details?.log]?.body??v.note)
    + (details?.remark?'<p class="remark">'+htmlText(tr(details.remark))+'</p>':'');
   if(post?.image){
    const cover=document.createElement('img');cover.className='articleCover';cover.alt=v.title;cover.src=post.image;
    root.prepend(cover)
   }
   if(details)addProjectLinks(root,details,v.key,onProject);
   if(v.type==='log')related(first(2,'product'),tr('相关项目'));
   if(v.route===1){const group=bySection(1);related(group[(group.indexOf(v)+1)%group.length].key,tr('下一篇'))}
   else if(v.type==='product'){
    if(post&&details?.log)related(details.log,tr('读手记'));
    const group=bySection(2);related(group[(group.indexOf(v)+1)%group.length].key,tr('下一个项目'))
   }else related(life,tr('屋檐下'));
  }else if(v.key==='ticket'){ticketLab(root);related('network',tr('另一个实验'))}
  else if(v.key==='network'){networkLab(root);related('ticket',tr('另一个实验'))}
  else if(v.type==='album'){albumPage(root,v);related(life,tr('屋檐下'))}
  else root.innerHTML=renderPost(v.note);
  if(!story.open)story.showModal();story.scrollTop=0;
  configureJournal(v,post);
  onRead(v);
  (selected?body:close).focus({preventScroll:true});
 }
 return read;
}
