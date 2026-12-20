const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
const format=new Intl.NumberFormat('zh-CN');
const number=n=>format.format(count(n));
const ranges=[['1','今天'],['7','近 7 天'],['30','近 30 天'],['all','全部']];
const language=new Map([['zh','中文'],['ja','日本語'],['ko','한국어'],['en','English']]);
const cargoLogo=`<svg class="logo" aria-hidden="true" viewBox="0 0 56 48" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <g fill="currentColor">
  <path d="M2 44a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v1H2zM6 38v-4a7 7 0 1 1 14 0v4zM10 28l5-16 7 2-6 15zM24 6l17 5-2 6-17-5z"/>
  <circle cx="20" cy="10" r="7"/><circle cx="40" cy="14" r="5"/>
 </g>
 <g fill="#39867c"><circle cx="20" cy="10" r="3.3"/><circle cx="13" cy="34" r="2.7"/><circle cx="40" cy="14" r="2"/></g>
 <path d="M40 18v4m-9 4 9-4 9 4" stroke="currentColor" stroke-width="2.6"/>
 <path fill="#ffb452" d="M27 27h26v15H27z"/><path fill="#ffdc90" d="M27 27h26v3H27z"/>
 <path d="M32.5 31.7v6.8m5-6.8v6.8m5-6.8v6.8m5-6.8v6.8" stroke="#985021" stroke-width="2.25"/>
</svg>`;

const baseCSS=`
:root{color-scheme:light;--ocean:#103f40;--teal:#087970;--amber:#b76324;--muted:#597371;--rule:#dce5df;--paper:#fff;--serif:Georgia,"Songti SC","STSong",serif;--admin-width:min(1280px,100% - clamp(32px,7vw,96px))}
*{box-sizing:border-box}
body{margin:0;color:#143d3c;background:#f3f6f3;font:15px/1.6 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
a,button,input{color:inherit;font:inherit}
a{text-underline-offset:4px;text-decoration:none}
button{border:0;cursor:pointer;padding:0;background:none}
a:hover,button:hover,summary:hover{color:var(--amber);text-decoration:underline}
:focus-visible{outline:3px solid #ce7632;outline-offset:3px}
h1,h2,p{margin:0}
h1,h2{line-height:1.35}
h1{font-size:clamp(25px,3vw,32px)}
h2{font-size:19px}
small,.sub,footer{font-size:13px;color:var(--muted)}
.brand{display:inline-flex;align-items:center;gap:12px;font:700 22px/1.2 var(--serif);overflow-wrap:anywhere}
.logo{width:42px;flex-shrink:0}
.panel{min-width:0;background:var(--paper);border:1px solid var(--rule);border-radius:16px;padding:clamp(17px,2.1vw,26px);box-shadow:0 3px 12px #163e3c04}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.adminHeader{background:var(--ocean);color:#fffbea}
.adminHeader .adminInner{width:var(--admin-width);margin:auto;display:flex;gap:clamp(24px,5vw,76px);align-items:center;font-size:14px}
.adminHeader .brand{min-width:0;gap:10px;font-size:21px;letter-spacing:-.02em}
.adminHeader .logo{width:43px}
.adminHeader nav,.adminHeader nav a,.adminHeader button,.adminHeader .account{display:flex;align-items:center;white-space:nowrap;gap:8px}
.adminHeader nav{gap:clamp(18px,2.4vw,36px)}
.adminHeader nav a{position:relative;font-size:15px;font-weight:550;min-height:70px;color:#c4dcd6;padding:0 3px}
.adminHeader nav [aria-current]{color:#fff}
.adminHeader nav [aria-current]:after{content:"";position:absolute;inset:auto 0 0;height:3px;border-radius:4px 4px 0 0;background:#ffca81}
.adminHeader .account{margin-left:auto;gap:16px}
.adminHeader .environment{display:flex;gap:7px;align-items:center;font-weight:600;font-size:13px;border-radius:7px;padding:4px 10px;color:#c1e8db;background:#ffffff10}
.adminHeader .environment:before{content:"";width:6px;height:6px;border-radius:50%;background:#83dbbb}
.adminHeader .local{color:#ffdcab;background:#ffca8117}.adminHeader .local:before{background:#ffca81}
.adminHeader form{margin:0;padding:0 0 0 16px;border:0;border-left:1px solid #ffffff36;color:#daebe4}
.adminHeader button{font-size:13px;font-weight:500;line-height:24px;padding:0;border:none;background:none;color:inherit}
.adminHeader a:hover,.adminHeader button:hover{color:#ffda9d;text-decoration:none}
.adminHeader :focus-visible{outline-color:#ffca81}
.mark{width:18px;height:18px;flex:none}
@media(max-width:780px){
 .adminHeader .adminInner{padding-top:14px;flex-wrap:wrap;gap:6px}
 .adminHeader .brand{font-size:19px;gap:7px;flex:1}
 .adminHeader .logo{width:34px}
 .adminHeader nav{order:3;flex:1 0 100%;gap:0}
 .adminHeader nav a{justify-content:center;flex:1;min-height:46px;font-size:14px}
 .adminHeader .account{gap:10px}.adminHeader .environment{font-size:12px;padding:3px 7px}.adminHeader form{padding-left:10px}
 .adminHeader button .mark{display:none}
}
@media(max-width:380px){.adminHeader .brand{font-size:16px}.adminHeader .environment:before{display:none}.adminHeader .account{gap:6px}.adminHeader form{padding-left:6px}.adminHeader .environment{padding:3px 5px}}
`;

export function documentHTML(siteName,title,style,body,live=false){
 return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
${live?'<meta http-equiv="refresh" content="60">':''}
<title>${escape(title)} · ${escape(siteName)}</title>
<style>${baseCSS}${style}</style>
</head>
<body>${body}</body></html>`
}
export function brand(siteName){
 return `<a class="brand" href="/">${cargoLogo}${escape(siteName)}</a>`
}
const symbols={
 stats:'M3 3v17h18M8 15v-3m5 3V5m5 10V9',
 editor:'M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M9 15l1-4L19 2l3 3-9 9-4 1Z',
 exit:'M11 4H4v16h7m-2-8h12m-5-5 5 5-5 5',
 refresh:'M20 5v6h-6m-10 8v-6h6M5 8a8 8 0 0 1 15 3M4 13a8 8 0 0 0 15 3',
 visitors:'M14 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Zm8-8a4 4 0 0 1 0 8m1 3a5 5 0 0 1 5 5v2',
 views:'M1.5 12q10.5-16 21 0-10.5 16-21 0Zm7 0a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0Z',
 clicks:'m9 9 12 4-5 2 4 4-2 2-4-4-2 5Z M6 6 3.5 3.5M10 5V2M5 10H2M14 6l2-2M6 14l-2 2',
 trend:'M3 18 9 12l4 4 8-10m-7 0h7v7',
 pin:'M12 22S4 14 4 9a8 8 0 0 1 16 0c0 5-8 13-8 13ZM9 9a3 3 0 1 1 6 0 3 3 0 0 1-6 0Z',
 heart:'M12 21C9 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 10-10 13Z',
 mail:'M3 5h18v14H3ZM3 6l9 7 9-7',
 scenes:'m2 8 10-5 10 5-10 5Zm0 4 10 5 10-5M2 16l10 5 10-5',
 book:'M2 4q6-2 10 1 4-3 10-1v15q-6-2-10 1-4-3-10-1Zm10 1v15'
};
const icon=name=>`<svg class="mark" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[name]}"/></svg>`;
export function adminHeader(siteName,active,preview){
 const tab=(key,url,name)=>`<a href="${url}"${active===key?' aria-current="page"':''}>${icon(key)}${name}</a>`;
 return `<header class="adminHeader"><div class="adminInner">${brand(siteName)}
 <nav aria-label="站长后台">${tab('stats','/stats','数据看板')}${tab('editor','/stats/editor','内容管理')}</nav>
 <div class="account"><span class="environment${preview?' local':''}">${preview?'本地数据':'正式数据'}</span>
 <form action="/stats/logout" method="post"><button type="submit">${icon('exit')}退出登录</button></form></div>
 </div></header>`
}
const gateCSS=`
body{display:grid;place-items:center;min-height:100vh;min-height:100svh;padding:20px;background:linear-gradient(#e7efea,#faf6e9)}
main{width:min(100%,420px);min-width:0;text-align:center}
.panel{margin:28px 0 20px;text-align:left;padding:clamp(24px,6vw,36px);box-shadow:0 12px 40px #163e3c0b;border-top:4px solid var(--teal)}
p{margin-top:8px;color:var(--muted)}
.enter{display:block;width:100%;border-radius:9px;padding:12px 14px;font-size:16px}
.enter{margin-top:22px;background:var(--ocean);color:var(--paper);font-weight:600;text-align:center}
.enter:hover{background:var(--teal);color:white;text-decoration:none}
[role=alert]{color:#a73524;font-size:14px}
.denied{margin:0 0 20px;text-align:center}
.denied .logo{width:44px;color:var(--teal);margin-bottom:14px}
`;

export function deniedPage({editor}){
 return documentHTML('403','拒绝访问',gateCSS,`<main>
<section class="panel denied">${cargoLogo}
<h1>拒绝访问</h1>
<p>仅限站长访问，请先登录。</p>
<a class="enter" href="/stats/login${editor?'?next=editor':''}">站长登录</a></section>
<a href="/">← 返回博客</a></main>`)
}

export function loginPage({error='',siteName,preview,editor,hasEditor=true}){
 return documentHTML(siteName,'站长登录',gateCSS+`
label,legend{display:block;font-weight:600}
label[for=password]{margin:22px 0 6px}
fieldset{display:flex;gap:4px;padding:4px;border:1px solid var(--rule);background:#f4f6f1;border-radius:11px;min-width:0;margin:20px 0 0}
fieldset label{flex:1;position:relative;text-align:center;cursor:pointer}
fieldset input{position:absolute;inset:0;opacity:0;cursor:pointer;margin:0;width:100%;height:100%}
fieldset span{display:block;color:var(--muted);padding:9px 3px;border-radius:7px}
fieldset :checked+span{color:var(--ocean);background:#fff;box-shadow:0 1px 5px #163e3c20}
fieldset :focus-visible+span{outline:3px solid #ce7632;outline-offset:3px}
input[type=password]{display:block;width:100%;border-radius:9px;padding:12px 14px;font-size:16px}
#password{border:1px solid #96ada6;background:#fff}
`,`<main>${brand(siteName)}
<form class="panel" action="/stats/login" method="post">
<h1>站长登录</h1>
<p>${preview?'本地数据 · 请使用本机预览口令':'正式数据 · 仅限站长访问'}</p>
${hasEditor?`<fieldset aria-label="登录后进入">
<label><input name="next" type="radio" value="stats"${editor?'':' checked'}><span>数据看板</span></label>
<label><input name="next" type="radio" value="editor"${editor?' checked':''}><span>内容管理</span></label>
</fieldset>`:''}
<label for="password">${preview?'预览口令':'站长口令'}</label>
<input id="password" type="password" name="password" autocomplete="current-password" required${error?' aria-invalid="true" aria-describedby="error"':''}>
${error?'<p role="alert" id="error">'+escape(error)+'</p>':''}
<button type="submit" class="enter">登录</button></form>
<a href="/">← 返回博客</a></main>`)
}

const statsCSS=`
html{scroll-padding-top:16px}
.wrap{width:var(--admin-width);margin:auto}
.tools{margin:28px 0 20px;align-items:center}
.tools h1{font-size:clamp(24px,2.4vw,29px);display:flex;align-items:center;gap:12px}
.tools .sub{display:flex;gap:5px 15px;align-items:center;flex-wrap:wrap;margin-top:7px}
.sub a,.pager a,summary,footer a{color:var(--teal);font-weight:550}
.sub a{display:inline-flex;align-items:center;gap:4px}
.sub .mark{width:14px;height:14px}
.scope{font-weight:550;border-radius:6px;padding:4px 8px;font-size:12px;background:#ffecd1;color:#8e4919}
.ranges{display:flex;gap:3px;border-radius:11px;padding:4px;border:1px solid var(--rule);background:var(--paper)}
.ranges a{padding:7px 17px;text-align:center;flex:1;font-size:14px;white-space:nowrap;border-radius:8px;font-weight:550}
.ranges a:hover{background:#e8f4ef;text-decoration:none;color:var(--teal)}
.ranges [aria-current],.ranges [aria-current]:hover{background:var(--ocean);color:white}
.metrics,.grid,.stack{display:grid;gap:18px}
.metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:0;overflow:hidden;padding:0}
.metrics>div{--inset:clamp(18px,2.4vw,32px);min-width:0;padding:20px var(--inset);position:relative;isolation:isolate}
.metrics>div+div{border-left:1px solid var(--rule)}
.metrics>div:not(.active){display:grid;grid-template-columns:minmax(0,max-content) minmax(0,1fr);align-content:start}
.metrics :is(span,strong,small){grid-column:1}
.spark{grid-area:2/2/4/3;align-self:end;container-type:inline-size}
.spark svg{display:none;width:min(118px,100% - 12px);height:auto;margin:0 0 2px auto}
@container (min-width:72px){.spark svg{display:block}}
.metrics strong{font:650 clamp(29px,3.8vw,40px)/1.22 system-ui,sans-serif;letter-spacing:-.04em;display:block;margin:6px 0 3px;overflow-wrap:anywhere}
.metrics span{font-size:14px;font-weight:600}
.metrics .active{background:linear-gradient(115deg,#104947,#176159);color:white;overflow:hidden}
.active small{color:#d8e8e4}
.active span:before,.legend i:before{display:inline-block;content:"";width:8px;height:8px;border-radius:50%;margin-right:8px;background:var(--key,#ffbe67)}
.active span:before{box-shadow:0 0 0 4px #ffbe6720;margin-left:4px}
.coast{position:absolute;bottom:0;right:0;width:min(64%,185px);height:auto;z-index:-1}
.metrics .mark{position:absolute;top:17px;right:var(--inset);width:34px;height:34px;padding:7px;border-radius:11px;background:#e6f4ee;color:#177969}
.metrics>div:nth-child(3) .mark{background:#fff2dc;color:#b66527}
.metrics>div:nth-child(4) .mark{background:#eaf1f7;color:#466f9a}
.shortcuts{display:flex;gap:8px 22px;flex-wrap:wrap;margin:15px 0 0;font-size:13px;font-weight:550;color:var(--muted)}
.shortcuts a:hover{color:var(--teal)}
.grid{grid-template-columns:minmax(0,1.43fr) minmax(0,1fr);align-items:start;margin-top:18px}
.stack{min-width:0}
.top{align-items:stretch}
.top:has(details[open]){align-items:start}
.panel h2{display:flex;align-items:center;gap:9px;font-size:18px}
.panel h2 .mark{width:20px;height:20px;color:var(--teal)}
.legend{display:flex;gap:20px;margin-top:17px;flex-wrap:wrap;font-size:13px}
.legend i{font-style:normal}
.chart{margin:25px 16px 10px 38px;position:relative;height:165px}
.chart svg{overflow:visible;display:block;width:100%;height:100%;position:absolute;inset:0}
.tick,.dates span{font-size:11px;color:var(--muted);position:absolute}
.tick{width:100%;border-top:1px dashed var(--rule);text-align:right}
.tick span{position:absolute;right:calc(100% + 8px);transform:translateY(-55%)}
.dates{position:relative;margin:0 16px 14px 38px;height:18px}
.dates span{transform:translateX(-50%);white-space:nowrap}
details{margin-top:16px;font-size:13px}
summary{cursor:pointer;width:fit-content}
.empty{font-size:14px;color:var(--muted);padding:28px 0;text-align:center}
.horizon{min-height:242px;display:grid;align-content:center;justify-items:center;gap:12px;background:linear-gradient(transparent,#f3f8f5);border-radius:10px;margin-top:18px}
.horizon .logo{width:42px}
.geography{display:flex;flex-direction:column;gap:14px}
.geography .sub{margin-top:auto;line-height:1.75;font-size:12px}
.geoEmpty{display:grid;gap:9px;justify-items:center;align-content:center;flex:1;min-height:106px;text-align:center;color:var(--muted);font-size:13px}
.geoEmpty svg{height:74px;width:144px}
.geography .scroll{margin-top:0;max-height:440px}
.geography table{table-layout:fixed}
.geography th:first-child{width:66%}
.geography td{font-weight:600}
.geography td:last-child{font-weight:650;font-size:15px;color:var(--ocean);white-space:nowrap}
.geography :is(td,th){padding-block:8px}
.geography .city{display:grid;grid-template-columns:42% 1fr;gap:12px;align-items:center}
.geography .track{border-radius:4px;background:#edf3f0}
.geography .bar{background:var(--teal);min-width:2px;height:6px;margin-top:0}
.geography .unknown .bar{background:#aabeba}
.geography:has(details:not([open])) tbody tr:nth-child(n+6):not(.unknown){display:none}
@supports not selector(:has(*)){.geography details{display:none}}
.geography details{margin-top:0}.geography summary{padding:4px 0}
.geography details[open] .more,.geography details:not([open]) .less{display:none}
.feedback{display:flex;flex-direction:column;justify-content:space-between;gap:16px}
.feedback a{font-size:14px;color:var(--teal);font-weight:600}
.rating{font-size:14px;display:flex;align-items:baseline;gap:12px}
.rating b{font:650 36px/1.15 system-ui,sans-serif;letter-spacing:-.04em}
.meter{height:10px;background:var(--rule);border-radius:9px;overflow:hidden;margin:16px 0}
.meter span{height:100%;display:block;background:var(--teal)}
.ballots{display:flex;gap:24px}
.ballots b{margin-right:8px;font-size:20px}
.ballots div:before{content:"";display:inline-block;background:var(--teal);width:10px;height:10px;border-radius:3px;margin-right:8px}
.ballots div+div:before,.meter.polled{background:#e5a159}
.footnote{border-top:1px solid var(--rule);padding-top:15px}
.scroll{overflow:auto;max-height:620px;margin-top:16px}
table{width:100%;border-collapse:collapse;font-size:14px}
td,th{text-align:right;padding:10px 5px}
th:first-child,td:first-child{text-align:left;padding-left:0;overflow-wrap:anywhere}
td:last-child,th:last-child{padding-right:0}
thead th{position:sticky;top:0;background:var(--paper);color:var(--muted);font-size:13px;font-weight:500;white-space:nowrap}
tbody tr{border-top:1px solid #e7ece7}
tbody th{font-weight:500}
tbody tr:hover{background:#f1f6f1}
.event th:nth-child(2),.event td:nth-child(2){text-align:left}
.event td:nth-child(2){overflow-wrap:anywhere;color:var(--muted);font-size:13px}
.bar{margin-top:5px;height:4px;border-radius:4px;background:#73b5a5;width:var(--value)}
.inbox{max-height:610px;overflow:auto;overscroll-behavior:contain}
.filters{display:flex;gap:4px;flex-wrap:wrap;margin:17px 0 0;padding:4px;border:0;border-radius:11px;background:#f0f5f2;min-width:0}
.filters label{position:relative;flex:1 1 auto;white-space:nowrap;cursor:pointer}
.filters input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}
.filters span{display:flex;justify-content:center;align-items:center;gap:7px;min-height:34px;padding:4px 8px;color:#496864;font-size:13px;font-weight:550;border-radius:8px}
.filters input:checked+span{background:var(--ocean);color:white;box-shadow:0 2px 6px #103f4015}
.filters input:hover:not(:checked)+span{background:#e2eee8}
.filters input:focus-visible+span{outline:2px solid #ba671d;outline-offset:2px}
.filters b{font-size:14px;font-weight:680;line-height:1.3}
.filters input:checked+span b{color:#ffdcab}
.eventPanel:has([value="dock"]:checked) tr[data-group]:not([data-group=dock]),
.eventPanel:has([value="pets"]:checked) tr[data-group]:not([data-group=pets]),
.eventPanel:has([value="hearts"]:checked) tr[data-group]:not([data-group=hearts]),
.reactions:has([value="文章"]:checked) tr[data-kind]:not([data-kind="文章"]),
.reactions:has([value="漫画"]:checked) tr[data-kind]:not([data-kind="漫画"]),
.reactions:has([value="项目"]:checked) tr[data-kind]:not([data-kind="项目"]),
.reactions:has([value="相册"]:checked) tr[data-kind]:not([data-kind="相册"]){display:none}
.eventPanel .scroll,.reactions .scroll{margin-top:11px;scrollbar-width:thin}
.eventPanel .scroll{max-height:680px}
.eventPanel .bar{margin-top:6px}
.eventPanel tr[data-group=pets] .bar{background:#6e97bf}
.eventPanel tr[data-group=dock] .bar{background:#dfa04c}
.eventPanel tr[data-group=hearts] .bar{background:#d77e6c}
.eventPanel :is(.emptyLike,tr[data-empty=true]){color:var(--muted)}
.reactions h2 .mark{color:#c25c42;fill:#fbded4}
.reactions .scroll{max-height:510px}
.reactions .totals{background:#fff1e9;color:#a74129;padding:3px 9px;border-radius:7px;font-size:13px;font-weight:600}
.reactions .filters{gap:2px}
.reactions .filters span{padding-inline:6px;gap:5px}
.reactions td{font-size:14px;white-space:nowrap}
.reactions td[data-field=likes]{color:#b34831;font-weight:700}
.reactions tbody small{display:block;font-size:11px;color:var(--muted);margin-bottom:2px;letter-spacing:.04em}
.reactions .sub{font-size:12px;line-height:1.65;margin-top:12px}
.reactions .sub a{display:inline}
.reactions tbody th{min-width:6em}
@supports not selector(:has(*)){.filters{display:none}}
@media(max-width:520px){
 .eventPanel .filters,.reactions .filters{gap:2px}
 .eventPanel .filters span,.reactions .filters span{padding-inline:5px;font-size:12px}
 .reactions .filters b{font-size:12px}
 .reactions :is(th,td){font-size:12px;padding-inline:4px}
 .eventPanel .filters span{min-height:38px}
 .reactions .filters label{flex:1 0 21%}
 .reactions .filters span{display:grid;align-content:center;justify-items:center;gap:1px}
}
article{border-top:1px solid var(--rule);padding:18px 0 2px;margin-top:18px}
article small{display:flex;gap:14px;align-items:center}
article p{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:6px;max-width:80ch;line-height:1.8}
.pager{margin-top:24px;padding-top:16px;border-top:1px solid var(--rule);font-size:14px}
footer{padding:22px 0 36px}
@media(min-width:941px){
 .top>.panel:first-child{display:flex;flex-direction:column}
 .chart{flex:1 0 190px}
 .horizon{flex:1}
 .top>.panel:first-child details{margin-top:8px}
}
@media(max-width:940px){
 .grid{grid-template-columns:minmax(0,1fr)}
 .metrics>div{--inset:17px;padding-block:17px}
 .metrics small{font-size:12px}
 .metrics .mark{top:14px;width:28px;height:28px;padding:5px}
 .coast{opacity:.6}
 .horizon{min-height:180px}
 .geoEmpty{min-height:80px}
 .geoEmpty svg{height:64px}
 .ranges a{padding-inline:11px}
}
@media(max-width:780px){
 .tools{margin:22px 0 14px;gap:14px}
 .ranges{width:100%}.ranges a{padding:8px 2px}
 .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
 .metrics>div:nth-child(3){border-left:0}
 .metrics>div:nth-child(n+3){border-top:1px solid var(--rule)}
 .grid,.stack{gap:14px}
 .grid{margin-top:14px}
 .shortcuts{gap:8px 12px;font-size:12px;justify-content:space-between}
 .event td,.event th{font-size:13px;padding:10px 4px}
 .event th:first-child{width:38%}
 .sub{font-size:12px}
 .tools .sub{column-gap:11px}
 .legend{gap:12px}
 .legend i:before{margin-right:5px}
 .chart{height:132px}
 .scroll{max-height:480px}
}
@media(max-width:460px){
 .metrics>div{--inset:14px;padding-block:14px}
 .metrics .mark{top:13px;width:24px;height:24px;padding:4px;border-radius:7px}
 .tools .sub{column-gap:10px}
 .tools .sub time{flex-basis:100%}
 .shortcuts{display:grid;grid-template-columns:repeat(5,auto);gap:3px}
 .panel h2{font-size:17px}
 .chart{margin-left:27px}
 .dates{margin-left:27px}
 .geography table{font-size:13px}
 .geography th:first-child{width:66%}
 .geography .city{grid-template-columns:46% 1fr;gap:8px}
 td,th{padding-inline:4px;font-size:13px}
}
@media(max-width:400px){
 .event th:first-child{width:32%;padding-left:0}
 .event thead th{font-size:12px;padding-inline:3px}
 .event tr>:last-child{padding-right:0}
}
@media(max-width:360px){.metrics .mark{display:none}.shortcuts{grid-template-columns:repeat(3,auto);gap:8px;font-size:12px}}
`;

function table(headings,rows,label,extra=''){
 if(!rows.length)return '<p class="empty">这段时间暂无记录</p>';
 return `<div class="scroll" tabindex="0" role="region" aria-label="${escape(label)}"><table class="${extra}">
 <thead><tr>${headings.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead>
 <tbody>${rows.join('')}</tbody></table></div>`
}
const row=(name,...values)=>`<tr><th scope="row">${escape(name)}</th>${values.map(n=>'<td>'+number(n)+'</td>').join('')}</tr>`;
const series=[['views','浏览量','#d88a32'],['visitors','访客数','#087970'],['clicks','互动次数','#5277a3']];
const coast=`<svg class="coast" viewBox="0 0 180 136" fill="none" aria-hidden="true">
 <circle cx="115" cy="68" r="52" stroke="#aadac6" opacity=".14" stroke-dasharray="3 5"/>
 <circle cx="115" cy="68" r="40" stroke="#aadac6" opacity=".16"/>
 <path d="M133 77h27v15h-27z" fill="#ffe2a8" opacity=".16"/>
 <g stroke="#c6e8d8" stroke-linecap="round" stroke-linejoin="round" opacity=".72">
 <path d="M97 98v-5h19v5 M101 93v-7a5 5 0 1 1 10 0v7m-6-12 9-24m-3 27 9-26m-3-9a5 5 0 1 0 .1 0m5 3 23 7m-25-2 23 7m4-6a4 4 0 1 0 .1 0M147 66v6l-9 5m9-5 9 5m-23 0h27v15h-27zm5 3v9m6-9v9m6-9v9m5-9v9M101 57q3-2 6 2 2-4 6-4m-33 10q5-2 8 2 2-5 6-4"/>
 <path d="M82 103 96 99l5 1 11-5h19l14 5h8l6 3H82Z" fill="#46877a"/>
 <path d="M57 104h123m-138 5h34m51 0h18m5 0h35m-87 6h32m5 0h29m-94 6h21m18 0h52m-60 6h18m8 0h45" opacity=".5"/>
 </g><circle cx="117" cy="54" r="2.5" fill="#ffca81"/>
</svg>`;
const globe=`<svg viewBox="0 0 144 76" fill="none" aria-hidden="true">
 <ellipse cx="70" cy="38" rx="66" ry="19" transform="rotate(-12 70 38)" stroke="#aac9be" stroke-dasharray="4 4"/>
 <g stroke="#70aa9c" stroke-width="1.25"><circle cx="69" cy="38" r="31" fill="#eaf6ef"/>
 <ellipse cx="69" cy="38" rx="15.5" ry="31"/><path d="M69 7v62M38 38h62M43 21q26 12 52 0M43 55q26-12 52 0"/>
 </g><circle cx="84" cy="41" r="6" fill="#b9dccb"/><path d="M84 41S72 29 72 20a12 12 0 1 1 24 0c0 9-12 21-12 21Z" fill="#12756a" stroke="#fff" stroke-width="2"/>
 <circle cx="84" cy="20" r="4" fill="#ffce87"/><circle cx="119" cy="16" r="3" fill="#e3a456"/>
</svg>`;

function distribution(regions,total,preview){
 const known=regions.filter(r=>r.city);
 const peak=Math.max(1,...regions.map(r=>count(r.views)));
 const items=regions.map(({city,views})=>
  `<tr${city?'':' class="unknown"'}><th scope="row"><div class="city"><span>${escape(city||'未知')}</span><div class="track" aria-hidden="true"><div class="bar" style="--value:${count(views)*100/peak}%"></div></div></div></th><td>${number(views)}</td></tr>`);
 const note=total?(preview?'本机访问归入「未知」':'暂未识别到城市'):'这段时间还没有访问记录';
 return `<section class="panel geography" id="regions">
 <div class="row"><h2>${icon('pin')}访客城市分布</h2><small>共 ${number(total)} 次访问</small></div>
 ${known.length?'':`<div class="geoEmpty">${globe}${note}</div>`}
 ${total?table(['城市','访问次数'],items,'访客城市分布'):''}
 ${known.length>5?`<details><summary><span class="more">查看全部 ${number(known.length)} 个城市</span><span class="less">收起城市列表</span></summary></details>`:''}
 <p class="sub">每次浏览计一次。城市由 IP 离线估算，统计不保存完整 IP。</p></section>`
}

function sparkline(trend,key,range){
 const values=trend.map(d=>count(d[key]));
 const peak=Math.max(0,...values);
 if(values.length<2||!peak)return '';
 const [,label,color]=series.find(([name])=>name===key);
 const period=range==='1'?'今日每小时':range==='7'?'近 7 天':'近 30 天';
 const y=n=>40-36*n/peak;
 const points=values.map((n,i)=>(3+106*i/(values.length-1)).toFixed(1)+','+y(n).toFixed(1)).join(' ');
 return `<div class="spark" aria-hidden="true" title="${period}${label}趋势">
 <svg viewBox="0 0 114 44" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <defs><linearGradient id="fade-${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
 <polygon points="3,43 ${points} 109,43" fill="url(#fade-${key})"/>
 <polyline points="${points}" stroke="${color}" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
 <circle cx="109" cy="${y(values.at(-1))}" r="3" fill="${color}"/>
 </svg></div>`
}

function chart(trend,hourly){
 const label=hourly?'每小时数据':'每日数据';
 const max=Math.max(0,...trend.flatMap(d=>series.map(([key])=>count(d[key]))));
 if(!max)return `<div class="empty horizon">${cargoLogo}这段时间还没有访问记录</div>`;
 const intervals=Math.min(4,max),step=Math.ceil(max/intervals),scale=step*intervals;
 const x=i=>trend.length===1?50:100*i/(trend.length-1);
 const y=n=>100-count(n)*100/scale;
 const days=Math.min(trend.length,5);
 const dateLabels=Array.from({length:days},(_,n)=>{
  const i=days===1?0:Math.round(n*(trend.length-1)/(days-1));
  return `<span style="left:${x(i)}%">${escape(hourly?trend[i].day:trend[i].day.slice(5).replace('-','/'))}</span>`
 });
 const lines=series.map(([key,,color],index)=>{
  const points=trend.map((d,i)=>x(i)+','+y(d[key])).join(' ');
  const overlap=series.slice(0,index).some(([previous])=>trend.every(d=>count(d[key])===count(d[previous])));
  const area=key==='visitors'&&trend.length>1?`<polygon points="0,100 ${points} 100,100" fill="url(#wash)"/>`:'';
  return `${area}<polyline vector-effect="non-scaling-stroke" stroke="${color}" stroke-width="${trend.length===1?9-index*3:2.5}"${overlap?' stroke-dasharray="4 7"':''} stroke-linecap="round" stroke-linejoin="round" fill="none" points="${trend.length===1?points+' '+points:points}"/>`
 });
 const ticks=Array.from({length:intervals+1},(_,i)=>`<div class="tick" style="top:${100*i/intervals}%"><span>${number((intervals-i)*step)}</span></div>`);
 const area=trend.length===1?100:100/(trend.length-1);
 const hints=trend.map((d,i)=>`<rect x="${Math.max(0,x(i)-area/2)}" y="0" width="${i>0&&i<trend.length-1||trend.length===1?area:area/2}" height="100" fill="transparent"><title>${escape(d.day)}　${series.map(([k,label])=>label+' '+number(d[k])).join('　')}</title></rect>`);
 return `<div class="legend">${series.map(([,label,color])=>`<i style="--key:${color}">${label}</i>`).join('')}</div>
 <div class="chart" aria-hidden="true">${ticks.join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#128e7b" stop-opacity=".16"/><stop offset="1" stop-color="#128e7b" stop-opacity=".02"/></linearGradient></defs>${lines.join('')}${hints.join('')}</svg></div>
 <div class="dates" aria-hidden="true">${dateLabels.join('')}</div>
 <details><summary>查看${label}</summary>
 ${table([hourly?'时段':'日期','浏览量','访客数','互动次数'],trend.map(d=>row(d.day,d.views,d.visitors,d.clicks)).reverse(),label)}</details>`
}

function filterTabs(name,label,options){
 return `<fieldset class="filters" aria-label="${label}">${options.map(([value,text,n],i)=>
  `<label><input type="radio" name="${name}" value="${value}"${i===0?' checked':''}><span>${text}${n===undefined?'':`<b>${number(n)}</b>`}</span></label>`).join('')}</fieldset>`
}
function interactionPanel(events){
 const maxClicks=Math.max(1,...events.map(e=>count(e.clicks)));
 const actions=events.map(e=>{
  const action=e.action||'';
  const group=action.startsWith('worker.')||action==='harbor.truck'?'dock':action.startsWith('pet.')||action.startsWith('cat.')?'pets':action.startsWith('content.')?'hearts':'other';
  return `<tr data-group="${group}" data-action="${escape(action)}" data-target="${escape(e.target)}"${e.clicks?'':' data-empty="true"'}><th scope="row">${escape(e.label)}<div class="bar" style="--value:${count(e.clicks)*100/maxClicks}%"></div></th><td>${escape(e.scene)}</td><td>${number(e.visitors)}</td><td><strong>${number(e.clicks)}</strong></td></tr>`
 });
 if(!events.some(e=>e.action?.startsWith('content.'))){
  actions.push('<tr data-group="hearts" data-empty="true"><th scope="row">内容点赞</th><td>—</td><td>0</td><td><strong>0</strong></td></tr>')
 }
 return `<section class="panel eventPanel"><div class="row"><h2>${icon('clicks')}互动明细</h2><small>${number(events.reduce((n,e)=>n+count(e.clicks),0))} 次点击</small></div>
 ${filterTabs('act','互动类型',[['all','全部'],['dock','工人和货车'],['pets','宠物'],['hearts','内容点赞']])}
 ${table(['操作','所在页面','访客数','点击次数'],actions,'互动明细','event')}</section>`
}

function reactionPanel(posts,all){
 const kinds=['文章','漫画','项目','相册'].filter(kind=>posts.some(p=>(p.category||'文章')===kind));
 const sum=list=>list.reduce((n,p)=>n+count(p.likes),0);
 const total=sum(posts);
 const tabs=[['all','全部',total],...kinds.map(k=>[k,k,sum(posts.filter(p=>(p.category||'文章')===k))])];
 const items=posts.map(p=>`<tr data-kind="${escape(p.category||'文章')}" data-item="${escape(p.id)}"><th scope="row"><small>${escape(p.category||'文章')}</small>${escape(p.title)}</th><td>${number(p.visitors)}</td><td>${number(p.views)}</td><td data-field="likes">${number(p.likes)}</td>${all?'':`<td data-field="total">${number(p.totalLikes)}</td>`}</tr>`);
 return `<section class="panel reactions" id="posts">
 <div class="row"><h2>${icon('heart')}内容点赞与阅读</h2><span class="totals">${number(total)} 个赞</span></div>
 ${posts.length?filterTabs('kind','按内容类型筛选，数字为获赞数',tabs):''}
 ${table(['内容','访客','浏览',...(all?['获赞']:['获赞','总获赞'])],items,'内容点赞与阅读','contentTable')}
 <p class="sub">${all?'统计当前已发布内容保留的赞。':'获赞按所选时段统计，取消的赞不计入。总获赞不限时间。'}同一浏览器每件作品最多一个赞。</p></section>`
}

function poll({likes,dislikes,voters,notes}){
 const total=count(likes)+count(dislikes),rate=total?count(likes)*100/total:0;
 return `<section class="panel feedback">
 <div class="row"><h2>${icon('heart')}船长来信 · 整站投票</h2><a href="#messages">${number(notes)} 条留言 ↓</a></div>
 <div><p class="rating"><b>${total?Math.round(rate)+'%':'—'}</b>喜欢占比</p>
 <div class="meter ${total?'polled':''}"><span style="width:${rate}%"></span></div>
 <div class="ballots"><div><b>${number(likes)}</b>喜欢</div><div><b>${number(dislikes)}</b>不太喜欢</div></div></div>
 <p class="sub footnote">累计 ${number(total)} 票，来自 ${number(voters)} 位访客。每个浏览器每天限投一次。</p></section>`
}

export function statsPage(data){
 const {siteName,summary:s,preview,history,updated,online,scenes,events,posts,messages,live=true}=data;
 const range=ranges.some(([r])=>r===data.range)?data.range:'all';
 const page=count(data.page)||1,pages=count(data.pages)||1;
 const trend=data.trend.slice(-30);
 const url=({r=range,p=page,all=history,refresh=live}={})=>'/stats?range='+r+(preview&&all?'&amp;all=1':'')+(p>1?'&amp;page='+p:'')+(refresh?'':'&amp;live=0');
 const metricArt=key=>icon(key)+sparkline(trend,key,range);
 const metrics=[['当前在线',online,'最近 5 分钟活跃',coast],['访客数',s.visitors,'按浏览器去重',metricArt('visitors')],['浏览量',s.views,'场景与文章浏览',metricArt('views')],['互动次数',s.clicks,'已记录的点击',metricArt('clicks')]];
 return documentHTML(siteName,'数据看板',statsCSS,`
${adminHeader(siteName,'stats',preview)}
<main class="wrap">
<section id="overview">
 <div class="tools row">
 <div><h1>访问概览 ${preview?'<span class="scope">'+(history?'历次预览':'本地测试')+'</span>':''}</h1>
 <p class="sub"><time>更新于 ${escape(updated)}</time><a href="${url()}">${icon('refresh')}刷新</a><a href="${url({refresh:!live})}">${live?'暂停每分钟刷新':'开启每分钟刷新'}</a>
 ${preview?`<a href="${url({all:!history,p:1})}">${history?'返回本版测试':'查看历次预览'}</a>`:''}</p></div>
 <nav class="ranges" aria-label="统计时间">${ranges.map(([r,label])=>`<a href="${url({r,p:1})}"${range===r?' aria-current="true"':''}>${label}</a>`).join('')}</nav>
 </div>
 <div class="panel metrics">${metrics.map(([label,n,note,art],i)=>`<div${i===0?' class="active"':''}>${art}<span>${label}</span><strong>${number(n)}</strong><small>${note}</small></div>`).join('')}</div>
 <nav class="shortcuts" aria-label="看板目录"><a href="#regions">城市分布</a><a href="#actions">互动明细</a><a href="#posts">内容点赞</a><a href="#scenes">场景分布</a><a href="#messages">读者留言</a></nav>
</section>
<div class="grid top">
<section class="panel"><div class="row"><h2>${icon('trend')}访问趋势</h2><small>${range==='all'?'最近 30 天':range==='1'?'按小时统计':'按天统计'}</small></div>${chart(trend,range==='1')}</section>
${distribution(data.regions??[],count(s.views),preview)}
</div>
<div class="grid" id="actions">
<div class="stack">
${interactionPanel(events)}
<section class="panel" id="messages"><div class="row"><h2>${icon('mail')}读者留言 · ${number(s.notes)}</h2><small>最新留言在前</small></div>
<div class="inbox" role="region" aria-label="留言内容" tabindex="0">${messages.map(m=>`<article><small>${escape(m.sent)}<span>${language.get(m.language)??''}</span></small><p dir="auto">${escape(m.text)}</p></article>`).join('')||'<p class="empty">这段时间还没有收到留言</p>'}</div>
${pages>1?`<nav class="row pager" aria-label="留言翻页">${page>1?`<a href="${url({p:page-1,refresh:false})}#messages">← 上一页</a>`:'<span></span>'}
<span>${number(page)} / ${number(pages)}</span>${page<pages?`<a href="${url({p:page+1,refresh:false})}#messages">下一页 →</a>`:'<span></span>'}</nav>`:''}</section>
</div>
<div class="stack">
${reactionPanel(posts,range==='all')}
${poll(s)}
<section class="panel" id="scenes"><h2>${icon('scenes')}场景分布</h2>
${table(['场景','访客数','浏览量','点击次数'],scenes.map(d=>row(d.label,d.visitors,d.views,d.clicks)),'场景分布')}</section>
</div>
</div>
<footer class="row"><p>时间按北京时间显示。访客数按匿名 Cookie 统计，清除 Cookie 或更换浏览器会重新计数。</p><a href="#overview">回到顶部 ↑</a></footer>
</main>`,live)
}
